// Main content script coordinator for Vaani.
// Loads saved settings on page load and routes updates and actions to each feature module.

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
    if (features.readAloud) {
      features.readAloud.apply(settings.readAloud);
    }
  }

  // 1. Apply saved settings automatically when a new page opens.
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    applyAllFeatures(result[STORAGE_KEY]);
  });

  // 2. Listen for live setting updates and Read Aloud playback commands from the popup.
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message) {
      return;
    }

    if (message.type === "VAANI_UPDATE_SETTINGS") {
      applyAllFeatures(message.settings);
      if (message.stopReadAloud && features.readAloud) {
        features.readAloud.stop();
      }
      return;
    }

    if (message.type === "VAANI_READ_ALOUD_ACTION" && features.readAloud) {
      const result = features.readAloud.handleAction(message.action);
      sendResponse(result);
      return;
    }

    if (message.type === "VAANI_GET_READ_ALOUD_STATUS" && features.readAloud) {
      sendResponse({ ok: true, status: features.readAloud.getStatus() });
      return;
    }

    if (message.type === "VAANI_GET_PAGE_TEXT" && features.readAloud) {
      sendResponse(features.readAloud.getReadableText(message.mode));
      return;
    }

    if (message.type === "VAANI_SPEAK_CUSTOM_TEXT" && features.readAloud) {
      sendResponse(features.readAloud.speakText(message.text));
      return;
    }

    if (message.type === "VAANI_PLAY_AUDIO_DATA" && features.readAloud) {
      sendResponse(features.readAloud.playAudioBase64(message.audioBase64, message.sampleRate));
    }
  });

  // 3. Also sync if settings change in chrome.storage (e.g., from another tab).
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes[STORAGE_KEY]) {
      applyAllFeatures(changes[STORAGE_KEY].newValue);
    }
  });
})();
