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
      }
    };
  }

  // Send settings directly to all open tabs so changes (including Turn everything off) apply everywhere at once.
  async function notifyActiveTab(settings) {
    try {
      const tabs = await chrome.tabs.query({});
      await Promise.all(
        tabs.map(async (tab) => {
          if (tab && typeof tab.id === "number") {
            try {
              await chrome.tabs.sendMessage(tab.id, {
                type: "VAANI_UPDATE_SETTINGS",
                settings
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

  // Global "Turn everything off" button disables all three features while keeping saved preferences.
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
      }
    };
    applyAndPersist(true, "All Vaani features turned off.");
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
