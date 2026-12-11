// Shared defaults and theme definitions for Vaani.
// Both the popup and content scripts read from this single source of truth.

(function initVaaniSettings(globalScope) {
  const STORAGE_KEY = "vaaniSettings";

  // Default values for all Vaani features.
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
    },
    readingRuler: {
      enabled: false,
      height: 44,           // px: 20 to 140
      dimming: 45,          // %: 10 to 80
      tint: "yellow"        // none | yellow | blue | green
    },
    colorHelper: {
      type: "off",          // off | protanopia | deuteranopia | tritanopia
      intensity: 80,        // %: 0 to 100
      simulate: false       // Demo mode: shows simulated color blindness instead of correction
    },
    readAloud: {
      rate: 1.0,            // Speech speed: 0.5 to 2.0
      voiceURI: "auto",     // "auto" or specific SpeechSynthesisVoice.voiceURI
      highlightColor: "yellow" // yellow | green | blue | orange
    },
    aiSummary: {
      language: "hinglish", // english | hindi | hinglish
      mode: "explain",      // summarize | explain
      apiKey: ""            // User's own Gemini API key, stored locally only
    }
  };

  // High-contrast background and text pairs for Easy Reading Mode.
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

  // Subtle translucent tints for the Reading Ruler band.
  const RULER_TINTS = {
    none: "transparent",
    yellow: "rgba(255, 240, 120, 0.22)",
    blue: "rgba(135, 206, 250, 0.22)",
    green: "rgba(144, 238, 165, 0.22)"
  };

  // Word and sentence highlight colors for Read Aloud (CSS Custom Highlight API).
  const HIGHLIGHT_COLORS = {
    yellow: {
      word: "rgba(255, 224, 51, 0.85)",
      sentence: "rgba(255, 235, 120, 0.30)",
      text: "#111827"
    },
    green: {
      word: "rgba(110, 231, 135, 0.85)",
      sentence: "rgba(167, 243, 180, 0.30)",
      text: "#111827"
    },
    blue: {
      word: "rgba(125, 200, 255, 0.85)",
      sentence: "rgba(186, 230, 253, 0.32)",
      text: "#111827"
    },
    orange: {
      word: "rgba(255, 178, 92, 0.85)",
      sentence: "rgba(254, 215, 170, 0.34)",
      text: "#111827"
    }
  };

  // Safely merge saved settings with defaults so missing fields never crash the extension.
  function mergeWithDefaults(saved) {
    const safeSaved = saved && typeof saved === "object" ? saved : {};
    const savedEasy = safeSaved.easyReading && typeof safeSaved.easyReading === "object"
      ? safeSaved.easyReading
      : {};
    const savedRuler = safeSaved.readingRuler && typeof safeSaved.readingRuler === "object"
      ? safeSaved.readingRuler
      : {};
    const savedColor = safeSaved.colorHelper && typeof safeSaved.colorHelper === "object"
      ? safeSaved.colorHelper
      : {};
    const savedReadAloud = safeSaved.readAloud && typeof safeSaved.readAloud === "object"
      ? safeSaved.readAloud
      : {};
    const savedAiSummary = safeSaved.aiSummary && typeof safeSaved.aiSummary === "object"
      ? safeSaved.aiSummary
      : {};

    return {
      easyReading: {
        ...DEFAULT_SETTINGS.easyReading,
        ...savedEasy
      },
      readingRuler: {
        ...DEFAULT_SETTINGS.readingRuler,
        ...savedRuler
      },
      colorHelper: {
        ...DEFAULT_SETTINGS.colorHelper,
        ...savedColor
      },
      readAloud: {
        ...DEFAULT_SETTINGS.readAloud,
        ...savedReadAloud
      },
      aiSummary: {
        ...DEFAULT_SETTINGS.aiSummary,
        ...savedAiSummary
      }
    };
  }

  // Expose on a single global namespace shared by scripts in this page/popup.
  globalScope.VaaniConfig = {
    STORAGE_KEY,
    DEFAULT_SETTINGS,
    READING_THEMES,
    RULER_TINTS,
    HIGHLIGHT_COLORS,
    mergeWithDefaults
  };
})(globalThis);
