// Read Aloud feature module.
// Extracts readable page or selected text, splits it into sentences, speaks via
// window.speechSynthesis, highlights words/sentences with CSS Custom Highlight API,
// and shows an accessible floating control bar on the page.

(function registerReadAloudFeature(globalScope) {
  const BAR_ID = "vaani-read-aloud-bar";
  const STYLE_ID = "vaani-read-aloud-style";
  const DEVANAGARI_RE = /[\u0900-\u097F]/;

  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "CANVAS", "IFRAME",
    "NAV", "HEADER", "FOOTER", "ASIDE", "FORM", "INPUT", "TEXTAREA",
    "SELECT", "OPTION", "BUTTON", "LABEL", "AUDIO", "VIDEO", "OBJECT", "EMBED",
    "VAANI-RULER", "VAANI-READ-BAR"
  ]);

  const SKIP_ROLES = new Set([
    "navigation", "banner", "contentinfo", "complementary", "search", "menu", "menubar", "dialog"
  ]);

  const SKIP_CLASS_RE = /\b(mw-editsection|sr-only|visually-hidden|ad-|ads|advert|advertisement|cookie|newsletter|promo)\b/i;

  const BLOCK_TAGS = new Set([
    "P", "H1", "H2", "H3", "H4", "H5", "H6", "LI", "BLOCKQUOTE",
    "TD", "TH", "DD", "DT", "FIGCAPTION", "PRE", "ARTICLE", "SECTION", "DIV"
  ]);

  const supportsHighlightApi =
    typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight !== "undefined";

  // Feature settings and playback state.
  let currentSettings = {
    rate: 1.0,
    voiceURI: "auto",
    highlightColor: "yellow"
  };

  let sentences = [];
  let currentIndex = 0;
  let playbackState = "idle"; // idle | playing | paused
  let speakToken = 0;
  let rateDebounceTimer = null;
  let gotWordBoundary = false;
  let missingHindiVoice = false;
  let statusNotice = "";
  let activeAudioEl = null;
  let activeAudioUrl = null;

  // Floating bar element references.
  let barEl = null;
  let playPauseBtn = null;
  let prevBtn = null;
  let nextBtn = null;
  let barStatusEl = null;
  let barNoticeEl = null;

  // Inject the single <style> element for ::highlight() and the floating control bar.
  function ensureStyles() {
    const root = document.documentElement;
    if (!root) {
      return;
    }

    const { HIGHLIGHT_COLORS, DEFAULT_SETTINGS } = globalScope.VaaniConfig;
    const palette =
      HIGHLIGHT_COLORS[currentSettings.highlightColor] ||
      HIGHLIGHT_COLORS[DEFAULT_SETTINGS.readAloud.highlightColor];

    root.style.setProperty("--vaani-hl-word", palette.word);
    root.style.setProperty("--vaani-hl-sentence", palette.sentence);
    root.style.setProperty("--vaani-hl-text", palette.text);

    if (document.getElementById(STYLE_ID)) {
      return;
    }

    const styleEl = document.createElement("style");
    styleEl.id = STYLE_ID;
    styleEl.textContent = `
      ::highlight(vaani-sentence) {
        background-color: var(--vaani-hl-sentence, rgba(255, 235, 120, 0.30));
      }
      ::highlight(vaani-word) {
        background-color: var(--vaani-hl-word, rgba(255, 224, 51, 0.85));
        color: var(--vaani-hl-text, #111827);
      }

      #${BAR_ID} {
        position: fixed !important;
        right: 16px !important;
        bottom: 16px !important;
        z-index: 2147483647 !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 8px !important;
        max-width: 340px !important;
        padding: 12px !important;
        border-radius: 12px !important;
        border: 2px solid var(--vaani-border, #94a3b8) !important;
        background-color: var(--vaani-surface, #ffffff) !important;
        color: var(--vaani-text, #0f172a) !important;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22) !important;
        font-family: var(--vaani-font, Verdana, Arial, sans-serif) !important;
        font-size: 13px !important;
        line-height: 1.4 !important;
      }

      #${BAR_ID} vaani-read-header {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 8px !important;
      }

      #${BAR_ID} vaani-read-title {
        font-weight: 700 !important;
        font-size: 13px !important;
        color: var(--vaani-text, #0f172a) !important;
      }

      #${BAR_ID} vaani-read-controls {
        display: flex !important;
        align-items: center !important;
        gap: 6px !important;
        flex-wrap: wrap !important;
      }

      #${BAR_ID} button {
        min-height: 38px !important;
        min-width: 44px !important;
        padding: 6px 10px !important;
        border-radius: 8px !important;
        border: 2px solid var(--vaani-border, #475569) !important;
        background-color: var(--vaani-bg, #f8fafc) !important;
        color: var(--vaani-text, #0f172a) !important;
        font-family: inherit !important;
        font-size: 13px !important;
        font-weight: 700 !important;
        cursor: pointer !important;
      }

      #${BAR_ID} button:hover:not(:disabled) {
        filter: brightness(0.95);
      }

      #${BAR_ID} button:disabled {
        opacity: 0.45 !important;
        cursor: not-allowed !important;
      }

      #${BAR_ID} button:focus-visible {
        outline: 3px solid #005fcc !important;
        outline-offset: 2px !important;
      }

      #${BAR_ID} .vaani-read-close {
        min-height: 32px !important;
        min-width: 34px !important;
        padding: 2px 8px !important;
      }

      #${BAR_ID} vaani-read-status {
        display: block !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        color: var(--vaani-text, #334155) !important;
      }

      #${BAR_ID} vaani-read-warn {
        display: block !important;
        font-size: 11px !important;
        color: var(--vaani-text, #7c2d12) !important;
      }
      #${BAR_ID} vaani-read-warn:empty {
        display: none !important;
      }
    `;
    (document.head || root).appendChild(styleEl);
  }

  // Create or update the floating control bar on the page.
  function ensureFloatingBar() {
    const root = document.documentElement;
    if (!root) {
      return;
    }

    ensureStyles();

    if (!barEl || !barEl.isConnected) {
      barEl = document.createElement("vaani-read-bar");
      barEl.id = BAR_ID;
      barEl.setAttribute("role", "region");
      barEl.setAttribute("aria-label", "Vaani Read Aloud controls");

      const header = document.createElement("vaani-read-header");
      const title = document.createElement("vaani-read-title");
      title.textContent = "Vaani Read Aloud";

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "vaani-read-close";
      closeBtn.textContent = "✕";
      closeBtn.setAttribute("aria-label", "Stop reading and close control bar");
      closeBtn.addEventListener("click", () => stop());

      header.appendChild(title);
      header.appendChild(closeBtn);

      const controls = document.createElement("vaani-read-controls");

      prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.textContent = "⏮ Prev";
      prevBtn.setAttribute("aria-label", "Previous sentence");
      prevBtn.addEventListener("click", () => prevSentence());

      playPauseBtn = document.createElement("button");
      playPauseBtn.type = "button";
      playPauseBtn.textContent = "⏸ Pause";
      playPauseBtn.setAttribute("aria-label", "Pause reading");
      playPauseBtn.addEventListener("click", () => togglePlayPause());

      nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.textContent = "Next ⏭";
      nextBtn.setAttribute("aria-label", "Next sentence");
      nextBtn.addEventListener("click", () => nextSentence());

      const stopBtn = document.createElement("button");
      stopBtn.type = "button";
      stopBtn.textContent = "⏹ Stop";
      stopBtn.setAttribute("aria-label", "Stop reading");
      stopBtn.addEventListener("click", () => stop());

      controls.appendChild(prevBtn);
      controls.appendChild(playPauseBtn);
      controls.appendChild(nextBtn);
      controls.appendChild(stopBtn);

      barStatusEl = document.createElement("vaani-read-status");
      barStatusEl.setAttribute("aria-live", "polite");

      barNoticeEl = document.createElement("vaani-read-warn");

      barEl.appendChild(header);
      barEl.appendChild(controls);
      barEl.appendChild(barStatusEl);
      barEl.appendChild(barNoticeEl);

      // Append to <html> so Color Helper's <body> filter does not break fixed positioning.
      root.appendChild(barEl);
    }

    updateFloatingBar();
  }

  function updateFloatingBar() {
    if (!barEl || !barEl.isConnected) {
      return;
    }

    const total = sentences.length;
    const isPaused = playbackState === "paused";
    playPauseBtn.textContent = isPaused ? "▶ Play" : "⏸ Pause";
    playPauseBtn.setAttribute("aria-label", isPaused ? "Resume reading" : "Pause reading");
    prevBtn.disabled = currentIndex <= 0;
    nextBtn.disabled = currentIndex >= total - 1;

    const rateLabel = `${Number(currentSettings.rate).toFixed(1)}x`;
    barStatusEl.textContent = total > 0
      ? `Sentence ${currentIndex + 1} of ${total} • ${rateLabel}`
      : "Ready";

    barNoticeEl.textContent = statusNotice;
  }

  function removeFloatingBar() {
    const existing = document.getElementById(BAR_ID);
    if (existing) {
      existing.remove();
    }
    barEl = null;
    playPauseBtn = null;
    prevBtn = null;
    nextBtn = null;
    barStatusEl = null;
    barNoticeEl = null;
  }

  // Check if an element or any ancestor should be skipped during text extraction.
  function shouldSkipElement(el) {
    let curr = el;
    while (curr && curr.nodeType === Node.ELEMENT_NODE) {
      if (SKIP_TAGS.has(curr.tagName)) {
        return true;
      }
      const role = curr.getAttribute("role");
      if (role && SKIP_ROLES.has(role.toLowerCase())) {
        return true;
      }
      if (curr.hasAttribute("hidden") || curr.getAttribute("aria-hidden") === "true") {
        return true;
      }
      if (typeof curr.className === "string" && SKIP_CLASS_RE.test(curr.className)) {
        return true;
      }
      const style = window.getComputedStyle(curr);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        return true;
      }
      curr = curr.parentElement;
    }
    return false;
  }

  // Find the nearest block-level container for a text node so sentences don't merge across headings.
  function getBlockParent(node, rootEl) {
    let curr = node.parentElement;
    while (curr && curr !== rootEl) {
      if (BLOCK_TAGS.has(curr.tagName)) {
        return curr;
      }
      curr = curr.parentElement;
    }
    return rootEl;
  }

  // Pick the best main content element on the page (<main>, <article>, or largest text block).
  function findMainContentRoot() {
    const candidates = Array.from(
      document.querySelectorAll("main, article, [role='main'], #mw-content-text .mw-parser-output, #content")
    ).filter((el) => !shouldSkipElement(el));

    let bestEl = null;
    let bestLength = 0;

    for (const el of candidates) {
      const len = (el.innerText || "").trim().length;
      if (len > bestLength) {
        bestLength = len;
        bestEl = el;
      }
    }

    if (bestEl && bestLength >= 120) {
      return bestEl;
    }

    // Fallback: score sections/divs by paragraph text length.
    const fallbackBlocks = Array.from(document.querySelectorAll("section, div"))
      .filter((el) => !shouldSkipElement(el));

    for (const el of fallbackBlocks) {
      const pText = Array.from(el.querySelectorAll(":scope > p"))
        .map((p) => p.innerText.trim())
        .join(" ");
      if (pText.length > bestLength) {
        bestLength = pText.length;
        bestEl = el;
      }
    }

    return bestEl || document.body || document.documentElement;
  }

  // Create a DOM Range from two { node, offset } endpoints.
  function createDomRange(startPoint, endPoint) {
    if (!startPoint || !endPoint) {
      return null;
    }
    try {
      const range = document.createRange();
      range.setStart(startPoint.node, startPoint.offset);
      range.setEnd(endPoint.node, Math.min(endPoint.offset + 1, endPoint.node.nodeValue.length));
      return range;
    } catch (_) {
      return null;
    }
  }

  // Split a block's clean text into sentences (supports English and Hindi purna viram "।").
  function splitIntoSentenceSpans(text) {
    const spans = [];
    if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
      const lang = DEVANAGARI_RE.test(text) ? "hi" : "en";
      const segmenter = new Intl.Segmenter(lang, { granularity: "sentence" });
      for (const part of segmenter.segment(text)) {
        const start = part.index;
        const end = part.index + part.segment.length;
        spans.push({ start, end });
      }
    } else {
      const regex = /[^.!?।\u0964\u0965]+[.!?।\u0964\u0965]*\s*/g;
      let match;
      while ((match = regex.exec(text)) !== null) {
        spans.push({ start: match.index, end: match.index + match[0].length });
      }
    }

    // Further split very long sentences (>240 chars) at commas/semicolons so Chrome never cuts off speech.
    const finalSpans = [];
    for (const span of spans) {
      const chunk = text.slice(span.start, span.end);
      if (chunk.length <= 240) {
        finalSpans.push(span);
        continue;
      }
      let cursor = span.start;
      while (cursor < span.end) {
        const limit = Math.min(cursor + 220, span.end);
        if (limit === span.end) {
          finalSpans.push({ start: cursor, end: limit });
          break;
        }
        const sub = text.slice(cursor, limit);
        const breakIdx = Math.max(sub.lastIndexOf(", "), sub.lastIndexOf("; "), sub.lastIndexOf(" "));
        const splitAt = breakIdx > 60 ? cursor + breakIdx + 1 : limit;
        finalSpans.push({ start: cursor, end: splitAt });
        cursor = splitAt;
      }
    }

    return finalSpans;
  }

  // Extract sentences with exact DOM character maps from a root element or a selection Range.
  function extractSentences(rootEl, selectionRange) {
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_REJECT;
        }
        if (selectionRange && !selectionRange.intersectsNode(node)) {
          return NodeFilter.FILTER_REJECT;
        }
        if (!node.parentElement || shouldSkipElement(node.parentElement)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    // Group text nodes by block container.
    const blockGroups = new Map();
    let currentNode;
    while ((currentNode = walker.nextNode())) {
      const block = getBlockParent(currentNode, rootEl);
      if (!blockGroups.has(block)) {
        blockGroups.set(block, []);
      }
      blockGroups.get(block).push(currentNode);
    }

    const results = [];

    for (const nodes of blockGroups.values()) {
      let cleanText = "";
      const charMap = [];
      let prevWasSpace = true;

      for (const textNode of nodes) {
        const raw = textNode.nodeValue;
        let startOffset = 0;
        let endOffset = raw.length;

        if (selectionRange) {
          if (textNode === selectionRange.startContainer) {
            startOffset = selectionRange.startOffset;
          }
          if (textNode === selectionRange.endContainer) {
            endOffset = selectionRange.endOffset;
          }
        }

        for (let i = startOffset; i < endOffset; i += 1) {
          const ch = raw[i];
          const isSpace = /\s/.test(ch);
          if (isSpace) {
            if (!prevWasSpace) {
              cleanText += " ";
              charMap.push({ node: textNode, offset: i });
              prevWasSpace = true;
            }
          } else {
            cleanText += ch;
            charMap.push({ node: textNode, offset: i });
            prevWasSpace = false;
          }
        }

        // Ensure a space between adjacent inline text nodes if needed.
        if (!prevWasSpace) {
          cleanText += " ";
          charMap.push({ node: textNode, offset: Math.max(0, endOffset - 1) });
          prevWasSpace = true;
        }
      }

      const spans = splitIntoSentenceSpans(cleanText);
      for (const span of spans) {
        let s = span.start;
        let e = span.end;
        while (s < e && /\s/.test(cleanText[s])) s += 1;
        while (e > s && /\s/.test(cleanText[e - 1])) e -= 1;

        if (e <= s) {
          continue;
        }

        const sentenceText = cleanText.slice(s, e);
        const sentenceMap = charMap.slice(s, e);
        const range = createDomRange(sentenceMap[0], sentenceMap[sentenceMap.length - 1]);
        if (range) {
          results.push({
            text: sentenceText,
            charMap: sentenceMap,
            range
          });
        }
      }
    }

    return results;
  }

  // Highlight the current sentence (and optional word range) without changing the page HTML.
  function setHighlight(sentenceRange, wordRange) {
    if (supportsHighlightApi) {
      if (sentenceRange) {
        CSS.highlights.set("vaani-sentence", new Highlight(sentenceRange));
      } else {
        CSS.highlights.delete("vaani-sentence");
      }

      if (wordRange) {
        CSS.highlights.set("vaani-word", new Highlight(wordRange));
      } else {
        CSS.highlights.delete("vaani-word");
      }
      return;
    }

    // Fallback when CSS.highlights is unavailable: use native browser selection highlight.
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      const fallbackRange = wordRange || sentenceRange;
      if (fallbackRange) {
        sel.addRange(fallbackRange);
      }
    }
  }

  function clearHighlights() {
    if (supportsHighlightApi) {
      CSS.highlights.delete("vaani-sentence");
      CSS.highlights.delete("vaani-word");
    }
  }

  // Scroll smoothly so the active sentence stays visible.
  function scrollSentenceIntoView(range) {
    if (!range) {
      return;
    }
    const rect = range.getBoundingClientRect();
    const margin = 90;
    if (rect.top >= margin && rect.bottom <= window.innerHeight - margin) {
      return;
    }

    const reduceMotion =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const targetEl =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? range.startContainer
        : range.startContainer.parentElement;

    if (targetEl && typeof targetEl.scrollIntoView === "function") {
      targetEl.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "center"
      });
    }
  }

  // Pick the best installed voice based on user selection or automatic language detection.
  function pickVoiceForText(text) {
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) {
      return { voice: null, missingHindi: DEVANAGARI_RE.test(text) };
    }

    if (currentSettings.voiceURI && currentSettings.voiceURI !== "auto") {
      const chosen = voices.find((v) => v.voiceURI === currentSettings.voiceURI);
      if (chosen) {
        return { voice: chosen, missingHindi: false };
      }
    }

    const isHindi = DEVANAGARI_RE.test(text);
    if (isHindi) {
      const hindiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("hi"));
      if (hindiVoices.length === 0) {
        return { voice: null, missingHindi: true };
      }
      const localHi = hindiVoices.find((v) => v.localService);
      return { voice: localHi || hindiVoices[0], missingHindi: false };
    }

    // English preference: Natural/Google en-IN first, then any en-IN, then Google en-US/en-GB, then any English voice.
    const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
    const isNatural = (v) => /natural|google/i.test(v.name || "");

    const naturalEnIn = enVoices.find((v) => v.lang.toLowerCase() === "en-in" && isNatural(v));
    if (naturalEnIn) return { voice: naturalEnIn, missingHindi: false };

    const enIn = enVoices.find((v) => v.lang.toLowerCase() === "en-in");
    if (enIn) return { voice: enIn, missingHindi: false };

    const naturalEn = enVoices.find((v) => /^en-(us|gb)$/i.test(v.lang) && isNatural(v));
    if (naturalEn) return { voice: naturalEn, missingHindi: false };

    const enCommon = enVoices.find((v) => /^en-(us|gb)$/i.test(v.lang));
    if (enCommon) return { voice: enCommon, missingHindi: false };

    return { voice: enVoices[0] || voices[0], missingHindi: false };
  }

  // Find word end index if utterance boundary event omits charLength.
  function findWordEnd(text, startIdx) {
    let idx = startIdx;
    while (idx < text.length && !/\s/.test(text[idx])) {
      idx += 1;
    }
    return Math.max(startIdx + 1, idx);
  }

  // Speak the sentence at currentIndex and queue the next one on completion.
  function speakCurrentSentence() {
    if (currentIndex < 0 || currentIndex >= sentences.length) {
      stop();
      return;
    }

    const token = ++speakToken;
    window.speechSynthesis.cancel();

    const sentence = sentences[currentIndex];
    playbackState = "playing";
    gotWordBoundary = false;

    const { voice, missingHindi } = pickVoiceForText(sentence.text);
    missingHindiVoice = missingHindi;

    if (missingHindi) {
      statusNotice =
        "No Hindi voice installed. On Windows: Settings → Time & language → Speech → Add voices → Hindi (India).";
    } else if (!supportsHighlightApi) {
      statusNotice = "Using basic selection highlight (CSS.highlights unsupported).";
    } else {
      statusNotice = "";
    }

    setHighlight(sentence.range, null);
    scrollSentenceIntoView(sentence.range);
    ensureFloatingBar();

    const utterance = new SpeechSynthesisUtterance(sentence.text);
    utterance.rate = Math.min(2.0, Math.max(0.5, Number(currentSettings.rate) || 1.0));

    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else if (DEVANAGARI_RE.test(sentence.text)) {
      utterance.lang = "hi-IN";
    } else {
      utterance.lang = "en-IN";
    }

    utterance.onboundary = (event) => {
      if (token !== speakToken || playbackState !== "playing") {
        return;
      }
      if (!sentence.range || !sentence.charMap || sentence.charMap.length === 0) {
        return;
      }
      if (event.name && event.name !== "word") {
        return;
      }
      if (typeof event.charIndex !== "number" || event.charIndex < 0) {
        return;
      }

      gotWordBoundary = true;
      const startIdx = Math.min(event.charIndex, sentence.charMap.length - 1);
      const endIdx = event.charLength > 0
        ? Math.min(startIdx + event.charLength, sentence.charMap.length)
        : Math.min(findWordEnd(sentence.text, startIdx), sentence.charMap.length);

      const wordRange = createDomRange(
        sentence.charMap[startIdx],
        sentence.charMap[Math.max(startIdx, endIdx - 1)]
      );
      setHighlight(sentence.range, wordRange);
    };

    utterance.onend = () => {
      if (token !== speakToken || playbackState !== "playing") {
        return;
      }

      if (!gotWordBoundary && sentence.range && supportsHighlightApi && !missingHindiVoice) {
        statusNotice = "Sentence highlight (this voice does not send word timings).";
      }

      if (currentIndex + 1 < sentences.length) {
        currentIndex += 1;
        speakCurrentSentence();
      } else {
        stop();
      }
    };

    utterance.onerror = (event) => {
      if (token !== speakToken) {
        return;
      }
      if (event.error === "canceled" || event.error === "interrupted") {
        return;
      }
      stop();
    };

    window.speechSynthesis.speak(utterance);
  }

  function startReading(mode) {
    if (typeof window.speechSynthesis === "undefined") {
      return { ok: false, message: "Speech synthesis is not supported in this browser." };
    }

    let extracted = [];
    if (mode === "selection") {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        return { ok: false, message: "Select some text on the page first, or click 'Read this page'." };
      }
      const selRange = sel.getRangeAt(0);
      const container =
        selRange.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? selRange.commonAncestorContainer
          : selRange.commonAncestorContainer.parentElement;
      extracted = extractSentences(container || document.body, selRange);
    } else {
      const mainRoot = findMainContentRoot();
      extracted = extractSentences(mainRoot, null);
    }

    if (extracted.length === 0) {
      return { ok: false, message: "No readable text found on this page." };
    }

    sentences = extracted;
    currentIndex = 0;
    speakCurrentSentence();
    return { ok: true, status: getStatus() };
  }

  function togglePlayPause() {
    if (playbackState === "idle") {
      const sel = window.getSelection();
      const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
      return startReading(hasSel ? "selection" : "page");
    }

    if (playbackState === "playing") {
      playbackState = "paused";
      if (activeAudioEl) {
        activeAudioEl.pause();
      } else {
        window.speechSynthesis.pause();
      }
      updateFloatingBar();
      return { ok: true, status: getStatus() };
    }

    if (playbackState === "paused") {
      playbackState = "playing";
      if (activeAudioEl) {
        activeAudioEl.play().catch(() => {});
        updateFloatingBar();
      } else {
        window.speechSynthesis.resume();
        // Safety net if Chrome's paused utterance did not resume.
        if (!window.speechSynthesis.speaking) {
          speakCurrentSentence();
        } else {
          updateFloatingBar();
        }
      }
      return { ok: true, status: getStatus() };
    }

    return { ok: true, status: getStatus() };
  }

  function prevSentence() {
    if (sentences.length === 0 || currentIndex <= 0) {
      return { ok: false, status: getStatus() };
    }
    currentIndex -= 1;
    speakCurrentSentence();
    return { ok: true, status: getStatus() };
  }

  function nextSentence() {
    if (sentences.length === 0 || currentIndex >= sentences.length - 1) {
      return { ok: false, status: getStatus() };
    }
    currentIndex += 1;
    speakCurrentSentence();
    return { ok: true, status: getStatus() };
  }

  function stop() {
    speakToken += 1;
    playbackState = "idle";
    sentences = [];
    currentIndex = 0;
    missingHindiVoice = false;
    statusNotice = "";

    if (rateDebounceTimer) {
      clearTimeout(rateDebounceTimer);
      rateDebounceTimer = null;
    }

    if (typeof window.speechSynthesis !== "undefined") {
      window.speechSynthesis.cancel();
    }

    if (activeAudioEl) {
      activeAudioEl.pause();
      activeAudioEl.src = "";
      activeAudioEl = null;
    }
    if (activeAudioUrl) {
      URL.revokeObjectURL(activeAudioUrl);
      activeAudioUrl = null;
    }

    clearHighlights();
    removeFloatingBar();
    return { ok: true, status: getStatus() };
  }

  function getStatus() {
    return {
      playbackState,
      currentIndex,
      totalSentences: sentences.length,
      missingHindiVoice,
      supportsHighlightApi,
      notice: statusNotice
    };
  }

  // Apply updated speed, voice, and highlight color settings live.
  function apply(readAloudSettings) {
    const { DEFAULT_SETTINGS } = globalScope.VaaniConfig;
    const prevRate = currentSettings.rate;
    const prevVoice = currentSettings.voiceURI;

    currentSettings = {
      ...DEFAULT_SETTINGS.readAloud,
      ...(readAloudSettings || {})
    };

    ensureStyles();
    updateFloatingBar();

    if (activeAudioEl) {
      activeAudioEl.playbackRate = Math.min(2.0, Math.max(0.5, Number(currentSettings.rate) || 1.0));
      return;
    }

    // Restart the current sentence smoothly if speed or voice changed mid-playback.
    if (
      playbackState === "playing" &&
      (Number(prevRate) !== Number(currentSettings.rate) || prevVoice !== currentSettings.voiceURI)
    ) {
      if (rateDebounceTimer) {
        clearTimeout(rateDebounceTimer);
      }
      rateDebounceTimer = setTimeout(() => {
        rateDebounceTimer = null;
        if (playbackState === "playing") {
          speakCurrentSentence();
        }
      }, 150);
    }
  }

  function remove() {
    stop();
    document.querySelectorAll(`#${STYLE_ID}`).forEach((el) => el.remove());
  }

  function handleAction(action) {
    switch (action) {
      case "readSelection":
        return startReading("selection");
      case "readPage":
        return startReading("page");
      case "togglePlayPause":
        return togglePlayPause();
      case "prev":
        return prevSentence();
      case "next":
        return nextSentence();
      case "stop":
        return stop();
      default:
        return { ok: false, status: getStatus() };
    }
  }

  // Global keyboard shortcuts: Alt+Shift+S to start/pause, Esc to stop.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === "KeyS") {
        event.preventDefault();
        event.stopPropagation();
        togglePlayPause();
        return;
      }

      if (event.key === "Escape" && (playbackState !== "idle" || document.getElementById(BAR_ID))) {
        event.preventDefault();
        stop();
      }
    },
    { capture: true }
  );

  // Stop speech and remove highlights if the user navigates away.
  window.addEventListener("pagehide", () => stop());
  window.addEventListener("beforeunload", () => stop());

  // Extract clean readable text for AI Explain.
  // For "page", captures the ENTIRE visible page (all sections + interactive buttons/links/forms)
  // so a blind user hears everything on the screen and what actions they can take.
  function getReadableText(mode) {
    if (mode === "selection") {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        return { ok: false, message: "Select some text on the page first, or click 'Explain & Read Page'." };
      }
      const selRange = sel.getRangeAt(0);
      const container =
        selRange.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? selRange.commonAncestorContainer
          : selRange.commonAncestorContainer.parentElement;
      const extracted = extractSentences(container || document.body, selRange);
      const joined = extracted.map((item) => item.text).join(" ").trim();
      if (!joined) {
        return { ok: false, message: "No readable text found in selection." };
      }
      return {
        ok: true,
        title: document.title || "",
        text: joined.slice(0, 24000)
      };
    }

    const body = document.body || document.documentElement;
    if (!body) {
      return { ok: false, message: "No readable text found on this page." };
    }

    const fullPageSkipTags = new Set([
      "SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "CANVAS", "IFRAME",
      "OBJECT", "EMBED", "VAANI-RULER", "VAANI-READ-BAR"
    ]);

    const isVisibleForFullScan = (el) => {
      let curr = el;
      while (curr && curr.nodeType === Node.ELEMENT_NODE) {
        if (fullPageSkipTags.has(curr.tagName)) return false;
        if (curr.hasAttribute("hidden") || curr.getAttribute("aria-hidden") === "true") return false;
        const style = window.getComputedStyle(curr);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
          return false;
        }
        curr = curr.parentElement;
      }
      return true;
    };

    // 1. Collect all visible text across the entire page (header, nav, main, sections, footer).
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_REJECT;
        }
        if (!node.parentElement || !isVisibleForFullScan(node.parentElement)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const textParts = [];
    let currentNode;
    while ((currentNode = walker.nextNode())) {
      const cleaned = currentNode.nodeValue.replace(/\s+/g, " ").trim();
      if (cleaned) {
        textParts.push(cleaned);
      }
    }

    // 2. Collect interactive controls (buttons, links, and form inputs) so the user knows what they can do.
    const actions = [];
    const seenActions = new Set();
    const interactiveEls = body.querySelectorAll(
      "a[href], button, [role='button'], input:not([type='hidden']), textarea, select"
    );

    for (const el of interactiveEls) {
      if (!isVisibleForFullScan(el)) continue;

      const tag = el.tagName;
      let desc = "";

      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        const type = (el.getAttribute("type") || tag).toLowerCase();
        const label =
          el.getAttribute("aria-label") ||
          el.getAttribute("placeholder") ||
          el.getAttribute("name") ||
          type;
        desc = `Input field (${type}): ${label.trim()}`;
      } else {
        const label = (el.innerText || el.getAttribute("aria-label") || el.getAttribute("title") || "")
          .replace(/\s+/g, " ")
          .trim();
        if (!label) continue;
        desc = tag === "A" ? `Link: ${label}` : `Button: ${label}`;
      }

      if (desc && !seenActions.has(desc)) {
        seenActions.add(desc);
        actions.push(desc);
        if (actions.length >= 45) break;
      }
    }

    const pageText = textParts.join(" ").trim();
    if (!pageText && actions.length === 0) {
      return { ok: false, message: "No readable text found on this page." };
    }

    const combined =
      pageText.slice(0, 20000) +
      (actions.length > 0 ? `\n\n[INTERACTIVE CONTROLS ON THIS PAGE]\n${actions.join("\n")}` : "");

    return {
      ok: true,
      title: document.title || "",
      text: combined.slice(0, 24000)
    };
  }

  // Speak custom text (such as an AI summary) sentence-by-sentence using the user's voice & speed.
  function speakText(customText) {
    if (typeof window.speechSynthesis === "undefined") {
      return { ok: false, message: "Speech synthesis is not supported in this browser." };
    }

    const clean = (customText || "").replace(/\s+/g, " ").trim();
    if (!clean) {
      return { ok: false, message: "Nothing to read aloud yet." };
    }

    const spans = splitIntoSentenceSpans(clean);
    const items = [];
    for (const span of spans) {
      const part = clean.slice(span.start, span.end).trim();
      if (part) {
        items.push({ text: part, charMap: null, range: null });
      }
    }

    if (items.length === 0) {
      return { ok: false, message: "Nothing to read aloud yet." };
    }

    sentences = items;
    currentIndex = 0;
    speakCurrentSentence();
    return { ok: true, status: getStatus() };
  }

  // Wrap raw 16-bit PCM base64 audio from Gemini TTS in a WAV header and play it naturally.
  function playAudioBase64(base64Pcm, sampleRate) {
    stop();
    if (!base64Pcm) {
      return { ok: false, message: "No audio data received." };
    }

    const rate = Number(sampleRate) || 24000;
    const binaryStr = atob(base64Pcm);
    const pcmLength = binaryStr.length;
    const buffer = new ArrayBuffer(44 + pcmLength);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i += 1) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + pcmLength, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);       // PCM chunk size
    view.setUint16(20, 1, true);        // PCM format
    view.setUint16(22, 1, true);        // Mono (1 channel)
    view.setUint32(24, rate, true);     // Sample rate
    view.setUint32(28, rate * 2, true); // Byte rate
    view.setUint16(32, 2, true);        // Block align
    view.setUint16(34, 16, true);       // Bits per sample
    writeStr(36, "data");
    view.setUint32(40, pcmLength, true);

    const bytes = new Uint8Array(buffer, 44);
    for (let i = 0; i < pcmLength; i += 1) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    const wavBlob = new Blob([buffer], { type: "audio/wav" });
    activeAudioUrl = URL.createObjectURL(wavBlob);
    activeAudioEl = new Audio(activeAudioUrl);
    activeAudioEl.playbackRate = Math.min(2.0, Math.max(0.5, Number(currentSettings.rate) || 1.0));

    sentences = [{ text: "AI Explanation", charMap: null, range: null }];
    currentIndex = 0;
    playbackState = "playing";
    statusNotice = "Playing natural Gemini AI voice";
    ensureFloatingBar();

    activeAudioEl.onended = () => stop();
    activeAudioEl.onerror = () => stop();
    activeAudioEl.play().catch(() => stop());

    return { ok: true, status: getStatus() };
  }

  globalScope.VaaniFeatures = globalScope.VaaniFeatures || {};
  globalScope.VaaniFeatures.readAloud = {
    apply,
    remove,
    handleAction,
    getStatus,
    getReadableText,
    speakText,
    playAudioBase64,
    stop
  };
})(globalThis);
