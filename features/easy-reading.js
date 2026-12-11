// Easy Reading Mode feature module.
// Applies dyslexia-friendly typography and colors using ONE <style> tag
// controlled by CSS variables on <html>, so slider updates are instant
// and turning the mode off restores the original page completely.

(function registerEasyReadingFeature(globalScope) {
  const STYLE_ELEMENT_ID = "vaani-easy-reading-style";

  // Map popup font choice to CSS font-family stack.
  const FONT_STACKS = {
    lexend: "'VaaniLexend', Verdana, Arial, sans-serif",
    verdana: "Verdana, Geneva, sans-serif",
    arial: "Arial, Helvetica, sans-serif"
  };

  // Names of CSS variables we manage on <html> so we can clean them up on disable.
  const CSS_VAR_NAMES = [
    "--vaani-font",
    "--vaani-size-scale",
    "--vaani-letter-spacing",
    "--vaani-word-spacing",
    "--vaani-line-height",
    "--vaani-max-width",
    "--vaani-bg",
    "--vaani-text",
    "--vaani-link",
    "--vaani-surface",
    "--vaani-border"
  ];

  // Selector fragment that skips icon font classes (Font Awesome, Material Icons, Bootstrap Icons, etc.).
  const NOT_ICON =
    ':not([class*="icon" i])' +
    ':not([class*="glyph" i])' +
    ':not([class*="symbol" i])' +
    ':not(.fa):not(.fas):not(.far):not(.fab):not(.fal):not(.fad)' +
    ':not([class^="fa-"]):not([class*=" fa-"])' +
    ':not(.material-icons):not(.material-icons-outlined):not(.material-icons-round):not(.material-icons-sharp)' +
    ':not([class*="material-symbols"])' +
    ':not(.dashicons):not(.bi):not([class^="bi-"]):not([class*=" bi-"])' +
    ':not([aria-hidden="true"])';

  // Selector fragment that skips media/audio/video players so their native controls stay readable.
  const NOT_MEDIA_PLAYER =
    ':not([class*="player" i]):not([class*="player" i] *)' +
    ':not([class*="video" i]):not([class*="video" i] *)' +
    ':not([class*="audio" i]):not([class*="audio" i] *)' +
    ':not([class*="mw-tmh"]):not([class*="mw-tmh"] *)' +
    ':not([class*="vjs-"]):not([class*="vjs-"] *)';

  // Build the static CSS text once. All dynamic values come from var(--vaani-*).
  // Complex chat apps like web.whatsapp.com use obfuscated StyleX classes for dark/light bubbles,
  // so we skip background/color overrides there to avoid patchy contrast while keeping typography.
  function buildCssText(includeColors) {
    const lexendLatinUrl = chrome.runtime.getURL("fonts/lexend-latin.woff2");
    const lexendLatinExtUrl = chrome.runtime.getURL("fonts/lexend-latin-ext.woff2");

    const colorRules = includeColors ? `
      /* Background and readable text colors */
      html, body {
        background-color: var(--vaani-bg) !important;
        color: var(--vaani-text) !important;
      }
      main, article,
      body > header,
      section:not(:empty):not([aria-hidden="true"]):not([role="presentation"]),
      aside:not(:empty):not([aria-hidden="true"]):not([role="presentation"]),
      footer:not(:empty):not([aria-hidden="true"]):not([role="presentation"]),
      nav:not(:empty):not([aria-hidden="true"]):not([role="presentation"]),
      div[role="main"]:not(:empty), div[class*="mw-"]:not(:empty),
      div[class*="article" i]:not(:empty), div[class*="story" i]:not(:empty), div[class*="post" i]:not(:empty),
      table, thead, tbody, tr, th, td, blockquote, figure, figcaption, dl, ul, ol {
        background-color: var(--vaani-bg) !important;
        color: var(--vaani-text) !important;
      }
      p, li, dt, dd, h1, h2, h3, h4, h5, h6, label, legend, caption,
      main span${NOT_ICON}${NOT_MEDIA_PLAYER},
      article span${NOT_ICON}${NOT_MEDIA_PLAYER},
      p span${NOT_ICON}${NOT_MEDIA_PLAYER},
      li span${NOT_ICON}${NOT_MEDIA_PLAYER},
      td span${NOT_ICON}${NOT_MEDIA_PLAYER},
      th span${NOT_ICON}${NOT_MEDIA_PLAYER},
      blockquote span${NOT_ICON}${NOT_MEDIA_PLAYER},
      div[role="main"] span${NOT_ICON}${NOT_MEDIA_PLAYER},
      div[class*="mw-"] span${NOT_ICON}${NOT_MEDIA_PLAYER},
      div[class*="article" i] span${NOT_ICON}${NOT_MEDIA_PLAYER},
      div[class*="story" i] span${NOT_ICON}${NOT_MEDIA_PLAYER},
      div[class*="post" i] span${NOT_ICON}${NOT_MEDIA_PLAYER},
      body > header div,
      body > header span${NOT_ICON}${NOT_MEDIA_PLAYER},
      strong, em, b, small {
        color: var(--vaani-text) !important;
      }
      a${NOT_MEDIA_PLAYER}, a${NOT_MEDIA_PLAYER} *:not(svg):not(svg *):not([class*="icon" i]) {
        color: var(--vaani-link) !important;
      }

      /* Keep form inputs, buttons, and code blocks usable and high-contrast inside reading layouts */
      form input${NOT_MEDIA_PLAYER},
      form textarea${NOT_MEDIA_PLAYER},
      form select${NOT_MEDIA_PLAYER},
      form button${NOT_MEDIA_PLAYER},
      main input${NOT_MEDIA_PLAYER},
      main button${NOT_MEDIA_PLAYER},
      article button${NOT_MEDIA_PLAYER},
      nav button${NOT_MEDIA_PLAYER},
      div[class*="mw-"] input${NOT_MEDIA_PLAYER},
      div[class*="mw-"] button${NOT_MEDIA_PLAYER} {
        background-color: var(--vaani-surface) !important;
        color: var(--vaani-text) !important;
        border-color: var(--vaani-border) !important;
      }
      form button${NOT_MEDIA_PLAYER} *:not(svg):not(svg *):not([class*="icon" i]),
      main button${NOT_MEDIA_PLAYER} *:not(svg):not(svg *):not([class*="icon" i]),
      article button${NOT_MEDIA_PLAYER} *:not(svg):not(svg *):not([class*="icon" i]),
      nav button${NOT_MEDIA_PLAYER} *:not(svg):not(svg *):not([class*="icon" i]),
      div[class*="mw-"] button${NOT_MEDIA_PLAYER} *:not(svg):not(svg *):not([class*="icon" i]) {
        color: var(--vaani-text) !important;
      }
      /* Clear dark-mode fade/gradient overlays inside search bars and expandable summaries */
      form div {
        color: var(--vaani-text) !important;
      }
      form div,
      form div::before,
      form div::after,
      [role="search"] div,
      [role="search"] div::before,
      [role="search"] div::after,
      .fade-wrapper,
      .fade,
      [class*="fade" i],
      [class*="fade" i]::before,
      [class*="fade" i]::after,
      [class*="gradient" i],
      [class*="gradient" i]::before,
      [class*="gradient" i]::after {
        background-image: none !important;
      }
      [role="search"] div:empty,
      form div:empty,
      [class*="fade" i],
      [class*="gradient" i] {
        background-color: transparent !important;
      }
      pre, code, kbd, samp {
        background-color: var(--vaani-surface) !important;
        color: var(--vaani-text) !important;
      }

      /* Keep images and media untouched */
      img, picture, video, canvas, svg {
        background-color: transparent !important;
      }
    ` : "";

    return `
      /* Locally bundled Lexend font (Latin-Extended & Latin ranges only, so Hindi/regional scripts fall back cleanly) */
      @font-face {
        font-family: 'VaaniLexend';
        font-style: normal;
        font-weight: 100 900;
        font-display: swap;
        src: url("${lexendLatinExtUrl}") format("woff2");
        unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
      }
      @font-face {
        font-family: 'VaaniLexend';
        font-style: normal;
        font-weight: 100 900;
        font-display: swap;
        src: url("${lexendLatinUrl}") format("woff2");
        unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
      }

      /* Font family for readable text elements (skipping icon fonts, SVGs, and monospace code) */
      body,
      p, li, dt, dd, blockquote, figcaption, caption, th, td, label, legend,
      h1, h2, h3, h4, h5, h6,
      a${NOT_ICON},
      span${NOT_ICON},
      strong, em, b, small {
        font-family: var(--vaani-font) !important;
      }

      /* Text size scaling without compounding nested inline tags */
      p, li, dt, dd, blockquote, figcaption, td, th, label {
        font-size: calc(16px * var(--vaani-size-scale)) !important;
      }
      p span${NOT_ICON}${NOT_MEDIA_PLAYER}, p a${NOT_MEDIA_PLAYER},
      li span${NOT_ICON}${NOT_MEDIA_PLAYER}, li a${NOT_MEDIA_PLAYER},
      blockquote span${NOT_ICON}${NOT_MEDIA_PLAYER}, blockquote a${NOT_MEDIA_PLAYER},
      td span${NOT_ICON}${NOT_MEDIA_PLAYER}, td a${NOT_MEDIA_PLAYER},
      th span${NOT_ICON}${NOT_MEDIA_PLAYER}, th a${NOT_MEDIA_PLAYER},
      dd span${NOT_ICON}${NOT_MEDIA_PLAYER}, dd a${NOT_MEDIA_PLAYER} {
        font-size: inherit !important;
      }
      h1 { font-size: calc(32px * var(--vaani-size-scale)) !important; }
      h2 { font-size: calc(26px * var(--vaani-size-scale)) !important; }
      h3 { font-size: calc(22px * var(--vaani-size-scale)) !important; }
      h4 { font-size: calc(19px * var(--vaani-size-scale)) !important; }
      h5 { font-size: calc(17px * var(--vaani-size-scale)) !important; }
      h6 { font-size: calc(16px * var(--vaani-size-scale)) !important; }

      /* Spacing and line height */
      p, li, dt, dd, blockquote, figcaption, td, th, label,
      h1, h2, h3, h4, h5, h6 {
        letter-spacing: var(--vaani-letter-spacing) !important;
        word-spacing: var(--vaani-word-spacing) !important;
        line-height: var(--vaani-line-height) !important;
      }

      /* Left-align body text and avoid justified blocks */
      p, li, dt, dd, blockquote, figcaption, td, th, article, main {
        text-align: left !important;
      }

      /* Cap reading line length without squeezing navigation bars or headers */
      p:not(nav *):not(header *),
      li:not(nav *):not(header *),
      dd, dt, blockquote, figcaption,
      h1:not(header *), h2, h3, h4, h5, h6 {
        max-width: var(--vaani-max-width) !important;
      }

      ${colorRules}
    `;
  }

  // Update CSS variables on <html> and ensure the single <style> element is present.
  function apply(easySettings) {
    if (!easySettings || !easySettings.enabled) {
      remove();
      return;
    }

    const { READING_THEMES, DEFAULT_SETTINGS } = globalScope.VaaniConfig;
    const defaults = DEFAULT_SETTINGS.easyReading;
    const root = document.documentElement;
    if (!root) {
      return;
    }

    const theme = READING_THEMES[easySettings.theme] || READING_THEMES[defaults.theme];
    const fontStack = FONT_STACKS[easySettings.font] || FONT_STACKS[defaults.font];
    const sizeScale = Number(easySettings.fontSize || defaults.fontSize) / 100;
    const letterSpacing = Number(easySettings.letterSpacing ?? defaults.letterSpacing);
    const wordSpacing = Number(easySettings.wordSpacing ?? defaults.wordSpacing);
    const lineHeight = Number(easySettings.lineHeight || defaults.lineHeight);
    const maxLineWidth = Number(easySettings.maxLineWidth || defaults.maxLineWidth);

    // Apply CSS custom properties directly on :root for instant, flicker-free slider updates.
    root.style.setProperty("--vaani-font", fontStack);
    root.style.setProperty("--vaani-size-scale", String(sizeScale));
    root.style.setProperty("--vaani-letter-spacing", `${letterSpacing}em`);
    root.style.setProperty("--vaani-word-spacing", `${wordSpacing}em`);
    root.style.setProperty("--vaani-line-height", String(lineHeight));
    root.style.setProperty("--vaani-max-width", `${maxLineWidth}ch`);
    root.style.setProperty("--vaani-bg", theme.bg);
    root.style.setProperty("--vaani-text", theme.text);
    root.style.setProperty("--vaani-link", theme.link);
    root.style.setProperty("--vaani-surface", theme.surface);
    root.style.setProperty("--vaani-border", theme.border);

    // Inject the single <style> element once if it does not already exist.
    if (!document.getElementById(STYLE_ELEMENT_ID)) {
      const typographyOnlyHosts = new Set([
        "web.whatsapp.com",
        "chatgpt.com",
        "chat.openai.com",
        "mail.google.com",
        "github.com",
        "gist.github.com"
      ]);
      const includeColors = !typographyOnlyHosts.has(window.location.hostname);
      const styleEl = document.createElement("style");
      styleEl.id = STYLE_ELEMENT_ID;
      styleEl.textContent = buildCssText(includeColors);
      (document.head || root).appendChild(styleEl);
    }
  }

  // Remove the injected <style> tag and all custom CSS variables to restore the original page.
  function remove() {
    const existing = document.getElementById(STYLE_ELEMENT_ID);
    if (existing) {
      existing.remove();
    }

    const root = document.documentElement;
    if (root) {
      for (const varName of CSS_VAR_NAMES) {
        root.style.removeProperty(varName);
      }
    }
  }

  globalScope.VaaniFeatures = globalScope.VaaniFeatures || {};
  globalScope.VaaniFeatures.easyReading = { apply, remove };
})(globalThis);
