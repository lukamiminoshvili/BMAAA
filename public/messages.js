const messageParams = new URLSearchParams(window.location.search);
const currentMessageUser = window.BMAAuth.currentUser();
const messageRecipientId = messageParams.get("to");
const returnsToProfile = messageParams.get("from") === "profile";
const profileReturnId = messageParams.get("profileUser");
const profileReturnUrl = profileReturnId
  ? `profile.html?user=${encodeURIComponent(profileReturnId)}`
  : "profile.html";
const messageReturnQuery = returnsToProfile
  ? `&amp;from=profile${profileReturnId ? `&amp;profileUser=${encodeURIComponent(profileReturnId)}` : ""}`
  : "";
let messageRecipient = messageRecipientId ? window.BMAAuth.findUser(messageRecipientId) : null;
const messagesBackdrop = document.getElementById("messagesBackdrop");
const closeMessagesButton = document.getElementById("closeMessages");
let editingMessageId = "";
let messageEditDraft = "";
const messageError = document.getElementById("messageError");
closeMessagesButton.href = profileReturnUrl;

async function initMessagesPage() {
  if (!currentMessageUser) {
    window.BMAAuth.redirectToLogin();
    return;
  }
  if (messageRecipientId && !messageRecipient && window.BMAAuth.fetchProfile) {
    messageRecipient = await window.BMAAuth.fetchProfile(messageRecipientId, { force: true });
  }
  if (messageRecipientId && !messageRecipient) {
    document.getElementById("conversationEmpty").textContent = "მომხმარებელი ვერ მოიძებნა.";
    return;
  }
  if (!messageRecipient) {
    const firstConversation = getConversationUsers()[0];
    if (firstConversation) {
      messageRecipient = firstConversation;
    }
  }
  renderInbox();
  if (messageRecipient) {
    renderConversation();
    document.getElementById("messageInput")?.focus();
  }
}
initMessagesPage();

function escapeMessageText(value) {
  return String(value || "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

function otherUserId(message) {
  return message.senderId === currentMessageUser.id ? message.recipientId : message.senderId;
}

function getConversationUsers() {
  const messages = window.BMAAuth.getMessages();
  const latest = new Map();
  messages.forEach(message => {
    if (message.senderId !== currentMessageUser.id && message.recipientId !== currentMessageUser.id) return;
    const otherId = otherUserId(message);
    const existing = latest.get(otherId);
    if (!existing || new Date(message.createdAt) > new Date(existing.createdAt)) latest.set(otherId, message);
  });
  return Array.from(latest.entries())
    .sort((left, right) => new Date(right[1].createdAt) - new Date(left[1].createdAt))
    .map(([id]) => window.BMAAuth.findUser(id))
    .filter(Boolean);
}

function userAvatar(user, imageId, fallbackId) {
  const image = document.getElementById(imageId);
  const fallback = document.getElementById(fallbackId);
  if (user.profilePicture) {
    image.src = user.profilePicture;
    image.hidden = false;
    fallback.hidden = true;
  } else {
    image.hidden = true;
    fallback.hidden = false;
    fallback.textContent = window.BMAAuth.initials(user.name);
  }
}

function renderInbox() {
  const users = getConversationUsers();
  const list = document.getElementById("conversationList");
  list.innerHTML = users.map(user => {
    const latest = window.BMAAuth.getMessages()
      .filter(message =>
        (message.senderId === currentMessageUser.id || message.recipientId === currentMessageUser.id) &&
        otherUserId(message) === user.id
      )
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
    return `<a class="conversation-item ${messageRecipient?.id === user.id ? "active" : ""}" href="messages.html?to=${encodeURIComponent(user.id)}${messageReturnQuery}">
      ${user.profilePicture ? `<img src="${escapeMessageText(user.profilePicture)}" alt="">` : `<span class="conversation-avatar-fallback">${escapeMessageText(window.BMAAuth.initials(user.name))}</span>`}
      <span class="conversation-item-copy"><strong>${escapeMessageText(user.name)}</strong><small>${escapeMessageText(latest?.text || "")}</small></span>
    </a>`;
  }).join("");
  document.getElementById("conversationListEmpty").hidden = users.length > 0;
  window.applyBmaLanguage?.();
}

function renderMessage(message) {
  const isMine = message.senderId === currentMessageUser.id;
  const row = document.createElement("article");
  row.className = `message-row ${isMine ? "sent" : "received"}`;
  row.dataset.messageId = String(message.id);

  if (editingMessageId === String(message.id) && isMine) {
    const form = document.createElement("form");
    form.className = "message-edit-form";
    form.dataset.messageId = String(message.id);
    const input = document.createElement("textarea");
    input.name = "text";
    input.maxLength = 2000;
    input.required = true;
    input.value = messageEditDraft;
    input.setAttribute("aria-label", "შეტყობინება");
    input.placeholder = "შეტყობინების ტექსტი";
    const error = document.createElement("p");
    error.className = "message-edit-error";
    error.hidden = true;
    const actions = document.createElement("div");
    actions.className = "message-edit-actions";
    const save = document.createElement("button");
    save.type = "submit";
    save.className = "message-action-save";
    save.textContent = "შენახვა";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "message-action-cancel";
    cancel.textContent = "გაუქმება";
    actions.append(save, cancel);
    form.append(input, error, actions);
    row.appendChild(form);
    return row;
  }

  const text = document.createElement("p");
  text.textContent = message.text;
  row.appendChild(text);
  const time = document.createElement("time");
  time.dateTime = message.createdAt;
  time.textContent = new Date(message.createdAt).toLocaleString();
  if (message.editedAt) {
    const edited = document.createElement("small");
    edited.className = "message-edited";
    edited.textContent = "რედაქტირებულია";
    time.appendChild(edited);
  }
  row.appendChild(time);

  if (isMine) {
    const actions = document.createElement("div");
    actions.className = "message-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "message-action-edit";
    const editLabel = window.bmaLanguage?.() === "en" ? "Edit message" : "შეტყობინების რედაქტირება";
    edit.setAttribute("aria-label", editLabel);
    edit.title = editLabel;
    edit.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"></path></svg>`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "message-action-delete";
    const deleteLabel = window.bmaLanguage?.() === "en" ? "Delete message" : "შეტყობინების წაშლა";
    remove.setAttribute("aria-label", deleteLabel);
    remove.title = deleteLabel;
    remove.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="m19 6-1 14H6L5 6"></path><path d="M10 11v5M14 11v5"></path></svg>`;
    actions.append(edit, remove);
    row.appendChild(actions);
  }
  return row;
}

function renderConversation() {
  const user = window.BMAAuth.findUser(messageRecipient.id);
  if (!user) return;
  messageRecipient = user;
  document.getElementById("conversationHeader").hidden = false;
  document.getElementById("conversationEmpty").hidden = true;
  document.getElementById("conversationBody").hidden = false;
  document.getElementById("messageForm").hidden = false;
  document.getElementById("conversationName").textContent = user.name;
  const profileHref = `profile.html?user=${encodeURIComponent(user.id)}`;
  document.getElementById("conversationProfileLink").href = profileHref;
  document.getElementById("openProfileLink").href = profileHref;
  userAvatar(user, "conversationAvatar", "conversationAvatarFallback");

  const messages = window.BMAAuth.getMessages()
    .filter(message =>
      (message.senderId === currentMessageUser.id && message.recipientId === user.id) ||
      (message.senderId === user.id && message.recipientId === currentMessageUser.id)
    )
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const body = document.getElementById("conversationBody");
  if (editingMessageId && !messages.some(message => String(message.id) === editingMessageId)) {
    editingMessageId = "";
    messageEditDraft = "";
  }
  body.replaceChildren();
  if (messages.length) {
    messages.forEach(message => body.appendChild(renderMessage(message)));
  } else {
    const empty = document.createElement("p");
    empty.className = "thread-empty";
    empty.textContent = "ჯერ შეტყობინებები არ არის. დაიწყეთ საუბარი.";
    body.appendChild(empty);
  }
  body.scrollTop = body.scrollHeight;
  renderInbox();
}

document.getElementById("messageForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const input = form.elements.message;
  const error = document.getElementById("messageError");
  error.textContent = "";
  try {
    window.BMAAuth.sendMessage(messageRecipient.id, input.value);
    form.reset();
    renderConversation();
  } catch (exception) {
    error.textContent = exception.message || "შეტყობინების გაგზავნა ვერ მოხერხდა.";
    window.applyBmaLanguage?.();
  }
});

const conversationBody = document.getElementById("conversationBody");
conversationBody.addEventListener("input", event => {
  if (event.target.matches(".message-edit-form textarea")) {
    messageEditDraft = event.target.value;
  }
});
conversationBody.addEventListener("click", async event => {
  const cancelButton = event.target.closest(".message-action-cancel");
  if (cancelButton) {
    editingMessageId = "";
    messageEditDraft = "";
    renderConversation();
    return;
  }

  const editButton = event.target.closest(".message-action-edit");
  if (editButton) {
    const message = window.BMAAuth.getMessages().find(item =>
      String(item.id) === editButton.closest(".message-row").dataset.messageId &&
      item.senderId === currentMessageUser.id
    );
    if (!message) return;
    editingMessageId = String(message.id);
    messageEditDraft = message.text;
    renderConversation();
    conversationBody.querySelector(".message-edit-form textarea")?.focus();
    return;
  }

  const deleteButton = event.target.closest(".message-action-delete");
  if (!deleteButton) return;
  const messageId = deleteButton.closest(".message-row").dataset.messageId;
  const confirmMessage = window.bmaLanguage?.() === "en"
    ? "Delete this message for both participants? This cannot be undone."
    : "წაიშალოს ეს შეტყობინება ორივე მონაწილისთვის? მოქმედების გაუქმება შეუძლებელია.";
  if (!await window.BMAConfirm(confirmMessage)) return;
  try {
    window.BMAAuth.deleteMessage(messageId);
    if (editingMessageId === messageId) {
      editingMessageId = "";
      messageEditDraft = "";
    }
    messageError.textContent = "";
    renderConversation();
  } catch (error) {
    messageError.textContent = error.message || "შეტყობინების წაშლა ვერ მოხერხდა.";
    window.applyBmaLanguage?.();
  }
});
conversationBody.addEventListener("submit", event => {
  const form = event.target.closest(".message-edit-form");
  if (!form) return;
  event.preventDefault();
  const error = form.querySelector(".message-edit-error");
  try {
    window.BMAAuth.updateMessage(form.dataset.messageId, form.elements.text.value);
    editingMessageId = "";
    messageEditDraft = "";
    messageError.textContent = "";
    renderConversation();
  } catch (exception) {
    error.textContent = exception.message || "შეტყობინების შენახვა ვერ მოხერხდა.";
    error.hidden = false;
    window.applyBmaLanguage?.();
  }
});

window.addEventListener("storage", event => {
  if (event.key !== "bmaMessages") return;
  if (messageRecipient) renderConversation();
  else renderInbox();
});

function closeMessages() {
  if (messagesBackdrop.classList.contains("is-closing")) return;
  messagesBackdrop.classList.add("is-closing");
  window.setTimeout(() => {
    window.location.href = closeMessagesButton.href;
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180);
}

closeMessagesButton.addEventListener("click", event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  closeMessages();
});
messagesBackdrop.addEventListener("click", event => {
  if (event.target === messagesBackdrop) closeMessages();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeMessages();
});

if (currentMessageUser) {
  document.body.style.overflow = "hidden";
  if (messageRecipientId && messageRecipient) {
    document.getElementById("messageInput").focus();
  } else {
    closeMessagesButton.focus();
  }
}

document.addEventListener("bma:authchange", () => {
  window.location.reload();
});
