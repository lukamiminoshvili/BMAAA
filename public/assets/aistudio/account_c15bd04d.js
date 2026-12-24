(function () {
  const USERS_KEY = "bmaUsers";
  const SESSION_KEY = "bmaCurrentUserId";
  const POSTS_KEY = "bmaPosts";
  const COMMENTS_KEY = "bmaComments";
  const MESSAGES_KEY = "bmaMessages";
  const FAVORITES_KEY = "bmaFavorites";
  const PENDING_POST_KEY = "bmaPendingPost";
  const REGISTRATION_NAME_PATTERN = /^[\p{L}][\p{L}\p{M}'’ -]{1,39}$/u;
  const REGISTRATION_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const REGISTRATION_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

  function readList(key) {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : [];
  }

  function publicUser(user) {
    if (!user) return null;
    const { passwordHash, passwordSalt, ...profile } = user;
    return profile;
  }

  function findStoredUser(id) {
    return readList(USERS_KEY).find(user => user.id === id) || null;
  }

  function currentUser() {
    return publicUser(findStoredUser(localStorage.getItem(SESSION_KEY)));
  }

  function getUser(id) {
    return publicUser(findStoredUser(id));
  }

  function notifyAuthChange() {
    document.dispatchEvent(new CustomEvent("bma:authchange"));
  }

  function randomId() {
    return window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function toHex(bytes) {
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  }

  function fromHex(value) {
    return new Uint8Array(value.match(/.{2}/g).map(byte => parseInt(byte, 16)));
  }

  async function hashPassword(password, salt) {
    if (!window.crypto?.subtle) {
      throw new Error("უსაფრთხო შესვლა მოითხოვს HTTPS-ს ან localhost-ს.");
    }
    const key = await window.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const hash = await window.crypto.subtle.deriveBits({
      name: "PBKDF2",
      salt: fromHex(salt),
      iterations: 120000,
      hash: "SHA-256"
    }, key, 256);
    return toHex(new Uint8Array(hash));
  }

  async function register({ name, email, password }) {
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (!REGISTRATION_NAME_PATTERN.test(normalizedName)) {
      throw new Error("სახელი უნდა შეიცავდეს 2–40 ქართულ ან ლათინურ ასოს; დაშვებულია გამოტოვება, დეფისი და აპოსტროფი.");
    }
    if (!REGISTRATION_EMAIL_PATTERN.test(normalizedEmail)) {
      throw new Error("შეიყვანეთ ელფოსტის სწორი ფორმატი.");
    }
    if (!REGISTRATION_PASSWORD_PATTERN.test(password)) {
      throw new Error("პაროლი უნდა შეიცავდეს მინიმუმ 8 სიმბოლოს, დიდ და პატარა ლათინურ ასოს, ციფრსა და სიმბოლოს.");
    }

    const users = readList(USERS_KEY);
    if (users.some(user => user.email === normalizedEmail)) {
      throw new Error("ამ ელფოსტით ანგარიში უკვე არსებობს.");
    }

    const salt = toHex(window.crypto.getRandomValues(new Uint8Array(16)));
    const user = {
      id: randomId(),
      name: normalizedName,
      email: normalizedEmail,
      passwordSalt: salt,
      passwordHash: await hashPassword(password, salt),
      profilePicture: "",
      phone: "",
      facebook: "",
      instagram: "",
      createdAt: new Date().toISOString()
    };
    users.push(user);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    localStorage.setItem(SESSION_KEY, user.id);
    notifyAuthChange();
    return publicUser(user);
  }

  async function login(email, password) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = readList(USERS_KEY).find(item => item.email === normalizedEmail);
    if (!user || await hashPassword(password, user.passwordSalt) !== user.passwordHash) {
      throw new Error("ელფოსტა ან პაროლი არასწორია.");
    }
    localStorage.setItem(SESSION_KEY, user.id);
    notifyAuthChange();
    return publicUser(user);
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    notifyAuthChange();
  }

  function updateProfile(updates) {
    const userId = localStorage.getItem(SESSION_KEY);
    const users = readList(USERS_KEY);
    const index = users.findIndex(user => user.id === userId);
    if (index < 0) throw new Error("პროფილის რედაქტირებისთვის შედით ანგარიშში.");

    users[index] = {
      ...users[index],
      name: updates.name.trim(),
      phone: String(updates.phone || "").trim(),
      facebook: updates.facebook.trim(),
      instagram: updates.instagram.trim(),
      profilePicture: updates.removeProfilePicture
        ? ""
        : updates.profilePicture || users[index].profilePicture
    };
    if (users[index].name.length < 2) throw new Error("სახელი მინიმუმ 2 სიმბოლოს უნდა შეიცავდეს.");
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    notifyAuthChange();
    return publicUser(users[index]);
  }

  function deleteAccount() {
    const user = currentUser();
    if (!user) throw new Error("ანგარიშის წასაშლელად შედით ანგარიშში.");

    const users = readList(USERS_KEY);
    const remainingUsers = users.filter(item => String(item.id) !== String(user.id));
    const posts = readList(POSTS_KEY);
    const ownedPostIds = new Set(posts
      .filter(post => String(post.authorId) === String(user.id))
      .map(post => String(post.id)));
    const remainingPosts = posts.filter(post => String(post.authorId) !== String(user.id));
    const remainingComments = readList(COMMENTS_KEY).filter(comment =>
      String(comment.authorId) !== String(user.id) && !ownedPostIds.has(String(comment.postId))
    );
    const remainingMessages = getMessages().filter(message =>
      String(message.senderId) !== String(user.id) && String(message.recipientId) !== String(user.id)
    );
    const nextValues = new Map([
      [USERS_KEY, JSON.stringify(remainingUsers)],
      [POSTS_KEY, JSON.stringify(remainingPosts)],
      [COMMENTS_KEY, JSON.stringify(remainingComments)],
      [MESSAGES_KEY, JSON.stringify(remainingMessages)],
      [SESSION_KEY, null],
      [PENDING_POST_KEY, null]
    ]);

    const storedFavorites = localStorage.getItem(FAVORITES_KEY);
    if (storedFavorites) {
      const favorites = JSON.parse(storedFavorites);
      if (Array.isArray(favorites) && remainingUsers.length === 0) {
        nextValues.set(FAVORITES_KEY, null);
      } else if (favorites && typeof favorites === "object" && !Array.isArray(favorites)) {
        const remainingFavorites = { ...favorites };
        delete remainingFavorites[user.id];
        nextValues.set(FAVORITES_KEY, JSON.stringify(remainingFavorites));
      }
    }

    const previousValues = new Map(
      Array.from(nextValues.keys(), key => [key, localStorage.getItem(key)])
    );
    try {
      nextValues.forEach((value, key) => {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      });
    } catch (error) {
      let rollbackError = null;
      previousValues.forEach((value, key) => {
        try {
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, value);
        } catch (restoreError) {
          rollbackError = restoreError;
        }
      });
      const failure = new Error(rollbackError
        ? "ანგარიშის წაშლა ვერ მოხერხდა და მონაცემების აღდგენა ვერ დადასტურდა."
        : "ანგარიშის წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.");
      failure.cause = rollbackError || error;
      throw failure;
    }

    notifyAuthChange();
  }

  function getMessages() {
    return readList(MESSAGES_KEY);
  }

  function conversationUrl(recipientId) {
    const id = String(recipientId || "").trim();
    if (!id) throw new Error("მომხმარებელი ვერ მოიძებნა.");
    return `messages.html?to=${encodeURIComponent(id)}&from=profile&profileUser=${encodeURIComponent(id)}`;
  }

  function startConversation(recipientId) {
    const recipient = findStoredUser(recipientId);
    if (!recipient) throw new Error("ეს მომხმარებელი ვეღარ მოიძებნა.");

    const destination = conversationUrl(recipient.id);
    const sender = currentUser();
    if (!sender) {
      redirectToLogin(destination);
      return;
    }
    if (String(sender.id) === String(recipient.id)) {
      throw new Error("საკუთარ თავს შეტყობინებას ვერ გაუგზავნით.");
    }

    window.location.href = destination;
  }

  function sendMessage(recipientId, text) {
    const sender = currentUser();
    const recipient = findStoredUser(recipientId);
    const message = text.trim();
    if (!sender) throw new Error("შეტყობინების გასაგზავნად შედით ანგარიშში.");
    if (!recipient) throw new Error("ეს მომხმარებელი ვეღარ მოიძებნა.");
    if (sender.id === recipient.id) throw new Error("საკუთარ თავს შეტყობინებას ვერ გაუგზავნით.");
    if (!message) throw new Error("შეტყობინება ცარიელი არ უნდა იყოს.");

    const messages = getMessages();
    const sent = {
      id: randomId(),
      senderId: sender.id,
      recipientId: recipient.id,
      text: message,
      createdAt: new Date().toISOString()
    };
    messages.push(sent);
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages));
    return sent;
  }

  function deletePost(postId) {
    const user = currentUser();
    if (!user) throw new Error("განცხადების წასაშლელად შედით ანგარიშში.");

    const posts = readList(POSTS_KEY);
    const index = posts.findIndex(post =>
      String(post.id) === String(postId) && post.authorId === user.id
    );
    if (index < 0) throw new Error("განცხადება ვერ მოიძებნა ან წაშლის უფლება არ გაქვთ.");

    posts.splice(index, 1);
    try {
      localStorage.setItem(POSTS_KEY, JSON.stringify(posts));
    } catch (error) {
      throw new Error("განცხადების წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.");
    }

    document.dispatchEvent(new CustomEvent("bma:postdeleted", {
      detail: { postId: String(postId) }
    }));
  }

  function updateComment(commentId, text) {
    const user = currentUser();
    const content = text.trim();
    if (!user) throw new Error("კომენტარის რედაქტირებისთვის შედით ანგარიშში.");
    if (!content) throw new Error("კომენტარი ცარიელი არ უნდა იყოს.");

    const comments = readList(COMMENTS_KEY);
    const comment = comments.find(item =>
      String(item.id) === String(commentId) && item.authorId === user.id
    );
    if (!comment) throw new Error("კომენტარი ვერ მოიძებნა ან მისი შეცვლის უფლება არ გაქვთ.");
    comment.text = content;
    comment.editedAt = new Date().toISOString();
    localStorage.setItem(COMMENTS_KEY, JSON.stringify(comments));
    return comment;
  }

  function deleteComment(commentId) {
    const user = currentUser();
    if (!user) throw new Error("კომენტარის წასაშლელად შედით ანგარიშში.");

    const comments = readList(COMMENTS_KEY);
    const index = comments.findIndex(item =>
      String(item.id) === String(commentId) && item.authorId === user.id
    );
    if (index < 0) throw new Error("კომენტარი ვერ მოიძებნა ან მისი წაშლის უფლება არ გაქვთ.");
    comments.splice(index, 1);
    localStorage.setItem(COMMENTS_KEY, JSON.stringify(comments));
  }

  function updateMessage(messageId, text) {
    const user = currentUser();
    const content = text.trim();
    if (!user) throw new Error("შეტყობინების რედაქტირებისთვის შედით ანგარიშში.");
    if (!content) throw new Error("შეტყობინება ცარიელი არ უნდა იყოს.");

    const messages = getMessages();
    const message = messages.find(item =>
      String(item.id) === String(messageId) && item.senderId === user.id
    );
    if (!message) throw new Error("შეტყობინება ვერ მოიძებნა ან მისი შეცვლის უფლება არ გაქვთ.");
    message.text = content;
    message.editedAt = new Date().toISOString();
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages));
    return message;
  }

  function deleteMessage(messageId) {
    const user = currentUser();
    if (!user) throw new Error("შეტყობინების წასაშლელად შედით ანგარიშში.");

    const messages = getMessages();
    const index = messages.findIndex(item =>
      String(item.id) === String(messageId) && item.senderId === user.id
    );
    if (index < 0) throw new Error("შეტყობინება ვერ მოიძებნა ან მისი წაშლის უფლება არ გაქვთ.");
    messages.splice(index, 1);
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages));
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
    const next = destination || `${window.location.pathname.split("/").pop()}${window.location.search}${window.location.hash}`;
    localStorage.setItem("bmaAfterLoginUrl", next);
    window.location.href = "index.html?auth=1";
  }

  function initials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
  }

  function updateAccountNavigation() {
    const actions = document.querySelector(".nav-actions");
    const loginButton = actions?.querySelector(".login-button");
    if (!actions || !loginButton) return;

    actions.querySelectorAll(".account-nav-link").forEach(link => link.remove());
    const user = currentUser();
    loginButton.hidden = Boolean(user);
    if (!user) return;

    const profileLink = document.createElement("a");
    profileLink.className = "account-nav-link profile-nav-link";
    profileLink.href = "profile.html";
    profileLink.setAttribute("aria-label", "ჩემი პროფილი");
    if (user.profilePicture) {
      const avatar = document.createElement("img");
      avatar.src = user.profilePicture;
      avatar.alt = "";
      profileLink.appendChild(avatar);
    } else {
      const initialsElement = document.createElement("span");
      initialsElement.className = "profile-initials";
      initialsElement.textContent = initials(user.name);
      profileLink.appendChild(initialsElement);
    }
    const name = document.createElement("span");
    name.className = "account-name";
    name.textContent = user.name;
    profileLink.appendChild(name);

    const messagesLink = document.createElement("a");
    messagesLink.className = "account-nav-link messages-nav-link";
    messagesLink.href = "messages.html";
    messagesLink.setAttribute("aria-label", "შეტყობინებები");
    messagesLink.innerHTML = `<span class="messages-icon" aria-hidden="true">✉</span><span class="messages-label">შეტყობინებები</span>`;

    actions.insertBefore(profileLink, loginButton);
    actions.insertBefore(messagesLink, loginButton);
    window.applyBmaLanguage?.();
  }

  window.BMAAuth = Object.freeze({
    currentUser,
    findUser: getUser,
    register,
    login,
    logout,
    updateProfile,
    deleteAccount,
    getMessages,
    conversationUrl,
    startConversation,
    sendMessage,
    deletePost,
    updateComment,
    deleteComment,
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
})();
