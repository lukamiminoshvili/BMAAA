(() => {
  const overlay = document.createElement("div");
  overlay.className = "modal-backdrop bma-confirm-backdrop";
  overlay.hidden = true;
  overlay.innerHTML = `
    <section class="modal small-modal bma-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="bmaConfirmTitle" aria-describedby="bmaConfirmMessage">
      <h2 id="bmaConfirmTitle"></h2>
      <p class="bma-confirm-message" id="bmaConfirmMessage"></p>
      <div class="bma-confirm-actions">
        <button class="bma-confirm-cancel" type="button"></button>
        <button class="bma-confirm-accept" type="button"></button>
      </div>
    </section>`;
  document.body.appendChild(overlay);

  const title = overlay.querySelector("#bmaConfirmTitle");
  const message = overlay.querySelector("#bmaConfirmMessage");
  const cancelButton = overlay.querySelector(".bma-confirm-cancel");
  const acceptButton = overlay.querySelector(".bma-confirm-accept");
  let resolveConfirmation = null;
  let returnFocus = null;
  let previousOverflow = "";
  let closing = false;

  function finish(result) {
    if (!resolveConfirmation || closing) return;
    closing = true;
    overlay.classList.add("is-closing");
    const resolve = resolveConfirmation;
    resolveConfirmation = null;
    const focusTarget = returnFocus;
    returnFocus = null;
    window.setTimeout(() => {
      overlay.hidden = true;
      overlay.classList.remove("is-closing");
      document.body.style.overflow = previousOverflow;
      closing = false;
      focusTarget?.focus();
      resolve(result);
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180);
  }

  window.BMAConfirm = (messageText, options = {}) => {
    if (resolveConfirmation || closing) return Promise.resolve(false);
    const isEnglish = window.bmaLanguage?.() === "en";
    title.textContent = options?.title || (isEnglish ? "Confirm action" : "დაადასტურეთ მოქმედება");
    message.textContent = messageText;
    cancelButton.textContent = options?.cancelLabel || (isEnglish ? "Cancel" : "გაუქმება");
    acceptButton.textContent = options?.confirmLabel || (isEnglish ? "Confirm" : "დადასტურება");
    returnFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    document.body.appendChild(overlay);
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    const result = new Promise(resolve => {
      resolveConfirmation = resolve;
    });
    cancelButton.focus();
    return result;
  };

  cancelButton.addEventListener("click", () => finish(false));
  acceptButton.addEventListener("click", () => finish(true));
  overlay.addEventListener("click", event => {
    if (event.target === overlay) finish(false);
  });
  overlay.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      finish(false);
      return;
    }
    if (event.key !== "Tab") return;
    event.preventDefault();
    if (event.shiftKey) {
      (document.activeElement === cancelButton ? acceptButton : cancelButton).focus();
    } else {
      (document.activeElement === acceptButton ? cancelButton : acceptButton).focus();
    }
  });
})();
