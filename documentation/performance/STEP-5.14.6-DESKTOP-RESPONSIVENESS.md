# Step 5.14.6 — Desktop Responsiveness & Cinematic Viewport Adaptation

## 1. Responsive Architecture & Tokens

- **Centralized Tokens (`src/styles/tokens.css`)**: `--container-max: 1320px`, `--page-pad-x: clamp(20px, 4.5vw, 64px)`, `--section-pad-y: clamp(68px, 7.5vw, 112px)`, `--hero-max-w: min(44vw, 580px)`.
- **Coalesced `ResizeObserver` (`src/main.js`)**: Observes `#app` and coalesces viewport changes through `requestAnimationFrame` without duplicate resize listeners or renderer recreation.

## 2. Retina, Ultrawide & Short-Height Adaptation

- **Retina DPR Caps (`TitleScene._getMaxPixelRatio`)**: Caps `WebGLRenderer` pixel ratio at `1.5` (`high`), `1.25` (`medium`), and `1.0` (`low`) — never forcing native `2.0` Retina resolution on Intel Iris Pro 5200.
- **Ultrawide (`21:9` / `32:9`)**:
  - `TitleScene._computeHeroCameraDistanceFromBounds()` caps `effectiveAspect` at `2.25`, keeping `KALPESH PORTFOLIO` balanced without top/bottom crowding.
  - `TitleScene._layoutHeroElements()` and `WalkCharacter.updateViewportBounds()` cap stage width at `visH * 2.1`, keeping the `KALPESH` nav logo, `FULL STACK / DEVELOPER` heading, and standing character aligned inside the central composition.
  - `ComicIntro` backing sheet widened to `26×18` so `32:9` displays never expose unfinished edges.
- **Compact Desktop (`1024px–1279px`)**: Tightens `.desktop-nav` spacing (`gap: 14px`, `font-size: 14px`) and switches `.skills-grid`, `.projects-grid`, and `.gh-repos-grid` to `2` columns so cards never become cramped.
- **Short-Height Windows (`max-height: 700px`)**: Adjusts `.hero-section` (`min-height: 580px`), `.hero-kicker` (`top: 20%`), `.hero-content` (`top: 57%`), and `.scroll-explore-link` (`bottom: 12px`).

## 3. Validation Status

- **Production Build (`npm run build`)**: **PASS**
- **Live Browser Matrix (`1024×768` .. `5120×1440`, Zoom `80%–200%`)**: **NOT TESTED** in CLI (automated Chrome/Playwright unavailable; verify live at `http://localhost:5174/`).
