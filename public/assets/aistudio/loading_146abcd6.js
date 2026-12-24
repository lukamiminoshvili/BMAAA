(() => {
  const loader = document.getElementById("siteLoader");
  if (!loader) return;

  loader.hidden = false;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const minimumDuration = reducedMotion ? 180 : 420;
  const startedAt = performance.now();
  let exiting = false;

  function hideLoader() {
    if (exiting) return;
    exiting = true;
    const remaining = Math.max(0, minimumDuration - (performance.now() - startedAt));
    window.setTimeout(() => {
      loader.classList.add("is-hidden");
      loader.setAttribute("aria-hidden", "true");
      loader.addEventListener("transitionend", event => {
        if (event.target === loader && event.propertyName === "opacity") loader.remove();
      }, { once: true });
      window.setTimeout(() => loader.remove(), 450);
    }, remaining);
  }

  const fallbackTimer = window.setTimeout(hideLoader, 1800);
  window.addEventListener("load", () => {
    window.clearTimeout(fallbackTimer);
    hideLoader();
  }, { once: true });

  if (document.readyState === "complete") {
    window.clearTimeout(fallbackTimer);
    hideLoader();
  }
})();
