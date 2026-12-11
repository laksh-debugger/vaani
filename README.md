# Vaani — Chrome Accessibility Extension

Vaani is a free, open-source Chrome extension built to make the web easier to read and use for people with disabilities in India.

Right now, Vaani includes its core **extension skeleton** and **Easy Reading Mode** (designed for dyslexia and visual reading comfort). Future features—**Color Helper** (for color blindness) and an **AI Voice Assistant** (Hindi, English, and Hinglish)—can be plugged in as separate files later.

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
2. Find **Vaani - Easy Reading Mode** and click the **Reload** (circular arrow) icon.
3. Refresh the webpage tab you are testing so it picks up the updated content script.

---

## 2. How the Code Works (File by File)

```
disable people/
├── manifest.json            # Extension config (Manifest V3)
├── popup.html               # Popup UI layout (controls & labels)
├── popup.css                # High-contrast, keyboard-accessible popup styling
├── popup.js                 # Popup logic (reads/saves settings, sends live updates)
├── content.js               # Content script coordinator running on webpages
├── shared/
│   └── settings.js          # Default settings and color themes shared across files
├── features/
│   └── easy-reading.js      # Easy Reading Mode CSS injector (1 <style> + CSS variables)
├── fonts/
│   ├── lexend-latin.woff2
│   └── lexend-latin-ext.woff2
└── README.md
```

### What each file does
- **`manifest.json`**: Tells Chrome this is a Manifest V3 extension, asks only for `"storage"` permission, sets `popup.html` as the toolbar popup, injects our scripts into webpages (`content_scripts`), and exposes the local `fonts/*.woff2` files via `web_accessible_resources`.
- **`shared/settings.js`**: Holds `DEFAULT_SETTINGS`, `READING_THEMES` (Cream, Pale yellow, Pale blue, White, Dark), and `mergeWithDefaults()`. Both the popup and webpage scripts read from here so defaults never get out of sync.
- **`popup.html` & `popup.css`**: The accessible popup window. Uses proper `<label>`/`<fieldset>` tags, large click targets, high contrast, and `:focus-visible` outlines for keyboard users.
- **`popup.js`**: Loads saved settings into the popup UI. Whenever you flip the switch, move a slider, or click a theme, it sends a live message to the active tab and saves the settings.
- **`content.js`**: Runs automatically inside every webpage. On page load, it reads `chrome.storage.local` and calls each registered feature (currently `easyReading`). It also listens for live messages from the popup and storage changes from other tabs.
- **`features/easy-reading.js`**: Creates **one** `<style id="vaani-easy-reading-style">` tag and sets CSS variables (`--vaani-font`, `--vaani-size-scale`, `--vaani-bg`, etc.) on `<html>`. Changing a slider only updates the CSS variables (instant, no page reload), and turning the toggle OFF deletes that `<style>` tag and removes the variables to restore the original page.

### How the popup talks to the page & saves settings
1. **Live updates while dragging sliders**: `popup.js` calls `chrome.tabs.sendMessage(activeTab.id, { type: "VAANI_UPDATE_SETTINGS", settings })`. `content.js` receives this message immediately and passes it to `features/easy-reading.js`.
2. **Saving settings**: `popup.js` writes `vaaniSettings` into `chrome.storage.local`.
3. **Persistence across tabs and restarts**: When you reopen the popup, `popup.js` reads `chrome.storage.local` to restore your last choices. When you open a new webpage, `content.js` reads `chrome.storage.local` on load and applies your settings automatically. Other open tabs also stay in sync via `chrome.storage.onChanged`.

### Adding future features later
To add **Color Helper** or **Voice Assistant** later without rewriting existing code:
1. Add its default settings block in `shared/settings.js`.
2. Create `features/color-helper.js` (or `features/voice-assistant.js`) and register it on `globalThis.VaaniFeatures`.
3. Add the new file path to `content_scripts[0].js` in `manifest.json`.
4. Call it inside `applyAllFeatures()` in `content.js` and add its controls in `popup.html` / `popup.js`.

---

## 3. Test Checklist (Wikipedia & a News Website)

Test on **[Wikipedia](https://en.wikipedia.org/wiki/India)** (or Hindi Wikipedia `hi.wikipedia.org`) and a news website (such as **The Hindu**, **BBC News**, or **Indian Express**):

- [ ] **Master toggle ON**: Open the popup and switch **Easy Reading Mode** ON. The page updates immediately without reloading.
- [ ] **Font switching**: Click **Lexend**, **Verdana**, and **Arial**. Verify article paragraphs change font, while icons (search magnifying glass, menu bars, Wikipedia icons) still look normal and do not turn into broken boxes.
- [ ] **Live sliders**: Drag **Text size** (100%–200%), **Letter spacing**, **Word spacing**, **Line height**, and **Maximum line width**. Verify changes happen smoothly in real time as you drag, and long paragraphs become narrower when you lower maximum line width.
- [ ] **Left alignment**: Check that article paragraphs are left-aligned (not justified).
- [ ] **Background choices**: Click **Cream**, **Pale yellow**, **Pale blue**, **White**, and **Dark**. Verify text remains clear and easy to read on every background, images look normal, and search boxes/buttons remain usable.
- [ ] **Reset to defaults**: Click **Reset to defaults** and verify all sliders, font (`Lexend`), and background (`Cream`) return to their starting values.
- [ ] **Persistence**: Close the popup, reopen it (settings match your last choices), and open a new Wikipedia article in a new tab (settings apply automatically on load).
- [ ] **Master toggle OFF**: Switch **Easy Reading Mode** OFF. Verify the webpage returns completely to its original appearance.
- [ ] **Keyboard navigation**: Open the popup, press `Tab` / `Shift+Tab`, `Space` on the toggle, and Arrow keys on sliders and radio choices. Verify visible focus outlines appear on every control.
