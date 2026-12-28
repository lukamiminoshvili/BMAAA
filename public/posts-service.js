(function () {
  const SUPABASE_URL = "https://dgtbrnteqknzibowcqlq.supabase.co";
  const SUPABASE_KEY = "sb_publishable_WezxubuPSaj404YCer1eJg_rtgTLWie";

  const LEGACY_MODERATOR_CONFIG_KEY = "bmaModeratorAuth";
  const MODERATOR_SESSION_KEY = "bmaModeratorSession";

  const STATUS = Object.freeze({
    PENDING: "pending",
    APPROVED: "approved",
    REJECTED: "rejected"
  });

  const CLOSED_MARKER_RE = /\s*\[BMA_CLOSED(?::[^\]]*)?\]\s*/gi;

  const CATEGORY_STATUSES = Object.freeze({
    animals: Object.freeze(["დაკარგული", "ნაპოვნი", "ჩუქდება", "დახმარება სჭირდება"]),
    books: Object.freeze(["გაიცემა"]),
    help: Object.freeze(["დახმარება სჭირდება", "მატერიალური დახმარება"]),
    shelters: Object.freeze(["ბავშვების სახლი", "მოხუცთა სახლი", "ცხოველთა სახლი"]),
    events: Object.freeze(["თავშესაფარში ვიზიტი", "სხვა"])
  });

  const POST_STATUSES = Object.freeze([
    Object.freeze({
      key: "lost",
      labelKa: "დაიკარგა",
      labelEn: "Lost",
      icon: "⚠",
      badgeClass: "status-lost"
    }),
    Object.freeze({
      key: "found",
      labelKa: "ნაპოვნია",
      labelEn: "Found",
      icon: "✓",
      badgeClass: "status-found"
    }),
    Object.freeze({
      key: "giving_away",
      labelKa: "ვჩუქნი",
      labelEn: "Giving Away",
      icon: "🎁",
      badgeClass: "status-giving-away"
    }),
    Object.freeze({
      key: "looking_for_home",
      labelKa: "ვეძებ სახლს",
      labelEn: "Looking for Home",
      icon: "🏠",
      badgeClass: "status-looking-home"
    }),
    Object.freeze({
      key: "urgent",
      labelKa: "სასწრაფო",
      labelEn: "Urgent",
      icon: "🚨",
      badgeClass: "status-urgent"
    })
  ]);

  const STATUS_META_BY_VALUE = new Map([
    ["დაკარგული", { key: "lost", labelKa: "დაკარგული", labelEn: "Lost", icon: "⚠", badgeClass: "status-lost" }],
    ["ნაპოვნი", { key: "found", labelKa: "ნაპოვნი", labelEn: "Found", icon: "✓", badgeClass: "status-found" }],
    ["ჩუქდება", { key: "giving_away", labelKa: "ჩუქდება", labelEn: "Giving Away", icon: "🎁", badgeClass: "status-giving-away" }],
    ["გაიცემა", { key: "giving_away", labelKa: "გაიცემა", labelEn: "Available / Giving Away", icon: "📚", badgeClass: "status-giving-away" }],
    ["დახმარება სჭირდება", { key: "urgent", labelKa: "დახმარება სჭირდება", labelEn: "Needs Help", icon: "🚨", badgeClass: "status-urgent" }],
    ["მატერიალური დახმარება", { key: "material", labelKa: "მატერიალური დახმარება", labelEn: "Material Aid", icon: "🤝", badgeClass: "status-material" }],
    ["ბავშვების სახლი", { key: "shelter_children", labelKa: "ბავშვების სახლი", labelEn: "Children's Home", icon: "🧒", badgeClass: "status-shelter" }],
    ["მოხუცთა სახლი", { key: "shelter_elderly", labelKa: "მოხუცთა სახლი", labelEn: "Nursing Home", icon: "🤍", badgeClass: "status-shelter" }],
    ["ცხოველთა სახლი", { key: "shelter_animals", labelKa: "ცხოველთა სახლი", labelEn: "Animal Shelter", icon: "🐾", badgeClass: "status-shelter" }],
    ["თავშესაფარში ვიზიტი", { key: "event_visit", labelKa: "თავშესაფარში ვიზიტი", labelEn: "Shelter Visit", icon: "📅", badgeClass: "status-event" }],
    ["თავშესაფრის ვიზიტი", { key: "event_visit", labelKa: "თავშესაფრის ვიზიტი", labelEn: "Shelter Visit", icon: "📅", badgeClass: "status-event" }],
    ["სხვა", { key: "other", labelKa: "სხვა", labelEn: "Other", icon: "✨", badgeClass: "status-custom" }],
    ["დაიკარგა", { key: "lost", labelKa: "დაიკარგა", labelEn: "Lost", icon: "⚠", badgeClass: "status-lost" }],
    ["ნაპოვნია", { key: "found", labelKa: "ნაპოვნია", labelEn: "Found", icon: "✓", badgeClass: "status-found" }],
    ["ვჩუქნი", { key: "giving_away", labelKa: "ვჩუქნი", labelEn: "Giving Away", icon: "🎁", badgeClass: "status-giving-away" }],
    ["ვეძებ სახლს", { key: "looking_for_home", labelKa: "ვეძებ სახლს", labelEn: "Looking for Home", icon: "🏠", badgeClass: "status-looking-home" }],
    ["სასწრაფო", { key: "urgent", labelKa: "სასწრაფო", labelEn: "Urgent", icon: "🚨", badgeClass: "status-urgent" }]
  ]);

  const STATUS_KEY_BY_ALIAS = new Map([
    ["lost", "lost"],
    ["დაიკარგა", "lost"],
    ["დაკარგული", "lost"],
    ["found", "found"],
    ["ნაპოვნია", "found"],
    ["ნაპოვნი", "found"],
    ["giving_away", "giving_away"],
    ["giving away", "giving_away"],
    ["ვჩუქნი", "giving_away"],
    ["ჩუქდება", "giving_away"],
    ["გაიცემა", "giving_away"],
    ["looking_for_home", "looking_for_home"],
    ["looking for home", "looking_for_home"],
    ["ვეძებ სახლს", "looking_for_home"],
    ["შვილად აყვანა", "looking_for_home"],
    ["urgent", "urgent"],
    ["სასწრაფო", "urgent"],
    ["დახმარება სჭირდება", "urgent"],
    ["საჭიროა დახმარება", "urgent"],
    ["დახმარება", "urgent"],
    ["მატერიალური დახმარება", "material"],
    ["ბავშვების სახლი", "shelter_children"],
    ["მოხუცთა სახლი", "shelter_elderly"],
    ["ცხოველთა სახლი", "shelter_animals"],
    ["თავშესაფარში ვიზიტი", "event_visit"],
    ["თავშესაფრის ვიზიტი", "event_visit"],
    ["სხვა", "other"]
  ]);

  function normalizeCoords(lat, lng) {
    if (lat === "" || lat === null || lat === undefined || lng === "" || lng === null || lng === undefined) {
      return null;
    }
    const nLat = Number(lat);
    const nLng = Number(lng);
    if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return null;
    if (nLat < -90 || nLat > 90 || nLng < -180 || nLng > 180) return null;
    return {
      lat: Number(nLat.toFixed(6)),
      lng: Number(nLng.toFixed(6))
    };
  }

  function stripClosedMarker(text) {
    return String(text || "").replace(CLOSED_MARKER_RE, " ").replace(/\s+/g, " ").trim();
  }

  function hasClosedMarker(text) {
    CLOSED_MARKER_RE.lastIndex = 0;
    return CLOSED_MARKER_RE.test(String(text || ""));
  }

  function getStatusMeta(input) {
    const raw = typeof input === "string"
      ? input
      : getListingLabel(input);
    const clean = String(raw || "").trim();
    if (!clean) return null;
    const isEn = window.bmaLanguage?.() === "en";

    const exact = STATUS_META_BY_VALUE.get(clean) || STATUS_META_BY_VALUE.get(clean.toLocaleLowerCase());
    if (exact) {
      return {
        ...exact,
        labelKa: clean,
        label: isEn ? (exact.labelEn || clean) : clean
      };
    }

    const key = STATUS_KEY_BY_ALIAS.get(clean.toLocaleLowerCase()) || STATUS_KEY_BY_ALIAS.get(clean) || "";
    const match = POST_STATUSES.find(item => item.key === key);
    if (match) {
      return {
        ...match,
        labelKa: clean,
        label: isEn ? (match.labelEn || clean) : clean
      };
    }
    return {
      key: "custom",
      labelKa: clean,
      labelEn: clean,
      label: clean,
      icon: "•",
      badgeClass: "status-custom"
    };
  }

  function isPostClosed(post) {
    if (!post || typeof post !== "object") return false;
    if (post.isClosed === true || post.is_closed === true) return true;
    if (typeof post.closedAt === "string" && post.closedAt.trim()) return true;
    if (typeof post.closed_at === "string" && post.closed_at.trim()) return true;
    return hasClosedMarker(post.rawDescription || post.description || "");
  }

  function getGoogleMapsUrl(post) {
    if (!post || typeof post !== "object") return "";
    if (window.BMAMaps?.buildGoogleMapsUrl) {
      return window.BMAMaps.buildGoogleMapsUrl({
        lat: post.lat,
        lng: post.lng,
        address: post.formattedAddress || post.location
      });
    }
    const coords = normalizeCoords(post.lat, post.lng);
    if (coords) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${coords.lat},${coords.lng}`)}`;
    }
    const addr = String(post.formattedAddress || post.location || "").trim();
    return addr ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}` : "";
  }

  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const HIDDEN_TEST_POST_IDS = new Set([
    "547e4036-3839-48b0-8c0b-0f8fd0cb5690",
    "3d6216c8-3ff2-490d-b407-3068cb39eab3"
  ]);

  let supportsCreatedAtOrder = true;
  let activeRefreshPromise = null;
  const rejectedOptionalColumns = new Set();

  const MEDIA_BUCKET = "post-media";
  const MEDIA_LIMITS = Object.freeze({
    maxImages: 5,
    maxImageBytes: 5 * 1024 * 1024,
    maxTotalImagesBytes: 20 * 1024 * 1024,
    maxVideos: 3,
    maxVideoBytes: 50 * 1024 * 1024,
    allowedImageTypes: Object.freeze(["image/jpeg", "image/png", "image/webp"]),
    allowedVideoTypes: Object.freeze(["video/mp4", "video/webm", "video/quicktime"])
  });

  const IMAGE_EXT_TO_MIME = Object.freeze({
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp"
  });

  const VIDEO_EXT_TO_MIME = Object.freeze({
    mp4: "video/mp4",
    m4v: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime"
  });

  const MIME_TO_EXT = Object.freeze({
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov"
  });

  function isSafeImageSrc(value) {
    if (typeof value !== "string") return false;
    const trimmed = value.trim();
    if (!trimmed || trimmed === "null" || trimmed === "undefined") return false;
    return trimmed.startsWith("data:image/") || /^https?:\/\//i.test(trimmed);
  }

  function isSafeMediaUrl(value) {
    if (typeof value !== "string") return false;
    const trimmed = value.trim();
    if (!trimmed || trimmed === "null" || trimmed === "undefined") return false;
    return /^https?:\/\//i.test(trimmed);
  }

  function formatFileSize(bytes) {
    const value = Number(bytes || 0);
    if (!Number.isFinite(value) || value <= 0) return "0 MB";
    if (value >= 1024 * 1024) {
      const mb = value / (1024 * 1024);
      return `${mb >= 10 ? mb.toFixed(1) : mb.toFixed(2)} MB`;
    }
    return `${Math.max(1, Math.round(value / 1024))} KB`;
  }

  function getFileExtension(fileName) {
    const raw = String(fileName || "");
    const idx = raw.lastIndexOf(".");
    return idx >= 0 ? raw.slice(idx + 1).toLowerCase() : "";
  }

  function resolveMediaMimeType(file, kind) {
    if (!file) return "";
    const rawType = String(file.type || "").trim().toLowerCase();
    const ext = getFileExtension(file.name);
    if (kind === "image") {
      if (rawType === "image/jpg") return "image/jpeg";
      if (MEDIA_LIMITS.allowedImageTypes.includes(rawType)) return rawType;
      if (!rawType && IMAGE_EXT_TO_MIME[ext]) return IMAGE_EXT_TO_MIME[ext];
      return "";
    }
    if (kind === "video") {
      if (MEDIA_LIMITS.allowedVideoTypes.includes(rawType)) return rawType;
      if (!rawType && VIDEO_EXT_TO_MIME[ext]) return VIDEO_EXT_TO_MIME[ext];
      return "";
    }
    return "";
  }

  function validateImageFiles(files) {
    const list = Array.from(files || []).filter(Boolean);
    if (list.length > MEDIA_LIMITS.maxImages) {
      throw new Error(`მაქსიმუმ ${MEDIA_LIMITS.maxImages} ფოტოს ატვირთვა შეგიძლიათ (არჩეულია ${list.length}).`);
    }

    let totalBytes = 0;
    const validated = list.map(file => {
      const name = String(file.name || "ფოტო");
      const mimeType = resolveMediaMimeType(file, "image");
      if (!mimeType) {
        const detectedType = file.type || getFileExtension(name) || "უცნობი ფორმატი";
        throw new Error(`ფოტო „${name}“ არასწორი ფორმატისაა (${detectedType}). დაშვებულია მხოლოდ JPEG, PNG და WebP.`);
      }
      if (file.size > MEDIA_LIMITS.maxImageBytes) {
        throw new Error(`ფოტო „${name}“ (${formatFileSize(file.size)}) აღემატება მაქსიმალურ ზომას — 5 MB.`);
      }
      totalBytes += file.size;
      return { file, mimeType, extension: MIME_TO_EXT[mimeType] || "jpg" };
    });

    if (totalBytes > MEDIA_LIMITS.maxTotalImagesBytes) {
      throw new Error(`ფოტოების საერთო ზომა (${formatFileSize(totalBytes)}) აღემატება მაქსიმალურ ზომას — 20 MB.`);
    }
    return validated;
  }

  function validateVideoFile(file) {
    if (!file) return null;
    const name = String(file.name || "ვიდეო");
    const mimeType = resolveMediaMimeType(file, "video");
    if (!mimeType) {
      const detectedType = file.type || getFileExtension(name) || "უცნობი ფორმატი";
      throw new Error(`ვიდეო „${name}“ არასწორი ფორმატისაა (${detectedType}). დაშვებულია მხოლოდ MP4, WebM და MOV.`);
    }
    if (file.size > MEDIA_LIMITS.maxVideoBytes) {
      throw new Error(`ვიდეო „${name}“ (${formatFileSize(file.size)}) აღემატება მაქსიმალურ ზომას — 50 MB.`);
    }
    return { file, mimeType, extension: MIME_TO_EXT[mimeType] || "mp4" };
  }

  function validateVideoFiles(files) {
    const list = Array.from(files || []).filter(Boolean);
    if (list.length > MEDIA_LIMITS.maxVideos) {
      throw new Error(`მაქსიმუმ ${MEDIA_LIMITS.maxVideos} ვიდეოს ატვირთვა შეგიძლიათ (არჩეულია ${list.length}).`);
    }
    return list.map(file => validateVideoFile(file));
  }

  function validatePostMedia({ photos = [], video = null, videos = [] } = {}) {
    const validatedImages = validateImageFiles(photos);
    const rawVideos = Array.isArray(videos) && videos.length
      ? videos.filter(Boolean)
      : (video ? [video] : []);
    const validatedVideos = validateVideoFiles(rawVideos);
    if (validatedImages.length === 0 && validatedVideos.length === 0) {
      throw new Error("ატვირთეთ მინიმუმ 1 ფოტო ან 1 ვიდეო.");
    }
    return {
      images: validatedImages,
      video: validatedVideos[0] || null,
      videos: validatedVideos
    };
  }

  function getPublicMediaUrl(objectPath) {
    const encoded = String(objectPath || "")
      .split("/")
      .filter(Boolean)
      .map(encodeURIComponent)
      .join("/");
    return `${SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/${encoded}`;
  }

  function createStorageObjectPath(kind, extension) {
    const unique = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const folder = kind === "video" ? "videos" : "images";
    return `posts/${folder}/${Date.now()}-${unique}.${extension}`;
  }

  function mapStorageUploadError(httpStatus, data, file, kind) {
    const statusCode = Number(data?.statusCode || httpStatus || 0);
    const rawMessage = String(data?.message || data?.error || "").trim();
    const combined = `${data?.error || ""} ${rawMessage}`;
    const fileName = String(file?.name || (kind === "video" ? "ვიდეო" : "ფოტო"));
    const sizeText = formatFileSize(file?.size || 0);
    const limitText = kind === "video" ? "50 MB" : "5 MB";

    if (statusCode === 413 || /payload too large|entity too large|exceeded the maximum|maximum allowed size|file size/i.test(combined)) {
      return kind === "video"
        ? `Supabase Storage-მა უარყო ვიდეო „${fileName}“ (${sizeText}) — ფაილი აღემატება დაშვებულ ლიმიტს (${limitText}).`
        : `Supabase Storage-მა უარყო ფოტო „${fileName}“ (${sizeText}) — ფაილი აღემატება დაშვებულ ლიმიტს (${limitText}).`;
    }
    if (statusCode === 415 || /mime type|unsupported media|invalid content|not supported/i.test(combined)) {
      return kind === "video"
        ? `Supabase Storage-მა არ მიიღო ვიდეოს ფორმატი („${fileName}“). დაშვებულია მხოლოდ MP4, WebM და MOV.`
        : `Supabase Storage-მა არ მიიღო ფოტოს ფორმატი („${fileName}“). დაშვებულია მხოლოდ JPEG, PNG და WebP.`;
    }
    if (statusCode === 401 || statusCode === 403 || /row-level security|policy|unauthorized|forbidden|permission denied|not allowed/i.test(combined)) {
      return `ფაილის ატვირთვა დაბლოკილია Supabase Storage-ის უსაფრთხოების პოლიტიკით (RLS). შეამოწმეთ „${MEDIA_BUCKET}“ ბაკეტის პოლიტიკები.`;
    }
    if (statusCode === 404 || /bucket not found|no such bucket/i.test(combined)) {
      return `Supabase Storage ბაკეტი „${MEDIA_BUCKET}“ ვერ მოიძებნა.`;
    }
    return rawMessage
      ? `ფაილის ატვირთვა ვერ მოხერხდა („${fileName}“): ${rawMessage}`
      : `ფაილის ატვირთვა ვერ მოხერხდა („${fileName}“). სცადეთ ხელახლა.`;
  }

  document.addEventListener("error", event => {
    const target = event.target;
    if (target instanceof HTMLVideoElement) {
      if (!target.matches(".post-image, .admin-card-media, .post-detail-video")) return;
      if (target.classList.contains("post-detail-video")) {
        const gallery = target.closest(".post-detail-gallery");
        target.remove();
        if (gallery && !gallery.querySelector("img, video")) {
          gallery.hidden = true;
        }
        return;
      }
      const card = target.closest(".post-card, .mini-card, .listing-card, .admin-card");
      const slide = target.closest(".feed-media-slide");
      target.remove();
      if (slide && !slide.querySelector("img, video")) {
        slide.remove();
      }
      if (card && !card.querySelector("img.post-image, video.post-image")) {
        card.classList.remove("has-image");
      }
      return;
    }

    const img = target;
    if (!(img instanceof HTMLImageElement)) return;
    if (!img.matches(".post-image, .admin-card-media, .post-detail-image, .profile-post-card img")) return;

    if (img.closest(".profile-post-card")) {
      const placeholder = document.createElement("div");
      placeholder.className = "profile-post-placeholder";
      placeholder.setAttribute("aria-hidden", "true");
      placeholder.textContent = "BMA";
      img.replaceWith(placeholder);
      return;
    }

    if (img.classList.contains("post-detail-image")) {
      const gallery = img.closest(".post-detail-gallery");
      img.remove();
      if (gallery && !gallery.querySelector("img, video")) {
        gallery.hidden = true;
      }
      return;
    }

    const card = img.closest(".post-card, .mini-card, .listing-card, .admin-card");
    const slide = img.closest(".feed-media-slide");
    img.remove();
    if (slide && !slide.querySelector("img, video")) {
      slide.remove();
    }
    if (card && !card.querySelector("img.post-image, video.post-image")) {
      card.classList.remove("has-image");
    }
  }, true);

  try {
    localStorage.removeItem(LEGACY_MODERATOR_CONFIG_KEY);
  } catch {
    // Ignore storage cleanup errors.
  }

  function readModeratorSession() {
    try {
      const raw = sessionStorage.getItem(MODERATOR_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.authType !== "supabase" || !parsed.accessToken) {
        sessionStorage.removeItem(MODERATOR_SESSION_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function writeModeratorSession(authData, fallbackEmail = "") {
    const expiresInSeconds = Number(authData?.expires_in || 3600);
    const session = {
      authType: "supabase",
      accessToken: String(authData.access_token),
      refreshToken: String(authData.refresh_token || ""),
      email: String(authData?.user?.email || fallbackEmail || ""),
      userId: String(authData?.user?.id || ""),
      expiresAt: Date.now() + expiresInSeconds * 1000
    };
    sessionStorage.setItem(MODERATOR_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function clearModeratorSession() {
    try {
      sessionStorage.removeItem(MODERATOR_SESSION_KEY);
      localStorage.removeItem(LEGACY_MODERATOR_CONFIG_KEY);
    } catch {
      // Ignore storage errors.
    }
  }

  async function refreshModeratorSession(refreshToken) {
    if (!refreshToken) {
      clearModeratorSession();
      return null;
    }
    if (activeRefreshPromise) {
      return activeRefreshPromise;
    }
    activeRefreshPromise = (async () => {
      try {
        const authData = await supabaseAuthRequest("token?grant_type=refresh_token", {
          refresh_token: refreshToken
        });
        if (!authData?.access_token) {
          clearModeratorSession();
          return null;
        }
        return writeModeratorSession(authData);
      } catch {
        clearModeratorSession();
        return null;
      } finally {
        activeRefreshPromise = null;
      }
    })();
    return activeRefreshPromise;
  }

  async function resolveAccessToken() {
    const session = readModeratorSession();
    if (!session) return "";

    if (session.expiresAt > Date.now() + 30000) {
      return String(session.accessToken);
    }

    if (session.refreshToken) {
      const refreshed = await refreshModeratorSession(session.refreshToken);
      return refreshed?.accessToken || "";
    }

    clearModeratorSession();
    return "";
  }

  async function resolveUserAccessToken() {
    if (window.BMAAuth?.getAccessToken) {
      try {
        return await window.BMAAuth.getAccessToken();
      } catch {
        return "";
      }
    }
    return "";
  }

  async function resolveAuthenticatedUser() {
    const accessToken = await resolveUserAccessToken();
    if (!accessToken) return null;
    try {
      const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${accessToken}`
        }
      });
      if (!response.ok) return null;
      const user = await response.json().catch(() => null);
      if (!user?.id) return null;
      return {
        id: String(user.id),
        email: String(user.email || ""),
        user_metadata: user.user_metadata || {},
        accessToken
      };
    } catch {
      const cached = window.BMAAuth?.currentUser?.();
      if (!cached?.id) return null;
      return {
        id: String(cached.id),
        email: String(cached.email || ""),
        user_metadata: {},
        accessToken
      };
    }
  }

  async function supabaseRest(path, options = {}) {
    const accessToken = options.accessToken || (options.skipAuth ? "" : await resolveAccessToken());
    const headers = {
      apikey: SUPABASE_KEY,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.prefer ? { Prefer: options.prefer } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {})
    };

    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined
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
      const errorMessage = (data && (data.message || data.error_description || data.error)) ||
        `Supabase request failed (${response.status})`;
      const error = new Error(errorMessage);
      error.status = response.status;
      error.code = data?.code || "";
      error.details = data?.details || "";
      throw error;
    }

    return data;
  }

  function mapSupabaseAuthError(data) {
    const raw = String(data?.error_description || data?.msg || data?.message || "").trim();
    if (/invalid login credentials/i.test(raw)) {
      return "ელფოსტა ან პაროლი არასწორია.";
    }
    if (/email not confirmed/i.test(raw)) {
      return "ელფოსტა დადასტურებული არ არის.";
    }
    return raw || "ავტორიზაცია ვერ მოხერხდა.";
  }

  async function supabaseAuthRequest(path, body, accessToken = "") {
    const headers = {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json"
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body)
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(mapSupabaseAuthError(data));
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function formatPostDate(isoValue) {
    if (!isoValue) return "დღეს";
    const parsed = new Date(isoValue);
    if (Number.isNaN(parsed.getTime())) return "დღეს";
    const now = new Date();
    if (parsed.toDateString() === now.toDateString()) return "დღეს";
    return parsed.toLocaleDateString("ka-GE");
  }

  function parseArrayField(value) {
    if (Array.isArray(value)) return value;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed.startsWith("[")) {
        try {
          const parsed = JSON.parse(trimmed);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
    }
    return [];
  }

  function isFallbackAuthorName(value) {
    const clean = String(value || "").trim();
    return !clean || clean === "მომხმარებელი";
  }

  function getPostMediaItems(post) {
    if (!post || typeof post !== "object") return [];
    const items = [];
    const seen = new Set();
    const push = (type, url) => {
      const cleanUrl = String(url || "").trim();
      if (!cleanUrl || seen.has(cleanUrl)) return;
      if (type === "video" ? !isSafeMediaUrl(cleanUrl) : !isSafeImageSrc(cleanUrl)) return;
      seen.add(cleanUrl);
      items.push({ type, url: cleanUrl });
    };

    const rawMedia = parseArrayField(post.media);
    rawMedia.forEach(item => {
      if (!item) return;
      if (typeof item === "string") {
        const isVideo = /\.(mp4|m4v|webm|mov)(\?|#|$)/i.test(item);
        push(isVideo ? "video" : "image", item);
        return;
      }
      if (typeof item !== "object") return;
      const kind = String(item.type || "").toLowerCase() === "video" ? "video" : "image";
      push(kind, item.url || item.src);
    });

    parseArrayField(post.photos).forEach(url => push("image", url));
    if (post.image_url) push("image", post.image_url);
    if (post.photo) push("image", post.photo);

    parseArrayField(post.video_urls).forEach(url => push("video", url));
    parseArrayField(post.videoUrls).forEach(url => push("video", url));
    if (post.video_url) push("video", post.video_url);
    if (post.videoUrl) push("video", post.videoUrl);
    if (post.video_id) push("video", post.video_id);
    if (post.videoId) push("video", post.videoId);

    return items;
  }

  function normalizePost(row) {
    if (!row || typeof row !== "object") return null;
    if (row.id != null && HIDDEN_TEST_POST_IDS.has(String(row.id))) return null;
    const category = String(row.category || "").trim();
    const media = getPostMediaItems(row);
    const allPhotos = media.filter(item => item.type === "image").map(item => item.url);
    const allVideos = media.filter(item => item.type === "video").map(item => item.url);
    const rawImage = isSafeImageSrc(row.image_url)
      ? row.image_url.trim()
      : (isSafeImageSrc(row.photo) ? row.photo.trim() : "");
    const rawVideo = String(row.video_url || row.video_id || row.videoId || "").trim();
    const resolvedPrimaryPhoto = allPhotos[0] || rawImage || "";
    const resolvedPrimaryVideo = allVideos[0] || (isSafeMediaUrl(rawVideo) ? rawVideo : "");
    const createdAt = row.created_at || row.createdAt || new Date().toISOString();
    const resolvedAuthorId = String(row.author_id || "").trim()
      || String(row.user_id || "").trim()
      || String(row.authorId || "").trim();
    const resolvedAuthorName = String(row.author_name || row.authorName || "").trim();

    const rawDescription = String(row.description || "");
    const closedFlag = row.is_closed === true
      || row.isClosed === true
      || Boolean(row.closed_at && String(row.closed_at).trim())
      || Boolean(row.closedAt && String(row.closedAt).trim())
      || hasClosedMarker(rawDescription);
    const coords = normalizeCoords(row.lat ?? row.latitude, row.lng ?? row.longitude);
    const formattedAddress = String(row.formatted_address || row.formattedAddress || "").trim();
    const cleanDescription = stripClosedMarker(rawDescription);

    return {
      id: row.id,
      category,
      listingStatus: String(row.post_status || row.listing_status || row.listingStatus || row.sub_status || row.type || ""),
      status: String(row.status || STATUS.PENDING),
      title: String(row.title || ""),
      location: String(row.location || formattedAddress || ""),
      formattedAddress: formattedAddress || String(row.location || ""),
      lat: coords ? coords.lat : null,
      lng: coords ? coords.lng : null,
      isClosed: closedFlag,
      closedAt: String(row.closed_at || row.closedAt || "").trim(),
      description: cleanDescription,
      rawDescription,
      phone: String(row.phone || row.contact_phone || "").trim(),
      photo: resolvedPrimaryPhoto,
      photos: allPhotos,
      videoId: isSafeMediaUrl(resolvedPrimaryVideo) ? resolvedPrimaryVideo : rawVideo,
      videoUrl: resolvedPrimaryVideo,
      videoUrls: allVideos,
      media,
      date: row.date ? String(row.date) : formatPostDate(createdAt),
      createdAt,
      authorId: resolvedAuthorId,
      userId: String(row.user_id || "").trim(),
      authorName: resolvedAuthorName || "მომხმარებელი",
      authorAvatar: String(row.author_avatar || row.authorAvatar || "").trim(),
      authorLocation: String(row.author_location || row.authorLocation || "").trim(),
      badge: String(row.badge || (category === "books" ? "blue" : category === "help" ? "orange" : ""))
    };
  }

  async function hydratePostsWithProfiles(posts) {
    const list = Array.isArray(posts) ? posts : [];
    if (!list.length || !window.BMAAuth?.fetchProfilesByIds) return list;
    const authorIds = Array.from(new Set(list.map(post => String(post.authorId || "").trim()).filter(Boolean)));
    if (!authorIds.length) return list;
    try {
      const profileMap = await window.BMAAuth.fetchProfilesByIds(authorIds);
      return list.map(post => {
        const key = String(post.authorId || "").trim();
        const profile = key ? (profileMap?.get?.(key) || window.BMAAuth.findUser?.(key)) : null;
        if (!profile) return post;
        const profileName = String(profile.name || "").trim();
        const existingName = String(post.authorName || "").trim();
        const authorName = !isFallbackAuthorName(profileName)
          ? profileName
          : (!isFallbackAuthorName(existingName) ? existingName : (profileName || existingName || "მომხმარებელი"));
        const profileAvatar = String(profile.profilePicture || profile.avatar || "").trim();
        return {
          ...post,
          authorId: profile.id || key,
          authorName,
          authorAvatar: profileAvatar || post.authorAvatar || "",
          authorLocation: String(profile.location || post.authorLocation || "").trim()
        };
      });
    } catch {
      return list;
    }
  }

  function getListingLabel(post) {
    if (!post) return "";
    if (post.listingStatus) return String(post.listingStatus);
    const raw = String(post.status || "");
    if (raw === STATUS.PENDING || raw === STATUS.APPROVED || raw === STATUS.REJECTED) {
      return "";
    }
    return raw;
  }

  async function fetchPosts({ status = STATUS.APPROVED, category = "all", authorId = "", authorColumn = "author_id", accessToken = "" } = {}) {
    const buildParams = (useCreatedAt, activeAuthorCol) => {
      const params = new URLSearchParams();
      params.set("select", "*");
      if (status && status !== "all") {
        params.set("status", `eq.${status}`);
      }
      if (category && category !== "all") {
        params.set("category", `eq.${category}`);
      }
      if (authorId && activeAuthorCol) {
        params.set(activeAuthorCol, `eq.${authorId}`);
      }
      params.set("order", useCreatedAt ? "created_at.desc" : "id.desc");
      return params.toString();
    };

    const effectiveToken = accessToken || (status === STATUS.APPROVED ? "" : await resolveAccessToken());
    let rows;
    try {
      rows = await supabaseRest(`posts?${buildParams(supportsCreatedAtOrder, authorColumn)}`, {
        ...(effectiveToken ? { accessToken: effectiveToken } : {})
      });
    } catch (error) {
      if (supportsCreatedAtOrder && error.status === 400 && /created_at/i.test(error.message)) {
        supportsCreatedAtOrder = false;
        rows = await supabaseRest(`posts?${buildParams(false, authorColumn)}`, {
          ...(effectiveToken ? { accessToken: effectiveToken } : {})
        });
      } else {
        throw error;
      }
    }

    const normalized = Array.isArray(rows) ? rows.map(normalizePost).filter(Boolean) : [];
    return hydratePostsWithProfiles(normalized);
  }

  async function getApprovedPosts(category = "all") {
    return fetchPosts({ status: STATUS.APPROVED, category });
  }

  async function getPostsByStatus(status) {
    return fetchPosts({ status });
  }

  async function getPendingPosts() {
    return fetchPosts({ status: STATUS.PENDING });
  }

  async function getUserPosts(userId, includeUnapproved = false) {
    if (!userId) return [];
    const accessToken = includeUnapproved ? await resolveUserAccessToken() : "";
    try {
      return await fetchPosts({
        status: includeUnapproved ? "all" : STATUS.APPROVED,
        authorId: String(userId),
        authorColumn: "author_id",
        accessToken
      });
    } catch (error) {
      if (error?.status === 400 && /author_id/i.test(String(error.message || ""))) {
        try {
          return await fetchPosts({
            status: includeUnapproved ? "all" : STATUS.APPROVED,
            authorId: String(userId),
            authorColumn: "user_id",
            accessToken
          });
        } catch (fallbackError) {
          if (fallbackError?.status === 400 && /user_id/i.test(String(fallbackError.message || ""))) {
            return [];
          }
          throw fallbackError;
        }
      }
      throw error;
    }
  }

  async function getPostById(postId) {
    if (!postId) return null;
    const params = new URLSearchParams({
      select: "*",
      id: `eq.${String(postId)}`,
      limit: "1"
    });
    const userToken = await resolveUserAccessToken();
    const modToken = await resolveAccessToken();
    const rows = await supabaseRest(`posts?${params.toString()}`, {
      ...((modToken || userToken) ? { accessToken: modToken || userToken } : {})
    });
    if (!Array.isArray(rows) || !rows.length) return null;
    const [hydrated] = await hydratePostsWithProfiles([normalizePost(rows[0])]);
    return hydrated || null;
  }

  function safeDecodePathSegment(segment) {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  }

  function extractStoragePathFromValue(value) {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!trimmed || trimmed === "null" || trimmed === "undefined" || trimmed.startsWith("data:")) {
      return "";
    }

    let rawPath = "";
    try {
      const parsed = new URL(trimmed, SUPABASE_URL);
      rawPath = parsed.pathname || "";
    } catch {
      rawPath = trimmed.split(/[?#]/)[0] || "";
    }

    const marker = `/${MEDIA_BUCKET}/`;
    const markerIndex = rawPath.indexOf(marker);
    let extracted = "";
    if (markerIndex >= 0) {
      extracted = rawPath.slice(markerIndex + marker.length);
    } else if (rawPath.startsWith(`${MEDIA_BUCKET}/`)) {
      extracted = rawPath.slice(MEDIA_BUCKET.length + 1);
    } else {
      return "";
    }

    const normalized = extracted
      .split("/")
      .map(part => safeDecodePathSegment(part.trim()))
      .filter(Boolean)
      .join("/");
    return normalized;
  }

  function extractMediaObjectPaths(post) {
    if (!post || typeof post !== "object") return [];
    const candidates = [
      post.photo,
      post.image_url,
      post.videoUrl,
      post.video_url,
      post.videoId,
      post.video_id,
      ...(Array.isArray(post.photos) ? post.photos : []),
      ...(Array.isArray(post.videoUrls) ? post.videoUrls : []),
      ...(Array.isArray(post.video_urls) ? post.video_urls : []),
      ...(Array.isArray(post.media) ? post.media.map(item => item?.url || item?.src) : [])
    ];
    const paths = new Set();
    for (const value of candidates) {
      const objectPath = extractStoragePathFromValue(value);
      if (objectPath) paths.add(objectPath);
    }
    return Array.from(paths);
  }

  function isNotFoundStorageError(httpStatus, data) {
    const statusCode = Number(data?.statusCode || httpStatus || 0);
    const combined = `${data?.error || ""} ${data?.message || ""}`;
    return statusCode === 404 || httpStatus === 404 || /not[_\s-]?found|no such (key|object)/i.test(combined);
  }

  function mapStorageDeleteError(httpStatus, data, objectPath) {
    const statusCode = Number(data?.statusCode || httpStatus || 0);
    const rawMessage = String(data?.message || data?.error || "").trim();
    const combined = `${data?.error || ""} ${rawMessage}`;
    const label = String(objectPath || MEDIA_BUCKET);

    if (statusCode === 401 || statusCode === 403 || /row-level security|policy|unauthorized|forbidden|permission denied|not allowed/i.test(combined)) {
      return `მედია ფაილის წაშლა დაბლოკილია Supabase Storage-ის უსაფრთხოების პოლიტიკით (RLS). შეამოწმეთ „${MEDIA_BUCKET}“ ბაკეტის DELETE პოლიტიკები.`;
    }
    if (/bucket not found|no such bucket/i.test(combined)) {
      return `Supabase Storage ბაკეტი „${MEDIA_BUCKET}“ ვერ მოიძებნა.`;
    }
    return rawMessage
      ? `მედია ფაილის წაშლა ვერ მოხერხდა („${label}“): ${rawMessage}`
      : `მედია ფაილის წაშლა ვერ მოხერხდა („${label}“).`;
  }

  async function deleteMediaObjects(paths, options = {}) {
    const list = Array.from(new Set(Array.from(paths || []).filter(Boolean)));
    if (!list.length) return { deleted: [], skippedNotFound: [] };
    const strict = Boolean(options.strict);
    const accessToken = options.accessToken || await resolveAccessToken();
    const headers = {
      apikey: SUPABASE_KEY,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    };

    const deleted = [];
    const skippedNotFound = [];

    for (const objectPath of list) {
      const encoded = String(objectPath)
        .split("/")
        .filter(Boolean)
        .map(encodeURIComponent)
        .join("/");

      let response;
      try {
        response = await fetch(`${SUPABASE_URL}/storage/v1/object/${MEDIA_BUCKET}/${encoded}`, {
          method: "DELETE",
          headers
        });
      } catch {
        if (strict) {
          throw new Error("სერვერთან დაკავშირება ვერ მოხერხდა მედია ფაილის წაშლისას. შეამოწმეთ ინტერნეტი და სცადეთ ხელახლა.");
        }
        continue;
      }

      const text = await response.text();
      let data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { message: text };
        }
      }

      if (response.ok) {
        deleted.push(objectPath);
        continue;
      }

      if (isNotFoundStorageError(response.status, data)) {
        skippedNotFound.push(objectPath);
        continue;
      }

      if (strict) {
        const error = new Error(mapStorageDeleteError(response.status, data, objectPath));
        error.status = Number(data?.statusCode || response.status);
        throw error;
      }
    }

    return { deleted, skippedNotFound };
  }

  async function uploadSingleValidatedMedia(item, kind) {
    const objectPath = createStorageObjectPath(kind, item.extension);
    const encoded = objectPath
      .split("/")
      .map(encodeURIComponent)
      .join("/");
    const userToken = await resolveUserAccessToken();
    const accessToken = userToken || await resolveAccessToken();
    const headers = {
      apikey: SUPABASE_KEY,
      "Content-Type": item.mimeType,
      "x-upsert": "false",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    };

    let response;
    try {
      response = await fetch(`${SUPABASE_URL}/storage/v1/object/${MEDIA_BUCKET}/${encoded}`, {
        method: "POST",
        headers,
        body: item.file
      });
    } catch {
      throw new Error("სერვერთან დაკავშირება ვერ მოხერხდა ფაილის ატვირთვისას. შეამოწმეთ ინტერნეტი და სცადეთ ხელახლა.");
    }

    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }

    if (!response.ok) {
      const error = new Error(mapStorageUploadError(response.status, data, item.file, kind));
      error.status = Number(data?.statusCode || response.status);
      throw error;
    }

    return {
      bucket: MEDIA_BUCKET,
      path: objectPath,
      publicUrl: getPublicMediaUrl(objectPath),
      mimeType: item.mimeType,
      size: item.file.size
    };
  }

  async function uploadMediaFile(file, kind = "image") {
    const validated = kind === "video"
      ? validateVideoFile(file)
      : validateImageFiles([file])[0];
    if (!validated) {
      throw new Error(kind === "video" ? "აირჩიეთ ვიდეო ფაილი." : "აირჩიეთ ფოტო დასამატებლად.");
    }
    return uploadSingleValidatedMedia(validated, kind);
  }

  async function uploadPostMedia({ photos = [], video = null, videos = [] } = {}) {
    const validated = validatePostMedia({ photos, video, videos });
    const uploadedPaths = [];
    const uploadedPhotoUrls = [];
    const uploadedVideoUrls = [];
    const media = [];

    try {
      for (const item of validated.images) {
        const result = await uploadSingleValidatedMedia(item, "image");
        if (!result?.path || !isSafeMediaUrl(result.publicUrl)) {
          throw new Error(`ფოტოს ატვირთვის შემდეგ სწორი ბმული ვერ მივიღეთ („${item.file?.name || "ფოტო"}“).`);
        }
        uploadedPaths.push(result.path);
        uploadedPhotoUrls.push(result.publicUrl);
        media.push({ type: "image", url: result.publicUrl });
      }
      for (const item of validated.videos) {
        const result = await uploadSingleValidatedMedia(item, "video");
        if (!result?.path || !isSafeMediaUrl(result.publicUrl)) {
          throw new Error(`ვიდეოს ატვირთვის შემდეგ სწორი ბმული ვერ მივიღეთ („${item.file?.name || "ვიდეო"}“).`);
        }
        uploadedPaths.push(result.path);
        uploadedVideoUrls.push(result.publicUrl);
        media.push({ type: "video", url: result.publicUrl });
      }
      if (uploadedPhotoUrls.length !== validated.images.length) {
        throw new Error("ყველა არჩეული ფოტოს ატვირთვა ვერ მოხერხდა. სცადეთ ხელახლა.");
      }
      if (uploadedVideoUrls.length !== validated.videos.length) {
        throw new Error("ყველა არჩეული ვიდეოს ატვირთვა ვერ მოხერხდა. სცადეთ ხელახლა.");
      }
      if (!media.length) {
        throw new Error("ატვირთული მედია ფაილები ცარიელია. ატვირთეთ მინიმუმ 1 ფოტო ან 1 ვიდეო.");
      }
      return {
        photo: uploadedPhotoUrls[0] || "",
        photos: uploadedPhotoUrls,
        videoUrl: uploadedVideoUrls[0] || "",
        videoUrls: uploadedVideoUrls,
        media,
        uploadedPaths
      };
    } catch (error) {
      if (uploadedPaths.length) {
        await deleteMediaObjects(uploadedPaths);
      }
      throw error;
    }
  }

  async function insertWithSchemaTolerance(initialPayload, accessToken = "") {
    const payload = { ...initialPayload };
    for (const col of rejectedOptionalColumns) {
      delete payload[col];
    }
    const protectedFields = new Set([
      "title",
      "category",
      "location",
      "description",
      "status",
      "post_status",
      "author_id",
      "user_id"
    ]);

    for (let attempt = 0; attempt < 16; attempt++) {
      try {
        await supabaseRest("posts", {
          method: "POST",
          prefer: "return=minimal",
          ...(accessToken ? { accessToken } : {}),
          body: payload
        });
        return null;
      } catch (error) {
        const message = String(error.message || "");
        const missingMatch = message.match(/Could not find the '([^']+)' column/i)
          || message.match(/column "([^"]+)" of relation "posts" does not exist/i)
          || message.match(/column posts\.([a-zA-Z0-9_]+) does not exist/i);
        const missingCol = missingMatch?.[1];
        if (error.status === 400 && missingCol && !protectedFields.has(missingCol) && missingCol in payload) {
          console.warn(`Supabase posts table is missing optional column "${missingCol}"; skipping on insert.`);
          rejectedOptionalColumns.add(missingCol);
          delete payload[missingCol];
          continue;
        }
        throw error;
      }
    }
    throw new Error("განცხადების შენახვა ვერ მოხერხდა.");
  }

  async function submitPost(postInput) {
    const authUser = await resolveAuthenticatedUser();
    if (!authUser?.id || !authUser.accessToken) {
      throw new Error("განცხადების დასამატებლად გთხოვთ შეხვიდეთ ანგარიშში.");
    }

    const category = String(postInput?.category || "").trim();
    const listingStatus = String(postInput?.listingStatus || postInput?.postStatus || postInput?.status || "").trim();
    const title = String(postInput?.title || "").trim();
    const location = String(postInput?.location || "").trim();
    const description = String(postInput?.description || "").trim();
    const phone = String(postInput?.phone || "").trim();

    if (!category || !listingStatus || !title || !location || !description) {
      throw new Error("შეავსეთ სავალდებულო ველები");
    }
    const phoneDigits = phone.replace(/\D/g, "");
    const localDigits = phoneDigits.startsWith("995") && phoneDigits.length > 9
      ? phoneDigits.slice(3)
      : phoneDigits;
    if (localDigits.length < 9) {
      throw new Error("ტელეფონის ნომერი უნდა შეიცავდეს მინიმუმ 9 ციფრს (+995-ის გარეშე).");
    }
    const normalizedPhone = `+995${localDigits}`;

    const orderedMedia = getPostMediaItems({
      media: postInput?.media,
      photos: postInput?.photos,
      photo: postInput?.photo,
      videoUrls: postInput?.videoUrls,
      videoUrl: postInput?.videoUrl,
      videoId: postInput?.videoId
    }).filter(item => isSafeMediaUrl(item.url));

    const photos = orderedMedia.filter(item => item.type === "image").map(item => item.url);
    const videoUrls = orderedMedia.filter(item => item.type === "video").map(item => item.url);
    if (!orderedMedia.length) {
      throw new Error("ატვირთული მედია ფაილები ცარიელია. ატვირთეთ მინიმუმ 1 ფოტო ან 1 ვიდეო.");
    }
    const primaryPhoto = photos[0] || "";
    const primaryVideo = videoUrls[0] || "";

    // Always bind author identity from the verified Supabase Auth session, never from caller input.
    let authorProfile = null;
    if (window.BMAAuth?.fetchProfile) {
      try {
        authorProfile = await window.BMAAuth.fetchProfile(authUser.id, {
          force: true,
          accessToken: authUser.accessToken
        });
      } catch {
        authorProfile = null;
      }
    }
    if (!authorProfile) {
      authorProfile = window.BMAAuth?.findUser?.(authUser.id) || null;
    }

    const profileName = String(authorProfile?.name || "").trim();
    const metaName = String(authUser.user_metadata?.name || authUser.user_metadata?.full_name || "").trim();
    const emailPrefix = authUser.email ? String(authUser.email).split("@")[0].trim() : "";
    const authorName = !isFallbackAuthorName(profileName)
      ? profileName
      : (!isFallbackAuthorName(metaName) ? metaName : (profileName || emailPrefix || "მომხმარებელი"));
    const authorAvatar = String(
      authorProfile?.profilePicture || authorProfile?.avatar || authUser.user_metadata?.avatar || authUser.user_metadata?.avatar_url || ""
    ).trim();

    const coords = normalizeCoords(postInput?.lat, postInput?.lng);
    const formattedAddress = String(postInput?.formattedAddress || postInput?.formatted_address || location).trim();

    const payload = {
      title,
      category,
      post_status: listingStatus,
      status: STATUS.PENDING,
      location,
      formatted_address: formattedAddress,
      ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
      is_closed: false,
      description,
      phone: normalizedPhone,
      ...(primaryPhoto ? { image_url: primaryPhoto } : {}),
      ...(photos.length ? { photos } : {}),
      ...(primaryVideo ? { video_id: primaryVideo } : {}),
      ...(videoUrls.length ? { video_urls: videoUrls } : {}),
      media: orderedMedia,
      badge: postInput.badge || (category === "books" ? "blue" : category === "help" ? "orange" : ""),
      author_id: authUser.id,
      user_id: authUser.id,
      author_name: authorName,
      ...(authorAvatar && isSafeMediaUrl(authorAvatar) ? { author_avatar: authorAvatar } : {})
    };

    const inserted = await insertWithSchemaTolerance(payload, authUser.accessToken);
    const normalized = normalizePost(inserted || payload);
    document.dispatchEvent(new CustomEvent("bma:postcreated", { detail: { post: normalized } }));
    return normalized;
  }

  async function patchWithSchemaTolerance(postId, initialPayload, accessToken = "") {
    const payload = { ...initialPayload };
    for (const col of rejectedOptionalColumns) {
      delete payload[col];
    }
    const protectedFields = new Set(["title", "description", "location", "post_status"]);
    let removedCols = [];

    for (let attempt = 0; attempt < 16; attempt++) {
      if (!Object.keys(payload).length) {
        return { skipped: true, removedCols };
      }
      try {
        await supabaseRest(`posts?id=eq.${encodeURIComponent(String(postId))}`, {
          method: "PATCH",
          prefer: "return=minimal",
          ...(accessToken ? { accessToken } : {}),
          body: payload
        });
        return { skipped: false, removedCols, applied: payload };
      } catch (error) {
        const message = String(error.message || "");
        const missingMatch = message.match(/Could not find the '([^']+)' column/i)
          || message.match(/column "([^"]+)" of relation "posts" does not exist/i)
          || message.match(/column posts\.([a-zA-Z0-9_]+) does not exist/i);
        const missingCol = missingMatch?.[1];
        if (error.status === 400 && missingCol && !protectedFields.has(missingCol) && missingCol in payload) {
          console.warn(`Supabase posts table is missing optional column "${missingCol}"; skipping on update.`);
          rejectedOptionalColumns.add(missingCol);
          removedCols.push(missingCol);
          delete payload[missingCol];
          continue;
        }
        throw error;
      }
    }
    throw new Error("განცხადების განახლება ვერ მოხერხდა.");
  }

  async function resolveUpdateAccessToken(requireModerator = false) {
    if (requireModerator) {
      const access = await assertModeratorAccess();
      return access.accessToken;
    }
    const userToken = await resolveUserAccessToken();
    const modToken = await resolveAccessToken();
    const token = userToken || modToken;
    if (!token) {
      throw new Error("განცხადების შესაცვლელად გთხოვთ შეხვიდეთ ანგარიშში.");
    }
    return token;
  }

  async function updatePost(postId, updates = {}, options = {}) {
    const id = String(postId || "").trim();
    if (!id) throw new Error("განცხადების ამოცნობა ვერ მოხერხდა.");
    const accessToken = options.accessToken || await resolveUpdateAccessToken(Boolean(options.requireModerator));

    const payload = {};
    if (updates.title !== undefined) {
      const title = String(updates.title || "").trim();
      if (!title) throw new Error("შეავსეთ სათაური.");
      payload.title = title;
    }
    if (updates.category !== undefined) {
      payload.category = String(updates.category || "").trim();
    }
    if (updates.listingStatus !== undefined || updates.postStatus !== undefined) {
      payload.post_status = String(updates.listingStatus ?? updates.postStatus ?? "").trim();
    }
    if (updates.description !== undefined) {
      const cleanDesc = stripClosedMarker(updates.description);
      if (!cleanDesc) throw new Error("შეავსეთ აღწერა.");
      const keepClosedMarker = options.preserveClosedMarker && hasClosedMarker(options.rawDescription);
      payload.description = keepClosedMarker ? `${cleanDesc}\n[BMA_CLOSED]` : cleanDesc;
    }
    if (updates.location !== undefined) {
      const location = String(updates.location || "").trim();
      if (!location) throw new Error("შეავსეთ მდებარეობა.");
      payload.location = location;
    }
    if (updates.formattedAddress !== undefined || updates.formatted_address !== undefined) {
      payload.formatted_address = String(updates.formattedAddress ?? updates.formatted_address ?? "").trim();
    }
    if ("lat" in updates || "lng" in updates) {
      const coords = normalizeCoords(updates.lat, updates.lng);
      payload.lat = coords ? coords.lat : null;
      payload.lng = coords ? coords.lng : null;
    }
    if (updates.phone !== undefined) {
      const rawPhone = String(updates.phone || "").trim();
      const phoneDigits = rawPhone.replace(/\D/g, "");
      const localDigits = phoneDigits.startsWith("995") && phoneDigits.length > 9
        ? phoneDigits.slice(3)
        : phoneDigits;
      if (localDigits.length < 9) {
        throw new Error("ტელეფონის ნომერი უნდა შეიცავდეს მინიმუმ 9 ციფრს (+995-ის გარეშე).");
      }
      payload.phone = `+995${localDigits}`;
    }
    if (typeof updates.isClosed === "boolean") {
      payload.is_closed = updates.isClosed;
      payload.closed_at = updates.isClosed ? new Date().toISOString() : null;
    }

    try {
      await patchWithSchemaTolerance(id, payload, accessToken);
    } catch (error) {
      const status = Number(error?.status || 0);
      const message = String(error?.message || "");
      if (status === 401 || status === 403 || /row-level security|policy|unauthorized|forbidden|permission denied/i.test(message)) {
        throw new Error("განცხადების განახლება დაბლოკილია Supabase-ის უფლებების (RLS) პოლიტიკით. გაუშვით განახლებული schema.sql.");
      }
      throw error;
    }

    document.dispatchEvent(new CustomEvent("bma:postupdated", {
      detail: { postId: id, updates: payload }
    }));
    return { id, ...payload };
  }

  async function setPostClosed(postId, closed, options = {}) {
    const id = String(postId || "").trim();
    if (!id) throw new Error("განცხადების ამოცნობა ვერ მოხერხდა.");
    const isClosed = Boolean(closed);
    const accessToken = options.accessToken || await resolveUpdateAccessToken(Boolean(options.requireModerator));

    const closedAt = isClosed ? new Date().toISOString() : null;
    const primaryPayload = {
      is_closed: isClosed,
      closed_at: closedAt
    };

    try {
      const result = await patchWithSchemaTolerance(id, primaryPayload, accessToken);
      if (result.skipped || result.removedCols.includes("is_closed")) {
        // Fallback for live DBs before schema.sql migration runs: persist closed marker cleanly
        const current = options.post || await getPostById(id);
        const baseDesc = stripClosedMarker(current?.rawDescription || current?.description || "");
        const nextDesc = isClosed ? `${baseDesc}\n[BMA_CLOSED:${closedAt}]` : baseDesc;
        await patchWithSchemaTolerance(id, { description: nextDesc }, accessToken);
      }
    } catch (error) {
      const status = Number(error?.status || 0);
      const message = String(error?.message || "");
      if (status === 401 || status === 403 || /row-level security|policy|unauthorized|forbidden|permission denied/i.test(message)) {
        throw new Error("სტატუსის შეცვლა დაბლოკილია Supabase-ის უსაფრთხოების პოლიტიკით (RLS). გაუშვით განახლებული schema.sql.");
      }
      throw error;
    }

    document.dispatchEvent(new CustomEvent("bma:postupdated", {
      detail: { postId: id, isClosed, closedAt }
    }));
    document.dispatchEvent(new CustomEvent("bma:postmoderated", {
      detail: { postId: id, isClosed }
    }));
    return { id, isClosed, closedAt };
  }

  function hasDisallowedRole(user) {
    const role = String(user?.app_metadata?.role || user?.user_metadata?.role || "").trim().toLowerCase();
    return Boolean(role && role !== "moderator" && role !== "admin" && role !== "authenticated");
  }

  async function checkModeratorAccess() {
    const accessToken = await resolveAccessToken();
    if (!accessToken) {
      return { allowed: false, reason: "unauthenticated" };
    }

    const session = readModeratorSession();
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      clearModeratorSession();
      return { allowed: false, reason: "unauthenticated" };
    }

    const user = await response.json().catch(() => null);
    if (!user || hasDisallowedRole(user)) {
      clearModeratorSession();
      return { allowed: false, reason: "forbidden" };
    }

    const role = user?.app_metadata?.role || user?.user_metadata?.role || "moderator";
    return {
      allowed: true,
      accessToken,
      user: {
        id: user.id || session?.userId || "",
        email: user.email || session?.email || "",
        role
      }
    };
  }

  async function signInWithPassword({ email, password }) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const rawPassword = String(password || "");

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      throw new Error("შეიყვანეთ ელფოსტის სწორი ფორმატი.");
    }
    if (!rawPassword) {
      throw new Error("შეავსეთ სავალდებულო ველები");
    }

    const authData = await supabaseAuthRequest("token?grant_type=password", {
      email: normalizedEmail,
      password: rawPassword
    });

    if (!authData?.access_token) {
      throw new Error("ავტორიზაცია ვერ მოხერხდა.");
    }

    if (hasDisallowedRole(authData.user)) {
      throw new Error("ამ ანგარიშს მოდერატორის უფლება არ აქვს.");
    }

    const session = writeModeratorSession(authData, normalizedEmail);
    const role = authData?.user?.app_metadata?.role || authData?.user?.user_metadata?.role || "moderator";
    return {
      id: session.userId,
      email: session.email,
      role,
      accessToken: session.accessToken
    };
  }

  async function logoutModerator() {
    const session = readModeratorSession();
    if (session?.accessToken) {
      try {
        await supabaseAuthRequest("logout", {}, session.accessToken);
      } catch {
        // Ignore network errors during sign-out cleanup.
      }
    }
    clearModeratorSession();
  }

  async function assertModeratorAccess() {
    const access = await checkModeratorAccess();
    if (!access.allowed || !access.accessToken) {
      throw new Error("მოდერაციისთვის საჭიროა მოდერატორის ავტორიზაცია.");
    }
    return access;
  }

  async function approvePost(postId) {
    const access = await assertModeratorAccess();
    await supabaseRest(`posts?id=eq.${encodeURIComponent(String(postId))}`, {
      method: "PATCH",
      prefer: "return=minimal",
      accessToken: access.accessToken,
      body: { status: STATUS.APPROVED }
    });
    const updated = { id: postId, status: STATUS.APPROVED };
    document.dispatchEvent(new CustomEvent("bma:postmoderated", {
      detail: { postId: String(postId), status: STATUS.APPROVED }
    }));
    return updated;
  }

  function mapPostDeleteError(error, requireModerator = false) {
    const status = Number(error?.status || 0);
    const code = String(error?.code || "").trim();
    const message = String(error?.message || "");
    if (status === 401 || status === 403 || code === "42501" || /row-level security|policy|unauthorized|forbidden|permission denied|no rows deleted/i.test(message)) {
      return requireModerator
        ? "განცხადების წაშლა დაბლოკილია Supabase-ის უსაფრთხოების პოლიტიკით (RLS). შეამოწმეთ მოდერატორის უფლებები და DELETE პოლიტიკა."
        : "განცხადების წაშლა დაბლოკილია Supabase-ის უსაფრთხოების პოლიტიკით (RLS) ან ამ განცხადების წაშლის უფლება არ გაქვთ.";
    }
    if (code === "23503" || /foreign key constraint/i.test(message)) {
      return "განცხადების წაშლა ვერ მოხერხდა დაკავშირებული ჩანაწერების გამო. შეამოწმეთ ON DELETE CASCADE Supabase-ის ბაზაში.";
    }
    if (/failed to fetch|networkerror|load failed/i.test(message)) {
      return "ქსელის შეცდომა. შეამოწმეთ ინტერნეტი და სცადეთ ხელახლა.";
    }
    return message || "განცხადების წაშლა ვერ მოხერხდა.";
  }

  async function permanentlyDeletePost(postId, options = {}) {
    const id = String(postId || "").trim();
    if (!id) {
      throw new Error("განცხადების ამოცნობა ვერ მოხერხდა.");
    }

    const requireModerator = Boolean(options.requireModerator);
    let accessToken = options.accessToken || "";
    if (requireModerator) {
      const access = await assertModeratorAccess();
      accessToken = access.accessToken;
    } else if (!accessToken) {
      accessToken = (await resolveUserAccessToken()) || (await resolveAccessToken());
    }
    if (!accessToken) {
      throw new Error("განცხადების წასაშლელად შედით ანგარიშში.");
    }

    // 1. Fetch authoritative post row so all associated Storage paths and local video IDs are captured.
    let remotePost = null;
    try {
      const params = new URLSearchParams({
        select: "*",
        id: `eq.${id}`,
        limit: "1"
      });
      const rows = await supabaseRest(`posts?${params.toString()}`, { accessToken });
      remotePost = Array.isArray(rows) && rows.length ? normalizePost(rows[0]) : null;
    } catch (error) {
      if (Number(error?.status) === 401 || Number(error?.status) === 403) {
        throw new Error(mapPostDeleteError(error, requireModerator));
      }
      if (!options.post) {
        throw new Error(mapPostDeleteError(error, requireModerator));
      }
    }

    const objectPaths = new Set([
      ...extractMediaObjectPaths(options.post),
      ...extractMediaObjectPaths(remotePost)
    ]);

    // 2. Permanently delete the row from Supabase `posts` FIRST and verify at least one row was deleted.
    // This prevents orphaned/broken media if RLS denies the DELETE on `posts`.
    let deletedRows;
    try {
      deletedRows = await supabaseRest(`posts?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
        prefer: "return=representation",
        accessToken
      });
      if (!Array.isArray(deletedRows) || deletedRows.length === 0) {
        const deniedError = new Error("No rows deleted (RLS policy denied or record missing)");
        deniedError.status = 403;
        throw deniedError;
      }
    } catch (error) {
      console.error("[BMA Post Delete]", {
        postId: id,
        requireModerator,
        status: error?.status,
        code: error?.code,
        message: error?.message
      });
      throw new Error(mapPostDeleteError(error, requireModerator));
    }

    // 3. Only AFTER confirmed DB deletion, clean up linked Supabase Storage (`post-media`) attachments.
    if (objectPaths.size > 0) {
      try {
        await deleteMediaObjects(Array.from(objectPaths), {
          accessToken,
          strict: false
        });
      } catch (storageError) {
        console.warn("[BMA Post Media Cleanup]", storageError);
      }
    }

    // 4. Clean up any matching local IndexedDB entry in `bma-post-media` if present.
    const localVideoIds = new Set(
      [
        options.post?.videoId,
        options.post?.video_id,
        remotePost?.videoId
      ]
        .map(val => String(val || "").trim())
        .filter(val => val && !isSafeMediaUrl(val))
    );
    if (localVideoIds.size > 0 && window.BMAPostMedia?.deleteVideo) {
      for (const localVideoId of localVideoIds) {
        try {
          await window.BMAPostMedia.deleteVideo(localVideoId);
        } catch {
          // Ignore missing local IndexedDB entry.
        }
      }
    }

    document.dispatchEvent(new CustomEvent("bma:postdeleted", {
      detail: { postId: id }
    }));
    if (options.eventStatus) {
      document.dispatchEvent(new CustomEvent("bma:postmoderated", {
        detail: { postId: id, status: options.eventStatus }
      }));
    }

    return {
      id,
      deleted: true,
      deletedRowsCount: deletedRows.length,
      deletedMediaPaths: Array.from(objectPaths)
    };
  }

  async function rejectPost(postId, options = {}) {
    return permanentlyDeletePost(postId, {
      ...options,
      requireModerator: true,
      eventStatus: STATUS.REJECTED
    });
  }

  async function deletePost(postId, options = {}) {
    return permanentlyDeletePost(postId, options);
  }

  window.BMASupabaseConfig = Object.freeze({
    url: SUPABASE_URL,
    publishableKey: SUPABASE_KEY
  });

  function normalizeLocationTokens(value) {
    return String(value || "")
      .toLocaleLowerCase()
      .replace(/[.,;:!?()[\]{}"'„“—–-]+/g, " ")
      .split(/\s+/)
      .map(token => token.trim())
      .filter(token => token.length >= 2);
  }

  function scoreLocationMatch(userLocation, postLocation) {
    const userNorm = String(userLocation || "").trim().toLocaleLowerCase();
    const postNorm = String(postLocation || "").trim().toLocaleLowerCase();
    if (!userNorm || !postNorm) return 0;
    if (userNorm === postNorm) return 100;
    if (postNorm.includes(userNorm) || userNorm.includes(postNorm)) return 60;

    const userTokens = normalizeLocationTokens(userNorm);
    const postTokens = new Set(normalizeLocationTokens(postNorm));
    let score = 0;
    for (const token of userTokens) {
      if (postTokens.has(token)) {
        score += 25;
      } else {
        for (const postToken of postTokens) {
          if (postToken.includes(token) || token.includes(postToken)) {
            score += 12;
            break;
          }
        }
      }
    }
    return score;
  }

  function getNearbyPosts(userLocation, posts, limit = 5) {
    const list = Array.isArray(posts) ? posts.filter(p => p && p.status === STATUS.APPROVED) : [];
    const targetLocation = String(userLocation || "").trim();
    if (!targetLocation) {
      return { matched: false, location: "", posts: list.slice(0, limit) };
    }
    const scored = list.map((post, index) => ({
      post,
      index,
      score: scoreLocationMatch(targetLocation, post.location)
    }));
    const matches = scored.filter(entry => entry.score > 0);
    if (!matches.length) {
      return { matched: false, location: targetLocation, posts: list.slice(0, limit) };
    }
    matches.sort((a, b) => (b.score - a.score) || (a.index - b.index));
    const remaining = scored
      .filter(entry => entry.score === 0)
      .slice(0, Math.max(0, limit - matches.length));
    return {
      matched: true,
      location: targetLocation,
      matchCount: matches.length,
      posts: [...matches, ...remaining].slice(0, limit).map(entry => entry.post)
    };
  }

  window.BMAPosts = Object.freeze({
    STATUS,
    CATEGORY_STATUSES,
    POST_STATUSES,
    MEDIA_BUCKET,
    MEDIA_LIMITS,
    isSafeImageSrc,
    isSafeMediaUrl,
    normalizeCoords,
    stripClosedMarker,
    getStatusMeta,
    isPostClosed,
    getGoogleMapsUrl,
    formatFileSize,
    resolveMediaMimeType,
    validateImageFiles,
    validateVideoFile,
    validateVideoFiles,
    validatePostMedia,
    getPublicMediaUrl,
    getPostMediaItems,
    uploadMediaFile,
    uploadPostMedia,
    extractMediaObjectPaths,
    deleteMediaObjects,
    getListingLabel,
    getNearbyPosts,
    fetchPosts,
    getApprovedPosts,
    getPendingPosts,
    getPostsByStatus,
    getUserPosts,
    getPostById,
    createPost: submitPost,
    submitPost,
    updatePost,
    setPostClosed,
    approvePost,
    rejectPost,
    deletePost,
    permanentlyDeletePost
  });

  window.BMAModeratorAuth = Object.freeze({
    checkAccess: checkModeratorAccess,
    signInWithPassword,
    login: signInWithPassword,
    logout: logoutModerator,
    getAccessToken: resolveAccessToken
  });
})();
