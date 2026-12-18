# Step 5.14.8 — Adaptive Quality System & Automatic Performance Engine

## 1. Architecture (`src/utils/QualityEngine.js`)

- **Modes**: `auto`, `low`, `medium`, `high`, and `fallback`.
- **Profiles (`QUALITY_PROFILES`)**:
  - `low`: `maxDpr: 0.75`, `portal: 256×144`, `shadows: false`, `parallax: false`, `videoQuality: 'low'` (`436.4 KB`).
  - `medium`: `maxDpr: 1.0`, `portal: 512×288`, `shadows: true` (`1024×1024`), `parallax: true`, `videoQuality: 'medium'` (`1,073.2 KB`).
  - `high`: `maxDpr: 1.5`, `portal: 1024×576`, `shadows: true` (`1024×1024`), `parallax: true`, `videoQuality: 'high'` (`2,385.1 KB`).
- **State Machine**: `INITIALIZING` → `WARMING_UP` (`2.5s`) → `MONITORING` → `STABLE` / `DOWNGRADE_PENDING` / `UPGRADE_PENDING` → `APPLYING_QUALITY` → `COOLDOWN` (`8.0s`), plus `MANUAL_OVERRIDE` and `FALLBACK`.
- **Hysteresis & Safety**:
  - Downgrades after `2.5s` sustained `< 40 FPS` (`high → medium`) or `< 27 FPS` (`medium → low`).
  - Upgrades conservatively after `10.0s` sustained `>= 55 FPS` (`p95 < 22ms`) during active rendering only (never during idle hero or critical `monitor`/`walk` transitions).
  - Video quality swaps defer safely to `WalkCharacter.reset()` / `replay()` (never mid-walk).
  - Persists mode preference in `localStorage` (`kp_quality_pref_v1`, version `1`) without hardware fingerprinting.

## 2. Synthetic & Build Validation Results

| Test | Status | Details |
| :--- | :--- | :--- |
| Warm-up period ignores slow frames | **PASS** | Verified in Node (`QualityEngine`) |
| Sustained low FPS downgrades `medium → low` | **PASS** | Verified in Node (`2.5s` window) |
| Cooldown (`8.0s`) prevents oscillation | **PASS** | Verified in Node |
| Sustained `60 FPS` (`10s`) upgrades `low → medium` | **PASS** | Verified in Node |
| Idle hero (`isActiveRendering: false`) never upgrades | **PASS** | Verified in Node |
| Manual override (`high`) locks profile | **PASS** | Verified in Node |
| Production Build (`npm run build`) | **PASS** | `1.39s` |
| Live Hardware (Mid-2015 MBP & Samsung A07 5G) | **NOT TESTED** | Automated browser/physical device testing unavailable in CLI |
