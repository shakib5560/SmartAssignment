# Visual & Functional QA Report — SmartAvatar B.V. Presentation & Guide

**Execution Harness:** Automated Node.js + Puppeteer (`v25.10.0`) driving headless Firefox (`/usr/bin/firefox`) via [qa_verify.cjs](file:///home/dev_shakib/.gemini/antigravity/brain/6a2b95b2-acc1-4d76-9fc3-1d0968cf6349/scratch/qa_verify.cjs) inside both a local HTTP static server (`http://127.0.0.1`) and direct `file://` URLs at `1280×720` viewport resolution.

---

## 1. Visual Defects Discovered & Fixed During Inspection

Visual inspection of every `1280×720` PNG screenshot caught five concrete layout/rendering issues that passed initial code checks cleanly:

| Slide | Visual Inspection Finding | Root Cause | Resolution & Re-Verification |
|---|---|---|---|
| **Slide 10** | Left comparison SVG rendered garbled unwrapped column fragments overflowing across the border; overview reported `zero-width SVGs: 1`. | Invalid HTML `<strong>` tags embedded inside SVG `<text>` lines tripped HTML5 foreign-content parsing out of `<svg>` mode. | Replaced `<strong>` inside Slide 10 `<svg>` with `<tspan font-weight="700">` (and scanned all remaining SVGs across the deck with `0` other occurrences). Side-by-side Connected vs. 24h WAN Offline diagram now renders cleanly; overview `zero-width SVGs: 0`. |
| **Slide 3** | Vertical Layer 02 → Layer 03 downward black arrow crossed through `"LAYER 03 … OBSERVABILITY"` text. | Arrow at `x=380` overlapped the Layer 03 section heading ending near `x=372`. | Shifted the vertical connector to `x=505` cleanly inside both box boundaries. Re-inspected [slide-03.png](file:///home/dev_shakib/.gemini/antigravity/brain/6a2b95b2-acc1-4d76-9fc3-1d0968cf6349/scratch/screenshots/slide-03.png); zero overlap. |
| **Slide 8** | `"Twin / Gazipur, Bangladesh API via"` touched Box 1 border; `DELFT, NETHERLANDS HQ` and `GAZIPUR, BANGLADESH GATEWAY` overlapped middle tunnel arrowheads. | Text widths exceeded `186px` box and `x=175..965` arrow endpoints. | Shortened Box 1 line 2 to `"Delft Twin or Gazipur API via"` and tunnel endpoints to `DELFT HQ (NL)` ↔ `GAZIPUR EDGE (BD)` (`x1="146"` to `x2="994"`). Re-inspected [slide-08.png](file:///home/dev_shakib/.gemini/antigravity/brain/6a2b95b2-acc1-4d76-9fc3-1d0968cf6349/scratch/screenshots/slide-08.png); clean margins. |
| **Slides 4, 5, 7, 9** | Empty vertical white voids between card titles and bullet lists / Rego code blocks. | Inline `justify-content: space-between` on flex `.col-stack` / card containers spread 2–3 child blocks apart vertically. | Switched to `justify-content: flex-start` with proportional `gap`, using `margin-top: auto` solely on bottom footer badges in Slide 5 (`align-self: flex-start`). Re-inspected [slide-04.png](file:///home/dev_shakib/.gemini/antigravity/brain/6a2b95b2-acc1-4d76-9fc3-1d0968cf6349/scratch/screenshots/slide-04.png), [slide-05.png](file:///home/dev_shakib/.gemini/antigravity/brain/6a2b95b2-acc1-4d76-9fc3-1d0968cf6349/scratch/screenshots/slide-05.png), [slide-07.png](file:///home/dev_shakib/.gemini/antigravity/brain/6a2b95b2-acc1-4d76-9fc3-1d0968cf6349/scratch/screenshots/slide-07.png), and [slide-09.png](file:///home/dev_shakib/.gemini/antigravity/brain/6a2b95b2-acc1-4d76-9fc3-1d0968cf6349/scratch/screenshots/slide-09.png); all panels are visually balanced. |

---

## 2. Automated Syntax, Asset & Functional Verification Matrix

| Check Category | Target & Scope | Observed Output / Assertion | Result |
|---|---|---|---|
| **JavaScript Syntax** | `node --check app.js`, extracted `guide.html` inline `<script>`, and `preparation.html` inline `<script>` | Exited `0` with zero parse errors | **PASS** |
| **Local Asset References** | Regex scan of `src=` / `href=` in `index.html` (62 local refs) and `guide.html` (1 local ref) | `0` missing files (`logo.jpeg`, `assets/icons/`, `assets/logos/`, `assets/illustrations/`) | **PASS** |
| **Inline SVG Hygiene** | Python scan across all `<svg>` blocks in `index.html` for non-SVG HTML elements | `0` invalid HTML tags remaining | **PASS** |
| **Filler Word Audit** | Case-insensitive word-boundary search (`you know`, `to be honest`, `actually`, `honestly`) in `index.html` & `guide.html` | `0` matches in both files | **PASS** |
| **Deck Controls** | `index.html` HTTP load: 15 `.slide` count, `ArrowRight` → `02 / 15`, numeric key `5` → `05 / 15`, `n` opens `#notesDrawer` with notes text, `o` opens `#overviewOverlay` with 15 `#overviewGrid .thumb-card` (`0` zero-width SVGs), `Escape` closes | All assertions passed (`0` console errors) | **PASS** |
| **Per-Slide Geometry (`1280×720`)** | `?embed=1` check across Slides `01`–`15`: `scrollHeight <= 722`, `scrollWidth <= 1282`, `.slide-body` X/Y scroll overflow, footer clipping, body/footer collision, broken `<img>` | All 15 slides: `overflowY: false`, `overflowX: false`, `bodyScrollOverflowY: false`, `bodyScrollOverflowX: false`, `footerClipped: false`, `bodyTouchesFooter: false`, `brokenImgs: []` (`Slide 01` body `651px`; `Slides 02–11, 13–15` body `575px`; `Slide 12` body `563px`) | **PASS** |
| **Guide Interactive UI** | `guide.html`: 15 nav items (`1500s` = `25:00`, `2,998` EN words), live search `"dynsec"` (`4` hits), timer tick (`00:01 / 25:00`), `#btnBangla` (`show-bn`), `#btnPron` (`hide-pron`), nav click → Slide 10 (`"The Edge Keeps Operating"`) | All UI state checks & timings passed (`0` console errors) | **PASS** |
| **Direct `file://` Load** | Direct `file://.../index.html` and `file://.../guide.html` navigation via Node `pathToFileURL` | `index.html`: `15` slides, `brokenImgs: []`; `guide.html`: `15` nav items, `"Zero-Trust Industrial Architecture"`, `brokenImgs: []` | **PASS** |
| **Portable ZIP Extraction** | Full project `.zip` extracted into isolated `/tmp/` folder and re-tested end-to-end with `qa_verify.cjs` | Passed all JS, asset, `1280×720` layout, interactive UI, `file://`, and HTTP checks (`Console errors: []`, `Failed local requests: []`) | **PASS** |

---

## 3. Environment Notes & Honest Scope Disclosure

- **Browser Engine:** All headless browser tests ran via **Mozilla Firefox** (`/usr/bin/firefox` driven by Puppeteer `25.10.0` inside the workspace sandbox) because `/usr/bin/google-chrome` resolves outside the sandbox mount. SVG foreign-object, CSS Grid/Flexbox, `aspect-ratio`, `mix-blend-mode: multiply`, and `file://` behavior were directly visually inspected across captured `1280×720` PNG screenshots (`slide-01.png`–`slide-15.png`, `overview.png`, `guide-slide01.png`, `guide-slide10.png`).
- **Offline Font Fallback:** Inside the offline sandbox, external Google Fonts links cannot be fetched (`fonts.googleapis.com` gracefully falls back to local system sans/monospace fonts without errors or layout overflow).
- **PoC Execution Scope:** Presentation and briefing guide validation confirms UI fidelity, asset completeness, and technical self-consistency — live runtime testing of the `vaultcas ↔ OpenBao v2.7.x` PKI integration, `Mosquitto crlfile` reload behavior, and the 11-test Delft/Gazipur PoC suite remain **unexecuted planned validation steps**.
