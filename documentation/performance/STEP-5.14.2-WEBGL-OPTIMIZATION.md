# Step 5.14.2 — Three.js & WebGL Optimization

## Optimizations Applied

1. **Offscreen WebGL Pause (`_initHomeVisibilityObserver`)**:
   - Uses `IntersectionObserver` on `#home` (`threshold: 0.01`). When the visitor scrolls past the hero section into `#about`..`#footer`, `TitleScene._animate()` skips `this.renderer.render(...)`, eliminating unnecessary Intel Iris Pro 5200 GPU work while reading HTML sections.
2. **On-Demand / Idle Hero Rendering**:
   - Once the hero settles (`walkCharacter.isFinished` / `static` / `hero` / `reducedMotion`), `TitleScene._animate()` skips redundant frames unless `pointermove` (`mouseLight` delta > `0.01`), `resize()`, `setQuality()`, or `replay()` sets `_needsHeroRender = true`.
3. **Shadow Map Resolution & AutoUpdate Bake**:
   - Reduced directional shadow map from `2048×2048` to `1024×1024` (`4×` fewer shadow texels for Intel Iris Pro 5200, preserving soft `radius: 5` contact shadows).
   - Once the hero settles, sets `renderer.shadowMap.autoUpdate = false` (re-enabled on `replay()`), eliminating the per-frame shadow-map render pass.
4. **Single Shared Renderer & Temporary RenderTarget Disposal**:
   - Confirmed single `WebGLRenderer` and single `requestAnimationFrame` loop across `ComicIntro`, `MonitorTransition`, `TitleScene`, and `WalkCharacter`.
   - `MonitorTransition` releases its `WebGLRenderTarget` (`1024×576` high / `512×288` low) at `13.1s`.

## Remaining Unmeasured Live Metrics

- Live Chrome `?debug=performance` before/after FPS and draw-call captures on Mid-2015 hardware remain `NOT MEASURED` in this CLI environment (automated Chrome/Playwright unavailable).
