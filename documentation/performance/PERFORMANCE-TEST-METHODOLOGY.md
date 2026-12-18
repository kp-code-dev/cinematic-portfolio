# Performance Test Methodology (Step 5.14.1)

## 1. Development Performance Monitor (`?debug=performance`)
- Implemented in `src/utils/PerformanceMonitor.js` (development-only via `import.meta.env.DEV`).
- Hooks directly into `TitleScene._animate` without spawning a second `requestAnimationFrame` loop.
- Maintains a 120-frame ring buffer, discards hidden-tab spikes (`dt > 250ms`), computes `p50`/`p95`/`p99` frame times and long frames (`> 50ms`), and updates DOM at `4 Hz` (`250ms`).
- Reads `renderer.info.render` (`calls`, `triangles`), `renderer.info.memory` (`geometries`, `textures`), `programs.length`, and `performance.memory` (where supported by Chromium).

## 2. Offline & Build Audits
- Asset sizes, dimensions, codecs, and durations measured via Python `Pillow` and `ffprobe 9.0.2`.
- Bundle sizes measured via `npm run build` (`vite 8.4.4`).
- Unsupported metrics (GPU%, CPU%, GPU memory, non-Chromium JS heap) are explicitly labeled `Unavailable` rather than fabricated.
