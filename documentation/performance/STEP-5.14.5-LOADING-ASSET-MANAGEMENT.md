# Step 5.14.5 — Intelligent Loading and Asset Management

## 1. Architecture (`src/utils/AssetManager.js`)

- **Lifecycle States**: `IDLE`, `QUEUED`, `LOADING`, `DECODING`, `READY`, `FAILED`, `CANCELLED`, `FALLBACK_READY`.
- **Priority Tiers**:
  - `1 (CRITICAL)`: Fonts (`bentonsans-extracomp-black.otf`, `Tungsten-Semibold.otf`).
  - `2 (CINEMATIC)`: Comic WebP panels, `monitor-bg-frame.webp`, selected character video variant, `walk-motion.json`, and audio buffers.
  - `3 (WEBSITE)`: `walk-final.webp` (with `walk-poster.png` fallback).
  - `4 (ON_DEMAND)`: GitHub REST API (`250px` lazy observer), Resume PDF (preview/download click only), project/education images.
- **Bounded Concurrency**: `4` concurrent managed requests by default, automatically throttled to `2` when `navigator.connection?.saveData` or `effectiveType` is `2g` / `3g`.
- **Deduplication & In-Memory Cache**: Shares in-flight promises and decoded `opentype.Font` / `AudioBuffer` objects across replays.
- **Cancellation, Timeout & Retry**: `AbortController` per request (`10s–12s` timeout), `1` transient retry (`350ms` backoff), permanent `404`/abort exclusion, and `assetManager.cancelOptional()` on `Skip Intro`.

## 2. Branded Loading Screen & Accessibility

- Displays static negative-space `KALPESH` metallic SVG + `PORTFOLIO`, circular crimson gradient, thin metallic progress bar, live percentage (`0–100%`), stage status messages, `CODE. CREATE. EVOLVE.`, `aria-live="polite"`, and a `Skip Intro` button directly on the loading overlay.

## 3. Hosting Cache-Control Recommendations (for Step 5.15)

- `/assets/*.js`, `/assets/*.css` (content-hashed Vite chunks): `Cache-Control: public, max-age=31536000, immutable`
- `/assets/**/optimized/*`: `Cache-Control: public, max-age=604800, stale-while-revalidate=86400`
- `/index.html` & `/*-manifest.json`: `Cache-Control: no-cache`

## 4. Validation Status

- **Production Build (`npm run build`)**: **PASS**
- **Cold-Cache / Warm-Cache / Throttled Network Timings**: **NOT MEASURED** in CLI (automated Chrome/Playwright unavailable; verify live via `http://localhost:5174/?debug=performance`).
