# Step 5.14.4 — Image, Font and Audio Optimization

## 1. Before-and-After Active Runtime Asset Sizes

| Asset Category | Original Size | Optimized Size | Savings | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Comic & Monitor Images (10 files)** | `62.86 MB` | **`1.61 MB`** | **`-97.4%`** | `1600×900` WebP (`q=88`, `method=6`, RGBA preserved on `monitor-bg-frame.webp`) |
| **Audio Assets (10 MP3s)** | `1,644.5 KB` | **`931.6 KB`** | **`-43.3%`** | `128 kbps` (`marvel-theme.mp3`, `metal-reveal.mp3`), `112 kbps` / `96 kbps` SFX via `libmp3lame` |
| **Fonts (2 OTFs)** | `67.3 KB` | `67.3 KB` | `0%` | `.otf` preserved (required by Three.js `opentype.js`; `fontTools` not installed) |
| **Total Active Runtime Image+Audio+Font** | `64.53 MB` | **`2.59 MB`** | **`-96.0%`** | Combined with Step 5.14.3 video (`436 KB`–`2.39 MB`) |

## 2. Reproducible Optimization Scripts & Manifests

- `scripts/optimize-images.py` → `public/assets/comic/optimized/` + `image-manifest.json`
- `scripts/optimize-audio.py` → `public/assets/audio/optimized/` + `audio-manifest.json`
- `scripts/optimize-fonts.py` → `public/assets/fonts/optimized/font-manifest.json`

## 3. Production Exclusion Strategy for Source Originals

All original files (`public/assets/comic/*.png`, `public/assets/audio/*.mp3`, `public/assets/walk/walk.mp4`, `public/assets/fonts/*.zip`) are preserved in `public/assets/` during development. Before public deployment, Vite's `public/` copy or a post-build prune script should exclude unreferenced source originals from `dist/assets/` so production hosting serves only `optimized/` variants.

## 4. Licensing Status & Blockers

- **`bentonsans-extracomp-black.otf`** & **`Tungsten-Semibold.otf`**: Commercial fonts — verify web embedding & public redistribution license before public deployment (`BLOCKED` for commercial production without license verification).
- **`marvel-theme.mp3`**: Copyrighted soundtrack — **`BLOCKED`** for public deployment; replace with an original or royalty-free licensed orchestral track prior to launch.

## 5. Validation Status

- **`npm run build`**: **PASS**
- **Visual & Audio Listening Regression**: **NOT TESTED** in CLI (verify live at `http://localhost:5174/`).
