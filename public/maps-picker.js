(function () {
  const QUOTA_EVENT = "gmp-quota-exceeded";
  const DEFAULT_CENTER = Object.freeze({ lat: 41.7151, lng: 44.8271 }); // Tbilisi
  const DEFAULT_MAP_ID = "DEMO_MAP_ID";
  const ATTRIBUTION_ID = "gmp_mcp_codeassist_v1_aistudio";
  const QUOTA_DOC_URL =
    "https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors";

  let quotaBannerShown = false;
  let mapsQuotaExhausted = false;
  let mapsLoadPromise = null;
  let cachedApiKey = null;

  // --- Tier 1 & 2 Demo Key Auth & Quota Failure Defense ---
  function triggerQuotaBanner(reason) {
    mapsQuotaExhausted = true;
    try {
      window.dispatchEvent(new CustomEvent(QUOTA_EVENT, { detail: { reason } }));
    } catch {
      // Ignore event dispatch errors.
    }
    if (quotaBannerShown || !document.body) return;
    quotaBannerShown = true;

    const banner = document.createElement("div");
    banner.className = "gmp-quota-banner";
    banner.setAttribute("role", "alert");

    const textWrap = document.createElement("span");
    const isEn = window.bmaLanguage?.() === "en";
    textWrap.textContent = isEn
      ? "Google Maps quota or key issue detected. You can still enter an address or coordinates manually. "
      : "Google Maps-ის კვოტა ან გასაღების შეცდომა დაფიქსირდა. მისამართის ან კოორდინატების ხელით შეყვანა მაინც შეგიძლიათ. ";

    const link = document.createElement("a");
    link.href = QUOTA_DOC_URL;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = isEn ? "Troubleshooting guide" : "გზამკვლევი";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "gmp-quota-banner-close";
    closeBtn.setAttribute("aria-label", isEn ? "Dismiss" : "დახურვა");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => banner.remove());

    banner.append(textWrap, link, closeBtn);
    document.body.prepend(banner);
  }

  const prevGmAuthFailure = window.gm_authFailure;
  window.gm_authFailure = function () {
    triggerQuotaBanner("auth_failure");
    if (typeof prevGmAuthFailure === "function") {
      try {
        prevGmAuthFailure();
      } catch {
        // Ignore chained handler errors.
      }
    }
  };

  const origConsoleError = console.error.bind(console);
  console.error = function (...args) {
    try {
      const joined = args.map(item => (typeof item === "string" ? item : String(item?.message || ""))).join(" ");
      if (/OverQuotaMapError|QuotaExceededError|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|ApiNotActivatedMapError|InvalidKeyMapError|RefererNotAllowedMapError/i.test(joined)) {
        triggerQuotaBanner(joined.slice(0, 160));
      }
    } catch {
      // Never break console.error.
    }
    origConsoleError(...args);
  };

  window.addEventListener(QUOTA_EVENT, () => {
    if (!quotaBannerShown) triggerQuotaBanner("event");
  });

  function isEn() {
    return window.bmaLanguage?.() === "en";
  }

  function normalizeCoords(lat, lng) {
    if (lat === "" || lat === null || lat === undefined || lng === "" || lng === null || lng === undefined) {
      return null;
    }
    const nLat = Number(lat);
    const nLng = Number(lng);
    if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return null;
    if (nLat < -90 || nLat > 90 || nLng < -180 || nLng > 180) return null;
    return {
      lat: Number(nLat.toFixed(6)),
      lng: Number(nLng.toFixed(6))
    };
  }

  function buildGoogleMapsUrl({ lat, lng, address } = {}) {
    const coords = normalizeCoords(lat, lng);
    if (coords) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${coords.lat},${coords.lng}`)}`;
    }
    const cleanAddr = String(address || "").trim();
    if (cleanAddr) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanAddr)}`;
    }
    return "";
  }

  async function resolveApiKey() {
    if (cachedApiKey !== null) return cachedApiKey;
    const injected = String(window.BMA_PUBLIC_CONFIG?.googleMapsApiKey || "").trim();
    if (injected) {
      cachedApiKey = injected;
      return cachedApiKey;
    }
    try {
      const response = await fetch("/api/public-config", { cache: "no-store" });
      if (!response.ok) {
        cachedApiKey = "";
        return "";
      }
      const data = await response.json();
      cachedApiKey = String(data?.googleMapsApiKey || "").trim();
      return cachedApiKey;
    } catch {
      cachedApiKey = "";
      return "";
    }
  }

  async function loadGoogleMaps() {
    if (mapsQuotaExhausted) {
      throw new Error("Google Maps quota exceeded or unavailable.");
    }
    if (window.google?.maps?.importLibrary) {
      return window.google.maps;
    }
    if (mapsLoadPromise) return mapsLoadPromise;

    mapsLoadPromise = (async () => {
      const apiKey = await resolveApiKey();
      if (!apiKey) {
        throw new Error("MISSING_MAPS_KEY");
      }

      // Official Google Maps JS dynamic library loader
      await new Promise((resolve, reject) => {
        if (window.google?.maps?.importLibrary) {
          resolve();
          return;
        }
        const callbackName = "__bmaGmpInit";
        const timeoutId = window.setTimeout(() => {
          reject(new Error("Google Maps load timeout"));
        }, 12000);

        window[callbackName] = () => {
          window.clearTimeout(timeoutId);
          resolve();
        };

        const script = document.createElement("script");
        const params = new URLSearchParams({
          key: apiKey,
          v: "weekly",
          language: isEn() ? "en" : "ka",
          region: "GE",
          loading: "async",
          callback: callbackName
        });
        script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
        script.async = true;
        script.onerror = () => {
          window.clearTimeout(timeoutId);
          reject(new Error("Google Maps script failed to load"));
        };
        document.head.appendChild(script);
      });

      if (!window.google?.maps?.importLibrary) {
        throw new Error("Google Maps importLibrary unavailable");
      }
      return window.google.maps;
    })();

    try {
      return await mapsLoadPromise;
    } catch (error) {
      mapsLoadPromise = null;
      throw error;
    }
  }

  const geocodeCache = new Map();
  let geocodeHalted = false;
  async function reverseGeocodeServer(lat, lng) {
    if (geocodeHalted || mapsQuotaExhausted) return "";
    const coords = normalizeCoords(lat, lng);
    if (!coords) return "";
    const key = `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;
    if (geocodeCache.has(key)) return geocodeCache.get(key);

    try {
      const response = await fetch(`/api/geocode/reverse?lat=${encodeURIComponent(coords.lat)}&lng=${encodeURIComponent(coords.lng)}`);
      if (response.status === 429) {
        geocodeHalted = true;
        triggerQuotaBanner("geocoding_429");
        return "";
      }
      if (response.status === 403) {
        geocodeHalted = true;
        return "";
      }
      if (!response.ok) return "";
      const data = await response.json();
      const addr = String(data?.formattedAddress || "").trim();
      geocodeCache.set(key, addr);
      return addr;
    } catch {
      return "";
    }
  }

  function renderFallbackPicker(container, { locationInput, initialCoords, initialAddress, reason, onChange }) {
    container.replaceChildren();
    const wrap = document.createElement("div");
    wrap.className = "gmp-picker-fallback";

    const notice = document.createElement("p");
    notice.className = "gmp-fallback-notice";
    if (reason === "MISSING_MAPS_KEY") {
      notice.textContent = isEn()
        ? "Google Maps key is not configured yet. Enter the address manually (and optional coordinates)."
        : "Google Maps გასაღები ჯერ არ არის დაყენებული. შეიყვანეთ მისამართი ხელით (და სურვილისამებრ კოორდინატები).";
    } else {
      notice.textContent = isEn()
        ? "Interactive map could not be loaded. Enter the address manually (and optional coordinates)."
        : "ინტერაქტიული რუკა ვერ ჩაიტვირთა. შეიყვანეთ მისამართი ხელით (და სურვილისამებრ კოორდინატები).";
    }

    const row = document.createElement("div");
    row.className = "gmp-manual-coords";

    const latLabel = document.createElement("label");
    const latSpan = document.createElement("span");
    latSpan.textContent = isEn() ? "Latitude (optional)" : "განედი (Lat, არასავალდ.)";
    const latInput = document.createElement("input");
    latInput.type = "number";
    latInput.step = "any";
    latInput.min = "-90";
    latInput.max = "90";
    latInput.placeholder = "41.7151";
    if (initialCoords) latInput.value = String(initialCoords.lat);
    latLabel.append(latSpan, latInput);

    const lngLabel = document.createElement("label");
    const lngSpan = document.createElement("span");
    lngSpan.textContent = isEn() ? "Longitude (optional)" : "გრძედი (Lng, არასავალდ.)";
    const lngInput = document.createElement("input");
    lngInput.type = "number";
    lngInput.step = "any";
    lngInput.min = "-180";
    lngInput.max = "180";
    lngInput.placeholder = "44.8271";
    if (initialCoords) lngInput.value = String(initialCoords.lng);
    lngLabel.append(lngSpan, lngInput);

    row.append(latLabel, lngLabel);
    wrap.append(notice, row);
    container.appendChild(wrap);

    const emitManual = () => {
      const coords = normalizeCoords(latInput.value, lngInput.value);
      const addr = String(locationInput?.value || initialAddress || "").trim();
      onChange?.({
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        formattedAddress: addr
      });
    };

    latInput.addEventListener("input", emitManual);
    lngInput.addEventListener("input", emitManual);

    return {
      setLocation(next = {}) {
        const coords = normalizeCoords(next.lat, next.lng);
        latInput.value = coords ? String(coords.lat) : "";
        lngInput.value = coords ? String(coords.lng) : "";
      },
      destroy() {
        container.replaceChildren();
      }
    };
  }

  /**
   * Mounts an interactive Google Maps Location Picker inside `container`.
   * Falls back cleanly to manual address + lat/lng inputs if the API key is missing or fails.
   */
  async function mountLocationPicker(container, options = {}) {
    if (!container) return null;
    const {
      locationInput = null,
      initialLat = null,
      initialLng = null,
      initialAddress = "",
      onChange = null
    } = options;

    let currentCoords = normalizeCoords(initialLat, initialLng);
    let currentAddress = String(initialAddress || locationInput?.value || "").trim();
    let destroyed = false;
    let map = null;
    let marker = null;
    let geocodeTimer = null;

    container.replaceChildren();
    const loadingBox = document.createElement("div");
    loadingBox.className = "gmp-picker-loading";
    loadingBox.textContent = isEn() ? "Loading map…" : "რუკა იტვირთება…";
    container.appendChild(loadingBox);

    try {
      await loadGoogleMaps();
      if (destroyed) return null;

      const [{ Map }, { AdvancedMarkerElement }, placesLib] = await Promise.all([
        window.google.maps.importLibrary("maps"),
        window.google.maps.importLibrary("marker"),
        window.google.maps.importLibrary("places")
      ]);
      if (destroyed) return null;

      container.replaceChildren();
      const shell = document.createElement("div");
      shell.className = "gmp-picker-shell";

      const searchWrap = document.createElement("div");
      searchWrap.className = "gmp-picker-search";

      const hint = document.createElement("p");
      hint.className = "gmp-picker-hint";
      hint.textContent = isEn()
        ? "Search an address, click the map, or drag the pin."
        : "მოძებნეთ მისამართი, დააჭირეთ რუკას ან გადაიტანეთ პინი.";

      const mapDiv = document.createElement("div");
      mapDiv.className = "gmp-picker-map";

      const statusBar = document.createElement("div");
      statusBar.className = "gmp-picker-statusbar";

      const coordsReadout = document.createElement("span");
      coordsReadout.className = "gmp-coords-pill";

      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "gmp-clear-pin-btn";
      clearBtn.textContent = isEn() ? "Clear pin" : "პინის გასუფთავება";

      statusBar.append(coordsReadout, clearBtn);

      const syncReadout = () => {
        if (currentCoords) {
          coordsReadout.textContent = `📍 ${currentCoords.lat.toFixed(5)}, ${currentCoords.lng.toFixed(5)}`;
          clearBtn.hidden = false;
        } else {
          coordsReadout.textContent = isEn() ? "No pin selected yet" : "პინი არჩეული არ არის";
          clearBtn.hidden = true;
        }
      };

      const startCenter = currentCoords || DEFAULT_CENTER;
      map = new Map(mapDiv, {
        center: startCenter,
        zoom: currentCoords ? 15 : 12,
        mapId: DEFAULT_MAP_ID,
        internalUsageAttributionIds: [ATTRIBUTION_ID],
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: true,
        gestureHandling: "greedy"
      });

      const placeOrMoveMarker = (coords) => {
        if (!coords) {
          if (marker) {
            marker.map = null;
          }
          return;
        }
        if (!marker) {
          marker = new AdvancedMarkerElement({
            map,
            position: coords,
            gmpDraggable: true,
            title: isEn() ? "Selected location" : "არჩეული მდებარეობა"
          });
          marker.addListener("dragend", () => {
            const pos = marker.position;
            if (!pos) return;
            const lat = typeof pos.lat === "function" ? pos.lat() : pos.lat;
            const lng = typeof pos.lng === "function" ? pos.lng() : pos.lng;
            applyCoords(lat, lng, true);
          });
        } else {
          marker.position = coords;
          marker.map = map;
        }
      };

      const applyCoords = (lat, lng, shouldReverseGeocode = false) => {
        const coords = normalizeCoords(lat, lng);
        if (!coords) return;
        currentCoords = coords;
        placeOrMoveMarker(coords);
        syncReadout();
        onChange?.({
          lat: coords.lat,
          lng: coords.lng,
          formattedAddress: currentAddress || String(locationInput?.value || "").trim()
        });

        if (shouldReverseGeocode) {
          window.clearTimeout(geocodeTimer);
          geocodeTimer = window.setTimeout(async () => {
            const addr = await reverseGeocodeServer(coords.lat, coords.lng);
            if (!destroyed && addr) {
              currentAddress = addr;
              if (locationInput && (!locationInput.value.trim() || locationInput.dataset.gmpSynced === "1" || shouldReverseGeocode)) {
                locationInput.value = addr;
                locationInput.dataset.gmpSynced = "1";
              }
              onChange?.({
                lat: coords.lat,
                lng: coords.lng,
                formattedAddress: addr
              });
            }
          }, 300);
        }
      };

      map.addListener("click", (event) => {
        if (!event?.latLng) return;
        applyCoords(event.latLng.lat(), event.latLng.lng(), true);
      });

      clearBtn.addEventListener("click", () => {
        currentCoords = null;
        placeOrMoveMarker(null);
        syncReadout();
        onChange?.({
          lat: null,
          lng: null,
          formattedAddress: String(locationInput?.value || "").trim()
        });
      });

      // Modern PlaceAutocompleteElement (Places API New)
      if (placesLib?.PlaceAutocompleteElement) {
        try {
          const autocomplete = new placesLib.PlaceAutocompleteElement({
            includedRegionCodes: ["ge"]
          });
          autocomplete.className = "gmp-autocomplete-element";
          autocomplete.addEventListener("gmp-select", async (event) => {
            try {
              const prediction = event?.placePrediction;
              if (!prediction?.toPlace) return;
              const place = prediction.toPlace();
              await place.fetchFields({
                fields: ["displayName", "formattedAddress", "location", "viewport"]
              });
              const loc = place.location;
              const addr = String(place.formattedAddress || place.displayName || "").trim();
              if (addr) {
                currentAddress = addr;
                if (locationInput) {
                  locationInput.value = addr;
                  locationInput.dataset.gmpSynced = "1";
                }
              }
              if (loc) {
                const lat = typeof loc.lat === "function" ? loc.lat() : loc.lat;
                const lng = typeof loc.lng === "function" ? loc.lng() : loc.lng;
                applyCoords(lat, lng, false);
                if (place.viewport) {
                  map.fitBounds(place.viewport);
                } else {
                  map.setCenter({ lat, lng });
                  map.setZoom(16);
                }
              }
            } catch (err) {
              origConsoleError("PlaceAutocompleteElement selection error:", err);
            }
          });
          searchWrap.appendChild(autocomplete);
        } catch {
          // If PlaceAutocompleteElement isn't available, keep map click/drag working.
        }
      }

      if (currentCoords) {
        placeOrMoveMarker(currentCoords);
      }
      syncReadout();

      if (searchWrap.childNodes.length) {
        shell.appendChild(searchWrap);
      }
      shell.append(hint, mapDiv, statusBar);
      container.appendChild(shell);

      const handleQuota = () => {
        if (destroyed) return;
        renderFallbackPicker(container, {
          locationInput,
          initialCoords: currentCoords,
          initialAddress: currentAddress || locationInput?.value || "",
          reason: "QUOTA_EXCEEDED",
          onChange
        });
      };
      window.addEventListener(QUOTA_EVENT, handleQuota, { once: true });

      return {
        setLocation(next = {}) {
          const coords = normalizeCoords(next.lat, next.lng);
          currentAddress = String(next.formattedAddress || next.address || "").trim();
          currentCoords = coords;
          if (coords) {
            placeOrMoveMarker(coords);
            map?.setCenter(coords);
            map?.setZoom(15);
          } else {
            placeOrMoveMarker(null);
            map?.setCenter(DEFAULT_CENTER);
            map?.setZoom(12);
          }
          syncReadout();
        },
        resize() {
          if (map && window.google?.maps?.event?.trigger) {
            window.google.maps.event.trigger(map, "resize");
            if (currentCoords) map.setCenter(currentCoords);
          }
        },
        destroy() {
          destroyed = true;
          window.clearTimeout(geocodeTimer);
          window.removeEventListener(QUOTA_EVENT, handleQuota);
          if (marker) marker.map = null;
          map = null;
          marker = null;
          container.replaceChildren();
        }
      };
    } catch (error) {
      if (destroyed) return null;
      return renderFallbackPicker(container, {
        locationInput,
        initialCoords: currentCoords,
        initialAddress: currentAddress || locationInput?.value || "",
        reason: error?.message || "LOAD_ERROR",
        onChange
      });
    }
  }

  /**
   * Renders a compact mini-map (or clickable link fallback) inside listing detail views.
   */
  async function mountDetailMiniMap(container, { lat, lng, address = "", title = "" } = {}) {
    if (!container) return;
    container.replaceChildren();

    const coords = normalizeCoords(lat, lng);
    const cleanAddr = String(address || "").trim();
    const mapsUrl = buildGoogleMapsUrl({ lat: coords?.lat, lng: coords?.lng, address: cleanAddr });

    if (!coords && !cleanAddr) {
      container.hidden = true;
      return;
    }

    container.hidden = false;

    const appendOpenLink = (parent) => {
      if (!mapsUrl) return;
      const link = document.createElement("a");
      link.className = "gmp-open-link";
      link.href = mapsUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = isEn() ? "Open in Google Maps ↗" : "Google Maps-ში გახსნა ↗";
      parent.appendChild(link);
    };

    if (!coords) {
      const box = document.createElement("div");
      box.className = "gmp-mini-fallback";
      appendOpenLink(box);
      container.appendChild(box);
      return;
    }

    const mapWrap = document.createElement("div");
    mapWrap.className = "gmp-mini-map-wrap";
    const mapDiv = document.createElement("div");
    mapDiv.className = "gmp-mini-map";
    const footer = document.createElement("div");
    footer.className = "gmp-mini-map-footer";
    const coordText = document.createElement("span");
    coordText.className = "gmp-coords-pill";
    coordText.textContent = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
    footer.appendChild(coordText);
    appendOpenLink(footer);

    mapWrap.append(mapDiv, footer);
    container.appendChild(mapWrap);

    try {
      await loadGoogleMaps();
      const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
        window.google.maps.importLibrary("maps"),
        window.google.maps.importLibrary("marker")
      ]);
      const miniMap = new Map(mapDiv, {
        center: coords,
        zoom: 15,
        mapId: DEFAULT_MAP_ID,
        internalUsageAttributionIds: [ATTRIBUTION_ID],
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
        zoomControl: true
      });
      new AdvancedMarkerElement({
        map: miniMap,
        position: coords,
        title: title || cleanAddr || "BMA"
      });
    } catch {
      mapDiv.remove();
      mapWrap.classList.add("is-fallback");
    }
  }

  window.BMAMaps = Object.freeze({
    DEFAULT_CENTER,
    QUOTA_EVENT,
    normalizeCoords,
    buildGoogleMapsUrl,
    loadGoogleMaps,
    mountLocationPicker,
    mountDetailMiniMap
  });
})();
