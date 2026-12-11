// Reading Ruler feature module.
// Shows a horizontal clear band that follows the mouse (or Alt+Up / Alt+Down keys)
// while dimming everything above and below it. Never blocks clicks, selection, or scroll.

(function registerReadingRulerFeature(globalScope) {
  const OVERLAY_ID = "vaani-reading-ruler";
  const STYLE_ID = "vaani-reading-ruler-style";

  let overlayEl = null;
  let trackEl = null;
  let rafId = null;
  let listenersAttached = false;

  // Current band state.
  let bandHeight = 44;
  let bandCenterY = null;

  // Build static CSS for the ruler. Custom element tags avoid collisions with Easy Reading div rules.
  function buildRulerCss() {
    return `
      #${OVERLAY_ID} {
        position: fixed !important;
        inset: 0 !important;
        z-index: 2147483646 !important;
        pointer-events: none !important;
        overflow: hidden !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        background: transparent !important;
        display: block !important;
      }

      #${OVERLAY_ID} vaani-ruler-track {
        position: absolute !important;
        left: 0 !important;
        right: 0 !important;
        top: 0 !important;
        display: block !important;
        pointer-events: none !important;
        will-change: transform;
        transition: transform 60ms linear;
      }

      @media (prefers-reduced-motion: reduce) {
        #${OVERLAY_ID} vaani-ruler-track {
          transition: none !important;
        }
      }

      #${OVERLAY_ID} vaani-ruler-band {
        display: block !important;
        width: 100% !important;
        height: var(--vaani-ruler-height, 44px) !important;
        background-color: var(--vaani-ruler-tint, rgba(255, 240, 120, 0.22)) !important;
        border-top: 1px solid rgba(0, 0, 0, 0.22) !important;
        border-bottom: 1px solid rgba(0, 0, 0, 0.22) !important;
        box-sizing: border-box !important;
        pointer-events: none !important;
      }

      #${OVERLAY_ID} vaani-ruler-mask {
        position: absolute !important;
        left: 0 !important;
        right: 0 !important;
        height: 100vh !important;
        display: block !important;
        background-color: rgba(0, 0, 0, var(--vaani-ruler-dim, 0.45)) !important;
        pointer-events: none !important;
      }

      #${OVERLAY_ID} vaani-ruler-mask.vaani-ruler-top {
        bottom: 100% !important;
      }

      #${OVERLAY_ID} vaani-ruler-mask.vaani-ruler-bottom {
        top: 100% !important;
      }
    `;
  }

  // Keep the band inside the visible viewport.
  function clampCenterY(centerY) {
    const half = bandHeight / 2;
    const minCenter = half;
    const maxCenter = Math.max(half, window.innerHeight - half);
    return Math.min(Math.max(centerY, minCenter), maxCenter);
  }

  // Position the track using GPU-friendly translate3d.
  function renderPosition() {
    rafId = null;
    if (!trackEl) {
      return;
    }

    if (bandCenterY === null) {
      bandCenterY = Math.round(window.innerHeight * 0.35);
    }

    bandCenterY = clampCenterY(bandCenterY);
    const topPx = Math.round(bandCenterY - bandHeight / 2);
    trackEl.style.transform = `translate3d(0, ${topPx}px, 0)`;
  }

  function scheduleRender() {
    if (rafId === null) {
      rafId = window.requestAnimationFrame(renderPosition);
    }
  }

  function handleMouseMove(event) {
    bandCenterY = event.clientY;
    scheduleRender();
  }

  // Allow keyboard-only users to move the band one line up or down using Alt+ArrowUp / Alt+ArrowDown.
  function handleKeyDown(event) {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }

    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    if (bandCenterY === null) {
      bandCenterY = Math.round(window.innerHeight * 0.35);
    }

    const lineStep = Math.max(24, Math.round(bandHeight * 0.65));
    bandCenterY += event.key === "ArrowDown" ? lineStep : -lineStep;
    bandCenterY = clampCenterY(bandCenterY);
    scheduleRender();
  }

  // Also block keyup propagation so websites listening on keyup cannot move focus.
  function handleKeyUp(event) {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  function handleResize() {
    scheduleRender();
  }

  function attachListeners() {
    if (listenersAttached) {
      return;
    }
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    window.addEventListener("keyup", handleKeyUp, { capture: true });
    window.addEventListener("resize", handleResize, { passive: true });
    listenersAttached = true;
  }

  function detachListeners() {
    if (!listenersAttached) {
      return;
    }
    window.removeEventListener("mousemove", handleMouseMove);
    window.removeEventListener("keydown", handleKeyDown, { capture: true });
    window.removeEventListener("keyup", handleKeyUp, { capture: true });
    window.removeEventListener("resize", handleResize);
    listenersAttached = false;
  }

  // Create the ruler overlay and style element once.
  function ensureOverlay() {
    const root = document.documentElement;
    if (!root) {
      return false;
    }

    if (!document.getElementById(STYLE_ID)) {
      const styleEl = document.createElement("style");
      styleEl.id = STYLE_ID;
      styleEl.textContent = buildRulerCss();
      (document.head || root).appendChild(styleEl);
    }

    if (!overlayEl || !overlayEl.isConnected) {
      overlayEl = document.createElement("vaani-ruler");
      overlayEl.id = OVERLAY_ID;
      overlayEl.setAttribute("aria-hidden", "true");

      trackEl = document.createElement("vaani-ruler-track");

      const topMask = document.createElement("vaani-ruler-mask");
      topMask.className = "vaani-ruler-top";

      const band = document.createElement("vaani-ruler-band");

      const bottomMask = document.createElement("vaani-ruler-mask");
      bottomMask.className = "vaani-ruler-bottom";

      trackEl.appendChild(topMask);
      trackEl.appendChild(band);
      trackEl.appendChild(bottomMask);
      overlayEl.appendChild(trackEl);

      // Append directly to <html> (sibling of <body>) so a Color Helper filter on <body>
      // does not affect fixed positioning or alter the ruler's tint color.
      root.appendChild(overlayEl);
    }

    return true;
  }

  function apply(rulerSettings) {
    if (!rulerSettings || !rulerSettings.enabled) {
      remove();
      return;
    }

    const { DEFAULT_SETTINGS, RULER_TINTS } = globalScope.VaaniConfig;
    const defaults = DEFAULT_SETTINGS.readingRuler;

    if (!ensureOverlay()) {
      return;
    }

    bandHeight = Number(rulerSettings.height || defaults.height);
    const dimAlpha = Math.min(0.85, Math.max(0.05, Number(rulerSettings.dimming ?? defaults.dimming) / 100));
    const tintColor = RULER_TINTS[rulerSettings.tint] || RULER_TINTS[defaults.tint];

    overlayEl.style.setProperty("--vaani-ruler-height", `${bandHeight}px`);
    overlayEl.style.setProperty("--vaani-ruler-dim", String(dimAlpha));
    overlayEl.style.setProperty("--vaani-ruler-tint", tintColor);

    attachListeners();
    renderPosition();
  }

  // Fully remove the overlay, styles, and event listeners when turned off.
  function remove() {
    detachListeners();

    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }

    const existingOverlay = document.getElementById(OVERLAY_ID);
    if (existingOverlay) {
      existingOverlay.remove();
    }
    overlayEl = null;
    trackEl = null;

    const existingStyle = document.getElementById(STYLE_ID);
    if (existingStyle) {
      existingStyle.remove();
    }
  }

  globalScope.VaaniFeatures = globalScope.VaaniFeatures || {};
  globalScope.VaaniFeatures.readingRuler = { apply, remove };
})(globalThis);
