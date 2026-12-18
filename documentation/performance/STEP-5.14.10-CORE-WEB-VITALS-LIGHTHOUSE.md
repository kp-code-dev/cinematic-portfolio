# Step 5.14.10 — Core Web Vitals and Lighthouse Optimization

## 1. Test Environment & Tooling Audit
- **Host OS**: macOS Monterey 12.7.6 (`21H1320`), `x86_64`
- **Node.js / npm**: `v24.14.1` / `11.11.0`
- **Vite**: `v8.4.4`
- **Lighthouse CLI**: **Not installed** (`lighthouse not found`) — automated Lighthouse runs are `BLOCKED` in this CLI environment without installing packages.
- **Installed Browsers**: Google Chrome `150.0.7871.125`, Safari `17.6` (live automated browser runs `NOT TESTED`).

## 2. Production Build & Bundle Comparison (Measured)

| Metric | Baseline (Before Step 5.14.10) | Optimized (After Step 5.14.10) | Change |
| :--- | :--- | :--- | :--- |
| Build Duration | `1.72s` | `1.08s` | `-0.64s` |
| Total `dist/` Directory Size | `107 MB` | `9.8 MB` | **-90.8%** |
| Initial Entry JS (`index-*.js`) | `984.17 kB` (`260.07 kB` gzip) | `113.86 kB` (`32.54 kB` gzip) | **-88.4% raw / -87.5% gzip** |
| Dynamic `TitleScene` Chunk | Bundled in entry | `65.87 kB` (`19.60 kB` gzip) | Code-split |
| Vendor `three-vendor` Chunk | Bundled in entry | `566.14 kB` (`141.59 kB` gzip) | Code-split & cacheable |
| Vendor `opentype-vendor` Chunk | Bundled in entry | `239.48 kB` (`67.92 kB` gzip) | Code-split & cacheable |
| CSS (`index-*.css`) | `54.46 kB` (`9.93 kB` gzip) | `54.46 kB` (`9.93 kB` gzip) | Unchanged |
| `index.html` | `0.95 kB` (`0.47 kB` gzip) | `2.88 kB` (`0.96 kB` gzip) | +SEO / OG / JSON-LD metadata |

## 3. Optimizations Implemented
1. **JavaScript Code Splitting (`vite.config.js`, `src/main.js`)**:
   - Split `three` (`three-vendor`) and `opentype.js` (`opentype-vendor`) into separate cacheable chunks via `rolldownOptions.output.manualChunks`.
   - Converted `TitleScene` and `PerformanceMonitor` (`?debug=performance` only) to dynamic `import()` calls in `src/main.js` so the initial HTML/CSS/loading shell renders immediately before Three.js and OpenType finish parsing.
2. **Production Asset Packaging (`vite.config.js`)**:
   - Added `pruneUnusedProductionAssets()` (`apply: 'build'`, `closeBundle`) to exclude unused unoptimized source files (`walk-preview.html`, `comic/*.png`, `audio/*.mp3`, `walk/walk.mp4`, `walk-packed.mp4`, `walk-preview.webm`, `walk-start.png`, `walk-end.png`) from `dist/` while keeping `public/` originals intact and preserving all `optimized/` variants and `walk-poster.png` fallback.
3. **SEO, Social Metadata, Structured Data & Missing Asset Fixes (`index.html`, `public/favicon.svg`, `public/robots.txt`)**:
   - Created `public/favicon.svg` (eliminating `/favicon.svg` 404).
   - Created `public/robots.txt` (`User-agent: *`, `Allow: /`; no localhost or invented domain).
   - Updated `<title>` to `Kalpesh Mevada | Full Stack Developer Portfolio` and added `<meta name="description">`, Open Graph (`og:title`, `og:description`, `og:type`, `og:image`), Twitter Card (`summary_large_image`), and verified `Person` + `WebSite` JSON-LD structured data.
4. **Dev-Only Web Vitals Diagnostics (`src/utils/PerformanceMonitor.js`)**:
   - Added bounded `PerformanceObserver` tracking for `FCP`, `LCP`, `CLS` (`!hadRecentInput`), `INP` (`event` duration), and `longtask` count in `?debug=performance`, with clean `disconnect()` on `dispose()`.

## 4. Lighthouse & Core Web Vitals Status
- **Lighthouse Scores (Performance / Accessibility / Best Practices / SEO)**: **BLOCKED** (Lighthouse CLI not installed).
- **Laboratory Core Web Vitals (FCP / LCP / TBT / CLS / Speed Index)**: **NOT MEASURED** (requires Chrome/Lighthouse run).
- **Real-User Field Core Web Vitals (75th-percentile CrUX)**: **NOT MEASURED** (no production deployment or field telemetry).

## 5. Deployment-Dependent Requirements (For Step 5.15)
- Configure HTTP compression (Brotli / Gzip) for `.js`, `.css`, `.html`, `.svg`, `.json`.
- Configure long-lived `Cache-Control: public, max-age=31536000, immutable` for hashed `dist/assets/*.js` and `dist/assets/*.css`.
- Ensure HTTP `Accept-Ranges: bytes` / `206 Partial Content` support for `walk-packed-*.mp4`.
- Finalize `canonical`, `og:url`, absolute `og:image`, and `sitemap.xml` once the production domain is assigned.
