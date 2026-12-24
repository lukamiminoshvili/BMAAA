(() => {
  const authWrap = document.getElementById("adminAuthWrap");
  const authTitle = document.getElementById("adminAuthTitle");
  const authSubtitle = document.getElementById("adminAuthSubtitle");
  const authForm = document.getElementById("adminAuthForm");
  const authError = document.getElementById("adminAuthError");
  const authSubmit = document.getElementById("adminAuthSubmit");
  const workspace = document.getElementById("adminWorkspace");
  const sessionEmail = document.getElementById("adminSessionEmail");
  const logoutButton = document.getElementById("adminLogoutButton");
  const adminGrid = document.getElementById("adminGrid");
  const emptyState = document.getElementById("adminEmptyState");
  const pendingCount = document.getElementById("pendingCount");
  const approvedCount = document.getElementById("approvedCount");
  const rejectedCount = document.getElementById("rejectedCount");
  const filterButtons = Array.from(document.querySelectorAll("#adminFilterList .filter-button"));

  let activeStatus = "pending";

  const categoryLabels = {
    animals: "ცხოველები",
    books: "წიგნები",
    help: "სოციალური დახმარება",
    shelters: "თავშესაფარი",
    events: "მოვლენები"
  };

  function showAdminToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    window.applyBmaLanguage?.();
    toast.classList.add("show");
    clearTimeout(showAdminToast.timer);
    showAdminToast.timer = setTimeout(() => toast.classList.remove("show"), 3000);
  }

  function safeImageUrl(src) {
    if (typeof src !== "string") return "";
    if (src.startsWith("data:image/")) return src;
    try {
      const parsed = new URL(src, window.location.origin);
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function renderAuthView() {
    authWrap.hidden = false;
    workspace.hidden = true;
    authError.textContent = "";

    const passwordInput = authForm.elements.password;
    authTitle.textContent = "მოდერატორის შესვლა";
    authSubtitle.textContent = "შედით Supabase-ის მოდერატორის ანგარიშით მოლოდინში მყოფი განცხადებების სამართავად.";
    authSubmit.textContent = "შესვლა";
    passwordInput.autocomplete = "current-password";
    passwordInput.placeholder = "••••••••";
    window.applyBmaLanguage?.();
  }

  function createPostCard(post) {
    const card = document.createElement("article");
    card.className = "admin-card is-clickable";
    card.dataset.postId = String(post.id);

    const badgeRow = document.createElement("div");
    badgeRow.className = "badge-row";

    const listingLabel = window.BMAPosts.getListingLabel(post);
    const statusMeta = window.BMAPosts?.getStatusMeta ? window.BMAPosts.getStatusMeta(post) : null;
    const isClosed = Boolean(window.BMAPosts?.isPostClosed?.(post));
    if (statusMeta && statusMeta.label) {
      const badge = document.createElement("span");
      badge.className = `status-badge ${statusMeta.badgeClass}`;
      badge.textContent = `${statusMeta.icon} ${statusMeta.label}`;
      badgeRow.appendChild(badge);
    } else if (listingLabel) {
      const badge = document.createElement("span");
      badge.className = `badge ${post.badge || ""}`;
      badge.textContent = listingLabel;
      badgeRow.appendChild(badge);
    }
    if (isClosed) {
      const closedPill = document.createElement("span");
      closedPill.className = "status-badge status-closed";
      closedPill.textContent = "🔒 დახურულია / ნაპოვნია";
      badgeRow.appendChild(closedPill);
    }

    const catBadge = document.createElement("span");
    catBadge.className = "badge";
    catBadge.textContent = categoryLabels[post.category] || post.category || "";
    badgeRow.appendChild(catBadge);

    const datePill = document.createElement("span");
    datePill.className = "meta-pill";
    datePill.textContent = post.date || "დღეს";
    badgeRow.appendChild(datePill);
    card.appendChild(badgeRow);

    const authorRow = document.createElement("div");
    authorRow.className = "admin-card-author";
    const authorLabel = document.createElement("span");
    authorLabel.textContent = `${window.bmaLanguage?.() === "en" ? "Author:" : "ავტორი:"} ${post.authorName || "მომხმარებელი"}`;
    const statusPill = document.createElement("span");
    statusPill.className = `moderation-pill moderation-${post.status}`;
    statusPill.textContent = post.status === "approved"
      ? "დადასტურებულია"
      : post.status === "rejected"
        ? "უარყოფილია"
        : "მოდერაციის მოლოდინში";
    authorRow.append(authorLabel, statusPill);
    card.appendChild(authorRow);

    const rawPhoto = Array.isArray(post.photos) && post.photos.length ? post.photos[0] : post.photo;
    const safePhoto = safeImageUrl(rawPhoto);
    const videoUrl = !safePhoto && window.BMAPosts?.isSafeMediaUrl?.(post.videoUrl) ? post.videoUrl : "";
    if (safePhoto) {
      const img = document.createElement("img");
      img.className = "admin-card-media";
      img.src = safePhoto;
      img.alt = post.title || "";
      card.appendChild(img);
    } else if (videoUrl) {
      const video = document.createElement("video");
      video.className = "admin-card-media";
      video.src = videoUrl;
      video.controls = true;
      video.preload = "metadata";
      video.playsInline = true;
      card.appendChild(video);
    }

    const title = document.createElement("h3");
    title.textContent = post.title || "";
    const description = document.createElement("p");
    description.textContent = post.description || "";
    const meta = document.createElement("div");
    meta.className = "listing-meta";
    const location = document.createElement("span");
    location.textContent = `📍 ${post.location || ""}`;
    meta.appendChild(location);
    card.append(title, description, meta);

    const actions = document.createElement("div");
    actions.className = "admin-actions";

    const detailsBtn = document.createElement("button");
    detailsBtn.type = "button";
    detailsBtn.className = "admin-details-button";
    detailsBtn.dataset.action = "details";
    detailsBtn.textContent = "დეტალურად ნახვა";
    card.appendChild(detailsBtn);

    if (post.status === "pending") {
      const approveBtn = document.createElement("button");
      approveBtn.type = "button";
      approveBtn.className = "approve-button";
      approveBtn.dataset.action = "approve";
      approveBtn.textContent = "დადასტურება";

      const rejectBtn = document.createElement("button");
      rejectBtn.type = "button";
      rejectBtn.className = "reject-button";
      rejectBtn.dataset.action = "reject";
      rejectBtn.textContent = "უარყოფა";

      actions.append(approveBtn, rejectBtn);
    }

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "reject-button";
    deleteBtn.dataset.action = "delete";
    deleteBtn.textContent = "წაშლა";
    actions.appendChild(deleteBtn);
    card.appendChild(actions);

    return card;
  }

  let cachedPostsByStatus = {
    pending: [],
    approved: [],
    rejected: []
  };

  function displayModerationList() {
    pendingCount.textContent = String(cachedPostsByStatus.pending.length);
    approvedCount.textContent = String(cachedPostsByStatus.approved.length);
    rejectedCount.textContent = String(cachedPostsByStatus.rejected.length);

    const list = cachedPostsByStatus[activeStatus] || cachedPostsByStatus.pending;
    adminGrid.replaceChildren(...list.map(createPostCard));

    emptyState.hidden = list.length > 0;
    emptyState.textContent = activeStatus === "pending"
      ? "მოლოდინში მყოფი განცხადებები ამჟამად არ არის."
      : "ამ კატეგორიაში განცხადებები არ არის.";

    window.applyBmaLanguage?.();
  }

  async function renderModerationQueue() {
    try {
      const [pending, approved, rejected] = await Promise.all([
        window.BMAPosts.fetchPosts({ status: "pending" }),
        window.BMAPosts.fetchPosts({ status: "approved" }),
        window.BMAPosts.fetchPosts({ status: "rejected" })
      ]);
      cachedPostsByStatus = { pending, approved, rejected };
      displayModerationList();
    } catch (error) {
      if (error?.status === 401) {
        await window.BMAModeratorAuth.logout();
        renderAuthView();
        authError.textContent = "ავტორიზაცია სავალდებულოა. გთხოვთ თავიდან შეხვიდეთ.";
        window.applyBmaLanguage?.();
        return;
      }
      showAdminToast(error.message || "განცხადებების ჩატვირთვა ვერ მოხერხდა.");
    }
  }

  async function refreshView() {
    const access = await window.BMAModeratorAuth.checkAccess();
    if (!access.allowed) {
      renderAuthView();
      return;
    }

    authWrap.hidden = true;
    workspace.hidden = false;
    sessionEmail.textContent = access.user?.email || "";
    await renderModerationQueue();
  }

  authForm.addEventListener("submit", async event => {
    event.preventDefault();
    authError.textContent = "";
    authSubmit.disabled = true;
    const data = new FormData(authForm);
    const email = String(data.get("email") || "");
    const password = String(data.get("password") || "");

    try {
      await window.BMAModeratorAuth.signInWithPassword({ email, password });
      authForm.reset();
      await refreshView();
    } catch (error) {
      authError.textContent = error.message || "ავტორიზაცია ვერ მოხერხდა.";
      window.applyBmaLanguage?.();
    } finally {
      authSubmit.disabled = false;
    }
  });

  logoutButton.addEventListener("click", async () => {
    await window.BMAModeratorAuth.logout();
    renderAuthView();
  });

  filterButtons.forEach(button => {
    button.addEventListener("click", () => {
      filterButtons.forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      activeStatus = button.dataset.status || "pending";
      displayModerationList();
    });
  });

  function findCachedPost(postId) {
    const targetId = String(postId || "");
    const all = [
      ...cachedPostsByStatus.pending,
      ...cachedPostsByStatus.approved,
      ...cachedPostsByStatus.rejected
    ];
    return all.find(item => String(item.id) === targetId) || null;
  }

  function formatPostConfirmLabel(post, postId) {
    const cleanTitle = String(post?.title || "").trim();
    return cleanTitle ? `„${cleanTitle}“ (ID: ${postId})` : `(ID: ${postId})`;
  }

  // Admin Post Details Preview Modal (preserves session, active filter, and Approve/Reject/Delete)
  const detailOverlay = document.createElement("div");
  detailOverlay.className = "modal-backdrop post-details-backdrop";
  detailOverlay.hidden = true;
  detailOverlay.innerHTML = `
    <section class="modal post-details-modal admin-detail-modal" role="dialog" aria-modal="true" aria-labelledby="adminDetailTitle">
      <div class="post-details-topbar">
        <button class="post-details-back" type="button">← უკან დაბრუნება</button>
        <button class="modal-close post-details-close" type="button" aria-label="დახურვა">×</button>
      </div>
      <div class="post-detail-gallery" hidden>
        <button class="post-detail-media-prev" type="button" aria-label="წინა მედია">‹</button>
        <div class="post-detail-media-viewport"></div>
        <button class="post-detail-media-next" type="button" aria-label="შემდეგი მედია">›</button>
        <span class="post-detail-media-count" aria-live="polite"></span>
      </div>
      <div class="post-detail-media-dots" role="tablist" aria-label="მედია გალერეის ინდიკატორები" hidden></div>
      <div class="post-detail-media-thumbs" role="tablist" aria-label="მედია მინიატურები" hidden></div>
      <div class="badge-row">
        <span class="moderation-pill admin-detail-mod-status"></span>
        <span class="badge admin-detail-listing-status"></span>
        <span class="badge blue admin-detail-category"></span>
        <span class="meta-pill admin-detail-date"></span>
      </div>
      <p class="admin-detail-author"></p>
      <h2 class="post-detail-title" id="adminDetailTitle"></h2>
      <p class="post-detail-description admin-detail-description"></p>
      <div class="post-detail-meta-list">
        <p class="post-detail-location admin-detail-location"></p>
        <a class="post-detail-phone admin-detail-phone" href="#" hidden></a>
      </div>
      <div class="admin-actions admin-detail-actions"></div>
    </section>`;
  document.body.appendChild(detailOverlay);

  const detailGallery = detailOverlay.querySelector(".post-detail-gallery");
  const detailViewport = detailOverlay.querySelector(".post-detail-media-viewport");
  const detailCount = detailOverlay.querySelector(".post-detail-media-count");
  const detailDots = detailOverlay.querySelector(".post-detail-media-dots");
  const detailThumbs = detailOverlay.querySelector(".post-detail-media-thumbs");
  const detailPrev = detailOverlay.querySelector(".post-detail-media-prev");
  const detailNext = detailOverlay.querySelector(".post-detail-media-next");
  const detailBack = detailOverlay.querySelector(".post-details-back");
  const detailClose = detailOverlay.querySelector(".post-details-close");
  const detailModStatus = detailOverlay.querySelector(".admin-detail-mod-status");
  const detailListingStatus = detailOverlay.querySelector(".admin-detail-listing-status");
  const detailCategory = detailOverlay.querySelector(".admin-detail-category");
  const detailDate = detailOverlay.querySelector(".admin-detail-date");
  const detailAuthor = detailOverlay.querySelector(".admin-detail-author");
  const detailTitle = detailOverlay.querySelector(".post-detail-title");
  const detailDescription = detailOverlay.querySelector(".admin-detail-description");
  const detailLocation = detailOverlay.querySelector(".admin-detail-location");
  const detailPhone = detailOverlay.querySelector(".admin-detail-phone");
  const detailActions = detailOverlay.querySelector(".admin-detail-actions");

  let detailMediaItems = [];
  let detailMediaIndex = 0;
  let activeDetailPost = null;

  function renderAdminDetailMedia() {
    const item = detailMediaItems[detailMediaIndex];
    if (!item) {
      detailViewport.replaceChildren();
      detailDots.replaceChildren();
      detailThumbs.replaceChildren();
      detailDots.hidden = true;
      detailThumbs.hidden = true;
      detailGallery.hidden = true;
      return;
    }
    detailGallery.hidden = false;
    let node;
    if (item.type === "video") {
      node = document.createElement("video");
      node.className = "post-detail-video post-detail-media-item";
      node.controls = true;
      node.playsInline = true;
      node.preload = "metadata";
      node.src = item.src;
    } else {
      node = document.createElement("img");
      node.className = "post-detail-image post-detail-media-item";
      node.src = item.src;
      node.alt = detailTitle.textContent || "";
    }
    detailViewport.replaceChildren(node);
    const hasMultiple = detailMediaItems.length > 1;
    detailGallery.classList.toggle("is-single", !hasMultiple);
    detailPrev.hidden = !hasMultiple;
    detailNext.hidden = !hasMultiple;
    detailCount.hidden = !hasMultiple;
    detailCount.textContent = `${detailMediaIndex + 1} / ${detailMediaItems.length}`;

    detailDots.replaceChildren();
    detailThumbs.replaceChildren();
    detailDots.hidden = !hasMultiple;
    detailThumbs.hidden = !hasMultiple;
    if (hasMultiple) {
      detailMediaItems.forEach((entry, idx) => {
        const isActive = idx === detailMediaIndex;
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = `post-detail-dot${isActive ? " is-active" : ""}`;
        dot.setAttribute("role", "tab");
        dot.setAttribute("aria-selected", String(isActive));
        dot.addEventListener("click", () => {
          detailMediaIndex = idx;
          renderAdminDetailMedia();
        });
        detailDots.appendChild(dot);

        const thumb = document.createElement("button");
        thumb.type = "button";
        thumb.className = `post-detail-thumb${isActive ? " is-active" : ""}${entry.type === "video" ? " is-video" : ""}`;
        thumb.setAttribute("role", "tab");
        thumb.setAttribute("aria-selected", String(isActive));
        if (entry.type === "video") {
          const v = document.createElement("video");
          v.src = entry.src;
          v.muted = true;
          v.preload = "metadata";
          const badge = document.createElement("span");
          badge.className = "post-detail-thumb-play";
          badge.textContent = "▶";
          thumb.append(v, badge);
        } else {
          const img = document.createElement("img");
          img.src = entry.src;
          img.alt = "";
          thumb.appendChild(img);
        }
        thumb.addEventListener("click", () => {
          detailMediaIndex = idx;
          renderAdminDetailMedia();
        });
        detailThumbs.appendChild(thumb);
      });
    }
  }

  function closeAdminDetailModal() {
    if (detailOverlay.hidden) return;
    detailOverlay.hidden = true;
    detailViewport.replaceChildren();
    detailMediaItems = [];
    detailMediaIndex = 0;
    activeDetailPost = null;
    document.body.style.overflow = "";
  }

  async function openAdminDetailModal(post) {
    if (!post) return;
    activeDetailPost = post;
    detailMediaItems = [];
    detailMediaIndex = 0;

    const statusText = post.status === "approved"
      ? "დადასტურებულია"
      : post.status === "rejected"
        ? "უარყოფილია"
        : "მოდერაციის მოლოდინში";
    detailModStatus.className = `moderation-pill moderation-${post.status}`;
    detailModStatus.textContent = statusText;

    const listingLabel = window.BMAPosts.getListingLabel(post);
    const statusMeta = window.BMAPosts?.getStatusMeta ? window.BMAPosts.getStatusMeta(post) : null;
    const isClosed = Boolean(window.BMAPosts?.isPostClosed?.(post));
    detailListingStatus.textContent = statusMeta ? `${statusMeta.icon} ${statusMeta.label}` : listingLabel;
    detailListingStatus.hidden = !(statusMeta?.label || listingLabel);
    detailListingStatus.className = `status-badge admin-detail-listing-status ${statusMeta?.badgeClass || "status-custom"}`;

    detailCategory.textContent = categoryLabels[post.category] || post.category || "";
    detailDate.textContent = post.date || "დღეს";
    detailAuthor.textContent = `${window.bmaLanguage?.() === "en" ? "Author:" : "ავტორი:"} ${post.authorName || "მომხმარებელი"} · ID: ${post.id}`;
    detailTitle.textContent = post.title || "";
    detailDescription.textContent = post.description || "";
    const displayAddr = post.formattedAddress || post.location || "";
    const mapsUrl = window.BMAPosts?.getGoogleMapsUrl ? window.BMAPosts.getGoogleMapsUrl(post) : "";
    detailLocation.replaceChildren();
    detailLocation.append(document.createTextNode(`📍 ${displayAddr} `));
    if (mapsUrl) {
      const ml = document.createElement("a");
      ml.className = "post-card-maps-link";
      ml.href = mapsUrl;
      ml.target = "_blank";
      ml.rel = "noopener noreferrer";
      ml.textContent = "Google Maps ↗";
      detailLocation.appendChild(ml);
    }

    const cleanPhone = String(post.phone || "").trim();
    if (isClosed) {
      detailPhone.hidden = false;
      detailPhone.removeAttribute("href");
      detailPhone.textContent = "🔒 განცხადება დახურულია — კონტაქტი გამორთულია";
    } else if (cleanPhone) {
      const telHref = cleanPhone.replace(/[^+\d]/g, "");
      detailPhone.textContent = `📞 ${cleanPhone}`;
      detailPhone.href = telHref ? `tel:${telHref}` : "#";
      detailPhone.hidden = false;
    } else {
      detailPhone.hidden = true;
      detailPhone.textContent = "";
      detailPhone.removeAttribute("href");
    }

    const seenUrls = new Set();
    const pushDetailMedia = (type, url) => {
      const clean = String(url || "").trim();
      if (!clean || seenUrls.has(clean)) return;
      const valid = type === "video"
        ? Boolean(window.BMAPosts?.isSafeMediaUrl?.(clean))
        : Boolean(safeImageUrl(clean));
      if (!valid) return;
      seenUrls.add(clean);
      detailMediaItems.push({ type, src: type === "video" ? clean : safeImageUrl(clean) });
    };
    if (Array.isArray(post.media)) {
      post.media.forEach(item => {
        if (!item || typeof item !== "object") return;
        pushDetailMedia(String(item.type || "").toLowerCase() === "video" ? "video" : "image", item.url || item.src);
      });
    }
    if (Array.isArray(post.photos)) post.photos.forEach(url => pushDetailMedia("image", url));
    if (post.photo) pushDetailMedia("image", post.photo);
    if (Array.isArray(post.videoUrls)) post.videoUrls.forEach(url => pushDetailMedia("video", url));
    if (post.videoUrl) pushDetailMedia("video", post.videoUrl);
    if (post.videoId) pushDetailMedia("video", post.videoId);
    renderAdminDetailMedia();

    detailActions.replaceChildren();
    if (post.status === "pending") {
      const approveBtn = document.createElement("button");
      approveBtn.type = "button";
      approveBtn.className = "approve-button";
      approveBtn.dataset.action = "approve";
      approveBtn.textContent = "დადასტურება";

      const rejectBtn = document.createElement("button");
      rejectBtn.type = "button";
      rejectBtn.className = "reject-button";
      rejectBtn.dataset.action = "reject";
      rejectBtn.textContent = "უარყოფა";

      detailActions.append(approveBtn, rejectBtn);
    }
    const toggleClosedBtn = document.createElement("button");
    toggleClosedBtn.type = "button";
    toggleClosedBtn.className = `post-close-toggle-button${isClosed ? " is-reopen" : ""}`;
    toggleClosedBtn.dataset.action = "toggle_closed";
    toggleClosedBtn.textContent = isClosed ? "თავიდან გახსნა" : "ნაპოვნია / დაიხურა";
    detailActions.appendChild(toggleClosedBtn);

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "reject-button";
    deleteBtn.dataset.action = "delete";
    deleteBtn.textContent = "წაშლა";
    detailActions.appendChild(deleteBtn);

    detailOverlay.hidden = false;
    document.body.style.overflow = "hidden";
    window.applyBmaLanguage?.();
    detailBack.focus();
  }

  detailPrev.addEventListener("click", () => {
    if (detailMediaItems.length < 2) return;
    detailMediaIndex = (detailMediaIndex - 1 + detailMediaItems.length) % detailMediaItems.length;
    renderAdminDetailMedia();
  });
  detailNext.addEventListener("click", () => {
    if (detailMediaItems.length < 2) return;
    detailMediaIndex = (detailMediaIndex + 1) % detailMediaItems.length;
    renderAdminDetailMedia();
  });
  detailBack.addEventListener("click", closeAdminDetailModal);
  detailClose.addEventListener("click", closeAdminDetailModal);
  detailOverlay.addEventListener("click", event => {
    if (event.target === detailOverlay) closeAdminDetailModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !detailOverlay.hidden) closeAdminDetailModal();
  });

  function setContainerActionsDisabled(container, disabled) {
    container?.querySelectorAll("button[data-action]").forEach(btn => {
      btn.disabled = disabled;
    });
  }

  async function executeAdminAction(action, postId, post, controlsContainer, closeOnSuccess = false) {
    const postLabel = formatPostConfirmLabel(post, postId);

    if (action === "approve") {
      setContainerActionsDisabled(controlsContainer, true);
      try {
        await window.BMAPosts.approvePost(postId);
        await renderModerationQueue();
        if (closeOnSuccess) closeAdminDetailModal();
        showAdminToast("განცხადება დადასტურდა და გამოქვეყნდა საიტზე.");
      } catch (error) {
        showAdminToast(error.message || "განცხადების დადასტურება ვერ მოხერხდა.");
      } finally {
        setContainerActionsDisabled(controlsContainer, false);
      }
      return;
    }

    if (action === "reject") {
      const confirmText = `უარვყოთ და სამუდამოდ წავშალოთ განცხადება ${postLabel} და მასთან დაკავშირებული მედია ფაილები? მოქმედების გაუქმება შეუძლებელია.`;
      if (!await window.BMAConfirm(confirmText)) return;

      setContainerActionsDisabled(controlsContainer, true);
      try {
        await window.BMAPosts.rejectPost(postId, { post });
        await renderModerationQueue();
        if (closeOnSuccess) closeAdminDetailModal();
        showAdminToast("განცხადება და მედია ფაილები სამუდამოდ წაიშალა.");
      } catch (error) {
        showAdminToast(error.message || "განცხადების უარყოფა და წაშლა ვერ მოხერხდა.");
      } finally {
        setContainerActionsDisabled(controlsContainer, false);
      }
      return;
    }

    if (action === "toggle_closed") {
      const nextClosed = !Boolean(window.BMAPosts?.isPostClosed?.(post));
      setContainerActionsDisabled(controlsContainer, true);
      try {
        await window.BMAPosts.setPostClosed(postId, nextClosed, { post, requireModerator: true });
        await renderModerationQueue();
        if (closeOnSuccess) closeAdminDetailModal();
        showAdminToast(nextClosed ? "განცხადება დაიხურა — კონტაქტი გამორთულია." : "განცხადება თავიდან გაიხსნა.");
      } catch (error) {
        showAdminToast(error.message || "სტატუსის შეცვლა ვერ მოხერხდა.");
      } finally {
        setContainerActionsDisabled(controlsContainer, false);
      }
      return;
    }

    if (action === "delete") {
      const confirmText = `წავშალოთ განცხადება ${postLabel} და მასთან დაკავშირებული მედია ფაილები სამუდამოდ? მოქმედების გაუქმება შეუძლებელია.`;
      if (!await window.BMAConfirm(confirmText)) return;

      setContainerActionsDisabled(controlsContainer, true);
      try {
        await window.BMAPosts.deletePost(postId, { post, requireModerator: true });
        await renderModerationQueue();
        if (closeOnSuccess) closeAdminDetailModal();
        showAdminToast("განცხადება და მედია ფაილები სამუდამოდ წაიშალა.");
      } catch (error) {
        showAdminToast(error.message || "განცხადების წაშლა ვერ მოხერხდა.");
      } finally {
        setContainerActionsDisabled(controlsContainer, false);
      }
    }
  }

  detailActions.addEventListener("click", async event => {
    const actionButton = event.target.closest("button[data-action]");
    if (!actionButton || !activeDetailPost) return;
    await executeAdminAction(
      actionButton.dataset.action,
      String(activeDetailPost.id),
      activeDetailPost,
      detailActions,
      true
    );
  });

  adminGrid.addEventListener("click", async event => {
    const actionButton = event.target.closest("button[data-action]");
    const card = event.target.closest(".admin-card");
    const postId = card?.dataset.postId;
    if (!postId) return;

    const post = findCachedPost(postId);
    if (!actionButton) {
      if (event.target.closest("video, a, .admin-actions")) return;
      openAdminDetailModal(post);
      return;
    }

    const action = actionButton.dataset.action;
    if (action === "details") {
      openAdminDetailModal(post);
      return;
    }

    await executeAdminAction(action, postId, post, card, false);
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !workspace.hidden && detailOverlay.hidden) {
      renderModerationQueue();
    }
  });

  refreshView();
})();
