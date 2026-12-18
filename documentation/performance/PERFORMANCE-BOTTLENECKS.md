# Confirmed Performance Bottlenecks (Step 5.14.1)

## HIGH
1. **Uncompressed Comic PNG Payload (`~69 MB` across 9 files)**
   - **Evidence**: `asset-inventory.json` shows `coffee.png` (`9.0 MB`), `cables.png` (`8.4 MB`), `hands.png` (`8.0 MB`), `last-key.png` (`7.8 MB`), `eyes.png` (`7.2 MB`), `headphones.png` (`6.4 MB`), `monitor.png` (`6.1 MB`) are all fetched during initial preload (`TitleScene.init()`).
   - **Impact**: High cold-cache network download time and GPU texture upload memory on 16 GB / Intel Iris Pro 5200.

2. **Continuous WebGL Rendering While Scrolled Below Hero**
   - **Evidence**: `TitleScene._animate()` runs `this.renderer.render(this.scene, this.camera)` every `requestAnimationFrame` even when `#home` (`100vh`) is scrolled completely out of the viewport.
   - **Impact**: Unnecessary GPU/CPU work on Intel Iris Pro 5200 while reading `#about`..`#footer`.

## MEDIUM
3. **Single Monolithic JS Chunk (`964.61 kB` / `253.54 kB` gzip)**
   - **Evidence**: `npm run build` Vite reporter warning (`Some chunks are larger than 500 kB`).
   - **Impact**: Longer initial JS parse/compile on main thread.

## LOW
4. **Unreferenced Archive/Source Files in `public/assets/`**
   - **Evidence**: `kenyan_coffee.zip`, `tungsten-semibold-1797582778-0.zip`, `walk.mp4`, `walk-start.png`, `walk-end.png`, `monitor-fg-character.png` sit in `public/assets/` (not fetched at runtime, but copied into `dist/assets/` on build).
