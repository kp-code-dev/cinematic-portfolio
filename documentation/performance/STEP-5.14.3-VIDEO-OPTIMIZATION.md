# Step 5.14.3 — Video & Character Optimization

## 1. Original vs. Optimized Asset Inventory

| Asset | Resolution / Format | Frame Rate | Size | Savings vs. `walk.mp4` |
| :--- | :--- | :--- | :--- | :--- |
| `walk.mp4` (original, preserved) | `1920×1080` H.264 + AAC | `24 fps` | `12,120.8 KB` (`12.41 MB`) | Baseline |
| `walk-packed.mp4` (Step 5.6) | `1440×1080` H.264 (no audio) | `30 fps` | `2,508.4 KB` | `-79.3%` |
| `optimized/walk-packed-low.mp4` | `640×480` H.264 (`CRF 23`, `-g 48`) | `24 fps` | **`436.4 KB`** | **`-96.4%`** |
| `optimized/walk-packed-medium.mp4` | `960×720` H.264 (`CRF 21`, `-g 48`) | `24 fps` | **`1,073.2 KB`** | **`-91.1%`** |
| `optimized/walk-packed-high.mp4` | `1440×1080` H.264 (`CRF 20`, `-g 48`) | `24 fps` | **`2,385.1 KB`** | **`-80.3%`** |
| `optimized/walk-poster.webp` / `walk-final.webp` | `720×1080` RGBA WebP (`q=90`) | Still | **`53.6 KB`** | `-86.5%` vs `walk-poster.png` (`397.7 KB`) |

## 2. Pipeline & Lifecycle Optimizations

- **Single-Variant Loading (`WalkCharacter.js`)**: Loads only the active quality variant (`low`, `medium`, or `high`); pending quality changes during active walking apply safely on `reset()` / `replay()`.
- **`requestVideoFrameCallback` (`RVFC`)**: Disables automatic per-frame `VideoTexture` uploads (`autoUpdate = false`) when `RVFC` is supported, uploading only when a new `24 fps` frame decodes.
- **Static Final Character Handoff**: On `ended` or `jumpToEnd()`, switches seamlessly (`uUsePoster = 1.0`) to `walk-final.webp` (`53.6 KB`) and pauses `<video>`, halting video decoding in the permanent hero state.
- **Audio Track Removal**: All optimized variants strip audio (`-an`), as soundtrack & SFX are managed independently by `AudioManager`.
- **Reproducibility**: `scripts/optimize_walk_variants.py` regenerates all variants and `public/assets/walk/optimized/video-manifest.json`.

## 3. Validation Status

- **Production Build (`npm run build`)**: **PASS**
- **Live Browser Playback / Dropped Frames (`getVideoPlaybackQuality`)**: **NOT MEASURED** in CLI (automated Chrome/Playwright unavailable; verify via `http://localhost:5174/?debug=walk` and `?debug=performance`).
