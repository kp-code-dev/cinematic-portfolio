# Step 5.14.11 — Memory and Resource Management

## 1. Resource Ownership Classification

| Category | Owner | Examples | Lifecycle / Disposal |
| :--- | :--- | :--- | :--- |
| **Application Resources** | `main.js` / `ScrollController` / `Navbar` | DOM sections, shared `IntersectionObserver`, `ResizeObserver`, `QualityEngine` | Persists across app lifetime; observers disconnected on teardown |
| **Shared Cinematic Resources** | `TitleScene` / `AudioManager` | Single `THREE.WebGLRenderer`, `AudioContext`, decoded `AudioBuffer`s, metallic title geometries/materials | Reused across replays; disposed on `TitleScene.dispose()` |
| **Scene-Specific Resources** | `ComicIntro` / `MonitorTransition` / `WalkCharacter` | Panel `PlaneGeometry` + `ShaderMaterial`s, `WebGLRenderTarget`, `HTMLVideoElement` + `VideoTexture` | Render target released after transition (`releaseRenderTarget()`); video paused & switched to static poster on completion; full disposal in `dispose()` |
| **Cached Resources** | `AssetManager` | Decoded audio/comic/font entries | Bounded LRU cache (`maxCacheEntries: 48`, `maxEstimatedBytes: 64 MB`); critical entries pinned |
| **Temporary / Disposable** | Per-cue `AudioBufferSourceNode` + `GainNode` | One-shot SFX nodes, `_fadeOutTimer` | Disconnected on `ended` / `stopAll()`; timers cleared on `stopAll()` |

## 2. Confirmed Issues Identified & Fixed
1. **Unbounded `AssetManager` Cache & Non-Replayable Cancelled Entries (`src/utils/AssetManager.js`)**:
   - Added `maxCacheEntries` (`48`) and `maxEstimatedBytes` (`64 MB`) LRU eviction (`_evictIfNeeded`), plus `pin(id)`, `unpin(id)`, `release(id)` ownership controls protecting `critical` and in-flight entries.
   - Re-armed `ASSET_STATE.CANCELLED` entries when `load(id)` is called again so Replay works cleanly after Skip Intro.
2. **Audio Node & Timer Accumulation (`src/utils/AudioManager.js`)**:
   - Disconnected `AudioBufferSourceNode` and per-cue `GainNode` on `ended` and in `stopAll()`.
   - Tracked `_fadeOutTimer` in `fadeOutTheme()` and cancelled it in `stopAll()`.
   - Added `getStats()` reporting `activeNodes`, `decodedBuffers`, and estimated PCM memory (`duration * sampleRate * numberOfChannels * 4`).
3. **Incomplete Scene Disposal & Duplicate Replay Calls (`src/scenes/ComicIntro.js`, `src/scenes/MonitorTransition.js`, `src/scenes/TitleScene.js`)**:
   - `ComicIntro.dispose()` now traverses `scene` to dispose geometries and disposes `textures`.
   - `MonitorTransition.dispose()` now traverses `scene` to dispose mesh geometries alongside `renderTarget`, `bgFrameTex`, `portalMat`, and `frameMat`.
   - `TitleScene.dispose()` now traverses `scene` to dispose all geometries/materials, disposes `corridorTextures` and `scene.environment`, and removes WebGL context listeners.
   - `TitleScene.replay()` removed duplicate `resetCues()` calls, resets `_navRevealed = false`, and increments `replayCount`.
4. **Development Memory Diagnostics (`src/utils/PerformanceMonitor.js`, `src/main.js`)**:
   - Extended `?debug=performance` with `CACHE` (`cachedCount`, `pinnedCount`, `evicted`, `estimatedCacheBytes`), `AUDIO` (`activeNodes`, `decodedBuffers`, `estimatedPcmBytes`), `RT` (`renderTargets`), and `REPLAYS` (`replayCount`).

## 3. Verification & Stress Test Results

| Test / Check | Status | Details |
| :--- | :---: | :--- |
| Bounded LRU Cache & Cancelled Re-Arm (Node) | **PASS** | `cacheBounded: true` (`cachedCount: 5`, `evicted: 6`), `criticalProtected: true`, `cancelledRearmsOnReplay: true` |
| 25-Cycle Quality Switching Stress Test (Node) | **PASS** | `qualityLogBounded: true` (`decisionLogLen: 20` after 25 transitions) |
| Production Build (`npm run build`) | **PASS** | Built in `1.56s`, zero errors |
| Live Browser 20-Replay / 20-Skip Stress Tests | **NOT TESTED** | Live browser automation unavailable in CLI environment |
| Heap Snapshot & 30–60 Min Stability Run | **NOT MEASURED** | Requires live Chrome DevTools Memory profiler session |
