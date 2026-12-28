const profileParams = new URLSearchParams(window.location.search);
const requestedUserId = profileParams.get("user");
let signedInUser = window.BMAAuth.currentUser();
let profileUser = requestedUserId ? window.BMAAuth.findUser(requestedUserId) : signedInUser;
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
let suppressAuthRedirect = false;
const renderedProfilePosts = new Map();

function showProfileToast(message) {
  let toast = document.getElementById("toast") || document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  window.applyBmaLanguage?.();
  toast.classList.add("show");
  clearTimeout(showProfileToast.timer);
  showProfileToast.timer = window.setTimeout(() => toast.classList.remove("show"), 3200);
}

const profileContactIcons = {
  location: `<svg class="profile-contact-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>`,
  phone: `<svg class="profile-contact-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.58 2.8.7A2 2 0 0 1 22 16.92z"/></svg>`,
  facebook: `<svg class="profile-contact-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.6 1.6-1.6h1.7V3.8c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.2V10H7.7v3h2.7v8z"/></svg>`,
  instagram: `<svg class="profile-contact-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".75" fill="currentColor" stroke="none"/></svg>`
};

async function initProfilePage() {
  signedInUser = window.BMAAuth.currentUser();
  if (!requestedUserId && !signedInUser) {
    window.BMAAuth.redirectToLogin();
    return;
  }
  if (requestedUserId) {
    profileUser = window.BMAAuth.findUser(requestedUserId);
    if (!profileUser && window.BMAAuth.fetchProfile) {
      profileUser = await window.BMAAuth.fetchProfile(requestedUserId, { force: true });
    }
  } else {
    profileUser = signedInUser;
  }
  if (!profileUser) {
    document.getElementById("pageHeading").textContent = "მომხმარებელი ვერ მოიძებნა";
    document.getElementById("pageDescription").textContent = "ეს პროფილი აღარ არსებობს.";
    profileMessage.hidden = true;
    return;
  }
  renderProfile();
  renderUserPosts();
  if (window.location.hash === "#edit" && signedInUser && String(signedInUser.id) === String(profileUser.id)) {
    window.requestAnimationFrame(() => {
      document.getElementById("editProfileButton")?.click();
    });
  }
}
initProfilePage();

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

function locationContact(value) {
  const loc = String(value || "").trim();
  return loc ? profileContact("მდებარეობა", loc, "location") : "";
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
  if (!profileUser) return;
  const user = window.BMAAuth.findUser(profileUser.id) || profileUser;
  if (!user) return;
  profileUser = user;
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
    locationContact(user.location),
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
  profileMessage.hidden = Boolean(isOwner);
  profileMessage.href = window.BMAAuth.conversationUrl(user.id);
  window.applyBmaLanguage?.();
}

async function renderUserPosts() {
  const isOwner = Boolean(signedInUser && String(signedInUser.id) === String(profileUser.id));
  let posts = [];
  try {
    posts = await window.BMAPosts.getUserPosts(profileUser.id, isOwner);
  } catch (error) {
    console.error("Failed to fetch user posts:", error);
  }
  const host = document.getElementById("profilePosts");
  const categoryPages = {
    animals: "animals.html",
    books: "books.html",
    help: "help.html",
    shelters: "shelters.html",
    events: "events.html"
  };
  const moderationLabels = {
    pending: "მოდერაციის მოლოდინში",
    approved: "დადასტურებულია",
    rejected: "უარყოფილია"
  };
  renderedProfilePosts.clear();
  posts.forEach(post => {
    if (post?.id != null) renderedProfilePosts.set(String(post.id), post);
  });
  host.innerHTML = posts.map(post => {
    const rawPhoto = Array.isArray(post.photos) && post.photos.length ? post.photos[0] : post.photo;
    const isSafePhoto = window.BMAPosts?.isSafeImageSrc
      ? window.BMAPosts.isSafeImageSrc(rawPhoto)
      : (typeof rawPhoto === "string" && (rawPhoto.startsWith("data:image/") || /^https?:\/\//i.test(rawPhoto.trim())));
    const photo = isSafePhoto ? String(rawPhoto).trim() : "";
    const postUrl = `/posts/${encodeURIComponent(String(post.id))}`;
    const listingLabel = window.BMAPosts ? window.BMAPosts.getListingLabel(post) : (post.listingStatus || "");
    const statusMeta = window.BMAPosts?.getStatusMeta ? window.BMAPosts.getStatusMeta(post) : null;
    const isClosed = Boolean(window.BMAPosts?.isPostClosed?.(post));
    const displayAddr = String(post.formattedAddress || post.location || "").trim();
    const mapsUrl = window.BMAPosts?.getGoogleMapsUrl ? window.BMAPosts.getGoogleMapsUrl(post) : "";
    const moderationLabel = moderationLabels[post.status] || "";
    const moderationClass = post.status === "approved" ? "approved" : post.status === "rejected" ? "rejected" : "pending";
    const canDelete = window.BMAAuth?.canDeletePost ? window.BMAAuth.canDeletePost(post) : isOwner;
    return `
      <article class="profile-post-card${isClosed ? " is-closed" : ""}" data-post-id="${escapeProfileText(String(post.id))}">
        ${photo ? `<img src="${escapeProfileText(photo)}" alt="${escapeProfileText(post.title)}">` : `<div class="profile-post-placeholder" aria-hidden="true">BMA</div>`}
        <div class="profile-post-content">
          <div class="badge-row">
            ${statusMeta && statusMeta.label
              ? `<span class="status-badge ${escapeProfileText(statusMeta.badgeClass)}"><span class="status-badge-icon" aria-hidden="true">${escapeProfileText(statusMeta.icon)}</span><span>${escapeProfileText(statusMeta.label)}</span></span>`
              : (listingLabel ? `<span class="badge">${escapeProfileText(listingLabel)}</span>` : "")}
            ${isClosed ? `<span class="status-badge status-closed"><span class="status-badge-icon" aria-hidden="true">🔒</span><span>დახურულია / ნაპოვნია</span></span>` : ""}
            ${isOwner && moderationLabel ? `<span class="moderation-pill moderation-${moderationClass}">${escapeProfileText(moderationLabel)}</span>` : ""}
          </div>
          <h3>${escapeProfileText(post.title)}</h3>
          <p>${escapeProfileText(post.description)}</p>
          <small>📍 ${escapeProfileText(displayAddr)}${mapsUrl ? ` · <a class="post-card-maps-link" href="${escapeProfileText(mapsUrl)}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>` : ""}</small>
          ${isClosed ? `<div class="post-closed-contact-notice" role="status">🔒 <span>განცხადება დახურულია — კონტაქტი გამორთულია</span></div>` : ""}
          <div class="profile-post-actions">
            ${post.status === "approved" ? `<a class="secondary-card-button profile-post-view" href="${escapeProfileText(postUrl)}">განცხადების ნახვა</a>` : ""}
            ${isOwner ? `<button class="post-close-toggle-button profile-post-toggle-closed${isClosed ? " is-reopen" : ""}" type="button" data-post-id="${escapeProfileText(String(post.id))}" data-is-closed="${isClosed ? "true" : "false"}">${isClosed ? "თავიდან გახსნა" : "ნაპოვნია / დაიხურა"}</button>` : ""}
            ${canDelete ? `<button class="logout-button profile-post-delete" type="button" data-post-id="${escapeProfileText(String(post.id))}">განცხადების წაშლა</button>` : ""}
          </div>
          <p class="profile-post-error" role="alert" hidden></p>
        </div>
      </article>`;
  }).join("");
  document.getElementById("profilePostsEmpty").hidden = posts.length > 0;
  window.applyBmaLanguage?.();
}

document.getElementById("profilePosts").addEventListener("click", async event => {
  const toggleBtn = event.target.closest(".profile-post-toggle-closed");
  if (toggleBtn) {
    const postCard = toggleBtn.closest(".profile-post-card");
    const errorMessage = postCard.querySelector(".profile-post-error");
    errorMessage.hidden = true;
    const isClosed = toggleBtn.dataset.isClosed === "true";
    toggleBtn.disabled = true;
    try {
      await window.BMAPosts.setPostClosed(toggleBtn.dataset.postId, !isClosed);
      await renderUserPosts();
    } catch (error) {
      errorMessage.textContent = error.message || "სტატუსის შეცვლა ვერ მოხერხდა.";
      errorMessage.hidden = false;
      window.applyBmaLanguage?.();
    } finally {
      toggleBtn.disabled = false;
    }
    return;
  }

  const deleteButton = event.target.closest(".profile-post-delete");
  if (!deleteButton || deleteButton.disabled) return;

  const postId = String(deleteButton.dataset.postId || "").trim();
  const postCard = deleteButton.closest(".profile-post-card");
  const errorMessage = postCard.querySelector(".profile-post-error");
  const postHint = renderedProfilePosts.get(postId) || null;
  const canDelete = window.BMAAuth?.canDeletePost
    ? window.BMAAuth.canDeletePost(postHint || { authorId: profileUser?.id })
    : Boolean(window.BMAAuth?.currentUser?.() && String(window.BMAAuth.currentUser().id) === String(profileUser.id));
  if (!canDelete) {
    errorMessage.textContent = "განცხადება ვერ მოიძებნა ან წაშლის უფლება არ გაქვთ.";
    errorMessage.hidden = false;
    window.applyBmaLanguage?.();
    return;
  }

  const isEnglish = window.bmaLanguage?.() === "en";
  const confirmMessage = isEnglish
    ? "Delete this post permanently? This action cannot be undone."
    : "დარწმუნებული ხართ, რომ გსურთ განცხადების სამუდამოდ წაშლა? ამ მოქმედების გაუქმება შეუძლებელია.";
  const confirmed = await window.BMAConfirm(confirmMessage, {
    title: isEnglish ? "Delete post" : "განცხადების წაშლა",
    confirmLabel: isEnglish ? "Delete" : "წაშლა",
    cancelLabel: isEnglish ? "Cancel" : "გაუქმება"
  });
  if (!confirmed) return;

  const originalLabel = deleteButton.textContent;
  errorMessage.hidden = true;
  errorMessage.textContent = "";
  deleteButton.disabled = true;
  deleteButton.classList.add("is-deleting");
  deleteButton.textContent = isEnglish ? "Deleting..." : "იშლება...";
  try {
    await window.BMAAuth.deletePost(postId, postHint);
    showProfileToast("განცხადება სამუდამოდ წაიშალა.");
    await renderUserPosts();
  } catch (error) {
    console.error("[BMA Profile Delete Failed]", { postId, message: error?.message });
    deleteButton.disabled = false;
    deleteButton.classList.remove("is-deleting");
    deleteButton.textContent = originalLabel;
    errorMessage.textContent = error.message || "განცხადების წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.";
    errorMessage.hidden = false;
    window.applyBmaLanguage?.();
  }
});

document.addEventListener("bma:postdeleted", renderUserPosts);
document.addEventListener("bma:postmoderated", renderUserPosts);
document.addEventListener("bma:postupdated", renderUserPosts);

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
  editForm.elements.location.value = user.location || "";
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
    const avatarFile = file && file.size ? file : null;
    const picture = avatarFile ? await window.BMAAuth.compressImage(avatarFile) : "";
    await window.BMAAuth.updateProfile({
      name: data.get("name"),
      location: data.get("location"),
      phone: data.get("phone"),
      facebook: data.get("facebook"),
      instagram: data.get("instagram"),
      avatarFile,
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

document.getElementById("logoutButton").addEventListener("click", async () => {
  suppressAuthRedirect = true;
  await window.BMAAuth.logout();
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

  const isEnglish = window.bmaLanguage?.() === "en";
  const confirmationMessage = isEnglish
    ? "Warning: this action is irreversible. Your account, profile, posts, and active sessions will be permanently deleted."
    : "ანგარიშის წაშლის გაუქმება შეუძლებელია — მოქმედება შეუქცევადია. წაიშლება თქვენი ანგარიში, პროფილი, განცხადებები და აქტიური სესიები.";
  const confirmed = await window.BMAConfirm(confirmationMessage, {
    title: isEnglish ? "Permanently delete account" : "ანგარიშის სამუდამო წაშლა",
    confirmLabel: isEnglish ? "Delete permanently" : "სამუდამოდ წაშლა",
    cancelLabel: isEnglish ? "Cancel" : "გაუქმება"
  });
  if (!confirmed) return;

  const originalDeleteLabel = deleteAccountButton.textContent;
  deleteAccountButton.disabled = true;
  deleteAccountButton.textContent = isEnglish ? "Deleting..." : "იშლება...";
  suppressAuthRedirect = true;
  try {
    await window.BMAAuth.deleteAccount();
    window.location.href = isEnglish ? "index.html?accountDeleted=1&lang=en" : "index.html?accountDeleted=1";
  } catch (error) {
    suppressAuthRedirect = false;
    console.error("[BMA Profile Account Delete Failed]", { message: error?.message });
    deleteAccountButton.textContent = originalDeleteLabel;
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

document.addEventListener("bma:authchange", () => {
  if (suppressAuthRedirect) return;
  signedInUser = window.BMAAuth.currentUser();
  if (!requestedUserId) {
    profileUser = signedInUser;
    if (!profileUser) {
      window.BMAAuth.redirectToLogin();
      return;
    }
  } else if (window.BMAAuth.findUser(requestedUserId)) {
    profileUser = window.BMAAuth.findUser(requestedUserId);
  }
  if (profileUser) {
    renderProfile();
    renderUserPosts();
  }
});

document.addEventListener("bma:languagechange", () => {
  if (profileUser) renderProfile();
});
