# Final Performance Report (Step 5.14)

## 1. Before-and-After Build & Asset Metrics (Measured)

| Metric | Baseline | Final (Step 5.14.12) | Change |
| :--- | :--- | :--- | :--- |
| Production `dist/` Size | `107 MB` | `9.9 MB` | **-90.7%** |
| Initial Entry JS (`index-*.js`) | `984.17 kB` (`260.07 kB` gzip) | `115.01 kB` (`32.89 kB` gzip) | **-88.3% raw / -87.4% gzip** |
| Code-Split `TitleScene` Chunk | Bundled in entry | `67.09 kB` (`19.97 kB` gzip) | Deferred via `import()` |
| Code-Split `three-vendor` Chunk | Bundled in entry | `566.14 kB` (`141.59 kB` gzip) | Cacheable vendor chunk |
| Code-Split `opentype-vendor` Chunk | Bundled in entry | `239.48 kB` (`67.92 kB` gzip) | Cacheable vendor chunk |
| CSS Bundle (`index-*.css`) | `54.46 kB` (`9.93 kB` gzip) | `54.46 kB` (`9.93 kB` gzip) | Preserved |
| Build Duration (`npm run build`) | `1.72s` | `1.17s` | `-0.55s` |

## 2. Runtime, Core Web Vitals & Lighthouse Status
- **Lighthouse (Desktop & Mobile)**: `BLOCKED` (`lighthouse` CLI not installed).
- **Laboratory Core Web Vitals (FCP, LCP, TBT, CLS, Speed Index)**: `NOT MEASURED` (requires live Chrome/Lighthouse run).
- **Field Core Web Vitals (CrUX)**: `NOT MEASURED` (pre-deployment).
- **Three.js / Video / Memory Runtime Telemetry**: `NOT MEASURED` in live browser; automated Node unit & stress checks for `QualityEngine`, `AssetManager`, and `dist/` integrity all **PASS**.
