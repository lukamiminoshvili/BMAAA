const pageConfig = document.body.dataset.page;
const pageGrid = document.querySelector(".page-grid");

if (pageGrid) {
  const savedPosts = JSON.parse(localStorage.getItem("bmaPosts") || "[]");
  const pagePosts = pageConfig === "animals"
    ? [...(window.BMAAnimalPosts || []), ...savedPosts.filter(post => post.category === "animals")]
    : savedPosts.filter(post => post.category === pageConfig);
  const animalCategoryByStatus = {
    "დაკარგული": "lost",
    "ნაპოვნი": "found",
    "შვილად აყვანა": "adoption",
    "გაცემული": "adoption",
    "დახმარება": "help",
    "დახმარება სჭირდება": "help",
    "საჭიროა დახმარება": "help"
  };
  const categoryFilters = {
    books: {
      "გაცემული": "give",
      "გაცვლა": "exchange",
      "ძიება": "looking",
      "ვეძებ": "looking"
    },
    help: {
      "დახმარება": "offer",
      "გაცემული": "offer",
      "დახმარება სჭირდება": "request",
      "საყოფაცხოვრებო ნივთები": "items"
    },
    shelters: {
      "ბავშვების სახლი": "children",
      "მოხუცთა სახლი": "elderly",
      "ცხოველთა სახლი": "animals"
    },
    events: {
      "მოხალისეობა": "volunteer",
      "თავშესაფრის ვიზიტი": "shelter",
      "სხვა": "other"
    }
  };
  const defaultCategory = {
    books: "looking",
    help: "items",
    shelters: "children",
    events: "other"
  }[pageConfig] || "other";

  pagePosts.forEach(post => {
    const card = document.createElement("article");
    card.className = "listing-card";
    card.dataset.id = String(post.id);
    card.dataset.authorId = post.authorId || "";
    card.dataset.category = pageConfig === "animals"
      ? animalCategoryByStatus[post.status] || "other"
      : categoryFilters[pageConfig]?.[post.status] || defaultCategory;

    const badgeRow = document.createElement("div");
    badgeRow.className = "badge-row";
    const badge = document.createElement("span");
    badge.className = `badge ${post.badge || ""}`;
    badge.textContent = post.status;
    const date = document.createElement("span");
    date.className = "meta-pill";
    date.textContent = post.date || "დღეს";
    badgeRow.append(badge, date);
    card.appendChild(badgeRow);

    const previewPhoto = Array.isArray(post.photos) && post.photos.length
      ? post.photos[0]
      : post.photo;
    if (typeof previewPhoto === "string" && previewPhoto.startsWith("data:image/")) {
      const image = document.createElement("img");
      image.className = "post-image";
      image.src = previewPhoto;
      image.alt = post.title;
      card.appendChild(image);
    }

    const title = document.createElement("h3");
    title.textContent = post.title;
    const description = document.createElement("p");
    description.textContent = post.description;
    const metadata = document.createElement("div");
    metadata.className = "listing-meta";
    const location = document.createElement("span");
    location.textContent = `📍 ${post.location}`;
    metadata.appendChild(location);
    card.append(title, description, metadata);

    const actions = document.createElement("div");
    actions.className = "listing-actions";
    const detailsButton = document.createElement("button");
    detailsButton.className = "secondary-card-button";
    detailsButton.type = "button";
    detailsButton.textContent = "დეტალები";
    const contactButton = document.createElement("button");
    contactButton.className = "primary-card-button contact-card-button";
    contactButton.type = "button";
    contactButton.textContent = "დაკავშირება";
    actions.append(detailsButton, contactButton);
    card.appendChild(actions);
    pageGrid.appendChild(card);
  });

  if (pagePosts.length) window.applyBmaLanguage?.();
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
