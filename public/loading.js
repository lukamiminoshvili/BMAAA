(() => {
  // Single source of truth for brand logo and social links across every page & splash screen.
  // Override via window.BMA_BRAND_CONFIG before loading.js or edit these values directly.
  const defaultConfig = {
    logoSrc: "/assets/aistudio/BMA22_952c2852.png",
    logoIsLightAsset: true, // Set false if swapping in a dark or colored logo image.
    facebookUrl: "https://www.facebook.com/",
    instagramUrl: "https://www.instagram.com/"
  };
  const brandConfig = Object.freeze({
    ...defaultConfig,
    ...(window.BMA_BRAND_CONFIG && typeof window.BMA_BRAND_CONFIG === "object" ? window.BMA_BRAND_CONFIG : {})
  });
  window.BMA_BRAND_CONFIG = brandConfig;

  const resolvedLogoSrc = (typeof window.BMA_SPLASH_LOGO === "string" && window.BMA_SPLASH_LOGO.trim())
    ? window.BMA_SPLASH_LOGO.trim()
    : brandConfig.logoSrc;

  function applyUnifiedLogo() {
    document.querySelectorAll(".brand-mark, [data-brand-logo], #splashLogoImg").forEach(img => {
      if (!(img instanceof HTMLImageElement)) return;
      if (img.getAttribute("src") !== resolvedLogoSrc) {
        img.src = resolvedLogoSrc;
      }
      img.classList.toggle("is-light-asset", Boolean(brandConfig.logoIsLightAsset));
    });
  }

  function safeExternalUrl(value) {
    try {
      const parsed = new URL(String(value || "").trim());
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function injectSocialBubbles() {
    if (document.body?.dataset?.page === "admin") return;
    if (document.getElementById("bmaSocialBubbles")) return;

    const fbHref = safeExternalUrl(brandConfig.facebookUrl);
    const igHref = safeExternalUrl(brandConfig.instagramUrl);
    if (!fbHref && !igHref) return;

    const wrap = document.createElement("aside");
    wrap.id = "bmaSocialBubbles";
    wrap.className = "social-bubbles";
    wrap.setAttribute("aria-label", "სოციალური ქსელები");

    if (fbHref) {
      const fb = document.createElement("a");
      fb.className = "social-bubble social-bubble-facebook";
      fb.href = fbHref;
      fb.target = "_blank";
      fb.rel = "noopener noreferrer";
      fb.setAttribute("aria-label", "Facebook");
      fb.title = "Facebook";
      fb.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.6 1.6-1.6h1.7V3.8c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.2V10H7.7v3h2.7v8z" fill="currentColor"/></svg>`;
      wrap.appendChild(fb);
    }

    if (igHref) {
      const ig = document.createElement("a");
      ig.className = "social-bubble social-bubble-instagram";
      ig.href = igHref;
      ig.target = "_blank";
      ig.rel = "noopener noreferrer";
      ig.setAttribute("aria-label", "Instagram");
      ig.title = "Instagram";
      ig.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".9" fill="currentColor" stroke="none"/></svg>`;
      wrap.appendChild(ig);
    }

    document.body.appendChild(wrap);
  }

  function createWalkerMarkup() {
    return `
      <svg class="bma-walker-svg" viewBox="0 0 140 84" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
        <!-- Soft ground shadows -->
        <ellipse cx="42" cy="80" rx="16" ry="3" fill="#064e3b" fill-opacity="0.14"/>
        <ellipse cx="108" cy="80" rx="17" ry="2.8" fill="#064e3b" fill-opacity="0.14"/>

        <!-- Gentle swaying leash from girl's hand to dog collar -->
        <path class="walker-leash" d="M55 46Q76 58 95 62" stroke="#172a26" stroke-width="1.6" stroke-linecap="round" fill="none"/>

        <!-- Girl walking (facing right) -->
        <g class="walker-girl">
          <!-- Back leg -->
          <g class="walker-girl-leg-back">
            <line x1="40" y1="53" x2="36" y2="75" stroke="#172a26" stroke-width="4.2" stroke-linecap="round"/>
            <path d="M35 76.5H41.5" stroke="#064e3b" stroke-width="4" stroke-linecap="round"/>
          </g>
          <!-- Front leg -->
          <g class="walker-girl-leg-front">
            <line x1="43" y1="53" x2="47" y2="75" stroke="#172a26" stroke-width="4.2" stroke-linecap="round"/>
            <path d="M46 76.5H52.5" stroke="#064e3b" stroke-width="4" stroke-linecap="round"/>
          </g>
          <!-- Back arm swinging -->
          <g class="walker-girl-arm-back">
            <line x1="39" y1="36" x2="31" y2="49" stroke="#f5cfa8" stroke-width="3.4" stroke-linecap="round"/>
          </g>
          <!-- Coat / Dress in BMA emerald green -->
          <path d="M34 32C34 29 37 27 42 27C47 27 50 29 50 32L53 55C46 57 37 57 31 55L34 32Z" fill="#07966b" stroke="#172a26" stroke-width="2" stroke-linejoin="round"/>
          <!-- Small scarf accent -->
          <path d="M34 29C39 33 46 33 50 29" stroke="#e8f7f0" stroke-width="3" stroke-linecap="round"/>
          <path d="M35 30L31 38" stroke="#e8f7f0" stroke-width="2.6" stroke-linecap="round"/>
          <!-- Front arm holding leash -->
          <g class="walker-girl-arm-front">
            <line x1="45" y1="35" x2="55" y2="46" stroke="#f5cfa8" stroke-width="3.4" stroke-linecap="round"/>
            <circle cx="55.5" cy="46.2" r="2.2" fill="#f5cfa8" stroke="#172a26" stroke-width="1.2"/>
          </g>
          <!-- Hair ponytail bouncing behind -->
          <g class="walker-girl-ponytail">
            <path d="M33 15C26 16 23 23 26 29C30 27 32 22 34 19Z" fill="#2c201c"/>
          </g>
          <!-- Head -->
          <circle cx="42" cy="18" r="8.8" fill="#f5cfa8" stroke="#172a26" stroke-width="2"/>
          <!-- Hair cap -->
          <path d="M33.2 17.5C33.2 11.8 37.2 8.8 42.2 8.8C47.2 8.8 50.8 11.8 50.6 16.5C47.2 13.8 41.2 13.4 36.2 16C34.8 16.6 33.8 17 33.2 17.5Z" fill="#2c201c"/>
          <!-- Cute eye & smile -->
          <circle cx="46" cy="18.2" r="1.2" fill="#172a26"/>
          <circle cx="46.2" cy="21" r="1.4" fill="#f47285" opacity="0.45"/>
          <path d="M44.5 22.5C46 23.8 48 23.6 49 22.4" stroke="#172a26" stroke-width="1.3" stroke-linecap="round"/>
        </g>

        <!-- Small playful dog trotting ahead on leash -->
        <g class="walker-dog">
          <!-- Wagging tail -->
          <g class="walker-dog-tail">
            <path d="M92 64C86 58 84 54 88 53" stroke="#c98850" stroke-width="3.6" stroke-linecap="round"/>
          </g>
          <!-- Back legs -->
          <g class="walker-dog-leg-back">
            <line x1="95" y1="68" x2="92" y2="77.5" stroke="#c98850" stroke-width="3.4" stroke-linecap="round"/>
          </g>
          <!-- Front legs -->
          <g class="walker-dog-leg-front">
            <line x1="111" y1="68" x2="114" y2="77.5" stroke="#c98850" stroke-width="3.4" stroke-linecap="round"/>
          </g>
          <g class="walker-dog-leg-back-2">
            <line x1="98" y1="69" x2="101" y2="77.5" stroke="#e9b884" stroke-width="3.4" stroke-linecap="round"/>
          </g>
          <g class="walker-dog-leg-front-2">
            <line x1="108" y1="69" x2="106" y2="77.5" stroke="#e9b884" stroke-width="3.4" stroke-linecap="round"/>
          </g>
          <!-- Body -->
          <rect x="91" y="59" width="24" height="12.5" rx="6.2" fill="#e9b884" stroke="#172a26" stroke-width="2"/>
          <!-- BMA green collar -->
          <path d="M111.5 60.5L115 66" stroke="#07966b" stroke-width="3" stroke-linecap="round"/>
          <!-- Head -->
          <circle cx="118.5" cy="57.5" r="7.2" fill="#e9b884" stroke="#172a26" stroke-width="2"/>
          <!-- Floppy ear -->
          <path class="walker-dog-ear" d="M114 53C110 54 109.5 61 113 62.5C115.5 62 116 57 115 53.5Z" fill="#c98850" stroke="#172a26" stroke-width="1.6"/>
          <!-- Snout, nose & happy tiny tongue -->
          <ellipse cx="124.2" cy="59.2" rx="4.2" ry="3.1" fill="#fff5e9"/>
          <circle cx="126.8" cy="58" r="1.7" fill="#172a26"/>
          <circle cx="120.5" cy="56" r="1.15" fill="#172a26"/>
          <path d="M123.5 61.5C123.8 63.6 125.6 63.8 125.8 61.8" fill="#f46c80"/>
        </g>
      </svg>`;
  }

  function initBottomEdgeWalker() {
    if (document.body?.dataset?.page === "admin") return;

    const WALK_INTERVAL_MS = 30000;
    const WALK_DURATION_MS = 11500;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let intervalTimer = null;
    let cleanupTimer = null;
    let activeWalker = null;

    function clearWalkerTimers() {
      if (intervalTimer) {
        window.clearTimeout(intervalTimer);
        intervalTimer = null;
      }
      if (cleanupTimer) {
        window.clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }
    }

    function unmountWalker() {
      if (cleanupTimer) {
        window.clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }
      if (activeWalker) {
        activeWalker.remove();
        activeWalker = null;
      }
    }

    function scheduleNextWalk() {
      if (intervalTimer) window.clearTimeout(intervalTimer);
      if (document.hidden || motionQuery.matches) return;
      intervalTimer = window.setTimeout(() => {
        intervalTimer = null;
        startWalk();
      }, WALK_INTERVAL_MS);
    }

    function startWalk() {
      if (document.hidden || motionQuery.matches || activeWalker) return;

      const walker = document.createElement("div");
      walker.className = "bma-walker";
      walker.setAttribute("aria-hidden", "true");
      walker.innerHTML = createWalkerMarkup();
      document.body.appendChild(walker);
      activeWalker = walker;

      const finishWalk = () => {
        if (activeWalker !== walker) return;
        unmountWalker();
        scheduleNextWalk();
      };

      walker.addEventListener("animationend", event => {
        if (event.target === walker && event.animationName === "bma-walk-across") {
          finishWalk();
        }
      });

      // Fallback unmount in case animationend is skipped.
      cleanupTimer = window.setTimeout(finishWalk, WALK_DURATION_MS + 600);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearWalkerTimers();
        unmountWalker();
      } else {
        clearWalkerTimers();
        unmountWalker();
        scheduleNextWalk();
      }
    });

    const handleMotionChange = () => {
      if (motionQuery.matches) {
        clearWalkerTimers();
        unmountWalker();
      } else if (!document.hidden && !activeWalker && !intervalTimer) {
        scheduleNextWalk();
      }
    };
    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", handleMotionChange);
    } else if (typeof motionQuery.addListener === "function") {
      motionQuery.addListener(handleMotionChange);
    }

    if (!document.hidden && !motionQuery.matches) {
      scheduleNextWalk();
    }
  }

  applyUnifiedLogo();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      applyUnifiedLogo();
      injectSocialBubbles();
      initBottomEdgeWalker();
    }, { once: true });
  } else {
    injectSocialBubbles();
    initBottomEdgeWalker();
  }

  const loader = document.getElementById("siteLoader");
  if (!loader) return;

  const isSplash = loader.classList.contains("bma-splash");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  loader.hidden = false;

  if (!isSplash) {
    const minimumDuration = reducedMotion ? 160 : 360;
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

    const fallbackTimer = window.setTimeout(hideLoader, 1600);
    window.addEventListener("load", () => {
      window.clearTimeout(fallbackTimer);
      hideLoader();
    }, { once: true });
    if (document.readyState === "complete") {
      window.clearTimeout(fallbackTimer);
      hideLoader();
    }
    return;
  }

  // ~4-Second Double-Cycle Startup Splash:
  // Beat 1 (0–1s): Logo | Beat 2 (1–2s): Winking dog | Beat 3 (2–3s): Logo | Beat 4 (3–4s): Winking dog | 4s: Smooth exit
  const timers = [];
  let dismissed = false;

  function clearTimers() {
    while (timers.length) {
      window.clearTimeout(timers.pop());
    }
  }

  function showLogoBeat() {
    loader.classList.remove("phase-dog", "phase-wink");
    loader.classList.add("phase-logo");
  }

  function showDogBeat() {
    const dogWrap = document.getElementById("splashDogWrap");
    loader.classList.remove("phase-logo", "phase-wink");
    loader.classList.add("phase-dog");
    // Restart wink + tongue pop animation cleanly on each alternating dog beat.
    if (dogWrap) {
      void dogWrap.offsetWidth;
    }
    timers.push(window.setTimeout(() => {
      if (!dismissed) loader.classList.add("phase-wink");
    }, 120));
  }

  function dismissSplash() {
    if (dismissed) return;
    dismissed = true;
    clearTimers();
    loader.classList.add("is-hidden");
    loader.setAttribute("aria-hidden", "true");
    loader.addEventListener("transitionend", event => {
      if (event.target === loader && event.propertyName === "opacity") loader.remove();
    }, { once: true });
    window.setTimeout(() => {
      if (loader.parentNode) loader.remove();
    }, 520);
  }

  if (reducedMotion) {
    loader.classList.add("is-reduced-motion");
    timers.push(window.setTimeout(dismissSplash, 120));
    return;
  }

  // Beat 1: Uploaded logo (~1.0s)
  requestAnimationFrame(showLogoBeat);
  // Beat 2: Morph into playful winking dog with tongue out (~1.0s)
  timers.push(window.setTimeout(showDogBeat, 1000));
  // Beat 3: Transition back to uploaded logo (~1.0s)
  timers.push(window.setTimeout(showLogoBeat, 2000));
  // Beat 4: Morph back into playful winking dog with tongue out (~1.0s)
  timers.push(window.setTimeout(showDogBeat, 3000));
  // Fade/slide out smoothly into the live website (~4.0s total)
  timers.push(window.setTimeout(dismissSplash, 4050));

  // Allow instant skip by clicking/tapping without blocking auth or feed loading.
  loader.addEventListener("click", dismissSplash, { once: true });
})();
