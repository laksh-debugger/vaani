// Popup controller for Vaani.
// Manages the feature tabs, loads/saves settings in chrome.storage.local,
// and sends live updates to the active tab without reloading.

(function initVaaniPopup() {
  const { STORAGE_KEY, DEFAULT_SETTINGS, mergeWithDefaults } = globalThis.VaaniConfig;

  // Tabs and panels.
  const tabButtons = Array.from(document.querySelectorAll('[role="tab"]'));
  const tabPanels = Array.from(document.querySelectorAll('[role="tabpanel"]'));
  const dotEasyReading = document.getElementById("dot-easy-reading");
  const dotReadingRuler = document.getElementById("dot-reading-ruler");
  const dotColorHelper = document.getElementById("dot-color-helper");
  const dotReadAloud = document.getElementById("dot-read-aloud");

  // Easy Reading controls.
  const easyEnabledInput = document.getElementById("easy-reading-enabled");
  const easyStateText = document.getElementById("easy-reading-state-text");
  const fontRadios = document.querySelectorAll('input[name="font"]');
  const themeRadios = document.querySelectorAll('input[name="theme"]');
  const fontSizeInput = document.getElementById("font-size");
  const letterSpacingInput = document.getElementById("letter-spacing");
  const wordSpacingInput = document.getElementById("word-spacing");
  const lineHeightInput = document.getElementById("line-height");
  const maxLineWidthInput = document.getElementById("max-line-width");
  const fontSizeValue = document.getElementById("font-size-value");
  const letterSpacingValue = document.getElementById("letter-spacing-value");
  const wordSpacingValue = document.getElementById("word-spacing-value");
  const lineHeightValue = document.getElementById("line-height-value");
  const maxLineWidthValue = document.getElementById("max-line-width-value");
  const resetEasyBtn = document.getElementById("reset-easy-reading-btn");

  // Reading Ruler controls.
  const rulerEnabledInput = document.getElementById("ruler-enabled");
  const rulerStateText = document.getElementById("ruler-state-text");
  const rulerHeightInput = document.getElementById("ruler-height");
  const rulerDimmingInput = document.getElementById("ruler-dimming");
  const rulerTintRadios = document.querySelectorAll('input[name="ruler-tint"]');
  const rulerHeightValue = document.getElementById("ruler-height-value");
  const rulerDimmingValue = document.getElementById("ruler-dimming-value");
  const resetRulerBtn = document.getElementById("reset-ruler-btn");

  // Color Helper controls.
  const colorTypeRadios = document.querySelectorAll('input[name="color-type"]');
  const colorIntensityInput = document.getElementById("color-intensity");
  const colorIntensityValue = document.getElementById("color-intensity-value");
  const colorSimulateInput = document.getElementById("color-simulate");
  const colorSimulateStateText = document.getElementById("color-simulate-state-text");
  const colorModeHint = document.getElementById("color-mode-hint");
  const resetColorBtn = document.getElementById("reset-color-btn");

  // Read Aloud controls.
  const readSelectionBtn = document.getElementById("read-selection-btn");
  const readPageBtn = document.getElementById("read-page-btn");
  const readPrevBtn = document.getElementById("read-prev-btn");
  const readPlayPauseBtn = document.getElementById("read-play-pause-btn");
  const readNextBtn = document.getElementById("read-next-btn");
  const readStopBtn = document.getElementById("read-stop-btn");
  const readRateInput = document.getElementById("read-rate");
  const readRateValue = document.getElementById("read-rate-value");
  const readVoiceSelect = document.getElementById("read-voice");
  const readHindiNote = document.getElementById("read-aloud-hindi-note");
  const highlightColorRadios = document.querySelectorAll('input[name="highlight-color"]');
  const resetReadAloudBtn = document.getElementById("reset-read-aloud-btn");

  // AI Explain controls (inside Read Aloud tab).
  const aiLanguageRadios = document.querySelectorAll('input[name="ai-language"]');
  const aiExplainPageBtn = document.getElementById("ai-explain-page-btn");
  const aiExplainSelectionBtn = document.getElementById("ai-explain-selection-btn");
  const aiSummaryOutput = document.getElementById("ai-summary-output");
  const aiApiKeyInput = document.getElementById("ai-api-key");
  const aiToggleKeyBtn = document.getElementById("ai-toggle-key-btn");
  const apiDetailsEl = document.querySelector(".api-details");

  // Global footer controls.
  const turnAllOffBtn = document.getElementById("turn-all-off-btn");
  const statusMessage = document.getElementById("status-message");

  let currentSettings = mergeWithDefaults(DEFAULT_SETTINGS);
  let saveTimer = null;

  // Switch active tab using accessible ARIA attributes.
  function activateTab(targetTab, moveFocus) {
    tabButtons.forEach((btn) => {
      const isSelected = btn === targetTab;
      btn.setAttribute("aria-selected", String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
    });

    tabPanels.forEach((panel) => {
      panel.hidden = panel.id !== targetTab.getAttribute("aria-controls");
    });

    if (moveFocus) {
      targetTab.focus();
    }
  }

  tabButtons.forEach((btn, index) => {
    btn.addEventListener("click", () => activateTab(btn, false));

    btn.addEventListener("keydown", (event) => {
      let nextIndex = null;
      if (event.key === "ArrowRight") {
        nextIndex = (index + 1) % tabButtons.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (index - 1 + tabButtons.length) % tabButtons.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = tabButtons.length - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        activateTab(tabButtons[nextIndex], true);
      }
    });
  });

  // Update all form inputs, readouts, and tab activity dots.
  function renderUI(settings) {
    const easy = settings.easyReading;
    const ruler = settings.readingRuler;
    const color = settings.colorHelper;

    // Easy Reading
    easyEnabledInput.checked = Boolean(easy.enabled);
    easyEnabledInput.setAttribute("aria-checked", String(Boolean(easy.enabled)));
    easyStateText.textContent = easy.enabled ? "ON" : "OFF";
    dotEasyReading.classList.toggle("is-active", Boolean(easy.enabled));

    fontRadios.forEach((radio) => {
      radio.checked = radio.value === easy.font;
    });
    themeRadios.forEach((radio) => {
      radio.checked = radio.value === easy.theme;
    });

    fontSizeInput.value = String(easy.fontSize);
    letterSpacingInput.value = String(easy.letterSpacing);
    wordSpacingInput.value = String(easy.wordSpacing);
    lineHeightInput.value = String(easy.lineHeight);
    maxLineWidthInput.value = String(easy.maxLineWidth);

    fontSizeValue.textContent = `${easy.fontSize}%`;
    letterSpacingValue.textContent = `${Number(easy.letterSpacing).toFixed(2)} em`;
    wordSpacingValue.textContent = `${Number(easy.wordSpacing).toFixed(2)} em`;
    lineHeightValue.textContent = Number(easy.lineHeight).toFixed(1);
    maxLineWidthValue.textContent = `${easy.maxLineWidth} ch`;

    // Reading Ruler
    rulerEnabledInput.checked = Boolean(ruler.enabled);
    rulerEnabledInput.setAttribute("aria-checked", String(Boolean(ruler.enabled)));
    rulerStateText.textContent = ruler.enabled ? "ON" : "OFF";
    dotReadingRuler.classList.toggle("is-active", Boolean(ruler.enabled));

    rulerHeightInput.value = String(ruler.height);
    rulerDimmingInput.value = String(ruler.dimming);
    rulerHeightValue.textContent = `${ruler.height} px`;
    rulerDimmingValue.textContent = `${ruler.dimming}%`;

    rulerTintRadios.forEach((radio) => {
      radio.checked = radio.value === ruler.tint;
    });

    // Color Helper
    colorTypeRadios.forEach((radio) => {
      radio.checked = radio.value === color.type;
    });
    colorIntensityInput.value = String(color.intensity);
    colorIntensityValue.textContent = `${color.intensity}%`;

    colorSimulateInput.checked = Boolean(color.simulate);
    colorSimulateInput.setAttribute("aria-checked", String(Boolean(color.simulate)));
    colorSimulateStateText.textContent = color.simulate ? "ON" : "OFF";
    dotColorHelper.classList.toggle("is-active", color.type !== "off" && Number(color.intensity) > 0);

    if (color.type === "off") {
      colorModeHint.textContent =
        "Choose Protanopia, Deuteranopia, or Tritanopia for correction—or turn Simulate ON to auto-preview Deuteranopia for judges.";
    } else if (color.simulate) {
      colorModeHint.textContent =
        "DEMO SIMULATION ACTIVE: showing how this color-blindness type looks. Turn OFF to show Vaani's color correction.";
    } else {
      colorModeHint.textContent =
        "CORRECTION ACTIVE (Daltonization): shifting hard-to-tell colors apart.";
    }

    // Read Aloud
    const readAloud = settings.readAloud;
    readRateInput.value = String(readAloud.rate);
    readRateValue.textContent = `${Number(readAloud.rate).toFixed(1)}x`;
    readVoiceSelect.value = readAloud.voiceURI || "auto";
    highlightColorRadios.forEach((radio) => {
      radio.checked = radio.value === readAloud.highlightColor;
    });

    // AI Explain (inside Read Aloud)
    const aiSummary = settings.aiSummary;
    aiLanguageRadios.forEach((radio) => {
      radio.checked = radio.value === aiSummary.language;
    });
    if (document.activeElement !== aiApiKeyInput) {
      aiApiKeyInput.value = aiSummary.apiKey || "";
    }
  }

  // Read current UI controls into currentSettings.
  function readUI() {
    const selectedFont = document.querySelector('input[name="font"]:checked');
    const selectedTheme = document.querySelector('input[name="theme"]:checked');
    const selectedTint = document.querySelector('input[name="ruler-tint"]:checked');
    const selectedColorType = document.querySelector('input[name="color-type"]:checked');

    currentSettings = {
      easyReading: {
        enabled: easyEnabledInput.checked,
        font: selectedFont ? selectedFont.value : DEFAULT_SETTINGS.easyReading.font,
        fontSize: Number(fontSizeInput.value),
        letterSpacing: Number(letterSpacingInput.value),
        wordSpacing: Number(wordSpacingInput.value),
        lineHeight: Number(lineHeightInput.value),
        maxLineWidth: Number(maxLineWidthInput.value),
        theme: selectedTheme ? selectedTheme.value : DEFAULT_SETTINGS.easyReading.theme
      },
      readingRuler: {
        enabled: rulerEnabledInput.checked,
        height: Number(rulerHeightInput.value),
        dimming: Number(rulerDimmingInput.value),
        tint: selectedTint ? selectedTint.value : DEFAULT_SETTINGS.readingRuler.tint
      },
      colorHelper: {
        type: selectedColorType ? selectedColorType.value : DEFAULT_SETTINGS.colorHelper.type,
        intensity: Number(colorIntensityInput.value),
        simulate: colorSimulateInput.checked
      },
      readAloud: {
        rate: Number(readRateInput.value),
        voiceURI: readVoiceSelect.value || DEFAULT_SETTINGS.readAloud.voiceURI,
        highlightColor:
          (document.querySelector('input[name="highlight-color"]:checked') || {}).value ||
          DEFAULT_SETTINGS.readAloud.highlightColor
      },
      aiSummary: {
        language:
          (document.querySelector('input[name="ai-language"]:checked') || {}).value ||
          DEFAULT_SETTINGS.aiSummary.language,
        mode: "explain",
        apiKey: aiApiKeyInput.value.trim()
      }
    };
  }

  // Send settings directly to all open tabs so changes (including Turn everything off) apply everywhere at once.
  async function notifyActiveTab(settings, extra) {
    try {
      const tabs = await chrome.tabs.query({});
      await Promise.all(
        tabs.map(async (tab) => {
          if (tab && typeof tab.id === "number") {
            try {
              await chrome.tabs.sendMessage(tab.id, {
                type: "VAANI_UPDATE_SETTINGS",
                settings,
                ...(extra || {})
              });
            } catch (_) {
              // Ignore pages where content scripts cannot run (like chrome://extensions).
            }
          }
        })
      );
    } catch (_) {
      // Ignore tab query errors.
    }
  }

  // Save settings to chrome.storage.local (debounced slightly while dragging sliders).
  function saveSettings(immediate) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }

    const writeToStorage = () => {
      chrome.storage.local.set({ [STORAGE_KEY]: currentSettings });
    };

    if (immediate) {
      writeToStorage();
    } else {
      saveTimer = setTimeout(writeToStorage, 100);
    }
  }

  function applyAndPersist(immediateSave, announcement) {
    renderUI(currentSettings);
    notifyActiveTab(currentSettings);
    saveSettings(immediateSave);

    if (announcement !== undefined) {
      statusMessage.textContent = announcement;
    }
  }

  function handleControlChange(immediateSave, announcement) {
    readUI();
    applyAndPersist(immediateSave, announcement);
  }

  // Easy Reading listeners
  easyEnabledInput.addEventListener("change", () => {
    const msg = easyEnabledInput.checked ? "Easy Reading Mode turned on." : "Easy Reading Mode turned off.";
    handleControlChange(true, msg);
  });
  fontRadios.forEach((radio) => radio.addEventListener("change", () => handleControlChange(true, "")));
  themeRadios.forEach((radio) => radio.addEventListener("change", () => handleControlChange(true, "")));

  [fontSizeInput, letterSpacingInput, wordSpacingInput, lineHeightInput, maxLineWidthInput].forEach((slider) => {
    slider.addEventListener("input", () => handleControlChange(false));
    slider.addEventListener("change", () => handleControlChange(true));
  });

  resetEasyBtn.addEventListener("click", () => {
    const keepEnabled = currentSettings.easyReading.enabled;
    currentSettings.easyReading = {
      ...DEFAULT_SETTINGS.easyReading,
      enabled: keepEnabled
    };
    applyAndPersist(true, "Easy Reading settings reset to defaults.");
  });

  // Reading Ruler listeners
  rulerEnabledInput.addEventListener("change", () => {
    const msg = rulerEnabledInput.checked ? "Reading Ruler turned on." : "Reading Ruler turned off.";
    handleControlChange(true, msg);
  });
  rulerTintRadios.forEach((radio) => radio.addEventListener("change", () => handleControlChange(true, "")));

  [rulerHeightInput, rulerDimmingInput].forEach((slider) => {
    slider.addEventListener("input", () => handleControlChange(false));
    slider.addEventListener("change", () => handleControlChange(true));
  });

  resetRulerBtn.addEventListener("click", () => {
    const keepEnabled = currentSettings.readingRuler.enabled;
    currentSettings.readingRuler = {
      ...DEFAULT_SETTINGS.readingRuler,
      enabled: keepEnabled
    };
    applyAndPersist(true, "Reading Ruler settings reset to defaults.");
  });

  // Color Helper listeners
  colorTypeRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      readUI();
      if (radio.value === "off") {
        currentSettings.colorHelper.simulate = false;
      }
      const label = radio.value === "off"
        ? "Color Helper turned off."
        : `Color Helper set to ${radio.value}.`;
      applyAndPersist(true, label);
    });
  });

  colorSimulateInput.addEventListener("change", () => {
    readUI();

    // If the user turns on Demo Simulation while Color Helper is "Off",
    // auto-select Deuteranopia so judges immediately see a real simulation.
    if (colorSimulateInput.checked && currentSettings.colorHelper.type === "off") {
      currentSettings.colorHelper.type = "deuteranopia";
      if (Number(currentSettings.colorHelper.intensity) <= 0) {
        currentSettings.colorHelper.intensity = DEFAULT_SETTINGS.colorHelper.intensity;
      }
      applyAndPersist(true, "Demo simulation ON (Deuteranopia). Pick any type to compare.");
      return;
    }

    const msg = colorSimulateInput.checked
      ? "Demo simulation turned on."
      : "Color correction mode active.";
    applyAndPersist(true, msg);
  });

  colorIntensityInput.addEventListener("input", () => handleControlChange(false));
  colorIntensityInput.addEventListener("change", () => handleControlChange(true));

  resetColorBtn.addEventListener("click", () => {
    currentSettings.colorHelper = { ...DEFAULT_SETTINGS.colorHelper };
    applyAndPersist(true, "Color Helper settings reset to defaults.");
  });

  // Global "Turn everything off" button disables all features while keeping saved preferences.
  turnAllOffBtn.addEventListener("click", () => {
    currentSettings = {
      easyReading: {
        ...currentSettings.easyReading,
        enabled: false
      },
      readingRuler: {
        ...currentSettings.readingRuler,
        enabled: false
      },
      colorHelper: {
        ...currentSettings.colorHelper,
        type: "off",
        simulate: false
      },
      readAloud: {
        ...currentSettings.readAloud
      },
      aiSummary: {
        ...currentSettings.aiSummary
      }
    };
    renderUI(currentSettings);
    notifyActiveTab(currentSettings, { stopReadAloud: true });
    saveSettings(true);
    updatePlaybackUI({ playbackState: "idle", totalSentences: 0 });
    statusMessage.textContent = "All Vaani features turned off.";
  });

  // Populate the Read Aloud voice dropdown with English and Hindi voices first.
  function populateVoices() {
    if (typeof window.speechSynthesis === "undefined") {
      return;
    }

    const voices = window.speechSynthesis.getVoices() || [];
    const priorityRank = (voice) => {
      const lang = (voice.lang || "").toLowerCase();
      if (lang === "en-in") return 0;
      if (lang === "hi-in") return 1;
      if (lang.startsWith("en")) return 2;
      if (lang.startsWith("hi")) return 3;
      return 4;
    };

    const sorted = [...voices].sort((a, b) => {
      const diff = priorityRank(a) - priorityRank(b);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });

    const hasHindi = voices.some((v) => (v.lang || "").toLowerCase().startsWith("hi"));
    if (voices.length > 0 && !hasHindi) {
      readHindiNote.hidden = false;
      readHindiNote.textContent =
        "No Hindi voice found on this PC. To add one on Windows: Settings → Time & language → Speech → Add voices → Hindi (India), then restart Chrome.";
    } else {
      readHindiNote.hidden = true;
      readHindiNote.textContent = "";
    }

    const savedVoice = currentSettings.readAloud.voiceURI || "auto";
    readVoiceSelect.innerHTML = '<option value="auto">Auto (Hindi / English)</option>';

    for (const voice of sorted) {
      const option = document.createElement("option");
      option.value = voice.voiceURI;
      option.textContent = `${voice.name} (${voice.lang})`;
      readVoiceSelect.appendChild(option);
    }

    readVoiceSelect.value = savedVoice;
    if (readVoiceSelect.value !== savedVoice) {
      readVoiceSelect.value = "auto";
    }
  }

  function updatePlaybackUI(status) {
    const safe = status || { playbackState: "idle", totalSentences: 0 };
    const isPlaying = safe.playbackState === "playing";
    const isPaused = safe.playbackState === "paused";
    const isActive = isPlaying || isPaused;

    dotReadAloud.classList.toggle("is-active", isActive);
    readPlayPauseBtn.textContent = isPlaying ? "⏸ Pause" : "▶ Play";
    readPlayPauseBtn.setAttribute("aria-label", isPlaying ? "Pause reading" : "Play or resume reading");
    readPrevBtn.disabled = !isActive || safe.currentIndex <= 0;
    readNextBtn.disabled = !isActive || safe.currentIndex >= safe.totalSentences - 1;
    readStopBtn.disabled = !isActive;
  }

  // Send a message to a tab, auto-injecting Vaani scripts if the tab was open before reload.
  async function sendTabMessageSafe(tabId, payload) {
    try {
      return await chrome.tabs.sendMessage(tabId, payload);
    } catch (_) {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: [
          "shared/settings.js",
          "features/easy-reading.js",
          "features/reading-ruler.js",
          "features/color-helper.js",
          "features/read-aloud.js",
          "content.js"
        ]
      });
      return await chrome.tabs.sendMessage(tabId, payload);
    }
  }

  async function sendReadAloudAction(action) {
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab || typeof activeTab.id !== "number") {
        return;
      }

      const response = await sendTabMessageSafe(activeTab.id, {
        type: "VAANI_READ_ALOUD_ACTION",
        action
      });

      if (response && response.status) {
        updatePlaybackUI(response.status);
      }
      if (response && !response.ok && response.message) {
        statusMessage.textContent = response.message;
      } else if (response && response.status && response.status.notice) {
        statusMessage.textContent = response.status.notice;
      } else if (action === "stop") {
        statusMessage.textContent = "Read Aloud stopped.";
      }
    } catch (_) {
      statusMessage.textContent = "Refresh this webpage once (or open a regular webpage) to use Read Aloud.";
    }
  }

  // Read Aloud listeners
  readSelectionBtn.addEventListener("click", () => sendReadAloudAction("readSelection"));
  readPageBtn.addEventListener("click", () => sendReadAloudAction("readPage"));
  readPrevBtn.addEventListener("click", () => sendReadAloudAction("prev"));
  readPlayPauseBtn.addEventListener("click", () => sendReadAloudAction("togglePlayPause"));
  readNextBtn.addEventListener("click", () => sendReadAloudAction("next"));
  readStopBtn.addEventListener("click", () => sendReadAloudAction("stop"));

  readRateInput.addEventListener("input", () => handleControlChange(false));
  readRateInput.addEventListener("change", () => handleControlChange(true));
  readVoiceSelect.addEventListener("change", () => handleControlChange(true, "Read Aloud voice updated."));
  highlightColorRadios.forEach((radio) => {
    radio.addEventListener("change", () => handleControlChange(true, ""));
  });

  resetReadAloudBtn.addEventListener("click", () => {
    const keepKey = currentSettings.aiSummary.apiKey;
    currentSettings.readAloud = { ...DEFAULT_SETTINGS.readAloud };
    currentSettings.aiSummary = { ...DEFAULT_SETTINGS.aiSummary, apiKey: keepKey };
    applyAndPersist(true, "Read Aloud settings reset to defaults.");
  });

  // AI Explain & Read Aloud (1-click: thorough page briefing + interactive actions for blind users).
  function buildGeminiPrompt(pageTitle, pageText, language) {
    const langInstruction =
      language === "hindi"
        ? "Write your entire answer in simple, everyday Hindi (Devanagari script: हिंदी)."
        : language === "hinglish"
          ? "Write your entire answer in natural Hinglish (conversational Hindi written in English letters mixed with English topic words, for example: 'Yeh page ek hackathon ke baare mein hai. Ismein char phases hain aur aapko day 13 tak project submit karna hai.'). Do NOT write in pure English. Avoid ALL CAPS words and avoid the standalone word 'aap' (use 'aapko', 'aapke', or 'user' instead so text-to-speech does not spell it out)."
          : "Write your answer in very simple, clear everyday English.";

    return [
      "You are Vaani, a thorough accessibility assistant helping a blind user understand the entire webpage.",
      langInstruction,
      "Give a complete, clear walkthrough of the page so nothing important is missed:",
      "1. Start with what this page is and its main purpose.",
      "2. Go through every section on the page thoroughly—include key details, dates, numbers, rules, headings, and content from top to bottom.",
      "3. End with a clear 'What you can do on this page' section listing the important buttons, links, menus, and input fields available to the user.",
      "Write in plain, natural sentences without markdown symbols (no asterisks, no hashtags, no bullet symbols) so it sounds smooth when read aloud.",
      pageTitle ? `Page title: ${pageTitle}` : "",
      "Full page content and controls:",
      pageText
    ].filter(Boolean).join("\n\n");
  }

  let lastAiSourceMode = null;

  async function runAiExplain(sourceMode) {
    readUI();
    const localFallbackKey =
      (globalThis.VAANI_LOCAL_CONFIG && globalThis.VAANI_LOCAL_CONFIG.geminiApiKey) || "";
    const apiKey = (currentSettings.aiSummary.apiKey || localFallbackKey).trim();

    if (!apiKey) {
      if (apiDetailsEl) {
        apiDetailsEl.open = true;
      }
      statusMessage.textContent = "Paste your Gemini API key once below (saved on your PC).";
      aiApiKeyInput.focus();
      return;
    }

    lastAiSourceMode = sourceMode;
    aiExplainPageBtn.disabled = true;
    aiExplainSelectionBtn.disabled = true;
    aiSummaryOutput.textContent = "Reading screen and preparing easy explanation...";
    statusMessage.textContent = "Thinking...";

    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab || typeof activeTab.id !== "number") {
        throw new Error("No active webpage found.");
      }

      // Stop any previous speech before generating the new language explanation.
      try {
        await sendTabMessageSafe(activeTab.id, {
          type: "VAANI_READ_ALOUD_ACTION",
          action: "stop"
        });
      } catch (_) {
        // Ignore if content script is not attached yet.
      }

      let pageData;
      try {
        pageData = await sendTabMessageSafe(activeTab.id, {
          type: "VAANI_GET_PAGE_TEXT",
          mode: sourceMode
        });
      } catch (_) {
        throw new Error("Refresh this webpage once (or switch to a regular webpage) and try again.");
      }

      if (!pageData || !pageData.ok) {
        throw new Error((pageData && pageData.message) || "Could not read text from this page.");
      }

      const prompt = buildGeminiPrompt(
        pageData.title,
        pageData.text,
        currentSettings.aiSummary.language
      );

      const modelsToTry = ["gemini-flash-latest", "gemini-flash-lite-latest"];
      let data = null;
      let lastErrorMsg = "";

      for (const modelName of modelsToTry) {
        const endpoint =
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
          })
        });

        data = await response.json();
        if (response.ok) {
          lastErrorMsg = "";
          break;
        }

        if (response.status === 429) {
          throw new Error("Rate limit reached. Please wait a few seconds and try again.");
        }

        lastErrorMsg =
          (data && data.error && data.error.message) || `Gemini API error (${response.status}).`;

        // Retry fallback model only on temporary 503 overload or 404 model unavailability.
        if (response.status !== 503 && response.status !== 404) {
          throw new Error(lastErrorMsg);
        }
      }

      if (lastErrorMsg) {
        throw new Error(lastErrorMsg);
      }

      const generatedText =
        data &&
        data.candidates &&
        data.candidates[0] &&
        data.candidates[0].content &&
        Array.isArray(data.candidates[0].content.parts)
          ? data.candidates[0].content.parts.map((p) => p.text || "").join("").trim()
          : "";

      if (!generatedText) {
        throw new Error("Gemini returned an empty response. Try again.");
      }

      aiSummaryOutput.textContent = generatedText;
      statusMessage.textContent = "Generating natural voice...";

      // Try natural Gemini AI voice first (supports natural Hinglish, Hindi, and English accents).
      let spokeNatural = false;
      try {
        const ttsEndpoint =
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent";
        const ttsResponse = await fetch(ttsEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: generatedText }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: "Kore" }
                }
              }
            }
          })
        });

        if (ttsResponse.ok) {
          const ttsData = await ttsResponse.json();
          const inlineData =
            ttsData &&
            ttsData.candidates &&
            ttsData.candidates[0] &&
            ttsData.candidates[0].content &&
            Array.isArray(ttsData.candidates[0].content.parts) &&
            ttsData.candidates[0].content.parts[0] &&
            ttsData.candidates[0].content.parts[0].inlineData;

          if (inlineData && inlineData.data) {
            const rateMatch = /rate=(\d+)/.exec(inlineData.mimeType || "");
            const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
            const audioRes = await sendTabMessageSafe(activeTab.id, {
              type: "VAANI_PLAY_AUDIO_DATA",
              audioBase64: inlineData.data,
              sampleRate
            });
            if (audioRes && audioRes.status) {
              updatePlaybackUI(audioRes.status);
            }
            spokeNatural = true;
            statusMessage.textContent = "Playing natural Gemini AI voice...";
          }
        }
      } catch (_) {
        // Fall back to browser speechSynthesis below if TTS endpoint is unavailable.
      }

      if (!spokeNatural) {
        const speakRes = await sendTabMessageSafe(activeTab.id, {
          type: "VAANI_SPEAK_CUSTOM_TEXT",
          text: generatedText
        });
        if (speakRes && speakRes.status) {
          updatePlaybackUI(speakRes.status);
        }
        statusMessage.textContent = "Explaining and reading aloud...";
      }
    } catch (err) {
      const msg = err && err.message ? err.message : "Could not generate explanation.";
      aiSummaryOutput.textContent = msg;
      statusMessage.textContent = msg;
    } finally {
      aiExplainPageBtn.disabled = false;
      aiExplainSelectionBtn.disabled = false;
    }
  }

  aiExplainPageBtn.addEventListener("click", () => runAiExplain("page"));
  aiExplainSelectionBtn.addEventListener("click", () => runAiExplain("selection"));

  aiLanguageRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      handleControlChange(true, "");
      if (lastAiSourceMode && !aiExplainPageBtn.disabled) {
        runAiExplain(lastAiSourceMode);
      }
    });
  });
  aiApiKeyInput.addEventListener("input", () => {
    readUI();
    renderUI(currentSettings);
    saveSettings(false);
  });
  aiApiKeyInput.addEventListener("change", () => {
    readUI();
    renderUI(currentSettings);
    saveSettings(true);
    statusMessage.textContent = "Gemini API key saved locally.";
  });
  aiToggleKeyBtn.addEventListener("click", () => {
    const isPassword = aiApiKeyInput.type === "password";
    aiApiKeyInput.type = isPassword ? "text" : "password";
    aiToggleKeyBtn.textContent = isPassword ? "Hide" : "Show";
  });

  if (typeof window.speechSynthesis !== "undefined") {
    window.speechSynthesis.addEventListener("voiceschanged", populateVoices);
  }

  // Load saved settings as soon as the popup opens.
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    currentSettings = mergeWithDefaults(result[STORAGE_KEY]);
    if (!currentSettings.aiSummary.apiKey && globalThis.VAANI_LOCAL_CONFIG && globalThis.VAANI_LOCAL_CONFIG.geminiApiKey) {
      currentSettings.aiSummary.apiKey = globalThis.VAANI_LOCAL_CONFIG.geminiApiKey.trim();
    }
    populateVoices();
    renderUI(currentSettings);
    updatePlaybackUI({ playbackState: "idle", totalSentences: 0 });

    // Sync active playback status if the current tab is already reading.
    chrome.tabs.query({ active: true, currentWindow: true }, async ([activeTab]) => {
      if (!activeTab || typeof activeTab.id !== "number") {
        return;
      }
      try {
        const res = await chrome.tabs.sendMessage(activeTab.id, { type: "VAANI_GET_READ_ALOUD_STATUS" });
        if (res && res.status) {
          updatePlaybackUI(res.status);
        }
      } catch (_) {
        // Ignore pages without content scripts.
      }
    });
  });

  // Flush any pending debounced save if the popup closes right after moving a slider.
  window.addEventListener("pagehide", () => {
    if (saveTimer) {
      saveSettings(true);
    }
  });
})();
