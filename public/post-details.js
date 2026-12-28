(() => {
  const overlay = document.createElement("div");
  overlay.className = "modal-backdrop post-details-backdrop";
  overlay.hidden = true;
  const categoryLabels = {
    animals: "ცხოველები",
    books: "წიგნები",
    help: "სოციალური დახმარება",
    shelters: "თავშესაფარი",
    events: "მოვლენები"
  };

  overlay.innerHTML = `
    <section class="modal post-details-modal" role="dialog" aria-modal="true" aria-labelledby="postDetailTitle">
      <div class="post-details-topbar">
        <button class="post-details-back" type="button">← უკან დაბრუნება</button>
        <button class="modal-close post-details-close" type="button" aria-label="დახურვა">×</button>
      </div>
      <div class="post-detail-author" hidden></div>
      <div class="post-detail-gallery" hidden>
        <button class="post-detail-media-prev" type="button" aria-label="წინა მედია">‹</button>
        <div class="post-detail-media-viewport"></div>
        <button class="post-detail-media-next" type="button" aria-label="შემდეგი მედია">›</button>
        <span class="post-detail-media-count" aria-live="polite"></span>
      </div>
      <div class="post-detail-media-dots" role="tablist" aria-label="მედია გალერეის ინდიკატორები" hidden></div>
      <div class="post-detail-media-thumbs" role="tablist" aria-label="მედია მინიატურები" hidden></div>
      <div class="badge-row post-detail-badge-row">
        <span class="status-badge post-detail-status"></span>
        <span class="status-badge status-closed post-detail-closed-badge" hidden><span class="status-badge-icon" aria-hidden="true">🔒</span><span>დახურულია / ნაპოვნია</span></span>
        <span class="badge blue post-detail-category" hidden></span>
        <span class="meta-pill post-detail-date"></span>
      </div>
      <h2 class="post-detail-title" id="postDetailTitle"></h2>
      <p class="post-detail-description"></p>
      <div class="post-detail-meta-list">
        <p class="post-detail-location"></p>
        <div class="post-detail-map-host" hidden></div>
        <a class="post-detail-phone" href="#" hidden></a>
        <p class="post-closed-contact-notice post-detail-contact-locked" role="status" hidden>🔒 <span>განცხადება დახურულია — კონტაქტი გამორთულია</span></p>
      </div>
      <p class="post-detail-error" role="alert" hidden></p>
      <div class="post-detail-actions">
        <button class="share-button post-detail-share" type="button">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a3 3 0 1 0-2.83-4H15a3 3 0 0 0 .18 1.01L8.9 8.71a3 3 0 1 0 0 6.58l6.28 3.7A3 3 0 1 0 16 17a3 3 0 0 0-.2.01l-6.25-3.68a3.1 3.1 0 0 0 0-2.66l6.25-3.68A3 3 0 0 0 18 8z"/></svg>
          <span>გაზიარება</span>
        </button>
        <button class="post-close-toggle-button" type="button" hidden>ნაპოვნია / დაიხურა</button>
        <button class="post-edit-button" type="button" hidden>რედაქტირება</button>
        <button class="post-delete-button" type="button" hidden>განცხადების წაშლა</button>
      </div>
    </section>`;
  document.body.appendChild(overlay);

  const authorHost = overlay.querySelector(".post-detail-author");
  const gallery = overlay.querySelector(".post-detail-gallery");
  const mediaViewport = overlay.querySelector(".post-detail-media-viewport");
  const mediaCount = overlay.querySelector(".post-detail-media-count");
  const mediaDots = overlay.querySelector(".post-detail-media-dots");
  const mediaThumbs = overlay.querySelector(".post-detail-media-thumbs");
  const previousMediaButton = overlay.querySelector(".post-detail-media-prev");
  const nextMediaButton = overlay.querySelector(".post-detail-media-next");
  const status = overlay.querySelector(".post-detail-status");
  const closedBadge = overlay.querySelector(".post-detail-closed-badge");
  const categoryBadge = overlay.querySelector(".post-detail-category");
  const date = overlay.querySelector(".post-detail-date");
  const title = overlay.querySelector(".post-detail-title");
  const description = overlay.querySelector(".post-detail-description");
  const location = overlay.querySelector(".post-detail-location");
  const mapHost = overlay.querySelector(".post-detail-map-host");
  const phoneLink = overlay.querySelector(".post-detail-phone");
  const contactLockedNotice = overlay.querySelector(".post-detail-contact-locked");
  const shareButton = overlay.querySelector(".post-detail-share");
  const closeToggleButton = overlay.querySelector(".post-close-toggle-button");
  const editButton = overlay.querySelector(".post-edit-button");
  const deleteButton = overlay.querySelector(".post-delete-button");
  const errorMessage = overlay.querySelector(".post-detail-error");
  const backButton = overlay.querySelector(".post-details-back");
  const closeButton = overlay.querySelector(".post-details-close");

  let activePostId = "";
  let activeAuthorId = "";
  let activePostObj = null;
  let activeMedia = [];
  let activeMediaIndex = 0;
  let activeMediaNode = null;
  let activeVideoObjectUrl = null;
  let videoLoadToken = 0;
  let returnFocus = null;
  let closeTimer = null;

  const defaultDocTitle = document.title;
  const originalMetaValues = new Map();

  function setHeadMeta(selector, attr, value) {
    const el = document.querySelector(selector);
    if (!el) return;
    if (!originalMetaValues.has(selector)) {
      originalMetaValues.set(selector, el.getAttribute(attr) || "");
    }
    el.setAttribute(attr, value);
  }

  function syncListingHeadMeta(post) {
    if (!post) {
      document.title = defaultDocTitle;
      originalMetaValues.forEach((val, selector) => {
        const el = document.querySelector(selector);
        if (el) el.setAttribute("content", val);
      });
      return;
    }
    const statusMeta = window.BMAPosts?.getStatusMeta?.(post);
    const closed = Boolean(window.BMAPosts?.isPostClosed?.(post));
    const prefix = [statusMeta?.label, closed ? "დახურულია" : ""].filter(Boolean).join(" · ");
    const fullTitle = prefix ? `${prefix} — ${post.title || ""} | BMA` : `${post.title || "BMA | ბმა"}`;
    const desc = [prefix ? `[${prefix}]` : "", post.formattedAddress || post.location || "", post.description || ""]
      .filter(Boolean)
      .join(" — ")
      .slice(0, 200);
    const mediaItems = toDetailMediaItems(post);
    const imgUrl = mediaItems.find(item => item.type === "image")?.src || `${window.location.origin}/assets/aistudio/BMA22_952c2852.png`;
    const shareUrl = buildShareUrl(post.id);

    document.title = fullTitle;
    setHeadMeta('meta[name="description"]', "content", desc);
    setHeadMeta('meta[property="og:title"]', "content", fullTitle);
    setHeadMeta('meta[property="og:description"]', "content", desc);
    setHeadMeta('meta[property="og:url"]', "content", shareUrl);
    setHeadMeta('meta[property="og:image"]', "content", imgUrl);
    setHeadMeta('meta[property="og:type"]', "content", "article");
  }

  function applyStatusAndClosedState(rawLabel, closed) {
    const cleanLabel = String(rawLabel || "").trim();
    const meta = window.BMAPosts?.getStatusMeta ? window.BMAPosts.getStatusMeta(cleanLabel) : null;
    status.className = `status-badge post-detail-status ${meta?.badgeClass || "status-custom"}`;
    status.replaceChildren();
    if (cleanLabel) {
      const isEn = window.bmaLanguage?.() === "en";
      if (meta?.icon) {
        const icon = document.createElement("span");
        icon.className = "status-badge-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = meta.icon;
        status.appendChild(icon);
      }
      const text = document.createElement("span");
      text.textContent = isEn ? (meta?.labelEn || cleanLabel) : cleanLabel;
      status.appendChild(text);
      status.hidden = false;
    } else {
      status.hidden = true;
    }
    closedBadge.hidden = !closed;
    if (closeToggleButton) {
      const isEn = window.bmaLanguage?.() === "en";
      closeToggleButton.textContent = closed
        ? (isEn ? "Reopen Listing" : "თავიდან გახსნა")
        : (isEn ? "Found / Closed" : "ნაპოვნია / დაიხურა");
      closeToggleButton.classList.toggle("is-reopen", closed);
    }
  }

  function renderDetailMiniMap({ lat, lng, address, title: postTitle }) {
    if (!mapHost) return;
    if (window.BMAMaps?.mountDetailMiniMap) {
      window.BMAMaps.mountDetailMiniMap(mapHost, { lat, lng, address, title: postTitle });
      return;
    }
    mapHost.replaceChildren();
    mapHost.hidden = true;
  }

  function canManageActivePost(authorId) {
    const user = window.BMAAuth?.currentUser?.();
    const isOwner = Boolean(user && authorId && String(user.id) === String(authorId));
    const isModEmail = Boolean(user?.email && String(user.email).toLowerCase() === "miminoshvililuka002@gmail.com");
    return isOwner || isModEmail;
  }

  function setError(message = "") {
    errorMessage.textContent = message;
    errorMessage.hidden = !message;
    window.applyBmaLanguage?.();
  }

  function showDetailToast(message) {
    let toast = document.getElementById("toast") || document.querySelector(".toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "toast";
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    window.applyBmaLanguage?.();
    toast.classList.add("show");
    clearTimeout(showDetailToast.timer);
    showDetailToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function isSafeImg(value) {
    if (window.BMAPosts?.isSafeImageSrc) return window.BMAPosts.isSafeImageSrc(value);
    if (typeof value !== "string") return false;
    const trimmed = value.trim();
    return Boolean(trimmed && (trimmed.startsWith("data:image/") || /^https?:\/\//i.test(trimmed)));
  }

  function renderAuthor(authorId, rawName, rawAvatar, rawLocation = "") {
    const profile = authorId ? window.BMAAuth?.findUser?.(authorId) : null;
    const profileName = String(profile?.name || "").trim();
    const fallbackName = String(rawName || "").trim();
    const name = (profileName && profileName !== "მომხმარებელი")
      ? profileName
      : ((fallbackName && fallbackName !== "მომხმარებელი") ? fallbackName : (profileName || fallbackName));
    const avatar = profile?.profilePicture || profile?.avatar || rawAvatar || "";
    const authorLoc = String(profile?.location || rawLocation || "").trim();
    authorHost.replaceChildren();
    if (!authorId && !name) {
      authorHost.hidden = true;
      return;
    }

    const wrapper = authorId ? document.createElement("a") : document.createElement("div");
    wrapper.className = "post-author";
    if (authorId) wrapper.href = `profile.html?user=${encodeURIComponent(authorId)}`;

    if (isSafeImg(avatar)) {
      const img = document.createElement("img");
      img.src = avatar;
      img.alt = "";
      wrapper.appendChild(img);
    } else {
      const fallback = document.createElement("span");
      fallback.className = "post-author-fallback";
      fallback.textContent = window.BMAAuth?.initials?.(name || "მ") || "B";
      wrapper.appendChild(fallback);
    }

    const label = document.createElement("span");
    label.textContent = name || "მომხმარებელი";
    wrapper.appendChild(label);
    if (authorLoc) {
      wrapper.title = `${name || "მომხმარებელი"} · ${authorLoc}`;
    }
    authorHost.appendChild(wrapper);
    authorHost.hidden = false;
  }

  function releaseActiveMedia() {
    videoLoadToken++;
    if (activeMediaNode instanceof HTMLVideoElement) {
      try { activeMediaNode.pause(); } catch {}
    }
    if (activeVideoObjectUrl) URL.revokeObjectURL(activeVideoObjectUrl);
    activeVideoObjectUrl = null;
    activeMedia = [];
    activeMediaIndex = 0;
    activeMediaNode = null;
    gallery.classList.remove("is-single");
    mediaViewport.replaceChildren();
    mediaDots.replaceChildren();
    mediaThumbs.replaceChildren();
    mediaDots.hidden = true;
    mediaThumbs.hidden = true;
    gallery.hidden = true;
  }

  function renderGalleryIndicators() {
    const hasMultiple = activeMedia.length > 1;
    mediaDots.replaceChildren();
    mediaThumbs.replaceChildren();
    mediaDots.hidden = !hasMultiple;
    mediaThumbs.hidden = !hasMultiple;
    if (!hasMultiple) return;

    activeMedia.forEach((item, index) => {
      const isActive = index === activeMediaIndex;

      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = `post-detail-dot${isActive ? " is-active" : ""}`;
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-selected", String(isActive));
      dot.setAttribute("aria-label", `${index + 1} / ${activeMedia.length}`);
      dot.addEventListener("click", () => goToMedia(index));
      mediaDots.appendChild(dot);

      const thumb = document.createElement("button");
      thumb.type = "button";
      thumb.className = `post-detail-thumb${isActive ? " is-active" : ""}${item.type === "video" ? " is-video" : ""}`;
      thumb.setAttribute("role", "tab");
      thumb.setAttribute("aria-selected", String(isActive));
      thumb.setAttribute("aria-label", item.type === "video" ? `ვიდეო ${index + 1}` : `ფოტო ${index + 1}`);
      if (item.type === "video") {
        const vidPreview = document.createElement("video");
        vidPreview.src = item.src;
        vidPreview.muted = true;
        vidPreview.preload = "metadata";
        vidPreview.playsInline = true;
        const playBadge = document.createElement("span");
        playBadge.className = "post-detail-thumb-play";
        playBadge.setAttribute("aria-hidden", "true");
        playBadge.textContent = "▶";
        thumb.append(vidPreview, playBadge);
      } else {
        const imgPreview = document.createElement("img");
        imgPreview.src = item.src;
        imgPreview.alt = "";
        thumb.appendChild(imgPreview);
      }
      thumb.addEventListener("click", () => goToMedia(index));
      mediaThumbs.appendChild(thumb);
    });
  }

  function renderActiveMedia(direction = 0) {
    const media = activeMedia[activeMediaIndex];
    if (!media) {
      gallery.hidden = true;
      mediaDots.hidden = true;
      mediaThumbs.hidden = true;
      return;
    }

    gallery.hidden = false;
    if (activeMediaNode instanceof HTMLVideoElement) {
      try { activeMediaNode.pause(); } catch {}
    }
    let mediaNode;
    if (media.type === "video") {
      mediaNode = document.createElement("video");
      mediaNode.className = "post-detail-video";
      mediaNode.controls = true;
      mediaNode.playsInline = true;
      mediaNode.preload = "metadata";
    } else {
      mediaNode = document.createElement("img");
      mediaNode.className = "post-detail-image";
      mediaNode.alt = title.textContent;
    }
    mediaNode.classList.add("post-detail-media-item");
    mediaNode.src = media.src;

    const previousNode = activeMediaNode;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (previousNode && direction && !reduceMotion) {
      const enterClass = direction > 0 ? "media-slide-in-from-right" : "media-slide-in-from-left";
      const exitClass = direction > 0 ? "media-slide-out-to-left" : "media-slide-out-to-right";
      mediaNode.classList.add(enterClass);
      mediaViewport.appendChild(mediaNode);
      previousNode.classList.add(exitClass);
      window.setTimeout(() => {
        previousNode.remove();
        mediaNode.classList.remove(enterClass);
      }, 240);
    } else {
      mediaViewport.replaceChildren(mediaNode);
    }
    activeMediaNode = mediaNode;

    const hasMultiple = activeMedia.length > 1;
    gallery.classList.toggle("is-single", !hasMultiple);
    previousMediaButton.hidden = !hasMultiple;
    nextMediaButton.hidden = !hasMultiple;
    mediaCount.hidden = !hasMultiple;
    mediaCount.textContent = `${activeMediaIndex + 1} / ${activeMedia.length}`;
    renderGalleryIndicators();
  }

  function goToMedia(index) {
    if (activeMedia.length < 2) return;
    const clamped = ((index % activeMedia.length) + activeMedia.length) % activeMedia.length;
    if (clamped === activeMediaIndex) return;
    const direction = clamped > activeMediaIndex ? 1 : -1;
    activeMediaIndex = clamped;
    renderActiveMedia(direction);
  }

  function showMedia(direction) {
    if (activeMedia.length < 2) return;
    activeMediaIndex = (activeMediaIndex + direction + activeMedia.length) % activeMedia.length;
    renderActiveMedia(direction);
  }

  function setDetailPhone(rawPhone, isClosed = false) {
    if (isClosed) {
      phoneLink.hidden = true;
      phoneLink.textContent = "";
      phoneLink.removeAttribute("href");
      if (contactLockedNotice) contactLockedNotice.hidden = false;
      return;
    }
    if (contactLockedNotice) contactLockedNotice.hidden = true;
    const cleanPhone = String(rawPhone || "").trim();
    if (!cleanPhone) {
      phoneLink.hidden = true;
      phoneLink.textContent = "";
      phoneLink.removeAttribute("href");
      return;
    }
    const telHref = cleanPhone.replace(/[^+\d]/g, "");
    phoneLink.textContent = `📞 ${cleanPhone}`;
    phoneLink.href = telHref ? `tel:${telHref}` : "#";
    phoneLink.hidden = false;
  }

  function toDetailMediaItems(postObj) {
    if (window.BMAPosts?.getPostMediaItems) {
      return window.BMAPosts.getPostMediaItems(postObj).map(item => ({
        type: item.type,
        src: item.url
      }));
    }
    const savedMedia = [];
    const seenUrls = new Set();
    const pushMedia = (type, url) => {
      const clean = String(url || "").trim();
      if (!clean || seenUrls.has(clean)) return;
      if (type === "video" ? !window.BMAPosts?.isSafeMediaUrl?.(clean) : !isSafeImg(clean)) return;
      seenUrls.add(clean);
      savedMedia.push({ type, src: clean });
    };
    if (Array.isArray(postObj?.media)) {
      postObj.media.forEach(item => {
        if (!item || typeof item !== "object") return;
        pushMedia(String(item.type || "").toLowerCase() === "video" ? "video" : "image", item.url || item.src);
      });
    }
    (Array.isArray(postObj?.photos) ? postObj.photos : []).forEach(url => pushMedia("image", url));
    if (postObj?.photo) pushMedia("image", postObj.photo);
    (Array.isArray(postObj?.videoUrls) ? postObj.videoUrls : []).forEach(url => pushMedia("video", url));
    if (postObj?.videoUrl) pushMedia("video", postObj.videoUrl);
    if (postObj?.videoId) pushMedia("video", postObj.videoId);
    return savedMedia;
  }

  async function loadPostMedia(card) {
    const postId = activePostId;
    const token = videoLoadToken;
    const carousel = card.querySelector(".post-media-carousel");
    const initialSlideIndex = Number(carousel?.dataset.activeIndex || 0);
    const cardMediaNodes = Array.from(card.querySelectorAll(".feed-media-slide img.post-image, .feed-media-slide video.post-image, img.post-image, video.post-image"));
    const seenCardSrc = new Set();
    const cardMedia = [];
    cardMediaNodes.forEach(node => {
      const isVideo = node.tagName === "VIDEO";
      const src = node.currentSrc || node.getAttribute("src") || node.src || "";
      if (!src || seenCardSrc.has(src)) return;
      if (isVideo ? !window.BMAPosts?.isSafeMediaUrl?.(src) : !isSafeImg(src)) return;
      seenCardSrc.add(src);
      cardMedia.push({ type: isVideo ? "video" : "image", src });
    });

    activeMedia = cardMedia;
    activeMediaIndex = initialSlideIndex >= 0 && initialSlideIndex < cardMedia.length ? initialSlideIndex : 0;
    renderActiveMedia();

    if (!window.BMAPosts) return;
    try {
      const storedPost = await window.BMAPosts.getPostById(postId);
      if (!storedPost || activePostId !== postId || videoLoadToken !== token || overlay.hidden) return;
      activePostObj = storedPost;
      const closed = Boolean(window.BMAPosts?.isPostClosed?.(storedPost));
      const rawStatus = window.BMAPosts?.getListingLabel?.(storedPost) || storedPost.listingStatus || "";
      applyStatusAndClosedState(rawStatus, closed);
      if (storedPost.title) title.textContent = storedPost.title;
      if (storedPost.description) description.textContent = storedPost.description;
      const displayAddr = storedPost.formattedAddress || storedPost.location || "";
      if (displayAddr) location.textContent = `📍 ${displayAddr}`;
      const catLabel = categoryLabels[storedPost.category] || "";
      if (catLabel) {
        categoryBadge.textContent = catLabel;
        categoryBadge.hidden = false;
      }
      renderAuthor(
        storedPost.authorId || card.dataset.authorId || "",
        storedPost.authorName || card.dataset.authorName || "",
        storedPost.authorAvatar || card.dataset.authorAvatar || "",
        storedPost.authorLocation || card.dataset.authorLocation || ""
      );
      setDetailPhone(storedPost.phone || card.dataset.phone || "", closed);
      renderDetailMiniMap({
        lat: storedPost.lat,
        lng: storedPost.lng,
        address: displayAddr,
        title: storedPost.title || ""
      });
      const canManage = canManageActivePost(storedPost.authorId || card.dataset.authorId || "");
      closeToggleButton.hidden = !canManage;
      editButton.hidden = !(canManage && typeof window.BMAOpenEditPostModal === "function");
      syncListingHeadMeta(storedPost);

      const savedMedia = toDetailMediaItems(storedPost);
      if (!savedMedia.length && cardMedia.length) {
        savedMedia.push(...cardMedia);
      }

      activeMedia = savedMedia;
      activeMediaIndex = initialSlideIndex >= 0 && initialSlideIndex < savedMedia.length ? initialSlideIndex : 0;
      renderActiveMedia();

      if (savedMedia.some(item => item.type === "video") || !storedPost.videoId || window.BMAPosts?.isSafeMediaUrl?.(storedPost.videoId)) return;
      if (!window.BMAPostMedia?.getVideo) return;
      const blob = await window.BMAPostMedia.getVideo(storedPost.videoId);
      if (!blob) throw new Error("ვიდეო ვერ მოიძებნა.");
      if (activePostId !== postId || videoLoadToken !== token || overlay.hidden) return;
      activeVideoObjectUrl = URL.createObjectURL(blob);
      activeMedia.push({ type: "video", src: activeVideoObjectUrl });
      renderActiveMedia();
    } catch (error) {
      if (activePostId === postId && videoLoadToken === token) {
        setError(error.message || "ვიდეოს ჩატვირთვა ვერ მოხერხდა.");
      }
    }
  }

  function buildShareUrl(postId) {
    try {
      return `${window.location.origin}/posts/${encodeURIComponent(String(postId))}`;
    } catch {
      return window.location.href;
    }
  }

  async function sharePost(postId, postTitle) {
    const shareUrl = buildShareUrl(postId);
    const shareText = String(postTitle || "BMA | ბმა").trim();
    try {
      if (navigator.share) {
        await navigator.share({ title: shareText, url: shareUrl });
        return;
      }
    } catch (error) {
      if (error && error.name === "AbortError") return;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showDetailToast("ბმული დაკოპირდა.");
        return;
      }
    } catch {
      // Fallback below.
    }
    const temp = document.createElement("textarea");
    temp.value = shareUrl;
    temp.setAttribute("readonly", "");
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand("copy");
      showDetailToast("ბმული დაკოპირდა.");
    } catch {
      showDetailToast("ბმულის კოპირება ვერ მოხერხდა.");
    } finally {
      temp.remove();
    }
  }

  window.BMASharePost = sharePost;

  function updatePostQueryParam(postId) {
    try {
      const url = new URL(window.location.href);
      if (postId) url.searchParams.set("post", String(postId));
      else url.searchParams.delete("post");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Ignore history errors.
    }
  }

  function closeModal() {
    if (overlay.hidden || overlay.classList.contains("is-closing")) return;
    overlay.classList.add("is-closing");
    releaseActiveMedia();
    if (mapHost) {
      mapHost.replaceChildren();
      mapHost.hidden = true;
    }
    syncListingHeadMeta(null);
    updatePostQueryParam("");
    activePostId = "";
    activeAuthorId = "";
    activePostObj = null;
    const focusTarget = returnFocus;
    returnFocus = null;
    closeTimer = window.setTimeout(() => {
      overlay.hidden = true;
      overlay.classList.remove("is-closing");
      document.body.style.overflow = "";
      closeTimer = null;
      focusTarget?.focus();
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180);
  }

  function openModal(card, trigger) {
    if (closeTimer) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
      overlay.classList.remove("is-closing");
    }
    activePostId = String(card.dataset.id || "");
    activeAuthorId = String(card.dataset.authorId || "");
    activePostObj = null;
    if (!activePostId) {
      setError("განცხადების ამოცნობა ვერ მოხერხდა.");
      return;
    }
    returnFocus = trigger;

    const rawLabel = card.dataset.listingStatus || card.querySelector(".status-badge:not(.status-closed), .badge")?.textContent || "";
    const isClosed = card.dataset.isClosed === "true" || card.classList.contains("is-closed");
    applyStatusAndClosedState(rawLabel, isClosed);

    const catLabel = card.dataset.categoryLabel || categoryLabels[card.dataset.category] || "";
    if (catLabel) {
      categoryBadge.textContent = catLabel;
      categoryBadge.hidden = false;
    } else {
      categoryBadge.hidden = true;
      categoryBadge.textContent = "";
    }
    date.textContent = card.matches(".mini-card")
      ? ""
      : card.querySelector(".meta-pill")?.textContent || "";
    title.textContent = card.querySelector("h3")?.textContent || "";
    description.textContent = card.querySelector(".post-text > p, .post-card > p, .mini-card > p, .listing-card > p")?.textContent || "";
    const addrText = card.dataset.formattedAddress
      || (card.querySelector(".post-card-address, .card-location, .listing-meta")?.textContent || "").replace(/^📍\s*/, "");
    location.textContent = addrText ? `📍 ${addrText}` : "";
    renderAuthor(
      card.dataset.authorId || "",
      card.dataset.authorName || card.querySelector(".post-author span:last-child")?.textContent || "",
      card.dataset.authorAvatar || card.querySelector(".post-author img")?.src || "",
      card.dataset.authorLocation || ""
    );
    setDetailPhone(card.dataset.phone || "", isClosed);
    renderDetailMiniMap({
      lat: card.dataset.lat || null,
      lng: card.dataset.lng || null,
      address: addrText,
      title: title.textContent
    });
    releaseActiveMedia();
    loadPostMedia(card);

    const canManage = canManageActivePost(card.dataset.authorId || card.dataset.userId || "");
    const canDelete = window.BMAAuth?.canDeletePost
      ? window.BMAAuth.canDeletePost({
          authorId: card.dataset.authorId || "",
          userId: card.dataset.userId || ""
        })
      : canManage;
    closeToggleButton.hidden = !canManage;
    editButton.hidden = !(canManage && typeof window.BMAOpenEditPostModal === "function");
    deleteButton.hidden = !canDelete;
    setError();
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    updatePostQueryParam(activePostId);
    window.applyBmaLanguage?.();
    backButton.focus();
  }

  document.addEventListener("click", event => {
    const explicitTrigger = event.target.closest(".details-button, .secondary-card-button, .post-image");
    if (explicitTrigger) {
      if (explicitTrigger.tagName === "VIDEO") return;
      const card = explicitTrigger.closest(".post-card, .mini-card, .listing-card");
      if (!card) return;
      event.preventDefault();
      openModal(card, explicitTrigger);
      return;
    }

    const interactiveControl = event.target.closest(
      "button, a, video, input, select, textarea, .favorite, .share-button, .post-delete-button, .call-button, .post-author, .card-footer, .listing-actions, .feed-media-prev, .feed-media-next, .feed-media-dot, .feed-media-dots"
    );
    if (interactiveControl) return;
    const card = event.target.closest(".post-card, .mini-card, .listing-card");
    if (!card) return;
    event.preventDefault();
    openModal(card, card);
  });

  backButton.addEventListener("click", closeModal);
  closeButton.addEventListener("click", closeModal);
  previousMediaButton.addEventListener("click", () => showMedia(-1));
  nextMediaButton.addEventListener("click", () => showMedia(1));
  shareButton.addEventListener("click", () => {
    if (!activePostId) return;
    sharePost(activePostId, title.textContent);
  });
  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeModal();
  });
  document.addEventListener("keydown", event => {
    if (overlay.hidden) return;
    if (event.key === "Escape") {
      closeModal();
      return;
    }
    const targetTag = event.target?.tagName;
    if (targetTag === "INPUT" || targetTag === "TEXTAREA" || targetTag === "SELECT") return;
    if (event.key === "ArrowLeft") showMedia(-1);
    else if (event.key === "ArrowRight") showMedia(1);
  });

  closeToggleButton?.addEventListener("click", async () => {
    if (!activePostId || !window.BMAPosts?.setPostClosed) return;
    const currentlyClosed = Boolean(activePostObj ? window.BMAPosts.isPostClosed(activePostObj) : !closedBadge.hidden);
    const nextClosed = !currentlyClosed;
    closeToggleButton.disabled = true;
    setError();
    try {
      await window.BMAPosts.setPostClosed(activePostId, nextClosed, { post: activePostObj });
      if (activePostObj) {
        activePostObj = { ...activePostObj, isClosed: nextClosed };
      }
      const rawLabel = activePostObj ? window.BMAPosts.getListingLabel(activePostObj) : status.textContent;
      applyStatusAndClosedState(rawLabel, nextClosed);
      setDetailPhone(activePostObj?.phone || "", nextClosed);
      showDetailToast(nextClosed ? "განცხადება დაიხურა — კონტაქტი გამორთულია." : "განცხადება თავიდან გაიხსნა.");
      if (activePostObj) syncListingHeadMeta(activePostObj);
    } catch (error) {
      setError(error.message || "სტატუსის შეცვლა ვერ მოხერხდა.");
    } finally {
      closeToggleButton.disabled = false;
    }
  });

  editButton?.addEventListener("click", async () => {
    if (!activePostId || typeof window.BMAOpenEditPostModal !== "function") return;
    const targetPost = activePostObj || await window.BMAPosts?.getPostById?.(activePostId);
    if (!targetPost) {
      setError("განცხადების ჩატვირთვა ვერ მოხერხდა.");
      return;
    }
    closeModal();
    window.BMAOpenEditPostModal(targetPost);
  });

  deleteButton.addEventListener("click", async () => {
    if (deleteButton.disabled) return;
    const candidate = activePostObj || {
      id: activePostId,
      authorId: activeAuthorId || "",
      userId: activePostObj?.userId || ""
    };
    const canDelete = window.BMAAuth?.canDeletePost
      ? window.BMAAuth.canDeletePost(candidate)
      : canManageActivePost(activeAuthorId || activePostObj?.userId || "");
    if (!activePostId || !canDelete) {
      const msg = "განცხადება ვერ მოიძებნა ან წაშლის უფლება არ გაქვთ.";
      setError(msg);
      showDetailToast(msg);
      return;
    }

    const isEnglish = window.bmaLanguage?.() === "en";
    const confirmMessage = isEnglish
      ? "Delete this post permanently? This action cannot be undone."
      : "დარწმუნებული ხართ, რომ გსურთ განცხადების სამუდამოდ წაშლა? ამ მოქმედების გაუქმება შეუძლებელია.";
    if (!await window.BMAConfirm(confirmMessage, {
      title: isEnglish ? "Delete post" : "განცხადების წაშლა",
      confirmLabel: isEnglish ? "Delete" : "წაშლა",
      cancelLabel: isEnglish ? "Cancel" : "გაუქმება"
    })) return;

    const originalLabel = deleteButton.textContent;
    setError();
    deleteButton.disabled = true;
    deleteButton.classList.add("is-deleting");
    deleteButton.textContent = isEnglish ? "Deleting..." : "იშლება...";
    try {
      await window.BMAAuth.deletePost(activePostId, candidate);
      closeModal();
      showDetailToast("განცხადება სამუდამოდ წაიშალა.");
    } catch (error) {
      console.error("[BMA Detail Delete Failed]", { postId: activePostId, message: error?.message });
      const msg = error.message || "განცხადების წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.";
      setError(msg);
      showDetailToast(msg);
    } finally {
      deleteButton.disabled = false;
      deleteButton.classList.remove("is-deleting");
      deleteButton.textContent = originalLabel;
      window.applyBmaLanguage?.();
    }
  });

  const pathPostMatch = window.location.pathname.match(/^\/(?:posts|listings)\/([a-zA-Z0-9_-]+)\/?$/);
  const requestedPostId = window.BMA_INITIAL_POST_ID
    || (pathPostMatch ? decodeURIComponent(pathPostMatch[1]) : "")
    || new URLSearchParams(window.location.search).get("post");
  let openedRequestedPost = false;
  let fetchedRequestedPost = false;
  async function tryOpenRequestedPost() {
    if (!requestedPostId || openedRequestedPost) return;
    const targetCard = Array.from(document.querySelectorAll(".post-card, .mini-card, .listing-card"))
      .find(card => String(card.dataset.id) === String(requestedPostId));
    if (targetCard) {
      openedRequestedPost = true;
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      targetCard.scrollIntoView({ behavior, block: "center" });
      openModal(targetCard, targetCard);
      return;
    }
    if (!fetchedRequestedPost && window.BMAPosts?.getPostById) {
      fetchedRequestedPost = true;
      try {
        const directPost = await window.BMAPosts.getPostById(requestedPostId);
        if (directPost && !openedRequestedPost) {
          openedRequestedPost = true;
          window.BMAOpenPostDetail(directPost.id, directPost);
        }
      } catch {
        // Ignore missing deep-linked post errors.
      }
    }
  }

  window.BMAOpenPostDetail = (postId, postObj) => {
    const targetCard = Array.from(document.querySelectorAll(".post-card, .mini-card, .listing-card"))
      .find(card => String(card.dataset.id) === String(postId));
    if (targetCard) {
      openModal(targetCard, targetCard);
      return;
    }
    if (!postObj) return;
    if (closeTimer) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
      overlay.classList.remove("is-closing");
    }
    activePostId = String(postObj.id || postId);
    activeAuthorId = String(postObj.authorId || "");
    activePostObj = postObj;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const listingLabel = window.BMAPosts?.getListingLabel?.(postObj) || postObj.listingStatus || "";
    const isClosed = Boolean(window.BMAPosts?.isPostClosed?.(postObj));
    applyStatusAndClosedState(listingLabel, isClosed);
    const catLabel = categoryLabels[postObj.category] || "";
    if (catLabel) {
      categoryBadge.textContent = catLabel;
      categoryBadge.hidden = false;
    } else {
      categoryBadge.hidden = true;
      categoryBadge.textContent = "";
    }
    date.textContent = postObj.date || "დღეს";
    title.textContent = postObj.title || "";
    description.textContent = postObj.description || "";
    const displayAddr = postObj.formattedAddress || postObj.location || "";
    location.textContent = displayAddr ? `📍 ${displayAddr}` : "";
    renderAuthor(
      postObj.authorId || "",
      postObj.authorName || "",
      postObj.authorAvatar || "",
      postObj.authorLocation || ""
    );
    setDetailPhone(postObj.phone || "", isClosed);
    renderDetailMiniMap({
      lat: postObj.lat,
      lng: postObj.lng,
      address: displayAddr,
      title: postObj.title || ""
    });
    releaseActiveMedia();

    activeMedia = toDetailMediaItems(postObj);
    activeMediaIndex = 0;
    renderActiveMedia();

    const canManage = canManageActivePost(postObj.authorId || postObj.userId || "");
    const canDelete = window.BMAAuth?.canDeletePost ? window.BMAAuth.canDeletePost(postObj) : canManage;
    closeToggleButton.hidden = !canManage;
    editButton.hidden = !(canManage && typeof window.BMAOpenEditPostModal === "function");
    deleteButton.hidden = !canDelete;
    setError();
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    syncListingHeadMeta(postObj);
    updatePostQueryParam(activePostId);
    window.applyBmaLanguage?.();
    backButton.focus();
  };

  tryOpenRequestedPost();
  document.addEventListener("bma:postsrendered", tryOpenRequestedPost);
})();
