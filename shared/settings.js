// Shared defaults and theme definitions for Vaani.
// Both the popup and content scripts read from this single source of truth.
// Later features (Color Helper, Voice Assistant) can add their own default blocks here.

(function initVaaniSettings(globalScope) {
  const STORAGE_KEY = "vaaniSettings";

  // Default values for Easy Reading Mode.
  const DEFAULT_SETTINGS = {
    easyReading: {
      enabled: false,
      font: "lexend",
      fontSize: 115,        // Percentage: 100 to 200
      letterSpacing: 0.05,  // em: 0 to 0.20
      wordSpacing: 0.16,    // em: 0 to 0.50
      lineHeight: 1.6,      // Unitless multiplier: 1.2 to 2.4
      maxLineWidth: 70,     // ch (character width): 40 to 100
      theme: "cream"        // cream | pale-yellow | pale-blue | white | dark
    }
  };

  // High-contrast background and text pairs for each background choice.
  const READING_THEMES = {
    cream: {
      label: "Cream",
      bg: "#FDF6E3",
      text: "#1F2421",
      link: "#0B4F6C",
      surface: "#F2E7CC",
      border: "#D4C6A3"
    },
    "pale-yellow": {
      label: "Pale yellow",
      bg: "#FFFBE6",
      text: "#1A1A14",
      link: "#0B4F6C",
      surface: "#F4ECC4",
      border: "#D8CC94"
    },
    "pale-blue": {
      label: "Pale blue",
      bg: "#EDF6FC",
      text: "#111C24",
      link: "#0A4678",
      surface: "#D9EAF5",
      border: "#A8CBE0"
    },
    white: {
      label: "White",
      bg: "#FFFFFF",
      text: "#1A1A1A",
      link: "#0B4F6C",
      surface: "#F0F2F4",
      border: "#C8CED4"
    },
    dark: {
      label: "Dark",
      bg: "#181A1B",
      text: "#F1F3F5",
      link: "#7CC4FA",
      surface: "#25292B",
      border: "#495057"
    }
  };

  // Safely merge saved settings with defaults so missing fields never crash the extension.
  function mergeWithDefaults(saved) {
    const safeSaved = saved && typeof saved === "object" ? saved : {};
    const savedEasy = safeSaved.easyReading && typeof safeSaved.easyReading === "object"
      ? safeSaved.easyReading
      : {};

    return {
      easyReading: {
        ...DEFAULT_SETTINGS.easyReading,
        ...savedEasy
      }
    };
  }

  // Expose on a single global namespace shared by scripts in this page/popup.
  globalScope.VaaniConfig = {
    STORAGE_KEY,
    DEFAULT_SETTINGS,
    READING_THEMES,
    mergeWithDefaults
  };
})(globalThis);
