const pageConfig = document.body.dataset.page;
const pageGrid = document.querySelector(".page-grid");

if (pageGrid) {
  const getListingLabel = post => window.BMAPosts
    ? window.BMAPosts.getListingLabel(post)
    : (post.listingStatus || "");
  const animalCategoryByStatus = {
    "დაკარგული": "lost",
    "ნაპოვნი": "found",
    "ჩუქდება": "adoption",
    "შვილად აყვანა": "adoption",
    "გაცემული": "adoption",
    "დახმარება": "help",
    "დახმარება სჭირდება": "help",
    "საჭიროა დახმარება": "help"
  };
  const categoryFilters = {
    books: {
      "გაიცემა": "give",
      "გაცემული": "give",
      "გაცვლა": "exchange",
      "ძიება": "looking",
      "ვეძებ": "looking"
    },
    help: {
      "დახმარება სჭირდება": "request",
      "მატერიალური დახმარება": "material",
      "დახმარება": "material",
      "გაცემული": "material",
      "საყოფაცხოვრებო ნივთები": "material"
    },
    shelters: {
      "ბავშვების სახლი": "children",
      "მოხუცთა სახლი": "elderly",
      "ცხოველთა სახლი": "animals"
    },
    events: {
      "თავშესაფარში ვიზიტი": "shelter",
      "თავშესაფრის ვიზიტი": "shelter",
      "სხვა": "other",
      "მოხალისეობა": "volunteer"
    }
  };
  const defaultCategory = {
    books: "give",
    help: "request",
    shelters: "children",
    events: "other"
  }[pageConfig] || "other";

  const renderPagePostCard = post => {
    const listingLabel = getListingLabel(post);
    const statusMeta = window.BMAPosts?.getStatusMeta ? window.BMAPosts.getStatusMeta(post) : null;
    const isClosed = Boolean(window.BMAPosts?.isPostClosed?.(post));
    const displayAddr = String(post.formattedAddress || post.location || "").trim();
    const mapsUrl = window.BMAPosts?.getGoogleMapsUrl ? window.BMAPosts.getGoogleMapsUrl(post) : "";

    const card = document.createElement("article");
    card.className = `listing-card${isClosed ? " is-closed" : ""}`;
    card.dataset.id = String(post.id);
    card.dataset.authorId = post.authorId || "";
    card.dataset.authorName = post.authorName || "";
    card.dataset.authorAvatar = post.authorAvatar || "";
    card.dataset.authorLocation = post.authorLocation || "";
    card.dataset.listingStatus = listingLabel;
    card.dataset.statusKey = statusMeta?.key || "";
    card.dataset.isClosed = isClosed ? "true" : "false";
    card.dataset.lat = post.lat != null && Number.isFinite(Number(post.lat)) ? String(post.lat) : "";
    card.dataset.lng = post.lng != null && Number.isFinite(Number(post.lng)) ? String(post.lng) : "";
    card.dataset.formattedAddress = displayAddr;
    card.dataset.phone = isClosed ? "" : String(post.phone || "").trim();
    card.dataset.category = pageConfig === "animals"
      ? animalCategoryByStatus[listingLabel] || statusMeta?.key || "other"
      : categoryFilters[pageConfig]?.[listingLabel] || defaultCategory;

    const badgeRow = document.createElement("div");
    badgeRow.className = "badge-row";
    if (statusMeta && statusMeta.label) {
      const badge = document.createElement("span");
      badge.className = `status-badge ${statusMeta.badgeClass}`;
      const iconSpan = document.createElement("span");
      iconSpan.className = "status-badge-icon";
      iconSpan.setAttribute("aria-hidden", "true");
      iconSpan.textContent = statusMeta.icon;
      const textSpan = document.createElement("span");
      textSpan.textContent = statusMeta.label;
      badge.append(iconSpan, textSpan);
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
      closedPill.textContent = window.bmaLanguage?.() === "en" ? "🔒 Closed / Found" : "🔒 დახურულია / ნაპოვნია";
      badgeRow.appendChild(closedPill);
    }
    const date = document.createElement("span");
    date.className = "meta-pill";
    date.textContent = post.date || "დღეს";
    badgeRow.appendChild(date);
    card.appendChild(badgeRow);

    const mediaItems = window.BMAPosts?.getPostMediaItems ? window.BMAPosts.getPostMediaItems(post) : [];
    const firstItem = mediaItems[0] || null;
    const previewPhoto = firstItem?.type === "image"
      ? firstItem.url
      : (Array.isArray(post.photos) && post.photos.length ? post.photos[0] : post.photo);
    const isSafeImg = window.BMAPosts?.isSafeImageSrc
      ? window.BMAPosts.isSafeImageSrc(previewPhoto)
      : (typeof previewPhoto === "string" && (previewPhoto.startsWith("data:image/") || previewPhoto.startsWith("http://") || previewPhoto.startsWith("https://")));
    const videoUrl = firstItem?.type === "video"
      ? firstItem.url
      : (!isSafeImg && window.BMAPosts?.isSafeMediaUrl?.(post.videoUrl) ? post.videoUrl : "");
    if (firstItem?.type === "video" && videoUrl) {
      const video = document.createElement("video");
      video.className = "post-image post-video-media";
      video.src = videoUrl;
      video.controls = true;
      video.preload = "metadata";
      video.playsInline = true;
      card.appendChild(video);
    } else if (isSafeImg) {
      const image = document.createElement("img");
      image.className = "post-image";
      image.src = previewPhoto;
      image.alt = post.title;
      card.appendChild(image);
    } else if (videoUrl) {
      const video = document.createElement("video");
      video.className = "post-image post-video-media";
      video.src = videoUrl;
      video.controls = true;
      video.preload = "metadata";
      video.playsInline = true;
      card.appendChild(video);
    }

    const title = document.createElement("h3");
    title.textContent = post.title;
    const description = document.createElement("p");
    description.textContent = post.description;
    const metadata = document.createElement("div");
    metadata.className = "listing-meta";
    const location = document.createElement("span");
    location.textContent = `📍 ${displayAddr}`;
    metadata.appendChild(location);
    if (mapsUrl) {
      const mapLink = document.createElement("a");
      mapLink.className = "post-card-maps-link";
      mapLink.href = mapsUrl;
      mapLink.target = "_blank";
      mapLink.rel = "noopener noreferrer";
      mapLink.textContent = "Google Maps ↗";
      metadata.appendChild(mapLink);
    }
    card.append(title, description, metadata);

    if (isClosed) {
      const notice = document.createElement("div");
      notice.className = "post-closed-contact-notice";
      notice.textContent = "🔒 განცხადება დახურულია — კონტაქტი გამორთულია";
      card.appendChild(notice);
    }

    const actions = document.createElement("div");
    actions.className = "listing-actions";
    const detailsButton = document.createElement("button");
    detailsButton.className = "secondary-card-button";
    detailsButton.type = "button";
    detailsButton.textContent = "დეტალები";
    const contactButton = document.createElement("button");
    contactButton.className = "primary-card-button contact-card-button";
    contactButton.type = "button";
    contactButton.textContent = isClosed ? "კონტაქტი გამორთულია" : "დაკავშირება";
    if (isClosed) contactButton.disabled = true;
    actions.append(detailsButton, contactButton);

    const activeUser = window.BMAAuth?.currentUser?.();
    const ownerUid = String(activeUser?.id || "").trim();
    const canDelete = window.BMAAuth?.canDeletePost
      ? window.BMAAuth.canDeletePost(post)
      : Boolean(
          ownerUid && (
            ownerUid === String(post.authorId || "").trim()
            || ownerUid === String(post.userId || "").trim()
          )
        );
    if (canDelete) {
      const deleteButton = document.createElement("button");
      deleteButton.className = "post-delete-button";
      deleteButton.type = "button";
      deleteButton.dataset.postId = String(post.id);
      deleteButton.setAttribute("aria-label", "განცხადების წაშლა");
      deleteButton.textContent = "წაშლა";
      actions.appendChild(deleteButton);
    }

    card.dataset.userId = String(post.userId || "");
    card.appendChild(actions);
    return card;
  };

  const loadPagePosts = async () => {
    let approvedPosts = [];
    try {
      approvedPosts = await window.BMAPosts.getApprovedPosts(pageConfig);
    } catch (error) {
      console.error("Failed to fetch approved posts:", error);
    }
    const approvedAnimalSeed = (window.BMAAnimalPosts || []).filter(post => post.status === "approved");
    const pagePosts = pageConfig === "animals"
      ? [...approvedAnimalSeed, ...approvedPosts]
      : approvedPosts;

    pageGrid.replaceChildren(...pagePosts.map(renderPagePostCard));
    renderListingPage();
    if (pagePosts.length) window.applyBmaLanguage?.();
    document.dispatchEvent(new CustomEvent("bma:postsrendered"));
  };

  pageGrid.addEventListener("click", async event => {
    const deleteBtn = event.target.closest(".post-delete-button");
    if (!deleteBtn) return;
    event.preventDefault();
    event.stopPropagation();
    const card = deleteBtn.closest(".listing-card");
    const postId = String(deleteBtn.dataset.postId || card?.dataset.id || "").trim();
    if (!postId || !card || deleteBtn.disabled) return;
    const isEnglish = window.bmaLanguage?.() === "en";
    const confirmMessage = isEnglish
      ? "Delete this post permanently? This action cannot be undone."
      : "დარწმუნებული ხართ, რომ გსურთ განცხადების სამუდამოდ წაშლა? ამ მოქმედების გაუქმება შეუძლებელია.";
    const confirmed = window.BMAConfirm
      ? await window.BMAConfirm(confirmMessage, {
          title: isEnglish ? "Delete post" : "განცხადების წაშლა",
          confirmLabel: isEnglish ? "Delete" : "წაშლა",
          cancelLabel: isEnglish ? "Cancel" : "გაუქმება"
        })
      : false;
    if (!confirmed) return;

    const postHint = {
      id: postId,
      authorId: card.dataset.authorId || "",
      userId: card.dataset.userId || ""
    };
    const originalLabel = deleteBtn.textContent;
    deleteBtn.disabled = true;
    deleteBtn.classList.add("is-deleting");
    deleteBtn.textContent = isEnglish ? "Deleting..." : "იშლება...";
    try {
      await window.BMAAuth.deletePost(postId, postHint);
      card.remove();
      renderListingPage();
      showPageToast("განცხადება სამუდამოდ წაიშალა.");
    } catch (error) {
      console.error("[BMA Page Delete Failed]", { postId, message: error?.message });
      deleteBtn.disabled = false;
      deleteBtn.classList.remove("is-deleting");
      deleteBtn.textContent = originalLabel;
      window.applyBmaLanguage?.();
      showPageToast(error?.message || "განცხადების წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.");
    }
  });

  loadPagePosts();
  document.addEventListener("bma:postupdated", loadPagePosts);
  document.addEventListener("bma:postmoderated", loadPagePosts);
  document.addEventListener("bma:postdeleted", loadPagePosts);
  document.addEventListener("bma:authchange", loadPagePosts);
}

const cards = Array.from(pageGrid?.querySelectorAll(".listing-card") || []);
cards.forEach((card, index) => {
  if (!card.dataset.id) card.dataset.id = `static-${pageConfig || "listing"}-${index}`;
});

const postsPerPage = 6;
const pagination = pageGrid ? document.createElement("nav") : null;
let currentPage = 1;

if (pagination) {
  pagination.className = "page-pagination";
  pagination.setAttribute("aria-label", "გვერდების ნავიგაცია");
  pageGrid.insertAdjacentElement("afterend", pagination);
}

function visiblePageNumbers(pageCount, page) {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  const pages = new Set([1, pageCount]);
  for (let number = Math.max(2, page - 1); number <= Math.min(pageCount - 1, page + 1); number++) {
    pages.add(number);
  }
  if (page <= 4) {
    for (let number = 2; number <= 5; number++) pages.add(number);
  }
  if (page >= pageCount - 3) {
    for (let number = pageCount - 4; number < pageCount; number++) pages.add(number);
  }
  return Array.from(pages).sort((a, b) => a - b);
}

function renderListingPage(focusFirstCard = false) {
  if (!pageGrid) return;

  const filter = document.querySelector(".filter-button.active")?.dataset.filter || "all";
  const allCards = Array.from(pageGrid.querySelectorAll(".listing-card"));
  const filteredCards = allCards.filter(card => filter === "all" || card.dataset.category === filter);
  const pageCount = Math.ceil(filteredCards.length / postsPerPage);
  currentPage = Math.min(Math.max(currentPage, 1), Math.max(pageCount, 1));

  allCards.forEach(card => { card.hidden = true; });
  const firstIndex = (currentPage - 1) * postsPerPage;
  const visibleCards = filteredCards.slice(firstIndex, firstIndex + postsPerPage);
  visibleCards.forEach(card => { card.hidden = false; });

  const empty = document.querySelector(".empty-state");
  if (empty) empty.hidden = filteredCards.length > 0;
  if (!pagination) return;

  pagination.replaceChildren();
  pagination.hidden = pageCount <= 1;
  if (pageCount <= 1) return;

  function appendPageButton(page, text, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.page = String(page);
    button.textContent = text;
    if (label) button.setAttribute("aria-label", label);
    if (page === currentPage && text !== "‹" && text !== "›") {
      button.setAttribute("aria-current", "page");
    }
    if ((text === "‹" && currentPage === 1) || (text === "›" && currentPage === pageCount)) {
      button.disabled = true;
    }
    pagination.appendChild(button);
  }

  appendPageButton(currentPage - 1, "‹", "წინა გვერდი");
  let previousPage = 0;
  visiblePageNumbers(pageCount, currentPage).forEach(page => {
    if (page - previousPage > 1) {
      const ellipsis = document.createElement("span");
      ellipsis.className = "pagination-ellipsis";
      ellipsis.setAttribute("aria-hidden", "true");
      ellipsis.textContent = "…";
      pagination.appendChild(ellipsis);
    }
    appendPageButton(page, String(page));
    previousPage = page;
  });
  appendPageButton(currentPage + 1, "›", "შემდეგი გვერდი");
  window.applyBmaLanguage?.();

  if (focusFirstCard && visibleCards[0]) {
    visibleCards[0].tabIndex = -1;
    visibleCards[0].focus({ preventScroll: true });
    visibleCards[0].scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start"
    });
  }
}

pagination?.addEventListener("click", event => {
  const button = event.target.closest("button[data-page]");
  if (!button || button.disabled) return;
  currentPage = Number(button.dataset.page);
  renderListingPage(true);
});
renderListingPage();

const menuButton = document.querySelector(".menu-button");
const mainNav = document.querySelector(".main-nav");
let menuCloseTimer = null;
function setMenuOpen(open) {
  if (!mainNav) return;
  if (open) {
    clearTimeout(menuCloseTimer);
    mainNav.classList.remove("is-closing");
    mainNav.classList.add("open");
    return;
  }
  if (!mainNav.classList.contains("open") || mainNav.classList.contains("is-closing")) return;
  mainNav.classList.add("is-closing");
  menuCloseTimer = setTimeout(() => {
    mainNav.classList.remove("open", "is-closing");
    menuCloseTimer = null;
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180);
}
menuButton?.addEventListener("click", () =>
  setMenuOpen(!mainNav?.classList.contains("open") || mainNav?.classList.contains("is-closing"))
);
mainNav?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setMenuOpen(false)));

document.querySelectorAll(".filter-button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter-button").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    currentPage = 1;
    renderListingPage();
  });
});

pageGrid?.addEventListener("click", event => {
  const contactButton = event.target.closest(".contact-card-button");
  if (!contactButton) return;

  const card = contactButton.closest(".listing-card");
  if (!card?.dataset.authorId) {
    showPageToast("საკონტაქტო ინფორმაცია");
    return;
  }

  try {
    window.BMAAuth.startConversation(card.dataset.authorId);
  } catch (error) {
    showPageToast(error.message || "საუბრის გახსნა ვერ მოხერხდა.");
  }
});

document.addEventListener("bma:postdeleted", event => {
  const deletedId = String(event.detail?.postId || "");
  const card = Array.from(pageGrid?.querySelectorAll(".listing-card") || [])
    .find(item => item.dataset.id === deletedId);
  if (!card) return;
  card.remove();
  renderListingPage();
});

document.querySelectorAll(".reserve-button").forEach(button => {
  button.addEventListener("click", () => {
    button.disabled = true;
    button.textContent = "დაჯავშნილია";
    window.applyBmaLanguage?.();
    showPageToast("სასურველი ნივთი წარმატებით დაჯავშნა");
  });
});

document.querySelectorAll(".register-button").forEach(button => {
  button.addEventListener("click", () => {
    button.textContent = "რეგისტრაცია შესრულდა";
    button.disabled = true;
    window.applyBmaLanguage?.();
    showPageToast("თქვენ წარმატებით დარეგისტრირდით");
  });
});

document.querySelectorAll(".page-create").forEach(button => {
  button.addEventListener("click", () => {
    window.location.href = `index.html?createPost=1&category=${encodeURIComponent(pageConfig || "animals")}`;
  });
});

function showPageToast(message) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  window.applyBmaLanguage?.();
  toast.classList.add("show");
  clearTimeout(showPageToast.timer);
  showPageToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}
