# DimensionX — Reality. Measured.

[![CI](https://github.com/Rajath-nayakk/DimensionX/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/Rajath-nayakk/DimensionX/actions/workflows/ci-cd.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-cyan.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Beta-dimensionx--2uu.pages.dev-0ea5e9)](https://dimensionx-2uu.pages.dev)

An open-source, privacy-first, browser-based augmented reality measurement and spatial intelligence platform powered by WebXR and local computer vision.

- **Live Website (Public Beta)**: https://dimensionx-2uu.pages.dev
- **Repository**: https://github.com/Rajath-nayakk/DimensionX
- **Private Admin Analytics**: `https://dimensionx-2uu.pages.dev/admin` (server-authenticated)

> **Measure anything. Anywhere. For everyone.**
> Completely free, no mandatory registration, no ads, no paid AI APIs.

---

## Screenshots (Live Production)

![DimensionX Landing Page](docs/screenshots/landing-desktop.png)
![DimensionX Guided Room Planner](docs/screenshots/room-planner.png)

---

## Overview

DimensionX runs directly in mobile and desktop browsers—with zero store installation required—and can be installed as a Progressive Web App (PWA) for offline calculators and local measurement history.

### Measurement Modes

| Mode | Capabilities Used | Target Browsers |
|---|---|---|
| **Mode A — Advanced AR** | WebXR `immersive-ar`, `hit-test`, `anchors`, `depth-sensing`, multi-frame stabilization | Android Chrome / Edge with ARCore & WebXR Depth API |
| **Mode B — Standard AR** | WebXR `immersive-ar`, `hit-test`, `anchors`, 3D reticle & Euclidean spatial math | Android Chrome / Edge / compatible WebXR browsers |
| **Mode C — Universal Reference** | Camera capture / local photo + known-size reference (A4, blank ID-1 card, 100×100 mm target, ruler) + DLT planar homography & Sobel edge detection | All modern browsers (Chrome, Brave, Samsung Internet, Edge, Firefox, Safari, Desktop) |

---

## Key Features

- **Spatial Ruler, Height, Width & Object L×W×H**: Real-world 3D Euclidean distance ($d = \sqrt{(x_2-x_1)^2 + (y_2-y_1)^2 + (z_2-z_1)^2}$), gravity-aligned vertical height, and horizontal projection.
- **High-Accuracy Stabilization**: Multi-frame median filtering, MAD outlier rejection, reticle-jump buffer resets, surface normal consistency checks, and real pose velocity monitoring.
- **Planar Area, Volume, Angle & Circle Fitting**: Shoelace polygon area with self-intersection rejection, 3D planarity checks, Kasa algebraic circle fitting, and cuboid/cylinder/sphere/cone calculators.
- **Human Height Assistant (Estimate)**: Lazy-loaded on-device MediaPipe Pose Landmarker paired with a coplanar verified vertical reference and guided manual fallback.
- **Guided Room Scanner & 2D Floor Planner**: Corner-based floor plan projection with doors, windows, net wall area, and SVG/PNG/PDF exports.
- **Smart Fit Checker**: Geometric clearance checks for appliances and furniture through doorways and into target spaces.
- **Construction & Renovation Estimators**: Tile, paint, flooring, wallpaper, and combined budget estimators (INR default, plus USD/EUR/GBP).
- **Digital Spirit Level**: Inertial pitch/roll inclination level using DeviceOrientation sensors.
- **Local-First History & Reports**: Dexie IndexedDB storage with projects, search, edit, duplicate, PDF/PNG/CSV/JSON export, and Web Share API.
- **Privacy-First Analytics & Private `/admin` Dashboard**: Cloudflare D1 + Pages Functions with anonymous first-party browser IDs, opt-out support, and server-side PBKDF2-SHA256 admin authentication.

---

## Architecture

```mermaid
flowchart LR
  User["User Smartphone / Browser"] --> UI["React + Vite + Tailwind PWA"]
  UI --> Caps["Device Capability Detector"]
  Caps -->|WebXR AR| XR["WebXR + Three.js Engine + Stabilizer"]
  Caps -->|Fallback| CV["Sobel Edge + DLT Homography Engine"]
  UI --> IDB["Dexie IndexedDB (Local Measurements & Reports)"]
  UI -->|Optional Anonymous Events| Edge["Cloudflare Pages Functions (/api/*)"]
  Edge --> D1["Cloudflare D1 SQLite"]
  Admin["Admin (/admin)"] -->|PBKDF2 + HttpOnly Cookie| Edge
```

---

## Quick Start (Local Development)

```bash
npm ci
npm run dev
```

### Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### Local Cloudflare D1 & Pages Functions

```bash
cp .env.example .dev.vars
npm run admin:hash   # Put generated hash into .dev.vars ADMIN_PASSWORD_HASH
npm run cf:migrate:local
npm run build
npm run cf:dev
```

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Measurement Engine & Mathematics](docs/MEASUREMENT_ENGINE.md)
- [Accuracy Validation & Physical Testing](docs/ACCURACY_VALIDATION.md)
- [Browser Compatibility Matrix](docs/BROWSER_COMPATIBILITY.md)
- [Privacy-First Analytics](docs/ANALYTICS.md)
- [Administrator Setup](docs/ADMIN_SETUP.md)
- [Cloudflare Deployment & Rollback](docs/DEPLOYMENT.md)
- [Privacy & Transparency](docs/PRIVACY.md)
- [Automated Test Results](docs/TEST_RESULTS.md)
- [Known Limitations](docs/KNOWN_LIMITATIONS.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)

---

## Google Search Console Readiness

- `robots.txt` is live at `https://dimensionx-2uu.pages.dev/robots.txt` (disallowing `/admin` and `/api/`).
- `sitemap.xml` is live at `https://dimensionx-2uu.pages.dev/sitemap.xml`.
- Canonical URL and Open Graph tags point to `https://dimensionx-2uu.pages.dev/`.
- To verify ownership in Google Search Console, add a `<meta name="google-site-verification" content="..." />` tag to `index.html` using the HTML tag verification method.

## Disclaimer

DimensionX (Public Beta) is intended for general everyday measurement assistance and planning. It is **not** a certified surveying, structural engineering, architectural, or medical measurement instrument. Always verify precision-sensitive dimensions independently. Physical Android ARCore accuracy validation across Chrome, Brave, and Samsung Internet is pending real-device testing.

## License

MIT License — see [LICENSE](LICENSE).
