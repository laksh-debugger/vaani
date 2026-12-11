// Main content script coordinator for Vaani.
// Loads saved settings on page load and routes updates to each feature module.

(function initVaaniContentScript() {
  const { STORAGE_KEY, mergeWithDefaults } = globalThis.VaaniConfig;
  const features = globalThis.VaaniFeatures || {};

  // Pass the latest settings to every registered feature.
  function applyAllFeatures(rawSettings) {
    const settings = mergeWithDefaults(rawSettings);

    if (features.easyReading) {
      features.easyReading.apply(settings.easyReading);
    }
    if (features.readingRuler) {
      features.readingRuler.apply(settings.readingRuler);
    }
    if (features.colorHelper) {
      features.colorHelper.apply(settings.colorHelper);
    }
  }

  // 1. Apply saved settings automatically when a new page opens.
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    applyAllFeatures(result[STORAGE_KEY]);
  });

  // 2. Listen for instant live updates sent by the popup while dragging sliders.
  chrome.runtime.onMessage.addListener((message) => {
    if (message && message.type === "VAANI_UPDATE_SETTINGS") {
      applyAllFeatures(message.settings);
    }
  });

  // 3. Also sync if settings change in chrome.storage (e.g., from another tab).
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes[STORAGE_KEY]) {
      applyAllFeatures(changes[STORAGE_KEY].newValue);
    }
  });
})();
