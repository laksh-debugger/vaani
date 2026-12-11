# Vaani — Chrome Accessibility Extension

Vaani is a free, open-source Chrome extension built to make the web easier to read and use for people with disabilities in India.

Vaani currently includes three independent accessibility features that work alone or together:
1. **Easy Reading Mode** (for dyslexia and visual reading comfort)
2. **Reading Ruler** (a clear horizontal focus band that follows your mouse or keyboard)
3. **Color Helper** (SVG Daltonization color correction + a demo simulation mode for color blindness)

Future feature—an **AI Voice Assistant** (Hindi, English, and Hinglish)—can be plugged in as another file in `features/`.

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
├── popup.html               # Accessible tabbed popup UI (Easy Reading, Reading Ruler, Color Helper)
├── popup.css                # High-contrast, keyboard-accessible popup styling
├── popup.js                 # Popup logic (tabs, reads/saves settings, sends live updates)
├── content.js               # Content script coordinator running on webpages
├── shared/
│   └── settings.js          # Default settings, themes, and ruler tints shared across files
├── features/
│   ├── easy-reading.js      # Easy Reading Mode (1 <style> tag + CSS variables on <html>)
│   ├── reading-ruler.js     # Reading Ruler overlay (mouse + Alt+Up/Down + reduced motion)
│   └── color-helper.js      # Color Helper (inline SVG <feColorMatrix> filter on <body>)
├── fonts/
│   ├── lexend-latin.woff2
│   └── lexend-latin-ext.woff2
└── README.md
```

### How each feature works
- **Easy Reading Mode (`features/easy-reading.js`)**: Creates **one** `<style id="vaani-easy-reading-style">` tag and sets CSS variables (`--vaani-font`, `--vaani-size-scale`, `--vaani-bg`, etc.) on `<html>`. Changing sliders updates the CSS variables instantly, and turning it OFF removes both the `<style>` tag and variables.
- **Reading Ruler (`features/reading-ruler.js`)**: Adds a fixed overlay (`<vaani-ruler>`) directly on `<html>` with `pointer-events: none` so it never blocks clicking, selecting text, or scrolling. Top and bottom masks dim the rest of the page while leaving one clear horizontal band (with an optional light tint) that smoothly tracks your mouse or moves line-by-line with `Alt + ↑` / `Alt + ↓`. It respects `prefers-reduced-motion: reduce` and uses custom element tags so Easy Reading Mode's `div` rules do not paint over it.
- **Color Helper (`features/color-helper.js`)**: Injects a hidden inline `<svg>` containing an `<feColorMatrix>` filter and applies `filter: url("#vaani-color-filter")` to `<body>`:
  - **Correction mode (Daltonization)**: Estimates what color difference is lost for **Protanopia** (red-weak), **Deuteranopia** (green-weak), or **Tritanopia** (blue-weak), and shifts that lost difference into color channels the viewer *can* see—while keeping whites, grays, and black text neutral.
  - **Simulate mode (Demo tool)**: Applies a standard color-blindness simulation matrix so people with normal vision (like hackathon judges) can see what color-blind users experience.
  - **Intensity slider (`0%`–`100%`)**: Blends smoothly between the original colors (`0%`) and the full filter (`100%`).

### Known limitations of CSS filters
- Applying `filter` to `<body>` instead of `<html>` keeps overlays mounted on `<html>` (like Vaani's Reading Ruler) fixed and untinted, but `position: fixed` elements *inside* `<body>` (such as some sticky headers or floating chat buttons) may scroll with the page instead of staying pinned.
- On very heavy pages with lots of animations or videos, full-page SVG filtering can increase GPU usage or cause slight scroll lag. Turning Color Helper to **Off** (or `0%`) removes the filter completely.

---

## 3. Test Checklist

Test on:
1. **`https://en.wikipedia.org/wiki/Color_blindness`** (great for testing Color Helper on the Ishihara color-blindness test plates)
2. **A long news article** (such as BBC News, The Hindu, or Indian Express)
3. **`https://en.wikipedia.org/wiki/India`** (Easy Reading + audio/infobox layout)

### Easy Reading Mode
- [ ] Switch **Easy Reading Mode** ON and verify font (`Lexend`, `Verdana`, `Arial`), sliders, and background themes (**Cream**, **Pale yellow**, **Pale blue**, **White**, **Dark**) update live.
- [ ] Verify images, Wikipedia icons, and audio players remain clear and unbroken.
- [ ] Click **Reset Easy Reading to defaults** and confirm settings reset.

### Reading Ruler
- [ ] Open the **Reading Ruler** tab and switch it ON. Move your mouse up and down and confirm the clear band follows smoothly while the rest of the page dims.
- [ ] Try clicking links, selecting text, and scrolling through the long news article while the ruler is ON—nothing should be blocked.
- [ ] Adjust **Band height**, **Dimming strength**, and **Band tint** (**None**, **Yellow**, **Blue**, **Green**) and confirm live updates.
- [ ] Press `Alt + ↑` and `Alt + ↓` on the webpage to move the band one line without using the mouse.
- [ ] Switch **Reading Ruler** OFF and confirm the overlay disappears completely.

### Color Helper (`en.wikipedia.org/wiki/Color_blindness`)
- [ ] Scroll to the Ishihara color-vision test plates on `en.wikipedia.org/wiki/Color_blindness`.
- [ ] Turn on **Simulate color blindness (for demos)** and pick **Protanopia** or **Deuteranopia** at `100%` intensity—the hidden numbers in the red-green plates become hard or impossible to read, showing what color-blind users experience.
- [ ] Turn **Simulate** OFF (back to correction mode) and slide **Intensity** from `0%` to `100%`—colors shift so hard-to-distinguish regions separate while normal text and white backgrounds stay clean.
- [ ] Select **Off** (or click **Reset Color Helper to defaults**) and verify original colors return.

### Combined Features, Persistence & Global Controls
- [ ] Turn **Easy Reading Mode**, **Reading Ruler**, and **Color Helper** ON at the same time on the long news article. Confirm the Reading Ruler stays pinned when scrolling and keeps its tint.
- [ ] Close and reopen the popup, and open a new tab—verify all choices are saved and restored automatically.
- [ ] Click **Turn everything off** and confirm all three features turn off immediately.
- [ ] Test keyboard navigation in the popup (`Tab`, `Shift+Tab`, `ArrowLeft`/`ArrowRight` on tabs, `Space`, and arrow keys on sliders/radios).
