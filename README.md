# SmartAvatar B.V. — Zero-Trust Industrial Architecture

A **15-slide** interactive, illustration-led HTML5 presentation website proposing a unified, identity-driven Zero-Trust security architecture connecting SmartAvatar's **Delft, Netherlands Central Control Plane**, **Gazipur, Bangladesh Edge Testbed**, and **Future Client Factories & Partner Platforms**.

> **Scope Note:** The Delft, Netherlands HQ and Gazipur, Bangladesh environments are modeled as proposed pilot architecture locations. Existing infrastructure, device protocols, and regulatory requirements require discovery confirmation (Weeks 1–2).

---

## Project Structure

```text
.
├── index.html          # Complete 15-slide semantic HTML5 presentation & SVG overlays
├── guide.html          # 25-min A-to-Z English/Bangla pronunciation & Q&A briefing guide
├── styles.css          # Minimalist Swiss grid theme (#F8F8F5 / #547A96 / #FDCB6E), overview & notes UI
├── app.js              # Vanilla JS controller (keyboard, touch swipe, fullscreen, overview, notes)
├── logo.jpeg           # SmartAvatar B.V. branding mark
├── assets/
│   ├── illustrations/  # Custom 2.5D isometric technical illustrations (local JPEGs)
│   ├── logos/          # Official upstream SVG project logos (Keycloak, SPIRE, OpenBao, Step-CA, etc.)
│   └── icons/          # Minimalist Lucide SVG icons
└── README.md           # Usage, controls, and static hosting guide
```

---

## How to Open Locally

### Option 1 — Direct Browser Open (Zero Dependencies)
Double-click `index.html` for standalone slides, or open `guide.html` for the **25-Minute A-to-Z Presenter & Q&A Guide** with inline Bangla pronunciations, Bangla objectives/meanings, and quick links to open any slide (`file:///.../guide.html`). All assets, diagrams, logos, and scripts load locally with no backend, build step, or API keys required.

### Option 2 — Local Static HTTP Server
Run any standard static file server from this directory:

```bash
# Python 3
python3 -m http.server 8080

# Node.js
npx serve .
```

Then open `http://localhost:8080` in your browser.

---

## Starting the Slideshow & Fullscreen Mode

1. Open `index.html` — the presentation starts automatically on **Slide 01 / 15** (or jumps directly to a slide via URL hash, e.g., `index.html#slide-04`).
2. Click **Fullscreen** in the bottom control bar or press **`F`** to enter browser-native fullscreen mode (16:9 canvas scaled cleanly to your display).
3. In fullscreen mode, the bottom toolbar automatically fades out during inactivity and reappears when you move the mouse.
4. Click **Restart** (or press **`Home`** / **`R`**) at any time to return to Slide 01.

---

## Keyboard, Mouse & Touch Controls

| Input | Action |
|---|---|
| `→` / `Space` / `Page Down` | Next slide |
| `←` / `Page Up` | Previous slide |
| `Home` / `R` | Restart from Slide 01 |
| `End` | Jump to Slide 15 |
| `1` – `9`, `0` | Jump directly to Slides 01–10 |
| `F` | Toggle browser Fullscreen mode |
| `O` or `G` | Toggle 15-slide Overview grid (click any thumbnail to jump) |
| `N` | Toggle Presenter Speaker Notes drawer (~25-minute briefing script) |
| `Esc` | Close Overview / Notes drawer, or exit Fullscreen |
| Left / Right Touch Swipe | Navigate forward / backward on touchscreens |

---

## Hosting as a Static Website

Upload the entire directory (`index.html`, `styles.css`, `app.js`, `logo.jpeg`, and `assets/`) to any static host:

- **GitHub Pages / Cloudflare Pages / Netlify:** Deploy the repository root directly; no build command is required.
- **Nginx / Caddy:** Serve the folder as a static document root (`try_files $uri $uri/ /index.html;`).
- **Object Storage (S3 / GCS / MinIO):** Upload all files preserving the `assets/` relative paths.

---

## Attributions & Trademarks

- **UI Icons:** `assets/icons/` uses [Lucide](https://lucide.dev/) SVG icons (ISC License).
- **Project Logos:** `assets/logos/` contains official upstream project marks (Keycloak, SPIFFE/SPIRE, OpenBao, Smallstep, Envoy, WireGuard, OPA, Eclipse Mosquitto, Prometheus, Grafana, Wazuh, OpenSearch). All product names, logos, and brands are trademarks of their respective owners and are used here strictly for architectural identification.
- **Illustrations:** `assets/illustrations/` contains custom / AI-generated 2.5D technical illustrations created specifically for this presentation.
