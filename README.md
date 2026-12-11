# Vaani — Chrome Accessibility Extension

Vaani is a free, open-source Chrome extension built to make the web easier to read and use for people with disabilities in India.

Vaani includes four independent accessibility features that work alone or together:
1. **Easy Reading Mode** (for dyslexia and visual reading comfort)
2. **Reading Ruler** (a clear horizontal focus band that follows your mouse or keyboard)
3. **Color Helper** (SVG Daltonization color correction + a demo simulation mode for color blindness)
4. **Read Aloud & AI Explain** (1-click AI summary/explanation of the screen in **Hinglish**, **English**, or **Hindi** spoken aloud, plus exact word-by-word page reading)

---

## 1. How to Load and Reload the Extension in Chrome

### Load for the first time
1. Open Google Chrome and go to `chrome://extensions` in the address bar.
2. Turn **Developer mode** ON (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select this project folder (`disable people`).
5. Pin **Vaani** to your toolbar (click the puzzle-piece Extensions icon in Chrome's toolbar, then click the pin icon next to Vaani).
6. **Important:** Refresh any already-open webpage tabs once so the content script attaches to them.

### Reload after editing code
1. Go back to `chrome://extensions`.
2. Find **Vaani Accessibility** and click the **Reload** (circular arrow) icon.
3. Refresh the webpage tab you are testing so it picks up the updated content script.

---

## 2. How the Code Works (File by File)

```
disable people/
├── manifest.json            # Extension config (Manifest V3)
├── popup.html               # Accessible 4-tab popup UI
├── popup.css                # High-contrast, keyboard-accessible popup styling
├── popup.js                 # Popup logic (tabs, storage, voice dropdown, live updates)
├── content.js               # Content script coordinator running on webpages
├── shared/
│   └── settings.js          # Default settings, themes, ruler tints, and highlight colors
├── features/
│   ├── easy-reading.js      # Easy Reading Mode (1 <style> tag + CSS variables on <html>)
│   ├── reading-ruler.js     # Reading Ruler overlay (mouse + Alt+Up/Down + reduced motion)
│   ├── color-helper.js      # Color Helper (inline SVG <feColorMatrix> filter on <body>)
│   └── read-aloud.js        # Read Aloud (speechSynthesis + CSS Custom Highlight API + floating bar)
├── fonts/
│   ├── lexend-latin.woff2
│   └── lexend-latin-ext.woff2
└── README.md
```

### How each feature works
- **Easy Reading Mode (`features/easy-reading.js`)**: Creates **one** `<style id="vaani-easy-reading-style">` tag and sets CSS variables (`--vaani-font`, `--vaani-size-scale`, `--vaani-bg`, etc.) on `<html>`. Changing sliders updates the CSS variables instantly, and turning it OFF removes both the `<style>` tag and variables.
- **Reading Ruler (`features/reading-ruler.js`)**: Adds a fixed overlay (`<vaani-ruler>`) directly on `<html>` with `pointer-events: none` so it never blocks clicking, selecting text, or scrolling. Top and bottom masks dim the rest of the page while leaving one clear horizontal band that tracks your mouse or moves line-by-line with `Alt + ↑` / `Alt + ↓`.
- **Color Helper (`features/color-helper.js`)**: Injects a hidden inline `<svg>` containing an `<feColorMatrix>` filter and applies `filter: url("#vaani-color-filter")` to `<body>` for Daltonization correction or demo simulation, blended by the **Intensity** slider (`0%`–`100%`).
- **Read Aloud (`features/read-aloud.js`)**:
  - **Content extraction:** Prefers `<main>` or `<article>` (or the largest paragraph container), skipping navigation, footers, ads, hidden elements, scripts, styles, and form inputs/passwords.
  - **Sentence queue:** Splits text into sentences (supporting both English `.!?` and Hindi purna viram `।`) and speaks one sentence at a time using the browser's built-in `window.speechSynthesis`, avoiding Chrome's long-speech cutoff bug.
  - **Auto language & voices:** Detects Devanagari characters (`\u0900-\u097F`) and automatically picks a Hindi (`hi-IN`) voice when available, or `en-IN` / `en-US` / `en-GB` for English. If no Hindi voice is installed, shows instructions to add one in Windows Settings.
  - **Word & sentence highlighting:** Uses the **CSS Custom Highlight API** (`CSS.highlights` with `Range` objects and `::highlight(vaani-word)` / `::highlight(vaani-sentence)`), so the webpage's HTML is never modified. If a voice does not emit `boundary` word events (common on some online voices), it automatically falls back to highlighting the whole sentence.
  - **Floating bar & shortcuts:** Shows an accessible floating control bar on the bottom-right of the page (`Prev`, `Play/Pause`, `Next`, `Stop`, `Close`) styled with Easy Reading theme variables when active. Supports `Alt + Shift + S` (start/pause) and `Esc` (stop).
- **AI Explain (`popup.js` + `features/read-aloud.js`)**:
  - Uses `features/read-aloud.js` to extract the main article text (or selected text), then calls the Gemini API (`gemini-2.5-flash`) directly from `popup.js` using your own free Gemini API key stored locally in `chrome.storage.local` (never hardcoded in code or pushed to GitHub).
  - Returns a simplified summary or explanation in **Hinglish**, **English**, or **Hindi**, and lets you click **Read aloud** to hear it using Vaani's speech engine.

### Known limitations
- **Color Helper:** Applying `filter` to `<body>` can cause `position: fixed` elements *inside* `<body>` to scroll with the page, and heavy/animated pages may use more GPU.
- **Read Aloud word highlighting:** Some voices (especially online/cloud Hindi voices) do not send `boundary` events; Vaani automatically highlights the full sentence in that case. If `CSS.highlights` is unsupported in an older browser, Vaani falls back to native text selection (`window.getSelection()`).

---

## 3. Test Checklist

### Easy Reading, Reading Ruler & Color Helper
- [ ] **Easy Reading (`https://en.wikipedia.org/wiki/India`)**: Toggle ON, test fonts (`Lexend`, `Verdana`, `Arial`), sliders, and themes (**Cream**, **Pale yellow**, **Pale blue**, **White**, **Dark**).
- [ ] **Reading Ruler (any long article)**: Toggle ON, move mouse, test **Band height**, **Dimming strength**, **Band tint**, and `Alt + ↑` / `Alt + ↓`.
- [ ] **Color Helper (`https://en.wikipedia.org/wiki/Color_blindness`)**: Turn **Simulate color blindness (for demos)** ON at `100%` on the Ishihara plates, then turn **Simulate** OFF to compare Vaani's Daltonization correction.

### Read Aloud
- [ ] **Wikipedia article (`https://en.wikipedia.org/wiki/India`)**: Open the **Read Aloud** tab, click **Read this page**, and verify it skips menus/sidebars, highlights the active sentence softly, highlights each word as it is spoken, and auto-scrolls smoothly.
- [ ] **Selected text**: Highlight one paragraph with your mouse, click **Read selected text**, and confirm it reads only that selection.
- [ ] **Long news article**: Start reading, test **Pause / Play**, **Previous sentence**, **Next sentence**, and **Stop** from both the popup and the floating bar on the page.
- [ ] **Change speed while reading**: Move the **Speed** slider (`0.5x` to `2.0x`) while reading and confirm the current sentence restarts at the new speed.
- [ ] **Hindi Wikipedia (`https://hi.wikipedia.org/wiki/भारत`)**: Click **Read this page** and verify Hindi text is detected automatically (either speaking with an installed Hindi voice or displaying the Windows Settings guide if none is installed).
- [ ] **Highlight colors & shortcuts**: Switch highlight colors (**Yellow**, **Green**, **Blue**, **Orange**), press `Alt + Shift + S` to pause/resume, and press `Esc` to stop and clear all highlights.
- [ ] **Combined with Easy Reading & Reading Ruler**: Turn **Easy Reading Mode**, **Reading Ruler**, and **Read Aloud** ON together on a news article—verify the floating bar adopts your Easy Reading theme colors and highlights remain clear.
- [ ] **Turn everything off**: Click **Turn everything off** in the popup and confirm Easy Reading, Reading Ruler, Color Helper, and Read Aloud all stop immediately across open tabs.

### Read Aloud & AI Explain (`Read Aloud` tab)
- [ ] **Save API key once:** Open **Gemini API Key (save once)** in the **Read Aloud** tab and paste your free Gemini key (`aistudio.google.com`), OR paste it once into `shared/local-config.js` (gitignored). Confirm it stays saved when you close and reopen the popup.
- [ ] **1-Click Explain & Read (`https://en.wikipedia.org/wiki/India`):** Choose **Hinglish**, **English**, or **Hindi**, and click **Explain & Read Page**. Confirm Vaani generates a short, simple explanation and immediately reads it aloud.
- [ ] **Exact page reading:** Click **Read exact page** and verify word/sentence highlighting, auto-scroll, **Prev / Play-Pause / Next / Stop**, **Speed** (`0.5x`–`2.0x`), and **Highlight color** (**Yellow**, **Green**, **Blue**, **Orange**).
