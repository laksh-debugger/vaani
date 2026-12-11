// Popup controller for Vaani.
// Loads saved settings into the UI, sends live updates to the active tab,
// and persists changes in chrome.storage.local.

(function initVaaniPopup() {
  const { STORAGE_KEY, DEFAULT_SETTINGS, mergeWithDefaults } = globalThis.VaaniConfig;

  // Grab DOM elements once.
  const enabledInput = document.getElementById("easy-reading-enabled");
  const toggleStateText = document.getElementById("toggle-state-text");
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

  const resetBtn = document.getElementById("reset-btn");
  const statusMessage = document.getElementById("status-message");

  let currentSettings = mergeWithDefaults(DEFAULT_SETTINGS);
  let saveTimer = null;

  // Update all text badges and form inputs to match a settings object.
  function renderUI(settings) {
    const easy = settings.easyReading;

    enabledInput.checked = Boolean(easy.enabled);
    enabledInput.setAttribute("aria-checked", String(Boolean(easy.enabled)));
    toggleStateText.textContent = easy.enabled ? "ON" : "OFF";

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
  }

  // Read the current values from the popup controls into currentSettings.
  function readUI() {
    const selectedFont = document.querySelector('input[name="font"]:checked');
    const selectedTheme = document.querySelector('input[name="theme"]:checked');

    currentSettings = {
      ...currentSettings,
      easyReading: {
        enabled: enabledInput.checked,
        font: selectedFont ? selectedFont.value : DEFAULT_SETTINGS.easyReading.font,
        fontSize: Number(fontSizeInput.value),
        letterSpacing: Number(letterSpacingInput.value),
        wordSpacing: Number(wordSpacingInput.value),
        lineHeight: Number(lineHeightInput.value),
        maxLineWidth: Number(maxLineWidthInput.value),
        theme: selectedTheme ? selectedTheme.value : DEFAULT_SETTINGS.easyReading.theme
      }
    };
  }

  // Send settings directly to the active tab so slider changes appear instantly.
  async function notifyActiveTab(settings) {
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (activeTab && typeof activeTab.id === "number") {
        await chrome.tabs.sendMessage(activeTab.id, {
          type: "VAANI_UPDATE_SETTINGS",
          settings
        });
      }
    } catch (_) {
      // Ignore pages where content scripts cannot run (like chrome://extensions).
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

  // Handle any user control change: update UI readouts, push to page, and save.
  function handleControlChange(immediateSave, announcement) {
    readUI();
    renderUI(currentSettings);
    notifyActiveTab(currentSettings);
    saveSettings(immediateSave);

    if (announcement) {
      statusMessage.textContent = announcement;
    }
  }

  // Attach listeners to toggle, radio buttons, sliders, and reset button.
  enabledInput.addEventListener("change", () => {
    const stateLabel = enabledInput.checked ? "Easy Reading Mode turned on." : "Easy Reading Mode turned off.";
    handleControlChange(true, stateLabel);
  });

  fontRadios.forEach((radio) => {
    radio.addEventListener("change", () => handleControlChange(true, ""));
  });

  themeRadios.forEach((radio) => {
    radio.addEventListener("change", () => handleControlChange(true, ""));
  });

  const sliders = [
    fontSizeInput,
    letterSpacingInput,
    wordSpacingInput,
    lineHeightInput,
    maxLineWidthInput
  ];

  sliders.forEach((slider) => {
    // 'input' fires continuously while dragging so the webpage updates live.
    slider.addEventListener("input", () => handleControlChange(false, ""));
    // 'change' fires when released so the final value is saved right away.
    slider.addEventListener("change", () => handleControlChange(true, ""));
  });

  resetBtn.addEventListener("click", () => {
    const keepEnabled = currentSettings.easyReading.enabled;
    currentSettings = mergeWithDefaults(DEFAULT_SETTINGS);
    currentSettings.easyReading.enabled = keepEnabled;

    renderUI(currentSettings);
    notifyActiveTab(currentSettings);
    saveSettings(true);
    statusMessage.textContent = "Easy Reading settings reset to defaults.";
  });

  // Load saved settings as soon as the popup opens.
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    currentSettings = mergeWithDefaults(result[STORAGE_KEY]);
    renderUI(currentSettings);
  });

  // Flush any pending debounced save if the popup closes right after moving a slider.
  window.addEventListener("pagehide", () => {
    if (saveTimer) {
      saveSettings(true);
    }
  });
})();
