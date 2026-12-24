const profileParams = new URLSearchParams(window.location.search);
const requestedUserId = profileParams.get("user");
const signedInUser = window.BMAAuth.currentUser();
const profileUser = requestedUserId ? window.BMAAuth.findUser(requestedUserId) : signedInUser;
const profileAvatar = document.getElementById("profileAvatar");
const profileFallback = document.getElementById("profileAvatarFallback");
const profileContacts = document.getElementById("profileContacts");
const profileMessage = document.getElementById("profileMessage");
const profileError = document.getElementById("profileError");
const accountDeleteError = document.getElementById("accountDeleteError");
const deleteAccountButton = document.getElementById("deleteAccountButton");
const editForm = document.getElementById("editProfileForm");
const editBackdrop = document.getElementById("profileEditBackdrop");
const editCloseButton = document.getElementById("closeProfileEdit");
const removeProfilePictureOption = document.getElementById("removeProfilePictureOption");
const removeProfilePictureButton = document.getElementById("removeProfilePictureButton");
const removeProfilePictureHint = document.getElementById("removeProfilePictureHint");
let profilePreviewUrl = null;
let profileClosingTimer = null;
let profileSaving = false;
let removeProfilePicture = false;
let editReturnFocus = null;

const profileContactIcons = {
  phone: `<svg class="profile-contact-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.58 2.8.7A2 2 0 0 1 22 16.92z"/></svg>`,
  facebook: `<svg class="profile-contact-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.6 1.6-1.6h1.7V3.8c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.2V10H7.7v3h2.7v8z"/></svg>`,
  instagram: `<svg class="profile-contact-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".75" fill="currentColor" stroke="none"/></svg>`
};

if (!requestedUserId && !signedInUser) {
  window.BMAAuth.redirectToLogin();
} else if (!profileUser) {
  document.getElementById("pageHeading").textContent = "მომხმარებელი ვერ მოიძებნა";
  document.getElementById("pageDescription").textContent = "ეს პროფილი აღარ არსებობს.";
  profileMessage.hidden = true;
} else {
  renderProfile();
  renderUserPosts();
}

function safeSocialUrl(value, platform) {
  const raw = value.trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      const host = url.hostname.toLowerCase();
      const allowed = platform === "facebook"
        ? host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.me"
        : host === "instagram.com" || host.endsWith(".instagram.com");
      return allowed ? url.href : "";
    } catch (error) {
      return "";
    }
  }
  return platform === "facebook"
    ? `https://www.facebook.com/${encodeURIComponent(raw.replace(/^@/, ""))}`
    : `https://www.instagram.com/${encodeURIComponent(raw.replace(/^@/, ""))}`;
}

function safePhoneUrl(value) {
  const dialable = String(value || "").replace(/[^\d+]/g, "");
  return /^\+?\d{6,15}$/.test(dialable) ? `tel:${dialable}` : "";
}

function profileContact(label, value, platform, href = "", external = false) {
  const tag = href ? "a" : "div";
  const linkAttributes = href
    ? ` href="${escapeProfileText(href)}"${external ? ` target="_blank" rel="noopener noreferrer"` : ""}`
    : "";
  return `<${tag} class="profile-contact profile-contact-${platform}"${linkAttributes}>${profileContactIcons[platform]}<span class="profile-contact-copy"><strong>${label}</strong><span>${escapeProfileText(value)}</span></span></${tag}>`;
}

function socialAnchor(label, value, platform) {
  const href = safeSocialUrl(value || "", platform);
  if (!href) return "";
  return profileContact(label, value, platform, href, true);
}

function phoneContact(value) {
  const phone = String(value || "").trim();
  return phone ? profileContact("ტელეფონი", phone, "phone", safePhoneUrl(phone)) : "";
}

function showProfileFallback(name) {
  profileAvatar.hidden = true;
  profileFallback.textContent = window.BMAAuth.initials(name || "");
  profileFallback.hidden = false;
}

function updateRemoveProfilePictureButton() {
  removeProfilePictureButton.setAttribute("aria-pressed", String(removeProfilePicture));
  removeProfilePictureButton.textContent = removeProfilePicture
    ? "ფოტოს წაშლის გაუქმება"
    : "პროფილის ფოტოს წაშლა";
  removeProfilePictureHint.hidden = !removeProfilePicture;
  window.applyBmaLanguage?.();
}

function renderProfile() {
  const user = window.BMAAuth.findUser(profileUser.id);
  if (!user) return;
  document.getElementById("profileName").textContent = user.name;
  const joinedDate = new Date(user.createdAt).toLocaleDateString();
  document.getElementById("profileSince").textContent = window.bmaLanguage?.() === "en"
    ? `Member since ${joinedDate}`
    : `BMA-ში გაწევრიანდა ${joinedDate}`;
  if (user.profilePicture) {
    profileAvatar.src = user.profilePicture;
    profileAvatar.hidden = false;
    profileFallback.hidden = true;
  } else {
    showProfileFallback(user.name);
  }

  profileContacts.innerHTML = [
    phoneContact(user.phone),
    socialAnchor("Facebook", user.facebook, "facebook"),
    socialAnchor("Instagram", user.instagram, "instagram")
  ].filter(Boolean).join("");
  if (!profileContacts.innerHTML) {
    profileContacts.innerHTML = `<span class="profile-no-contacts">საკონტაქტო ინფორმაცია დამატებული არ არის.</span>`;
  }

  const isOwner = signedInUser && signedInUser.id === user.id;
  document.getElementById("editProfileButton").hidden = !isOwner;
  document.getElementById("logoutButton").hidden = !isOwner;
  deleteAccountButton.hidden = !isOwner;
  document.getElementById("myMessagesLink").hidden = !isOwner;
  profileMessage.hidden = Boolean(isOwner);
  document.getElementById("myMessagesLink").href =
    `messages.html?from=profile&profileUser=${encodeURIComponent(user.id)}`;
  profileMessage.href = window.BMAAuth.conversationUrl(user.id);
  window.applyBmaLanguage?.();
}

function renderUserPosts() {
  const posts = JSON.parse(localStorage.getItem("bmaPosts") || "[]")
    .filter(post => post.authorId === profileUser.id)
    .sort((a, b) => b.id - a.id);
  const host = document.getElementById("profilePosts");
  const isOwner = signedInUser && String(signedInUser.id) === String(profileUser.id);
  const categoryPages = {
    animals: "animals.html",
    books: "books.html",
    help: "help.html",
    shelters: "shelters.html",
    events: "events.html"
  };
  host.innerHTML = posts.map(post => {
    const photo = Array.isArray(post.photos) && post.photos.length ? post.photos[0] : post.photo;
    const postPage = categoryPages[post.category] || "index.html";
    const postUrl = `${postPage}?post=${encodeURIComponent(String(post.id))}`;
    return `
      <article class="profile-post-card">
        ${photo ? `<img src="${escapeProfileText(photo)}" alt="${escapeProfileText(post.title)}">` : `<div class="profile-post-placeholder" aria-hidden="true">BMA</div>`}
        <div class="profile-post-content">
          <span class="badge">${escapeProfileText(post.status)}</span>
          <h3>${escapeProfileText(post.title)}</h3>
          <p>${escapeProfileText(post.description)}</p>
          <small>📍 ${escapeProfileText(post.location)}</small>
          <div class="profile-post-actions">
            <a class="secondary-card-button profile-post-view" href="${escapeProfileText(postUrl)}">განცხადების ნახვა</a>
            ${isOwner ? `<button class="logout-button profile-post-delete" type="button" data-post-id="${escapeProfileText(String(post.id))}">განცხადების წაშლა</button>` : ""}
          </div>
          <p class="profile-post-error" role="alert" hidden></p>
        </div>
      </article>`;
  }).join("");
  document.getElementById("profilePostsEmpty").hidden = posts.length > 0;
  window.applyBmaLanguage?.();
}

document.getElementById("profilePosts").addEventListener("click", async event => {
  const deleteButton = event.target.closest(".profile-post-delete");
  if (!deleteButton) return;

  const postCard = deleteButton.closest(".profile-post-card");
  const errorMessage = postCard.querySelector(".profile-post-error");
  const user = window.BMAAuth.currentUser();
  if (!user || String(user.id) !== String(profileUser.id)) {
    errorMessage.textContent = "განცხადება ვერ მოიძებნა ან წაშლის უფლება არ გაქვთ.";
    errorMessage.hidden = false;
    window.applyBmaLanguage?.();
    return;
  }

  const confirmMessage = window.bmaLanguage?.() === "en"
    ? "Delete this post? This action cannot be undone."
    : "დარწმუნებული ხართ, რომ გსურთ განცხადების წაშლა?";
  if (!await window.BMAConfirm(confirmMessage)) return;

  try {
    window.BMAAuth.deletePost(deleteButton.dataset.postId);
  } catch (error) {
    errorMessage.textContent = error.message || "განცხადების წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.";
    errorMessage.hidden = false;
    window.applyBmaLanguage?.();
  }
});

document.addEventListener("bma:postdeleted", renderUserPosts);

document.getElementById("editProfileButton").addEventListener("click", () => {
  const user = window.BMAAuth.currentUser();
  if (!user) return;
  if (profileClosingTimer) {
    clearTimeout(profileClosingTimer);
    profileClosingTimer = null;
    editBackdrop.classList.remove("is-closing");
  }
  editReturnFocus = document.getElementById("editProfileButton");
  editForm.elements.name.value = user.name;
  editForm.elements.phone.value = user.phone || "";
  editForm.elements.facebook.value = user.facebook || "";
  editForm.elements.instagram.value = user.instagram || "";
  removeProfilePicture = false;
  updateRemoveProfilePictureButton();
  removeProfilePictureOption.hidden = !user.profilePicture;
  profileError.textContent = "";
  editBackdrop.hidden = false;
  document.body.style.overflow = "hidden";
  editForm.elements.name.focus();
});

function resetProfileEdit() {
  profileError.textContent = "";
  if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
  profilePreviewUrl = null;
  editForm.reset();
  removeProfilePicture = false;
  updateRemoveProfilePictureButton();
  renderProfile();
}

function closeProfileEdit() {
  if (profileSaving || editBackdrop.hidden || editBackdrop.classList.contains("is-closing")) return;
  editBackdrop.classList.add("is-closing");
  const returnFocus = editReturnFocus;
  profileClosingTimer = window.setTimeout(() => {
    editBackdrop.hidden = true;
    editBackdrop.classList.remove("is-closing");
    document.body.style.overflow = "";
    profileClosingTimer = null;
    resetProfileEdit();
    returnFocus?.focus();
    editReturnFocus = null;
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180);
}

document.getElementById("cancelProfileEdit").addEventListener("click", closeProfileEdit);
editCloseButton.addEventListener("click", closeProfileEdit);
editBackdrop.addEventListener("click", event => {
  if (event.target === editBackdrop) closeProfileEdit();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !editBackdrop.hidden) closeProfileEdit();
});

editForm.elements.profilePicture.addEventListener("change", () => {
  const file = editForm.elements.profilePicture.files[0];
  if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
  profilePreviewUrl = file ? URL.createObjectURL(file) : null;
  if (file) {
    removeProfilePicture = false;
    updateRemoveProfilePictureButton();
    profileAvatar.src = profilePreviewUrl;
    profileAvatar.hidden = false;
    profileFallback.hidden = true;
  }
});

removeProfilePictureButton.addEventListener("click", () => {
  const user = window.BMAAuth.currentUser();
  removeProfilePicture = !removeProfilePicture;
  if (removeProfilePicture) {
    if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
    profilePreviewUrl = null;
    editForm.elements.profilePicture.value = "";
    showProfileFallback(user?.name || "");
  } else if (user?.profilePicture) {
    profileAvatar.src = user.profilePicture;
    profileAvatar.hidden = false;
    profileFallback.hidden = true;
  }
  updateRemoveProfilePictureButton();
});

editForm.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const saveButton = form.querySelector('[type="submit"]');
  const cancelButton = document.getElementById("cancelProfileEdit");
  profileError.textContent = "";
  profileSaving = true;
  saveButton.disabled = true;
  cancelButton.disabled = true;
  editCloseButton.disabled = true;
  try {
    const file = data.get("profilePicture");
    const picture = file && file.size ? await window.BMAAuth.compressImage(file) : "";
    window.BMAAuth.updateProfile({
      name: data.get("name"),
      phone: data.get("phone"),
      facebook: data.get("facebook"),
      instagram: data.get("instagram"),
      profilePicture: picture,
      removeProfilePicture
    });
    if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
    profilePreviewUrl = null;
    profileSaving = false;
    closeProfileEdit();
  } catch (error) {
    profileError.textContent = error.message || "პროფილის შენახვა ვერ მოხერხდა.";
  } finally {
    profileSaving = false;
    saveButton.disabled = false;
    cancelButton.disabled = false;
    editCloseButton.disabled = false;
    window.applyBmaLanguage?.();
  }
});

profileMessage.addEventListener("click", event => {
  if (!window.BMAAuth.currentUser()) {
    event.preventDefault();
    window.BMAAuth.redirectToLogin(profileMessage.href.replace(window.location.origin + "/", ""));
  }
});

document.getElementById("logoutButton").addEventListener("click", () => {
  window.BMAAuth.logout();
  window.location.href = "index.html";
});

deleteAccountButton.addEventListener("click", async () => {
  const user = window.BMAAuth.currentUser();
  accountDeleteError.textContent = "";
  accountDeleteError.hidden = true;
  if (!user || String(user.id) !== String(profileUser.id)) {
    accountDeleteError.textContent = "ანგარიში ვერ მოიძებნა ან წაშლის უფლება არ გაქვთ.";
    accountDeleteError.hidden = false;
    window.applyBmaLanguage?.();
    return;
  }

  const confirmationMessage = window.bmaLanguage?.() === "en"
    ? "Deleting your account permanently removes your posts, comments, and messages. This cannot be undone."
    : "ანგარიშის წაშლა სამუდამოდ წაშლის თქვენს განცხადებებს, კომენტარებსა და შეტყობინებებს. მოქმედების გაუქმება შეუძლებელია.";
  if (!await window.BMAConfirm(confirmationMessage)) return;

  deleteAccountButton.disabled = true;
  try {
    window.BMAAuth.deleteAccount();
    window.location.href = "index.html";
  } catch (error) {
    accountDeleteError.textContent = error.message || "ანგარიშის წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.";
    accountDeleteError.hidden = false;
    window.applyBmaLanguage?.();
  } finally {
    deleteAccountButton.disabled = false;
  }
});

function escapeProfileText(value) {
  return String(value || "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

document.addEventListener("bma:languagechange", () => {
  if (profileUser) renderProfile();
});
