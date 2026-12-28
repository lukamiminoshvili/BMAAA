(function () {
  const SUPABASE_URL = window.BMASupabaseConfig?.url || "https://dgtbrnteqknzibowcqlq.supabase.co";
  const SUPABASE_KEY = window.BMASupabaseConfig?.publishableKey || "sb_publishable_WezxubuPSaj404YCer1eJg_rtgTLWie";
  const MEDIA_BUCKET = "post-media";

  const SESSION_KEY = "bmaSupabaseSession";
  const PROFILES_CACHE_KEY = "bmaProfilesCache";
  const MESSAGES_KEY = "bmaMessages";
  const FAVORITES_KEY = "bmaFavorites";
  const PENDING_POST_KEY = "bmaPendingPost";
  const LEGACY_USERS_KEY = "bmaUsers";
  const LEGACY_SESSION_KEY = "bmaCurrentUserId";

  const REGISTRATION_NAME_PATTERN = /^[\p{L}][\p{L}\p{M}'’ -]{1,39}$/u;
  const REGISTRATION_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const REGISTRATION_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

  const profileCache = new Map();
  let profilesTableAvailable = true;
  let activeRefreshPromise = null;
  let activeHydrationPromise = null;
  const unsupportedProfileCols = new Set();

  // Remove legacy local password store if left over from an earlier version.
  try {
    localStorage.removeItem(LEGACY_USERS_KEY);
    localStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // Ignore storage cleanup errors.
  }

  function safeImageValue(value) {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!trimmed || trimmed === "null" || trimmed === "undefined") return "";
    return trimmed.startsWith("data:image/") || /^https?:\/\//i.test(trimmed) ? trimmed : "";
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      if (value === null || value === undefined) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify(value));
      }
    } catch {
      // Ignore storage quota errors for caches.
    }
  }

  function normalizeProfile(row, fallbackUser = null) {
    if (!row && !fallbackUser) return null;
    const id = String(row?.id || fallbackUser?.id || "").trim();
    if (!id) return null;
    const meta = fallbackUser?.user_metadata || {};
    const rawAvatar = row?.avatar || row?.avatar_url || row?.profile_picture || row?.profilePicture
      || meta.avatar || meta.avatar_url || meta.profile_picture || "";
    const avatar = safeImageValue(String(rawAvatar || ""));
    const rawName = row?.name || row?.full_name || meta.name || meta.full_name
      || (fallbackUser?.email ? String(fallbackUser.email).split("@")[0] : "") || "მომხმარებელი";
    const location = String(row?.location || meta.location || "").trim();
    const createdAt = row?.created_at || row?.createdAt || fallbackUser?.created_at || new Date().toISOString();
    return {
      id,
      name: String(rawName).trim() || "მომხმარებელი",
      location,
      avatar,
      profilePicture: avatar,
      phone: String(row?.phone || meta.phone || "").trim(),
      facebook: String(row?.facebook || meta.facebook || "").trim(),
      instagram: String(row?.instagram || meta.instagram || "").trim(),
      createdAt
    };
  }

  function loadProfilesCache() {
    const stored = readJson(PROFILES_CACHE_KEY, {});
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return;
    Object.entries(stored).forEach(([id, value]) => {
      if (id && value && typeof value === "object") {
        const normalized = normalizeProfile({ ...value, id });
        if (normalized) profileCache.set(String(id), normalized);
      }
    });
  }

  function persistProfilesCache() {
    const entries = {};
    const all = Array.from(profileCache.entries()).slice(-150);
    all.forEach(([id, profile]) => {
      entries[id] = {
        id: profile.id,
        name: profile.name,
        location: profile.location,
        avatar: profile.avatar,
        profilePicture: profile.profilePicture,
        phone: profile.phone,
        facebook: profile.facebook,
        instagram: profile.instagram,
        createdAt: profile.createdAt
      };
    });
    writeJson(PROFILES_CACHE_KEY, entries);
  }

  function cacheProfile(profile) {
    if (!profile || !profile.id) return null;
    const normalized = normalizeProfile(profile);
    if (!normalized) return null;
    profileCache.set(String(normalized.id), normalized);
    persistProfilesCache();
    return normalized;
  }

  loadProfilesCache();

  function readSession() {
    const parsed = readJson(SESSION_KEY, null);
    if (!parsed || typeof parsed !== "object" || !parsed.accessToken || !parsed.user?.id) {
      return null;
    }
    return parsed;
  }

  function writeSession(authData, fallbackProfile = null) {
    if (!authData?.access_token || !authData?.user?.id) return null;
    const expiresInSeconds = Number(authData.expires_in || 3600);
    const session = {
      accessToken: String(authData.access_token),
      refreshToken: String(authData.refresh_token || ""),
      expiresAt: Date.now() + expiresInSeconds * 1000,
      user: {
        id: String(authData.user.id),
        email: String(authData.user.email || ""),
        app_metadata: authData.user.app_metadata || {},
        user_metadata: authData.user.user_metadata || {},
        created_at: authData.user.created_at || new Date().toISOString()
      }
    };
    writeJson(SESSION_KEY, session);
    if (fallbackProfile) {
      cacheProfile(fallbackProfile);
    } else if (!profileCache.has(session.user.id)) {
      cacheProfile(normalizeProfile(null, session.user));
    }
    return session;
  }

  function clearSession() {
    writeJson(SESSION_KEY, null);
  }

  function notifyAuthChange() {
    document.dispatchEvent(new CustomEvent("bma:authchange"));
  }

  function randomId() {
    return window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function createAuthError(message, { status = null, code = "", rawMessage = "", endpoint = "", details = null } = {}) {
    const error = new Error(message);
    error.status = status;
    error.code = code;
    error.error_code = code;
    error.rawMessage = rawMessage || message;
    error.endpoint = endpoint;
    error.details = details;
    return error;
  }

  function mapSupabaseAuthError(data, endpoint = "") {
    const raw = String(data?.error_description || data?.msg || data?.message || data?.error || "").trim();
    const rawCode = String(
      data?.error_code
      || data?.code
      || (typeof data?.error === "string" && /^[a-z0-9_]+$/i.test(data.error) ? data.error : "")
      || ""
    ).trim().toLowerCase();
    const isSignupEndpoint = /^signup(?:$|\?)/i.test(String(endpoint || "").trim());
    const weakReasons = Array.isArray(data?.weak_password?.reasons)
      ? data.weak_password.reasons.filter(Boolean).join(", ")
      : "";
    if (!isSignupEndpoint && (/invalid login credentials/i.test(raw) || rawCode === "invalid_credentials")) {
      return "ელფოსტა ან პაროლი არასწორია.";
    }
    if (isSignupEndpoint && (/invalid login credentials/i.test(raw) || rawCode === "invalid_credentials")) {
      return `რეგისტრაციის შეცდომა (${raw || rawCode}).`;
    }
    if (/email not confirmed/i.test(raw) || rawCode === "email_not_confirmed") {
      return "ელფოსტა ჯერ არ არის დადასტურებული. გთხოვთ შეამოწმოთ ელფოსტა და დაადასტუროთ ანგარიში შესვლამდე.";
    }
    if (/email link is invalid or has expired|otp expired/i.test(raw) || rawCode === "otp_expired") {
      return "დადასტურების ბმულის ვადა გავიდა ან უკვე გამოყენებულია. თუ ანგარიში უკვე დაადასტურეთ, სცადეთ შესვლა — წინააღმდეგ შემთხვევაში მოითხოვეთ ახალი ბმული.";
    }
    if (/user already registered|already been registered|email address.*exists|already exists/i.test(raw) || rawCode === "user_already_exists" || rawCode === "email_exists") {
      return "ამ ელფოსტით ანგარიში უკვე არსებობს. გთხოვთ შეხვიდეთ ანგარიშში ან აღადგინოთ პაროლი.";
    }
    if (/database error saving new user|handle_new_user|trigger/i.test(raw)) {
      return `მონაცემთა ბაზაში პროფილის შექმნა ვერ მოხერხდა (${raw}). შეამოწმეთ handle_new_user trigger და profiles ცხრილი.`;
    }
    const minLengthMatch = raw.match(/password should be at least\s+(\d+)\s+characters/i);
    if (minLengthMatch) {
      return `პაროლი უნდა შეიცავდეს მინიმუმ ${minLengthMatch[1]} სიმბოლოს.`;
    }
    if (/password should contain/i.test(raw)) {
      return `პაროლი არ აკმაყოფილებს უსაფრთხოების მოთხოვნებს: ${raw}`;
    }
    if (/weak password|pwned|leaked|compromised/i.test(raw) || rawCode === "weak_password") {
      const reasonSuffix = weakReasons ? ` (${weakReasons})` : "";
      return `ეს პაროლი ზედმეტად სუსტია ან ხშირად გამოიყენება. გთხოვთ აირჩიოთ უფრო ძლიერი პაროლი.${reasonSuffix}`;
    }
    if (/same password|different from the old password/i.test(raw) || rawCode === "same_password") {
      return "ახალი პაროლი უნდა განსხვავდებოდეს ძველი პაროლისგან.";
    }
    if (/signups not allowed|signup.*disabled/i.test(raw) || rawCode === "signup_disabled") {
      return "რეგისტრაცია დროებით გამორთულია.";
    }
    if (rawCode === "email_provider_disabled" || /email logins are disabled/i.test(raw)) {
      return "ელფოსტით ავტორიზაცია დროებით გამორთულია.";
    }
    if (rawCode === "email_address_not_authorized" || /email address not authorized/i.test(raw)) {
      return "ამ ელფოსტის მისამართზე დადასტურების წერილის გაგზავნა შეზღუდულია.";
    }
    if (rawCode === "validation_failed") {
      return `შეყვანილი მონაცემები არასწორია.${raw ? ` (${raw})` : ""}`;
    }
    const waitMatch = raw.match(/after\s+(\d+)\s+seconds/i);
    if (waitMatch) {
      return `ძალიან ბევრი მცდელობაა. გთხოვთ სცადოთ ${waitMatch[1]} წამში.`;
    }
    if (/rate limit|too many requests/i.test(raw) || rawCode === "over_request_rate_limit" || rawCode === "over_email_send_rate_limit") {
      return `ძალიან ბევრი მცდელობაა. გთხოვთ სცადოთ ცოტა მოგვიანებით.${raw ? ` (${raw})` : ""}`;
    }
    if (/invalid email|unable to validate email|email address.*invalid/i.test(raw) || rawCode === "email_address_invalid") {
      return `შეიყვანეთ ელფოსტის სწორი ფორმატი.${raw ? ` (${raw})` : ""}`;
    }
    if (raw) {
      return rawCode ? `${raw} [${rawCode}]` : raw;
    }
    return rawCode
      ? `${isSignupEndpoint ? "რეგისტრაცია" : "ავტორიზაცია"} ვერ მოხერხდა (${rawCode}).`
      : `${isSignupEndpoint ? "რეგისტრაცია" : "ავტორიზაცია"} ვერ მოხერხდა.`;
  }

  function safeRedirectUrl() {
    try {
      const origin = window.location?.origin;
      if (origin && /^https?:\/\//i.test(origin)) {
        return `${origin}/`;
      }
    } catch {
      // Ignore location access issues.
    }
    return "";
  }

  function withRedirectQuery(path) {
    const redirectUrl = safeRedirectUrl();
    if (!redirectUrl) return path;
    const sep = path.includes("?") ? "&" : "?";
    return `${path}${sep}redirect_to=${encodeURIComponent(redirectUrl)}`;
  }

  async function supabaseAuthFetch(path, { method = "POST", body, accessToken = "" } = {}) {
    const headers = {
      apikey: SUPABASE_KEY,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    };
    const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await response.text();
    let data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }
    if (!response.ok) {
      const code = String(
        data?.error_code
        || data?.code
        || (typeof data?.error === "string" && /^[a-z0-9_]+$/i.test(data.error) ? data.error : "")
        || `HTTP_${response.status}`
      ).trim();
      const rawMessage = String(data?.error_description || data?.msg || data?.message || data?.error || text || "").trim();
      const mapped = mapSupabaseAuthError(data, path);
      const isExpectedUserRejection = /^(invalid_credentials|email_not_confirmed|user_already_exists|email_exists|weak_password|same_password|otp_expired)$/i.test(code);
      const logAuth = isExpectedUserRejection ? console.warn : console.error;
      logAuth("[BMA Auth Error]", {
        endpoint: path,
        status: response.status,
        code,
        message: rawMessage,
        details: data
      });
      throw createAuthError(mapped, {
        status: response.status,
        code,
        rawMessage,
        endpoint: path,
        details: data
      });
    }
    return data;
  }

  async function supabaseRestFetch(path, { method = "GET", body, prefer = "", accessToken = "" } = {}) {
    const headers = {
      apikey: SUPABASE_KEY,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(prefer ? { Prefer: prefer } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    };
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      const msg = (data && (data.message || data.error_description || data.error))
        || `Supabase request failed (${response.status})`;
      const error = new Error(msg);
      error.status = response.status;
      error.code = data?.code || "";
      throw error;
    }
    return data;
  }

  async function refreshSession() {
    const session = readSession();
    if (!session?.refreshToken) {
      clearSession();
      return null;
    }
    if (activeRefreshPromise) return activeRefreshPromise;
    activeRefreshPromise = (async () => {
      try {
        const authData = await supabaseAuthFetch("token?grant_type=refresh_token", {
          method: "POST",
          body: { refresh_token: session.refreshToken }
        });
        const next = writeSession(authData);
        if (!next) {
          clearSession();
          return null;
        }
        return next;
      } catch {
        clearSession();
        return null;
      } finally {
        activeRefreshPromise = null;
      }
    })();
    return activeRefreshPromise;
  }

  async function getAccessToken() {
    const session = readSession();
    if (!session) return "";
    if (session.expiresAt > Date.now() + 30000) {
      return session.accessToken;
    }
    const refreshed = await refreshSession();
    return refreshed?.accessToken || "";
  }

  async function getAuthUser() {
    const token = await getAccessToken();
    if (!token) return null;
    const session = readSession();
    return session?.user || null;
  }

  function isMissingProfilesTableError(error) {
    const msg = String(error?.message || "");
    const code = String(error?.code || "");
    return code === "PGRST205" || code === "42P01"
      || /could not find the table|relation ".*profiles" does not exist/i.test(msg);
  }

  async function upsertProfileRow(userId, fields, accessToken) {
    if (!profilesTableAvailable || !userId || !accessToken) return null;
    const payload = { id: String(userId) };

    const setIfSupported = (key, value) => {
      if (value === undefined) return;
      if (!unsupportedProfileCols.has(key)) payload[key] = value;
    };

    if (fields.name !== undefined) {
      setIfSupported("name", fields.name);
      setIfSupported("full_name", fields.name);
    }
    if (fields.location !== undefined) setIfSupported("location", fields.location);
    if (fields.phone !== undefined) setIfSupported("phone", fields.phone);
    if (fields.facebook !== undefined) setIfSupported("facebook", fields.facebook);
    if (fields.instagram !== undefined) setIfSupported("instagram", fields.instagram);
    if (fields.avatar !== undefined) {
      setIfSupported("avatar", fields.avatar);
      setIfSupported("avatar_url", fields.avatar);
      setIfSupported("profile_picture", fields.avatar);
    }

    for (let attempt = 0; attempt < 10; attempt++) {
      try {
        const rows = await supabaseRestFetch("profiles?on_conflict=id", {
          method: "POST",
          prefer: "resolution=merge-duplicates,return=representation",
          accessToken,
          body: payload
        });
        const row = Array.isArray(rows) ? rows[0] : rows;
        if (row) {
          return cacheProfile(normalizeProfile(row, readSession()?.user));
        }
        return null;
      } catch (error) {
        if (isMissingProfilesTableError(error)) {
          profilesTableAvailable = false;
          return null;
        }
        const msg = String(error?.message || "");
        const missingMatch = msg.match(/Could not find the '([^']+)' column/i)
          || msg.match(/column "([^"]+)" of relation "profiles" does not exist/i)
          || msg.match(/column profiles\.([a-zA-Z0-9_]+) does not exist/i);
        const missingCol = missingMatch?.[1];
        if (error?.status === 400 && missingCol && missingCol !== "id" && missingCol in payload) {
          unsupportedProfileCols.add(missingCol);
          delete payload[missingCol];
          continue;
        }
        // If a SQL trigger (handle_new_user) already created the row or conflict/RLS occurred, fall back cleanly.
        if (error?.status === 409 || error?.code === "23505") {
          return await fetchProfile(userId, { force: true, accessToken });
        }
        console.warn("[BMA Profile Sync]", {
          userId,
          status: error?.status,
          code: error?.code,
          message: error?.message
        });
        return null;
      }
    }
    return null;
  }

  async function fetchProfile(userId, options = {}) {
    const id = String(userId || "").trim();
    if (!id) return null;
    if (!options.force && profileCache.has(id) && !options.refresh) {
      return profileCache.get(id);
    }
    if (!profilesTableAvailable) return profileCache.get(id) || null;
    try {
      const accessToken = options.accessToken || await getAccessToken();
      const params = new URLSearchParams({
        select: "*",
        id: `eq.${id}`,
        limit: "1"
      });
      const rows = await supabaseRestFetch(`profiles?${params.toString()}`, {
        method: "GET",
        accessToken
      });
      const row = Array.isArray(rows) ? rows[0] : null;
      if (row) {
        const session = readSession();
        const fallback = session?.user?.id === id ? session.user : null;
        return cacheProfile(normalizeProfile(row, fallback));
      }
      return profileCache.get(id) || null;
    } catch (error) {
      if (isMissingProfilesTableError(error)) {
        profilesTableAvailable = false;
      }
      return profileCache.get(id) || null;
    }
  }

  async function fetchProfilesByIds(ids) {
    const unique = Array.from(new Set(
      Array.from(ids || [])
        .map(id => String(id || "").trim())
        .filter(id => id && /^[0-9a-f-]{8,}$/i.test(id))
    ));
    if (!unique.length || !profilesTableAvailable) return profileCache;

    const toFetch = unique.slice(0, 100);
    try {
      const accessToken = await getAccessToken();
      const inList = toFetch.map(id => encodeURIComponent(id)).join(",");
      const rows = await supabaseRestFetch(`profiles?select=*&id=in.(${inList})`, {
        method: "GET",
        accessToken
      });
      if (Array.isArray(rows)) {
        rows.forEach(row => {
          const normalized = normalizeProfile(row);
          if (normalized) profileCache.set(normalized.id, normalized);
        });
        persistProfilesCache();
      }
    } catch (error) {
      if (isMissingProfilesTableError(error)) {
        profilesTableAvailable = false;
      }
    }
    return profileCache;
  }

  function currentUser() {
    const session = readSession();
    if (!session?.user?.id) return null;
    const cached = profileCache.get(session.user.id);
    const merged = cached
      ? { ...cached, email: session.user.email || "" }
      : { ...normalizeProfile(null, session.user), email: session.user.email || "" };
    return merged;
  }

  function getUser(id) {
    const targetId = String(id || "").trim();
    if (!targetId) return null;
    if (profileCache.has(targetId)) {
      return { ...profileCache.get(targetId) };
    }
    const session = readSession();
    if (session?.user?.id === targetId) {
      return normalizeProfile(null, session.user);
    }
    return null;
  }

  async function hydrateSession() {
    const session = readSession();
    if (!session) return null;
    if (activeHydrationPromise) return activeHydrationPromise;
    activeHydrationPromise = (async () => {
      try {
        const accessToken = await getAccessToken();
        if (!accessToken) {
          notifyAuthChange();
          return null;
        }
        const remoteUser = await supabaseAuthFetch("user", {
          method: "GET",
          accessToken
        });
        if (!remoteUser?.id) {
          clearSession();
          notifyAuthChange();
          return null;
        }
        const latestSession = readSession();
        if (latestSession) {
          latestSession.user = {
            id: String(remoteUser.id),
            email: String(remoteUser.email || latestSession.user.email || ""),
            app_metadata: remoteUser.app_metadata || latestSession.user.app_metadata || {},
            user_metadata: remoteUser.user_metadata || latestSession.user.user_metadata || {},
            created_at: remoteUser.created_at || latestSession.user.created_at
          };
          writeJson(SESSION_KEY, latestSession);
        }
        const profile = await fetchProfile(remoteUser.id, { force: true, accessToken });
        if (!profile) {
          const meta = remoteUser.user_metadata || {};
          const fallback = normalizeProfile(null, remoteUser);
          if (fallback) cacheProfile(fallback);
          await upsertProfileRow(remoteUser.id, {
            name: meta.name || meta.full_name || fallback?.name || "მომხმარებელი",
            location: meta.location || "",
            avatar: meta.avatar || meta.avatar_url || ""
          }, accessToken);
        }
        notifyAuthChange();
        return currentUser();
      } catch (error) {
        if (Number(error?.status) === 401 || Number(error?.status) === 403) {
          clearSession();
          notifyAuthChange();
          return null;
        }
        return currentUser();
      } finally {
        activeHydrationPromise = null;
      }
    })();
    return activeHydrationPromise;
  }

  async function register({ name, email, password, location }) {
    const normalizedName = String(name || "").trim();
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedLocation = String(location || "").trim();
    if (!REGISTRATION_NAME_PATTERN.test(normalizedName)) {
      throw createAuthError(
        "სახელი უნდა შეიცავდეს 2–40 ქართულ ან ლათინურ ასოს; დაშვებულია გამოტოვება, დეფისი და აპოსტროფი.",
        { status: 400, code: "client_invalid_name", endpoint: "signup" }
      );
    }
    if (!REGISTRATION_EMAIL_PATTERN.test(normalizedEmail)) {
      throw createAuthError(
        "შეიყვანეთ ელფოსტის სწორი ფორმატი.",
        { status: 400, code: "client_invalid_email", endpoint: "signup" }
      );
    }
    if (!normalizedLocation || normalizedLocation.length < 2) {
      throw createAuthError(
        "მიუთითეთ თქვენი მდებარეობა (ქალაქი ან რაიონი).",
        { status: 400, code: "client_invalid_location", endpoint: "signup" }
      );
    }
    const normalizedPassword = String(password ?? "").trim();
    if (normalizedPassword.length < 8) {
      throw createAuthError(
        "პაროლი მინიმუმ 8 სიმბოლოს უნდა შეიცავდეს.",
        { status: 400, code: "client_password_too_short", endpoint: "signup" }
      );
    }
    if (!REGISTRATION_PASSWORD_PATTERN.test(normalizedPassword)) {
      throw createAuthError(
        "პაროლი უნდა შეიცავდეს დიდ და პატარა ლათინურ ასოს და მინიმუმ ერთ ციფრს.",
        { status: 400, code: "client_password_complexity", endpoint: "signup" }
      );
    }

    // Registration strictly calls the Supabase signup endpoint (never token?grant_type=password).
    const authData = await supabaseAuthFetch(withRedirectQuery("signup"), {
      method: "POST",
      body: {
        email: normalizedEmail,
        password: normalizedPassword,
        data: {
          name: normalizedName,
          full_name: normalizedName,
          location: normalizedLocation
        }
      }
    });

    const signupUser = authData?.user?.id
      ? authData.user
      : (authData?.id ? authData : null);
    const signupAccessToken = authData?.access_token || authData?.session?.access_token || "";
    const signupRefreshToken = authData?.refresh_token || authData?.session?.refresh_token || "";
    const signupExpiresIn = authData?.expires_in || authData?.session?.expires_in || 3600;

    if (signupAccessToken && signupUser?.id) {
      const normalizedAuth = {
        access_token: signupAccessToken,
        refresh_token: signupRefreshToken,
        expires_in: signupExpiresIn,
        user: signupUser
      };
      const initialProfile = normalizeProfile({
        id: signupUser.id,
        name: normalizedName,
        location: normalizedLocation,
        avatar: "",
        created_at: signupUser.created_at
      }, signupUser);
      writeSession(normalizedAuth, initialProfile);
      try {
        await upsertProfileRow(signupUser.id, {
          name: normalizedName,
          location: normalizedLocation,
          avatar: ""
        }, signupAccessToken);
      } catch (profileErr) {
        console.warn("[BMA Profile Sync]", profileErr);
      }
      notifyAuthChange();
      return currentUser();
    }

    if (signupUser?.id) {
      const hasEmptyIdentities = Array.isArray(signupUser.identities) && signupUser.identities.length === 0;
      const isAlreadyConfirmed = Boolean(signupUser.email_confirmed_at || signupUser.confirmed_at);
      if (hasEmptyIdentities || isAlreadyConfirmed) {
        throw createAuthError("ამ ელფოსტით ანგარიში უკვე არსებობს. გთხოვთ შეხვიდეთ ანგარიშში ან აღადგინოთ პაროლი.", {
          status: 422,
          code: "user_already_exists",
          rawMessage: hasEmptyIdentities ? "User already registered (empty identities)" : "User already registered (already confirmed)",
          endpoint: "signup",
          details: {
            hasUser: true,
            identitiesCount: Array.isArray(signupUser.identities) ? signupUser.identities.length : null,
            isAlreadyConfirmed
          }
        });
      }
      const createdAtMs = signupUser.created_at ? Date.parse(signupUser.created_at) : NaN;
      const sentAtMs = signupUser.confirmation_sent_at ? Date.parse(signupUser.confirmation_sent_at) : NaN;
      const alreadyExistsUnconfirmed = Number.isFinite(createdAtMs)
        && Number.isFinite(sentAtMs)
        && (sentAtMs - createdAtMs) > 15000;
      return {
        requiresConfirmation: true,
        alreadyExistsUnconfirmed,
        email: normalizedEmail,
        message: alreadyExistsUnconfirmed
          ? "ამ ელფოსტით ანგარიში უკვე შექმნილია, მაგრამ ჯერ არ არის დადასტურებული. შეამოწმეთ ელფოსტა (ან სპამის საქაღალდე), დაადასტურეთ ანგარიში და გაიარეთ შესვლა."
          : "ელფოსტაზე გამოგზავნილია დადასტურების ბმული/კოდი. დაელოდეთ მეილის დადასტურებას და შემდეგ გაიარეთ შესვლა."
      };
    }

    const detailMsg = String(authData?.error_description || authData?.msg || authData?.message || "").trim();
    const detailCode = String(authData?.error_code || authData?.code || "signup_missing_user").trim();
    throw createAuthError(
      detailMsg || `ანგარიშის შექმნა ვერ მოხერხდა (${detailCode}).`,
      {
        status: Number(authData?.status) || 500,
        code: detailCode,
        rawMessage: detailMsg || "Missing user.id in signup response",
        endpoint: "signup",
        details: authData
      }
    );
  }

  async function resendConfirmationEmail(email) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!REGISTRATION_EMAIL_PATTERN.test(normalizedEmail)) {
      throw createAuthError("შეიყვანეთ ელფოსტის სწორი ფორმატი.", {
        status: 400,
        code: "client_invalid_email",
        endpoint: "resend"
      });
    }
    await supabaseAuthFetch(withRedirectQuery("resend"), {
      method: "POST",
      body: {
        type: "signup",
        email: normalizedEmail
      }
    });
    return {
      sent: true,
      email: normalizedEmail,
      message: "დადასტურების წერილი ხელახლა გაიგზავნა. შეამოწმეთ ელფოსტა და სპამის საქაღალდე."
    };
  }

  async function requestPasswordReset(email) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!REGISTRATION_EMAIL_PATTERN.test(normalizedEmail)) {
      throw createAuthError("შეიყვანეთ ელფოსტის სწორი ფორმატი.", {
        status: 400,
        code: "client_invalid_email",
        endpoint: "recover"
      });
    }
    await supabaseAuthFetch(withRedirectQuery("recover"), {
      method: "POST",
      body: { email: normalizedEmail }
    });
    return {
      sent: true,
      email: normalizedEmail,
      message: "პაროლის აღდგენის ბმული გამოგზავნილია თქვენს ელფოსტაზე. შეამოწმეთ შემოსული წერილები და სპამის საქაღალდე."
    };
  }

  async function updatePassword(newPassword, accessTokenOverride = "") {
    const normalizedPassword = String(newPassword ?? "").trim();
    if (normalizedPassword.length < 8) {
      throw createAuthError("პაროლი მინიმუმ 8 სიმბოლოს უნდა შეიცავდეს.", {
        status: 400,
        code: "client_password_too_short",
        endpoint: "user"
      });
    }
    if (!REGISTRATION_PASSWORD_PATTERN.test(normalizedPassword)) {
      throw createAuthError("პაროლი უნდა შეიცავდეს დიდ და პატარა ლათინურ ასოს და მინიმუმ ერთ ციფრს.", {
        status: 400,
        code: "client_password_complexity",
        endpoint: "user"
      });
    }
    const token = String(accessTokenOverride || await getAccessToken() || "").trim();
    if (!token) {
      throw createAuthError("ავტორიზაცია სავალდებულოა. გთხოვთ თავიდან გახსნათ აღდგენის ბმული.", {
        status: 401,
        code: "missing_access_token",
        endpoint: "user"
      });
    }
    return await supabaseAuthFetch("user", {
      method: "PUT",
      accessToken: token,
      body: { password: normalizedPassword }
    });
  }

  async function completeAuthFromHashTokens({ accessToken, refreshToken = "", expiresIn = 3600 } = {}) {
    const token = String(accessToken || "").trim();
    if (!token) return null;
    const remoteUser = await supabaseAuthFetch("user", {
      method: "GET",
      accessToken: token
    });
    if (!remoteUser?.id) return null;
    writeSession({
      access_token: token,
      refresh_token: String(refreshToken || ""),
      expires_in: Number(expiresIn) || 3600,
      user: remoteUser
    });
    try {
      const existingProfile = await fetchProfile(remoteUser.id, { force: true, accessToken: token });
      if (!existingProfile) {
        const meta = remoteUser.user_metadata || {};
        const synced = await upsertProfileRow(remoteUser.id, {
          name: meta.name || meta.full_name || String(remoteUser.email || "").split("@")[0] || "მომხმარებელი",
          location: meta.location || "",
          avatar: meta.avatar || meta.avatar_url || ""
        }, token);
        if (!synced) {
          cacheProfile(normalizeProfile(null, remoteUser));
        }
      }
    } catch (profileErr) {
      console.warn("[BMA Profile Sync]", profileErr);
      cacheProfile(normalizeProfile(null, remoteUser));
    }
    notifyAuthChange();
    return currentUser();
  }

  async function verifyEmailTokenHash({ tokenHash, type = "signup" } = {}) {
    const cleanHash = String(tokenHash || "").trim();
    const cleanType = String(type || "signup").trim().toLowerCase();
    if (!cleanHash) return null;
    const authData = await supabaseAuthFetch("verify", {
      method: "POST",
      body: {
        token_hash: cleanHash,
        type: cleanType
      }
    });
    const accessToken = authData?.access_token || authData?.session?.access_token || "";
    const refreshToken = authData?.refresh_token || authData?.session?.refresh_token || "";
    const expiresIn = authData?.expires_in || authData?.session?.expires_in || 3600;
    const verifiedUser = authData?.user?.id ? authData.user : null;
    if (cleanType === "recovery" && accessToken) {
      return { type: "recovery", accessToken, refreshToken, expiresIn, user: verifiedUser };
    }
    if (accessToken && verifiedUser?.id) {
      writeSession({
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: expiresIn,
        user: verifiedUser
      });
      try {
        const existingProfile = await fetchProfile(verifiedUser.id, { force: true, accessToken });
        if (!existingProfile) {
          const meta = verifiedUser.user_metadata || {};
          const synced = await upsertProfileRow(verifiedUser.id, {
            name: meta.name || meta.full_name || String(verifiedUser.email || "").split("@")[0] || "მომხმარებელი",
            location: meta.location || "",
            avatar: meta.avatar || meta.avatar_url || ""
          }, accessToken);
          if (!synced) {
            cacheProfile(normalizeProfile(null, verifiedUser));
          }
        }
      } catch (profileErr) {
        console.warn("[BMA Profile Sync]", profileErr);
        cacheProfile(normalizeProfile(null, verifiedUser));
      }
      notifyAuthChange();
      return { type: cleanType, user: currentUser() };
    }
    if (verifiedUser?.id) {
      return { type: cleanType, user: normalizeProfile(null, verifiedUser), verifiedOnly: true };
    }
    return { type: cleanType, user: null, verifiedOnly: true };
  }

  let pendingAuthCallback = null;
  function emitAuthCallback(payload) {
    pendingAuthCallback = payload;
    document.dispatchEvent(new CustomEvent("bma:authcallback", { detail: payload }));
  }
  function consumePendingAuthCallback() {
    const payload = pendingAuthCallback;
    pendingAuthCallback = null;
    return payload;
  }

  async function processIncomingAuthCallback() {
    const rawHash = String(window.location.hash || "");
    const hashParams = rawHash.length > 1 ? new URLSearchParams(rawHash.slice(1)) : new URLSearchParams();
    const searchParams = new URLSearchParams(window.location.search || "");

    const callbackError = hashParams.get("error") || searchParams.get("error") || "";
    const callbackErrorCode = hashParams.get("error_code") || searchParams.get("error_code") || "";
    const callbackErrorDesc = String(hashParams.get("error_description") || searchParams.get("error_description") || "").replace(/\+/g, " ").trim();
    const accessToken = hashParams.get("access_token") || "";
    const refreshToken = hashParams.get("refresh_token") || "";
    const expiresIn = Number(hashParams.get("expires_in") || 3600);
    const hashType = String(hashParams.get("type") || "").toLowerCase();
    const tokenHash = searchParams.get("token_hash") || "";
    const queryType = String(searchParams.get("type") || "signup").toLowerCase();

    const hasCallback = Boolean(callbackError || callbackErrorCode || callbackErrorDesc || accessToken || tokenHash);
    if (!hasCallback) return false;

    // Strip sensitive token and error parameters from the URL immediately.
    ["error", "error_code", "error_description", "token_hash", "type"].forEach(key => {
      if (searchParams.has(key)) searchParams.delete(key);
    });
    const cleanSearch = searchParams.toString();
    const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ""}`;
    try {
      window.history.replaceState(null, "", cleanUrl);
    } catch {
      // Ignore history restrictions.
    }

    if (callbackError || callbackErrorCode || callbackErrorDesc) {
      const mapped = mapSupabaseAuthError(
        {
          error: callbackError,
          error_code: callbackErrorCode,
          error_description: callbackErrorDesc
        },
        "verify"
      );
      emitAuthCallback({
        status: "error",
        type: hashType || queryType || "verify",
        errorCode: callbackErrorCode || callbackError || "callback_error",
        message: mapped
      });
      return true;
    }

    if (hashType === "recovery" && accessToken) {
      emitAuthCallback({
        status: "recovery",
        type: "recovery",
        accessToken
      });
      return true;
    }

    if (accessToken) {
      try {
        const user = await completeAuthFromHashTokens({ accessToken, refreshToken, expiresIn });
        if (user) {
          emitAuthCallback({
            status: "success",
            type: hashType || "signup",
            user,
            message: hashType === "signup" || hashType === "email"
              ? "ელფოსტა წარმატებით დადასტურდა! თქვენ უკვე შესული ხართ ანგარიშში."
              : "შესვლა წარმატებით შესრულდა"
          });
        } else {
          emitAuthCallback({
            status: "error",
            type: hashType || "signup",
            errorCode: "verify_missing_user",
            message: "ელფოსტის დადასტურება ვერ დასრულდა. გთხოვთ სცადოთ შესვლა ან თავიდან გახსნათ ბმული."
          });
        }
      } catch (err) {
        emitAuthCallback({
          status: "error",
          type: hashType || "signup",
          errorCode: err?.code || "verify_failed",
          message: err?.message || "ელფოსტის დადასტურება ვერ მოხერხდა. გთხოვთ სცადოთ შესვლა."
        });
      }
      return true;
    }

    if (tokenHash) {
      try {
        const result = await verifyEmailTokenHash({ tokenHash, type: queryType });
        if (result?.type === "recovery" && result.accessToken) {
          emitAuthCallback({
            status: "recovery",
            type: "recovery",
            accessToken: result.accessToken
          });
        } else if (result?.user && !result.verifiedOnly) {
          emitAuthCallback({
            status: "success",
            type: result.type || "signup",
            user: result.user,
            message: "ელფოსტა წარმატებით დადასტურდა! თქვენ უკვე შესული ხართ ანგარიშში."
          });
        } else {
          emitAuthCallback({
            status: "verified_only",
            type: result?.type || "signup",
            message: "ელფოსტა წარმატებით დადასტურდა! ახლა შეგიძლიათ გაიაროთ შესვლა."
          });
        }
      } catch (err) {
        emitAuthCallback({
          status: "error",
          type: queryType || "signup",
          errorCode: err?.code || "verify_failed",
          message: err?.message || "ელფოსტის დადასტურება ვერ მოხერხდა. გთხოვთ სცადოთ შესვლა."
        });
      }
      return true;
    }

    return false;
  }

  async function login(email, password) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const rawPassword = String(password ?? "").trim();
    if (!REGISTRATION_EMAIL_PATTERN.test(normalizedEmail)) {
      throw createAuthError("შეიყვანეთ ელფოსტის სწორი ფორმატი.", {
        status: 400,
        code: "client_invalid_email",
        endpoint: "token?grant_type=password"
      });
    }
    if (!rawPassword) {
      throw createAuthError("შეიყვანეთ პაროლი.", {
        status: 400,
        code: "client_empty_password",
        endpoint: "token?grant_type=password"
      });
    }

    const authData = await supabaseAuthFetch("token?grant_type=password", {
      method: "POST",
      body: { email: normalizedEmail, password: rawPassword }
    });

    const loginAccessToken = authData?.access_token || authData?.session?.access_token || "";
    const loginUser = authData?.user?.id ? authData.user : null;
    if (!loginAccessToken || !loginUser?.id) {
      throw createAuthError("ავტორიზაცია ვერ მოხერხდა.", {
        status: 500,
        code: "login_missing_session",
        rawMessage: "Missing access_token or user.id in login response",
        endpoint: "token?grant_type=password"
      });
    }

    writeSession({
      access_token: loginAccessToken,
      refresh_token: authData?.refresh_token || authData?.session?.refresh_token || "",
      expires_in: authData?.expires_in || authData?.session?.expires_in || 3600,
      user: loginUser
    });
    try {
      const existingProfile = await fetchProfile(loginUser.id, {
        force: true,
        accessToken: loginAccessToken
      });
      if (!existingProfile) {
        const meta = loginUser.user_metadata || {};
        const synced = await upsertProfileRow(loginUser.id, {
          name: meta.name || meta.full_name || normalizedEmail.split("@")[0] || "მომხმარებელი",
          location: meta.location || "",
          avatar: meta.avatar || meta.avatar_url || ""
        }, loginAccessToken);
        if (!synced) {
          cacheProfile(normalizeProfile(null, loginUser));
        }
      }
    } catch (profileErr) {
      console.warn("[BMA Profile Sync]", profileErr);
      cacheProfile(normalizeProfile(null, loginUser));
    }
    notifyAuthChange();
    return currentUser();
  }

  async function logout() {
    const session = readSession();
    if (session?.accessToken) {
      try {
        await supabaseAuthFetch("logout", {
          method: "POST",
          accessToken: session.accessToken
        });
      } catch {
        // Ignore network errors during sign-out cleanup.
      }
    }
    clearSession();
    writeJson(PENDING_POST_KEY, null);
    writeJson("bmaAfterLoginUrl", null);
    notifyAuthChange();
  }

  async function uploadAvatarFile(file, userId, accessToken) {
    if (!file || !file.size || !accessToken || !userId) return "";
    const mimeType = String(file.type || "image/jpeg").toLowerCase();
    const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
    const objectPath = `avatars/${encodeURIComponent(userId)}/${Date.now()}-${randomId()}.${ext}`;
    const encoded = objectPath.split("/").map(encodeURIComponent).join("/");
    try {
      const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${MEDIA_BUCKET}/${encoded}`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": mimeType,
          "x-upsert": "true"
        },
        body: file
      });
      if (!response.ok) return "";
      return `${SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/${encoded}`;
    } catch {
      return "";
    }
  }

  async function updateProfile(updates) {
    const session = readSession();
    const accessToken = await getAccessToken();
    if (!session?.user?.id || !accessToken) {
      throw new Error("პროფილის რედაქტირებისთვის შედით ანგარიშში.");
    }

    const existing = currentUser() || normalizeProfile(null, session.user);
    const nextName = String(updates?.name ?? existing?.name ?? "").trim();
    const nextLocation = updates?.location !== undefined
      ? String(updates.location || "").trim()
      : String(existing?.location || "").trim();
    const nextPhone = String(updates?.phone ?? existing?.phone ?? "").trim();
    const nextFacebook = String(updates?.facebook ?? existing?.facebook ?? "").trim();
    const nextInstagram = String(updates?.instagram ?? existing?.instagram ?? "").trim();

    if (nextName.length < 2) {
      throw new Error("სახელი მინიმუმ 2 სიმბოლოს უნდა შეიცავდეს.");
    }

    let nextAvatar = updates?.removeProfilePicture ? "" : String(existing?.avatar || existing?.profilePicture || "");
    if (!updates?.removeProfilePicture) {
      if (updates?.avatarFile && updates.avatarFile.size) {
        const uploadedUrl = await uploadAvatarFile(updates.avatarFile, session.user.id, accessToken);
        if (uploadedUrl) {
          nextAvatar = uploadedUrl;
        } else if (updates?.profilePicture) {
          nextAvatar = safeImageValue(updates.profilePicture);
        }
      } else if (updates?.profilePicture) {
        nextAvatar = safeImageValue(updates.profilePicture);
      }
    }

    const merged = cacheProfile({
      id: session.user.id,
      name: nextName,
      location: nextLocation,
      phone: nextPhone,
      facebook: nextFacebook,
      instagram: nextInstagram,
      avatar: nextAvatar,
      profilePicture: nextAvatar,
      createdAt: existing?.createdAt || session.user.created_at
    });

    await upsertProfileRow(session.user.id, {
      name: nextName,
      location: nextLocation,
      phone: nextPhone,
      facebook: nextFacebook,
      instagram: nextInstagram,
      avatar: nextAvatar
    }, accessToken);

    try {
      await supabaseAuthFetch("user", {
        method: "PUT",
        accessToken,
        body: {
          data: {
            ...(session.user.user_metadata || {}),
            name: nextName,
            full_name: nextName,
            location: nextLocation,
            phone: nextPhone,
            facebook: nextFacebook,
            instagram: nextInstagram,
            ...(nextAvatar && /^https?:\/\//i.test(nextAvatar) ? { avatar: nextAvatar, avatar_url: nextAvatar } : {})
          }
        }
      });
    } catch {
      // Non-fatal metadata sync fallback.
    }

    notifyAuthChange();
    return currentUser() || merged;
  }

  function clearAllAccessibleCookies() {
    try {
      const rawCookies = document.cookie ? document.cookie.split(";") : [];
      if (!rawCookies.length) return;
      const hostname = window.location.hostname;
      const domainParts = hostname.split(".");
      const pathSegments = window.location.pathname.split("/").filter(Boolean);
      const paths = ["/"];
      let currentPath = "";
      for (const segment of pathSegments) {
        currentPath += `/${segment}`;
        paths.push(currentPath);
      }
      const domains = ["", hostname];
      if (domainParts.length >= 2 && !/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
        domains.push(`.${domainParts.slice(-2).join(".")}`);
        if (domainParts.length >= 3) {
          domains.push(`.${domainParts.slice(-3).join(".")}`);
        }
      }
      for (const entry of rawCookies) {
        const eqIdx = entry.indexOf("=");
        const name = (eqIdx >= 0 ? entry.slice(0, eqIdx) : entry).trim();
        if (!name) continue;
        for (const p of paths) {
          for (const d of domains) {
            const domainAttr = d ? `; domain=${d}` : "";
            document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=${p}${domainAttr}`;
          }
        }
      }
    } catch {
      // Ignore cookie cleanup errors.
    }
  }

  function clearAllClientAuthAndStorage() {
    profileCache.clear();
    clearAllAccessibleCookies();
    try {
      localStorage.clear();
    } catch {
      // Ignore storage cleanup errors.
    }
    try {
      sessionStorage.clear();
    } catch {
      // Ignore storage cleanup errors.
    }
    notifyAuthChange();
  }

  async function deleteAccount() {
    const user = currentUser();
    const accessToken = await getAccessToken();
    if (!user?.id || !accessToken) {
      throw new Error("ანგარიშის წასაშლელად შედით ანგარიშში.");
    }

    const endpoint = `${SUPABASE_URL}/rest/v1/rpc/delete_my_account`;
    let response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: "{}"
      });
    } catch (networkError) {
      console.error("[BMA Account Delete Failed]", {
        endpoint: "rpc/delete_my_account",
        status: null,
        code: "network_error",
        message: networkError?.message || "Network error"
      });
      throw new Error("ანგარიშის წაშლა ვერ მოხერხდა ქსელის შეცდომის გამო. ანგარიში არ წაშლილა.");
    }

    const rawText = await response.text();
    let payload = null;
    if (rawText) {
      try {
        payload = JSON.parse(rawText);
      } catch {
        payload = { message: rawText };
      }
    }

    if (!response.ok) {
      const code = String(payload?.code || payload?.error_code || `HTTP_${response.status}`).trim();
      const rawMessage = String(payload?.message || payload?.error_description || payload?.error || payload?.details || rawText || "").trim();
      console.error("[BMA Account Delete Failed]", {
        endpoint: "rpc/delete_my_account",
        status: response.status,
        code,
        message: rawMessage,
        details: payload
      });
      if (response.status === 401 || code === "P0001" && /not authenticated/i.test(rawMessage)) {
        throw new Error("სესიის ვადა გავიდა. გთხოვთ თავიდან შეხვიდეთ ანგარიშში და სცადოთ წაშლა.");
      }
      if (code === "PGRST202" || response.status === 404) {
        throw new Error("ანგარიშის წაშლის ფუნქცია (delete_my_account) მონაცემთა ბაზაში ვერ მოიძებნა.");
      }
      if (code === "42501" || response.status === 403) {
        throw new Error("ანგარიშის წაშლის უფლება შეზღუდულია (RLS/permissions).");
      }
      if (code === "23503") {
        throw new Error("ანგარიშის წაშლა ვერ მოხერხდა დაკავშირებული ჩანაწერების გამო. შეამოწმეთ ON DELETE CASCADE ბაზაში.");
      }
      throw new Error(
        rawMessage
          ? `ანგარიშის წაშლა ვერ მოხერხდა (${rawMessage}).`
          : `ანგარიშის წაშლა ვერ მოხერხდა (HTTP ${response.status}).`
      );
    }

    clearAllClientAuthAndStorage();
    return { deleted: true, method: "rpc" };
  }

  function getMessages() {
    return readJson(MESSAGES_KEY, []);
  }

  function conversationUrl(recipientId) {
    const id = String(recipientId || "").trim();
    if (!id) throw new Error("მომხმარებელი ვერ მოიძებნა.");
    return `messages.html?to=${encodeURIComponent(id)}&from=profile&profileUser=${encodeURIComponent(id)}`;
  }

  function startConversation(recipientId) {
    const id = String(recipientId || "").trim();
    if (!id) throw new Error("ეს მომხმარებელი ვეღარ მოიძებნა.");

    const destination = conversationUrl(id);
    const sender = currentUser();
    if (!sender) {
      redirectToLogin(destination);
      return;
    }
    if (String(sender.id) === id) {
      throw new Error("საკუთარ თავს შეტყობინებას ვერ გაუგზავნით.");
    }

    window.location.href = destination;
  }

  function sendMessage(recipientId, text) {
    const sender = currentUser();
    const targetId = String(recipientId || "").trim();
    const message = String(text || "").trim();
    if (!sender) throw new Error("შეტყობინების გასაგზავნად შედით ანგარიშში.");
    if (!targetId) throw new Error("ეს მომხმარებელი ვეღარ მოიძებნა.");
    if (String(sender.id) === targetId) throw new Error("საკუთარ თავს შეტყობინებას ვერ გაუგზავნით.");
    if (!message) throw new Error("შეტყობინება ცარიელი არ უნდა იყოს.");

    const messages = getMessages();
    const sent = {
      id: randomId(),
      senderId: sender.id,
      recipientId: targetId,
      text: message,
      createdAt: new Date().toISOString()
    };
    messages.push(sent);
    writeJson(MESSAGES_KEY, messages);
    return sent;
  }

  function isModerator(userOverride = null) {
    const sessionUser = readSession()?.user || null;
    const candidate = userOverride || sessionUser || currentUser();
    if (!candidate) return false;
    const email = String(candidate.email || sessionUser?.email || "").trim().toLowerCase();
    const appRole = String(candidate.app_metadata?.role || sessionUser?.app_metadata?.role || "").trim().toLowerCase();
    const userRole = String(candidate.user_metadata?.role || sessionUser?.user_metadata?.role || "").trim().toLowerCase();
    return appRole === "moderator"
      || appRole === "admin"
      || userRole === "moderator"
      || userRole === "admin"
      || email === "miminoshvililuka002@gmail.com";
  }

  function canDeletePost(post) {
    if (!post) return false;
    const user = currentUser();
    if (!user?.id) return false;
    const uid = String(user.id).trim();
    const isOwner = Boolean(
      uid && (
        uid === String(post.authorId ?? post.author_id ?? "").trim()
        || uid === String(post.userId ?? post.user_id ?? "").trim()
      )
    );
    return isOwner || isModerator();
  }

  async function deletePost(postId, postHint = null) {
    const user = currentUser();
    const accessToken = await getAccessToken();
    if (!user?.id || !accessToken) {
      throw new Error("განცხადების წასაშლელად შედით ანგარიშში.");
    }

    if (window.BMAPosts) {
      let post = null;
      try {
        post = await window.BMAPosts.getPostById(postId);
      } catch (lookupError) {
        console.warn("[BMA Post Delete Lookup]", lookupError);
      }
      const target = post || postHint;
      const uid = String(user.id).trim();
      const isOwner = Boolean(
        target && (
          uid === String(target.authorId ?? target.author_id ?? "").trim()
          || uid === String(target.userId ?? target.user_id ?? "").trim()
        )
      );
      const userIsModerator = isModerator();
      if (!target || (!isOwner && !userIsModerator)) {
        throw new Error("განცხადება ვერ მოიძებნა ან წაშლის უფლება არ გაქვთ.");
      }
      return await window.BMAPosts.deletePost(postId, {
        post: target,
        accessToken,
        requireModerator: !isOwner && userIsModerator
      });
    }

    throw new Error("განცხადების წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.");
  }

  function updateMessage(messageId, text) {
    const user = currentUser();
    const content = String(text || "").trim();
    if (!user) throw new Error("შეტყობინების რედაქტირებისთვის შედით ანგარიშში.");
    if (!content) throw new Error("შეტყობინება ცარიელი არ უნდა იყოს.");

    const messages = getMessages();
    const message = messages.find(item =>
      String(item.id) === String(messageId) && String(item.senderId) === String(user.id)
    );
    if (!message) throw new Error("შეტყობინება ვერ მოიძებნა ან მისი შეცვლის უფლება არ გაქვთ.");
    message.text = content;
    message.editedAt = new Date().toISOString();
    writeJson(MESSAGES_KEY, messages);
    return message;
  }

  function deleteMessage(messageId) {
    const user = currentUser();
    if (!user) throw new Error("შეტყობინების წასაშლელად შედით ანგარიშში.");

    const messages = getMessages();
    const index = messages.findIndex(item =>
      String(item.id) === String(messageId) && String(item.senderId) === String(user.id)
    );
    if (index < 0) throw new Error("შეტყობინება ვერ მოიძებნა ან მისი წაშლის უფლება არ გაქვთ.");
    messages.splice(index, 1);
    writeJson(MESSAGES_KEY, messages);
  }

  async function compressImage(file, maxDimension = 512) {
    if (!file || !file.type.startsWith("image/")) {
      throw new Error("აირჩიეთ სურათის ფაილი.");
    }
    if (file.size > 25 * 1024 * 1024) {
      throw new Error("სურათის ზომა 25 მბ-ს არ უნდა აღემატებოდეს.");
    }

    const objectUrl = URL.createObjectURL(file);
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(element);
      };
      element.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("სურათის წაკითხვა ვერ მოხერხდა."));
      };
      element.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("სურათის დამუშავება ვერ მოხერხდა.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  }

  function redirectToLogin(destination) {
    const next = typeof destination === "string" && destination
      ? destination
      : `${window.location.pathname.split("/").pop()}${window.location.search}${window.location.hash}`;
    localStorage.setItem("bmaAfterLoginUrl", next);
    window.location.href = "index.html?auth=1";
  }

  function initials(name) {
    return String(name || "").trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase() || "B";
  }

  let accountDropdownOpen = false;

  function closeAccountDropdown() {
    accountDropdownOpen = false;
    const wrap = document.querySelector(".account-menu-wrap");
    const trigger = wrap?.querySelector(".account-icon-button");
    const menu = wrap?.querySelector(".account-dropdown");
    if (menu) menu.hidden = true;
    if (trigger) trigger.setAttribute("aria-expanded", "false");
    wrap?.classList.remove("is-open");
  }

  function createAccountSvgIcon() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const head = document.createElementNS(svgNS, "circle");
    head.setAttribute("cx", "12");
    head.setAttribute("cy", "8.2");
    head.setAttribute("r", "3.6");
    const body = document.createElementNS(svgNS, "path");
    body.setAttribute("d", "M4.8 19.6a7.2 7.2 0 0 1 14.4 0");
    svg.append(head, body);
    return svg;
  }

  function updateAccountNavigation() {
    const actions = document.querySelector(".nav-actions");
    const loginButton = actions?.querySelector(".login-button");
    if (!actions || !loginButton) return;

    actions.querySelectorAll(".account-nav-link, .account-menu-wrap").forEach(node => node.remove());
    accountDropdownOpen = false;

    const user = currentUser();
    // Hide the wide text login button visually when replaced by the compact circular Account icon.
    loginButton.classList.add("has-account-icon");
    loginButton.hidden = Boolean(user);

    const wrap = document.createElement("div");
    wrap.className = "account-menu-wrap";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.id = "accountMenuTrigger";
    trigger.className = `account-icon-button${user ? " is-authenticated" : ""}`;

    if (!user) {
      trigger.setAttribute("aria-label", "ავტორიზაცია / ანგარიში");
      trigger.setAttribute("title", "ავტორიზაცია / ანგარიში");
      trigger.appendChild(createAccountSvgIcon());
      trigger.addEventListener("click", () => {
        if (document.getElementById("authModal")) {
          loginButton.click();
        } else {
          redirectToLogin();
        }
      });
      wrap.appendChild(trigger);
      actions.insertBefore(wrap, loginButton);
      window.applyBmaLanguage?.();
      return;
    }

    trigger.setAttribute("aria-label", user.name || "ჩემი პროფილი");
    trigger.setAttribute("title", user.name || "ჩემი პროფილი");
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "accountDropdown");

    const avatarSrc = safeImageValue(user.profilePicture || user.avatar);
    if (avatarSrc) {
      const avatar = document.createElement("img");
      avatar.src = avatarSrc;
      avatar.alt = "";
      trigger.appendChild(avatar);
    } else {
      const initialsElement = document.createElement("span");
      initialsElement.className = "profile-initials";
      initialsElement.textContent = initials(user.name);
      trigger.appendChild(initialsElement);
    }

    const menu = document.createElement("div");
    menu.id = "accountDropdown";
    menu.className = "account-dropdown";
    menu.setAttribute("role", "menu");
    menu.hidden = true;

    const header = document.createElement("div");
    header.className = "account-dropdown-header";
    const headerAvatar = document.createElement("div");
    headerAvatar.className = "account-dropdown-avatar";
    if (avatarSrc) {
      const img = document.createElement("img");
      img.src = avatarSrc;
      img.alt = "";
      headerAvatar.appendChild(img);
    } else {
      headerAvatar.textContent = initials(user.name);
    }
    const headerMeta = document.createElement("div");
    headerMeta.className = "account-dropdown-meta";
    const headerName = document.createElement("strong");
    headerName.textContent = user.name || "მომხმარებელი";
    headerMeta.appendChild(headerName);
    if (user.location) {
      const headerLoc = document.createElement("small");
      headerLoc.textContent = `📍 ${user.location}`;
      headerMeta.appendChild(headerLoc);
    }
    header.append(headerAvatar, headerMeta);

    const profileLink = document.createElement("a");
    profileLink.className = "account-dropdown-item";
    profileLink.href = "profile.html";
    profileLink.setAttribute("role", "menuitem");
    profileLink.textContent = "ჩემი პროფილი";

    const editProfileLink = document.createElement("a");
    editProfileLink.className = "account-dropdown-item";
    editProfileLink.href = "profile.html#edit";
    editProfileLink.setAttribute("role", "menuitem");
    editProfileLink.textContent = "პროფილის რედაქტირება";

    const divider = document.createElement("hr");
    divider.className = "account-dropdown-divider";

    const logoutBtn = document.createElement("button");
    logoutBtn.type = "button";
    logoutBtn.className = "account-dropdown-item is-danger";
    logoutBtn.setAttribute("role", "menuitem");
    logoutBtn.textContent = "ანგარიშიდან გასვლა";
    logoutBtn.addEventListener("click", async () => {
      logoutBtn.disabled = true;
      closeAccountDropdown();
      await logout();
      if (window.location.pathname.endsWith("/profile.html") || window.location.pathname.endsWith("/messages.html")) {
        window.location.href = "index.html";
      }
    });

    menu.append(header, profileLink, editProfileLink, divider, logoutBtn);

    trigger.addEventListener("click", event => {
      event.stopPropagation();
      accountDropdownOpen = !accountDropdownOpen;
      menu.hidden = !accountDropdownOpen;
      trigger.setAttribute("aria-expanded", String(accountDropdownOpen));
      wrap.classList.toggle("is-open", accountDropdownOpen);
    });

    wrap.append(trigger, menu);
    actions.insertBefore(wrap, loginButton);
    window.applyBmaLanguage?.();
  }

  document.addEventListener("click", event => {
    if (!accountDropdownOpen) return;
    if (!event.target.closest?.(".account-menu-wrap")) {
      closeAccountDropdown();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && accountDropdownOpen) {
      closeAccountDropdown();
    }
  });

  window.BMAAuth = Object.freeze({
    currentUser,
    findUser: getUser,
    getAccessToken,
    getAuthUser,
    getSession: readSession,
    hydrateSession,
    fetchProfile,
    fetchProfilesByIds,
    register,
    resendConfirmationEmail,
    requestPasswordReset,
    updatePassword,
    completeAuthFromHashTokens,
    verifyEmailTokenHash,
    consumePendingAuthCallback,
    login,
    logout,
    updateProfile,
    deleteAccount,
    getMessages,
    conversationUrl,
    startConversation,
    sendMessage,
    isModerator,
    canDeletePost,
    deletePost,
    updateMessage,
    deleteMessage,
    compressImage,
    redirectToLogin,
    initials
  });

  document.addEventListener("bma:authchange", updateAccountNavigation);
  const loginButton = document.querySelector(".login-button");
  if (loginButton && !document.getElementById("authModal")) {
    loginButton.addEventListener("click", redirectToLogin);
  }
  updateAccountNavigation();
  // Handle incoming Supabase verification/recovery callbacks before validating any old stored session.
  processIncomingAuthCallback().then(handled => {
    if (!handled && readSession()) {
      hydrateSession();
    }
  });
})();
