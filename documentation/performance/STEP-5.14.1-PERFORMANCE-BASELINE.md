# Step 5.14.1 — Performance Baseline Report

**Test Date**: 2026-12-18  
**Environment**: MacBook Pro 15-inch Mid-2015 (`macOS-12.7.6-x86_64`, `Intel Core i7-4770HQ @ 2.20GHz`, `16 GB RAM`), Node `v24.14.1`, npm `11.11.0`, Vite `8.4.4`, Three.js `0.187.0`.

## 1. Measurement Status Summary

| Category | Status | Measured / Observed |
| :--- | :--- | :--- |
| **Environment & Hardware** | **MEASURED** | `macOS 12.7.6 x86_64`, `i7-4770HQ`, `16 GB RAM` |
| **Complete Asset Inventory** | **MEASURED** | `33` files, **`91.09 MB`** total (`69 MB` comic PNGs, `27 MB` walk assets, `1.9 MB` audio, `548 KB` fonts) |
| **Production Bundle (`npm run build`)** | **MEASURED** | JS `964.61 kB` (`253.54 kB` gzip), CSS `50.33 kB` (`9.12 kB` gzip), HTML `0.93 kB` |
| **Three.js Geometry & Renderer Audit** | **MEASURED** | `1` `WebGLRenderer`, `1` `<canvas>`, `PCFSoftShadowMap` (`2048×2048` high / disabled low), `ACESFilmicToneMapping`, `1` temporary `WebGLRenderTarget` (`1024×576` high / `512×288` low, disposed at `13.1s`) |
| **Video Asset Audit (`ffprobe`)** | **MEASURED** | `walk-packed.mp4`: `2.51 MB`, `1440×1080`, `30 fps`, `h264`, `8.0s` |
| **Live Browser FPS / Frame Percentiles** | **NOT MEASURED** | Headless Chrome/Playwright unavailable in CLI; use `?debug=performance` in Chrome |
| **Lighthouse & Core Web Vitals** | **NOT MEASURED** | Requires live Chrome/Lighthouse run against `npm run preview` |
| **GPU Utilization / Temperature** | **UNSUPPORTED** | Not exposed by browser APIs |

## 2. Performance Targets (Goals, Not Measured Results)

- **Desktop FPS**: `60 FPS` on capable hardware; `>= 30 FPS` on Intel Iris Pro 5200 with appropriate quality settings.
- **Core Web Vitals**: `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`.
- **Lighthouse Performance**: `>= 90` where practical.

## 3. Recommended Optimization Priorities (For Steps 5.14.2+)

1. **HIGH — Asset Payload Reduction**: Convert the 9 `public/assets/comic/*.png` files (`~69 MB`) to optimized WebP/resized textures (`< 2 MB` total) and remove unused `.zip` archives from `public/assets/fonts/`.
2. **HIGH — Offscreen WebGL Render Pause**: Pause `TitleScene._animate()` rendering when `#home` is scrolled completely out of the viewport (`scrollY > innerHeight`), saving Intel Iris Pro 5200 GPU cycles while browsing HTML sections.
3. **MEDIUM — Vite Bundle Code-Splitting**: Split `three` and `opentype.js` into separate chunks via `build.rolldownOptions.output.codeSplitting` / `manualChunks` to reduce initial main-thread parse time.
