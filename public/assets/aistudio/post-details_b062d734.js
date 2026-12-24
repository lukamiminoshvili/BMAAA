(() => {
  const COMMENTS_KEY = "bmaComments";
  const overlay = document.createElement("div");
  overlay.className = "modal-backdrop post-details-backdrop";
  overlay.hidden = true;
  overlay.innerHTML = `
    <section class="modal post-details-modal" role="dialog" aria-modal="true" aria-labelledby="postDetailTitle">
      <button class="modal-close post-details-close" type="button" aria-label="დახურვა">×</button>
      <div class="post-detail-gallery" hidden>
        <button class="post-detail-media-prev" type="button" aria-label="წინა ფოტო">‹</button>
        <div class="post-detail-media-viewport"></div>
        <button class="post-detail-media-next" type="button" aria-label="შემდეგი ფოტო">›</button>
        <span class="post-detail-media-count" aria-live="polite"></span>
      </div>
      <div class="badge-row">
        <span class="badge post-detail-status"></span>
        <span class="meta-pill post-detail-date"></span>
      </div>
      <h2 class="post-detail-title" id="postDetailTitle"></h2>
      <p class="post-detail-description"></p>
      <p class="post-detail-location"></p>
      <section class="post-detail-comments" aria-labelledby="postCommentsTitle">
        <h3 id="postCommentsTitle"><span>კომენტარები</span> (<span class="post-comment-count">0</span>)</h3>
        <div class="post-comment-list" aria-live="polite"></div>
        <form class="post-comment-form">
          <label for="postCommentInput">კომენტარი</label>
          <textarea id="postCommentInput" name="comment" required maxlength="500" placeholder="დაწერეთ კომენტარი..."></textarea>
          <p class="post-detail-error" role="alert" hidden></p>
          <button class="submit-button" type="submit">კომენტარის გაგზავნა</button>
        </form>
        <div class="post-comment-login" hidden>
          <p>კომენტარის დასატოვებლად შედით ანგარიშში.</p>
          <button class="submit-button post-comment-login-button" type="button">შესვლა / რეგისტრაცია</button>
        </div>
        <button class="post-delete-button" type="button" hidden>განცხადების წაშლა</button>
      </section>
    </section>`;
  document.body.appendChild(overlay);

  const gallery = overlay.querySelector(".post-detail-gallery");
  const mediaViewport = overlay.querySelector(".post-detail-media-viewport");
  const mediaCount = overlay.querySelector(".post-detail-media-count");
  const previousMediaButton = overlay.querySelector(".post-detail-media-prev");
  const nextMediaButton = overlay.querySelector(".post-detail-media-next");
  const status = overlay.querySelector(".post-detail-status");
  const date = overlay.querySelector(".post-detail-date");
  const title = overlay.querySelector(".post-detail-title");
  const description = overlay.querySelector(".post-detail-description");
  const location = overlay.querySelector(".post-detail-location");
  const commentList = overlay.querySelector(".post-comment-list");
  const commentCount = overlay.querySelector(".post-comment-count");
  const commentForm = overlay.querySelector(".post-comment-form");
  const commentInput = overlay.querySelector("#postCommentInput");
  const commentLogin = overlay.querySelector(".post-comment-login");
  const commentLoginButton = overlay.querySelector(".post-comment-login-button");
  const deleteButton = overlay.querySelector(".post-delete-button");
  const errorMessage = overlay.querySelector(".post-detail-error");
  const closeButton = overlay.querySelector(".post-details-close");
  let activeCard = null;
  let activePostId = "";
  let activeMedia = [];
  let activeMediaIndex = 0;
  let activeMediaNode = null;
  let activeVideoObjectUrl = null;
  let videoLoadToken = 0;
  let editingCommentId = "";
  let commentEditDraft = "";
  let replyingToCommentId = "";
  let commentReplyDraft = "";
  let returnFocus = null;
  let closeTimer = null;

  function readComments() {
    return JSON.parse(localStorage.getItem(COMMENTS_KEY) || "[]");
  }

  function setError(message = "") {
    errorMessage.textContent = message;
    errorMessage.hidden = !message;
    window.applyBmaLanguage?.();
  }

  function releaseActiveMedia() {
    videoLoadToken++;
    if (activeVideoObjectUrl) URL.revokeObjectURL(activeVideoObjectUrl);
    activeVideoObjectUrl = null;
    activeMedia = [];
    activeMediaIndex = 0;
    activeMediaNode = null;
    gallery.classList.remove("is-single");
    mediaViewport.replaceChildren();
    gallery.hidden = true;
  }

  function renderActiveMedia(direction = 0) {
    const media = activeMedia[activeMediaIndex];
    if (!media) {
      gallery.hidden = true;
      return;
    }

    gallery.hidden = false;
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
  }

  function showMedia(direction) {
    if (activeMedia.length < 2) return;
    activeMediaIndex = (activeMediaIndex + direction + activeMedia.length) % activeMedia.length;
    renderActiveMedia(direction);
  }

  function loadPostMedia(card) {
    const storedPost = JSON.parse(localStorage.getItem("bmaPosts") || "[]")
      .find(post => String(post.id) === activePostId);
    const savedPhotos = Array.isArray(storedPost?.photos)
      ? storedPost.photos.filter(photo => typeof photo === "string")
      : [];
    const firstPhoto = storedPost?.photo || card.querySelector(".post-image")?.src;
    const photos = savedPhotos.length ? savedPhotos : (firstPhoto ? [firstPhoto] : []);
    activeMedia = photos.map(src => ({ type: "image", src }));
    renderActiveMedia();

    if (!storedPost?.videoId) return;
    const postId = activePostId;
    const token = videoLoadToken;
    window.BMAPostMedia.getVideo(storedPost.videoId).then(blob => {
      if (!blob) throw new Error("ვიდეო ვერ მოიძებნა.");
      if (activePostId !== postId || videoLoadToken !== token || overlay.hidden) return;
      activeVideoObjectUrl = URL.createObjectURL(blob);
      activeMedia.push({ type: "video", src: activeVideoObjectUrl });
      renderActiveMedia();
    }).catch(error => {
      if (activePostId === postId && videoLoadToken === token) {
        setError(error.message || "ვიდეოს ჩატვირთვა ვერ მოხერხდა.");
      }
    });
  }

  function renderComments() {
    const comments = readComments().filter(comment => String(comment.postId) === activePostId);
    const user = window.BMAAuth.currentUser();
    const commentsById = new Map(comments.map(comment => [String(comment.id), comment]));
    const repliesByParent = new Map();
    const topLevelComments = [];
    commentCount.textContent = String(comments.length);
    commentList.replaceChildren();

    comments.forEach(comment => {
      const parentId = String(comment.parentCommentId || "");
      const parent = commentsById.get(parentId);
      if (parent && parentId !== String(comment.id)) {
        const replies = repliesByParent.get(parentId) || [];
        replies.push(comment);
        repliesByParent.set(parentId, replies);
      } else {
        topLevelComments.push(comment);
      }
    });

    if (!comments.length) {
      const empty = document.createElement("p");
      empty.className = "post-comment-empty";
      empty.textContent = "ჯერ კომენტარი არ არის.";
      commentList.appendChild(empty);
    } else {
      function createComment(comment, depth) {
        const item = document.createElement("article");
        item.className = depth ? "post-comment post-comment-reply" : "post-comment";
        if (depth) item.style.setProperty("--reply-depth", String(Math.min(depth, 3)));
        const heading = document.createElement("div");
        heading.className = "post-comment-heading";
        const author = document.createElement("strong");
        author.textContent = comment.authorName || "მომხმარებელი";
        const createdAt = document.createElement("time");
        createdAt.dateTime = comment.createdAt;
        createdAt.textContent = new Date(comment.createdAt).toLocaleString(
          window.bmaLanguage?.() === "en" ? "en-US" : "ka-GE"
        );
        heading.append(author, createdAt);
        if (comment.editedAt) {
          const edited = document.createElement("small");
          edited.className = "comment-edited";
          edited.textContent = "რედაქტირებულია";
          heading.appendChild(edited);
        }
        item.appendChild(heading);

        const isEditing = editingCommentId === String(comment.id) && user?.id === comment.authorId;
        if (isEditing) {
          const form = document.createElement("form");
          form.className = "comment-edit-form";
          form.dataset.commentId = String(comment.id);
          const input = document.createElement("textarea");
          input.name = "text";
          input.required = true;
          input.maxLength = 500;
          input.value = commentEditDraft;
          form.appendChild(input);
          const actions = document.createElement("div");
          actions.className = "comment-edit-actions";
          const save = document.createElement("button");
          save.className = "comment-action-save";
          save.type = "submit";
          save.textContent = "შენახვა";
          const cancel = document.createElement("button");
          cancel.className = "comment-action-cancel";
          cancel.type = "button";
          cancel.textContent = "გაუქმება";
          actions.append(save, cancel);
          form.appendChild(actions);
          item.appendChild(form);
        } else {
          const text = document.createElement("p");
          text.textContent = comment.text;
          item.appendChild(text);
        }

        const actions = document.createElement("div");
        actions.className = "comment-actions";
        const reply = document.createElement("button");
        reply.className = "comment-action-reply";
        reply.type = "button";
        reply.dataset.commentId = String(comment.id);
        reply.textContent = "პასუხი";
        actions.appendChild(reply);
        if (!isEditing && user?.id === comment.authorId) {
          const edit = document.createElement("button");
          edit.className = "comment-action-edit";
          edit.type = "button";
          edit.dataset.commentId = String(comment.id);
          edit.textContent = "რედაქტირება";
          const remove = document.createElement("button");
          remove.className = "comment-action-delete";
          remove.type = "button";
          remove.dataset.commentId = String(comment.id);
          remove.textContent = "წაშლა";
          actions.append(edit, remove);
        }
        item.appendChild(actions);

        if (replyingToCommentId === String(comment.id)) {
          const form = document.createElement("form");
          form.className = "comment-reply-form";
          form.dataset.parentCommentId = String(comment.id);
          const input = document.createElement("textarea");
          input.name = "text";
          input.required = true;
          input.maxLength = 500;
          input.placeholder = "დაწერეთ პასუხი...";
          input.setAttribute("aria-label", "პასუხი");
          input.value = commentReplyDraft;
          const formActions = document.createElement("div");
          formActions.className = "comment-edit-actions";
          const send = document.createElement("button");
          send.className = "comment-action-save";
          send.type = "submit";
          send.textContent = "პასუხის გაგზავნა";
          const cancel = document.createElement("button");
          cancel.className = "comment-action-cancel";
          cancel.type = "button";
          cancel.textContent = "გაუქმება";
          formActions.append(send, cancel);
          form.append(input, formActions);
          item.appendChild(form);
        }
        return item;
      }

      const renderedCommentIds = new Set();
      function renderCommentTree(startComment) {
        const pending = [{ comment: startComment, depth: 0 }];
        while (pending.length) {
          const { comment, depth } = pending.pop();
          const commentId = String(comment.id);
          if (renderedCommentIds.has(commentId)) continue;
          renderedCommentIds.add(commentId);
          commentList.appendChild(createComment(comment, depth));

          const replies = repliesByParent.get(commentId) || [];
          for (let index = replies.length - 1; index >= 0; index--) {
            pending.push({ comment: replies[index], depth: depth + 1 });
          }
        }
      }

      topLevelComments.forEach(renderCommentTree);
      comments.forEach(comment => {
        if (!renderedCommentIds.has(String(comment.id))) renderCommentTree(comment);
      });
    }
    window.applyBmaLanguage?.();
  }

  function closeModal() {
    if (overlay.hidden || overlay.classList.contains("is-closing")) return;
    overlay.classList.add("is-closing");
    releaseActiveMedia();
    activeCard = null;
    activePostId = "";
    editingCommentId = "";
    commentEditDraft = "";
    replyingToCommentId = "";
    commentReplyDraft = "";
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
    activeCard = card;
    activePostId = String(card.dataset.id || "");
    editingCommentId = "";
    commentEditDraft = "";
    replyingToCommentId = "";
    commentReplyDraft = "";
    if (!activePostId) {
      setError("განცხადების ამოცნობა ვერ მოხერხდა.");
      return;
    }
    returnFocus = trigger;
    status.textContent = card.querySelector(".badge")?.textContent || "";
    date.textContent = card.matches(".mini-card")
      ? ""
      : card.querySelector(".meta-pill")?.textContent || "";
    title.textContent = card.querySelector("h3")?.textContent || "";
    releaseActiveMedia();
    loadPostMedia(card);
    description.textContent = card.querySelector(".post-card > p, .mini-card > p, .listing-card > p")?.textContent || "";
    location.textContent = card.querySelector(".card-location, .listing-meta, .badge-row .meta-pill")?.textContent || "";

    const user = window.BMAAuth.currentUser();
    const isOwner = Boolean(user && card.dataset.authorId && user.id === card.dataset.authorId);
    commentForm.hidden = !user;
    commentLogin.hidden = Boolean(user);
    deleteButton.hidden = !isOwner;
    setError();
    renderComments();
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    window.applyBmaLanguage?.();
    closeButton.focus();
  }

  document.addEventListener("click", event => {
    const trigger = event.target.closest(".details-button, .secondary-card-button, .post-image");
    const card = trigger?.closest(".post-card, .mini-card, .listing-card");
    if (!card) return;
    event.preventDefault();
    openModal(card, trigger);
  });

  closeButton.addEventListener("click", closeModal);
  previousMediaButton.addEventListener("click", () => showMedia(-1));
  nextMediaButton.addEventListener("click", () => showMedia(1));
  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !overlay.hidden) closeModal();
  });

  commentLoginButton.addEventListener("click", () => window.BMAAuth.redirectToLogin());
  commentForm.addEventListener("submit", event => {
    event.preventDefault();
    const user = window.BMAAuth.currentUser();
    if (!user) {
      window.BMAAuth.redirectToLogin();
      return;
    }
    const text = commentInput.value.trim();
    if (!text) {
      setError("კომენტარი ცარიელი არ უნდა იყოს.");
      return;
    }

    const comments = readComments();
    comments.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      postId: activePostId,
      authorId: user.id,
      authorName: user.name,
      text,
      createdAt: new Date().toISOString()
    });
    try {
      localStorage.setItem(COMMENTS_KEY, JSON.stringify(comments));
    } catch (error) {
      setError("კომენტარის შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.");
      return;
    }
    commentForm.reset();
    setError();
    renderComments();
  });

  commentList.addEventListener("input", event => {
    if (event.target.matches(".comment-edit-form textarea")) {
      commentEditDraft = event.target.value;
    }
    if (event.target.matches(".comment-reply-form textarea")) {
      commentReplyDraft = event.target.value;
    }
  });
  commentList.addEventListener("click", async event => {
    const cancelButton = event.target.closest(".comment-action-cancel");
    if (cancelButton) {
      if (cancelButton.closest(".comment-reply-form")) {
        replyingToCommentId = "";
        commentReplyDraft = "";
        setError();
        renderComments();
        return;
      }
      editingCommentId = "";
      commentEditDraft = "";
      setError();
      renderComments();
      return;
    }

    const replyButton = event.target.closest(".comment-action-reply");
    if (replyButton) {
      if (!window.BMAAuth.currentUser()) {
        window.BMAAuth.redirectToLogin();
        return;
      }
      replyingToCommentId = replyButton.dataset.commentId;
      commentReplyDraft = "";
      setError();
      renderComments();
      commentList.querySelector(".comment-reply-form textarea")?.focus();
      return;
    }

    const editButton = event.target.closest(".comment-action-edit");
    if (editButton) {
      const commentId = editButton.dataset.commentId;
      const comment = readComments().find(item => String(item.id) === commentId);
      if (!comment) {
        setError("კომენტარი ვერ მოიძებნა.");
        return;
      }
      editingCommentId = commentId;
      commentEditDraft = comment.text;
      setError();
      renderComments();
      commentList.querySelector(".comment-edit-form textarea")?.focus();
      return;
    }

    const deleteButton = event.target.closest(".comment-action-delete");
    if (!deleteButton) return;
    const confirmMessage = window.bmaLanguage?.() === "en"
      ? "Delete this comment? This cannot be undone."
      : "წაშალოთ ეს კომენტარი? მოქმედების გაუქმება შეუძლებელია.";
    if (!await window.BMAConfirm(confirmMessage)) return;
    try {
      window.BMAAuth.deleteComment(deleteButton.dataset.commentId);
      editingCommentId = "";
      commentEditDraft = "";
      setError();
      renderComments();
    } catch (error) {
      setError(error.message || "კომენტარის წაშლა ვერ მოხერხდა.");
    }
  });
  commentList.addEventListener("submit", event => {
    const replyForm = event.target.closest(".comment-reply-form");
    if (replyForm) {
      event.preventDefault();
      const user = window.BMAAuth.currentUser();
      if (!user) {
        window.BMAAuth.redirectToLogin();
        return;
      }
      const parentCommentId = replyForm.dataset.parentCommentId;
      const parentComment = readComments().find(comment =>
        String(comment.id) === parentCommentId &&
        String(comment.postId) === activePostId
      );
      if (!parentComment) {
        setError("კომენტარი ვერ მოიძებნა.");
        return;
      }
      const text = replyForm.querySelector("textarea").value.trim();
      if (!text) {
        setError("კომენტარი ცარიელი არ უნდა იყოს.");
        return;
      }
      const comments = readComments();
      comments.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        postId: activePostId,
        parentCommentId,
        authorId: user.id,
        authorName: user.name,
        text,
        createdAt: new Date().toISOString()
      });
      try {
        localStorage.setItem(COMMENTS_KEY, JSON.stringify(comments));
      } catch (error) {
        setError("პასუხის შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.");
        return;
      }
      replyingToCommentId = "";
      commentReplyDraft = "";
      setError();
      renderComments();
      return;
    }

    const form = event.target.closest(".comment-edit-form");
    if (!form) return;
    event.preventDefault();
    try {
      window.BMAAuth.updateComment(form.dataset.commentId, form.querySelector("textarea").value);
      editingCommentId = "";
      commentEditDraft = "";
      setError();
      renderComments();
    } catch (error) {
      setError(error.message || "კომენტარის შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.");
    }
  });
  window.addEventListener("storage", event => {
    if (event.key === COMMENTS_KEY && !overlay.hidden) renderComments();
  });

  deleteButton.addEventListener("click", async () => {
    const user = window.BMAAuth.currentUser();
    if (!activeCard || !user || user.id !== activeCard.dataset.authorId) {
      setError("განცხადება ვერ მოიძებნა ან წაშლის უფლება არ გაქვთ.");
      return;
    }

    const confirmMessage = window.bmaLanguage?.() === "en"
      ? "Delete this post? This action cannot be undone."
      : "დარწმუნებული ხართ, რომ გსურთ განცხადების წაშლა?";
    if (!await window.BMAConfirm(confirmMessage)) return;

    try {
      window.BMAAuth.deletePost(activePostId);
    } catch (error) {
      setError(error.message || "განცხადების წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.");
      return;
    }

    closeModal();
  });

  document.addEventListener("bma:languagechange", () => {
    if (!overlay.hidden) renderComments();
  });

  const requestedPostId = new URLSearchParams(window.location.search).get("post");
  if (requestedPostId) {
    const targetCard = Array.from(document.querySelectorAll(".post-card, .mini-card, .listing-card"))
      .find(card => card.dataset.id === requestedPostId);
    const trigger = targetCard?.querySelector(".details-button, .secondary-card-button, .post-image");
    if (targetCard && trigger) {
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      targetCard.scrollIntoView({ behavior, block: "center" });
      trigger.click();
    }
  }
})();
