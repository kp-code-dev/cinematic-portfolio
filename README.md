# Cinematic Portfolio

A Marvel Studios–inspired 3D cinematic portfolio experience built with **Three.js**, **opentype.js**, **Web Audio API**, and offline-processed **FFmpeg / Python** character video.

## Complete Cinematic Sequence & Master Timeline (`31.1s` total)

| Stage | Master Time | Duration | Description |
| :--- | :--- | :--- | :--- |
| **1. Preload** | `0.0s` | Real-time | Loads fonts, comic & monitor textures, character video + motion JSON, and 10 MP3 audio buffers with live `loaded/total` progress. |
| **2. Comic Opening** (`ComicIntro`) | `0.0s – 10.5s` | `10.5s` | 9-panel 3D comic spread (`eyes` → `headphones` → `hands` → `coffee` → `cables` → `last-key` → `developer` → `comic-me` → `monitor`) with spline camera journey, crimson/golden lighting, and film grain. |
| **3. Monitor Portal** (`MonitorTransition`) | `10.5s – 13.1s` | `2.6s` | Over-the-shoulder camera lift into `monitor-bg-frame.png` with a live `WebGLRenderTarget` (`1024×576` high / `512×288` low) corridor portal, seamlessly handing off to the 3D corridor. |
| **4. 3D Letter Corridor** (`TitleScene`) | `13.1s – 19.1s` | `6.0s` | Continuous arc-length `CatmullRomCurve3` flight inside the hollow `KALPESH` negative-space cutouts (`4.2` depth) with golden-dissolve shader transitions (`1.5s` per image), pulling back to front-facing alignment. |
| **5. Metallic Title Reveal & Hold** | `19.1s – 23.1s` | `4.0s` | Transitions seamlessly to shallow (`0.045`) brushed stainless-steel geometry (`#B9BDBB → #687576`, `24°` FOV), subtle light sweep (`7.5–9.0s`), and `1.0s` hold. |
| **6. Character Walk & Hero Transform** | `23.1s – 31.1s` | `8.0s` | Real character (`walk-packed.mp4`, `30 fps`, `1440×1080` RGB+Alpha) enters from the left and walks to the right third (`walk-motion.json`). Simultaneously, `KALPESH` moves to top-left nav, `PORTFOLIO` letters swing shut, `FULL STACK / DEVELOPER` opens sequentially, and description/buttons fade in. |
| **7. Interactive Hero** | `>= 31.1s` | Continuous | Character holds standing pose on the right; soundtrack fades out; subtle mouse-responsive metallic lighting activates. |

## Audio Cue Synchronization (`AudioManager`)

- `marvel-theme.mp3` (`37.87s`): Starts at `offset = 9.0s` when `ComicIntro` begins so its `29.0s` orchestral climax (`RMS 0.0478`) aligns with the `KALPESH PORTFOLIO` title reveal (`19.5–20.6s`), and fades out naturally (`2.2s`) when the hero section settles.
- **SFX Cues** (with automatic music ducking to `0.52×` base gain):
  - `0.0s` (Eyes): `bass-rumble.mp3` (`6.41s`)
  - `1.2s` (Headphones) & `6.7s` (Developer): `comic-flip.mp3` (`2.61s`)
  - `2.3s` (Hands): `keyboard.mp3` (`2.80s`)
  - `3.4s` (Coffee): `coffee-impact.mp3` (`0.55s`)
  - `4.5s` (Cables): `electric-zap.mp3` (`0.78s`)
  - `5.6s` (Last Key): `key-impact.mp3` (`4.83s`)
  - `10.5s` (Monitor Over-the-Shoulder): `camera-whoosh.mp3` (`3.08s`)
  - `19.3s` (Shallow Metallic Title Reveal): `metal-reveal.mp3` (`0.77s`)
  - `24.3s` (`PORTFOLIO` Close) & `27.3s` (`FULL STACK DEVELOPER` Open): `metal-swing.mp3` (`2.54s`)

## Controls & Debug URLs

- **Controls**: `Skip Intro` (`Space` / `Enter` / `Escape`), `R` key (Replay), `Sound: On/Off`, `Quality: high/low`, `prefers-reduced-motion` support, and accessible HTML/CSS hero fallback if WebGL fails.
- **Debug Modes**:
  - `?debug=full` — Plays complete sequence with live diagnostics (`stage`, `time`, `FPS`, `audio`, `video`, `assets`).
  - `?debug=comic` — Starts at Comic Opening.
  - `?debug=monitor` — Starts at Monitor-to-Corridor transition.
  - `?debug=walk` — Starts at Character Walk & Hero transformation.
  - `?debug=static` — Static front-facing `KALPESH PORTFOLIO` title.
  - `?debug=hero` — Final interactive hero composition.
  - `?debug=cube` — Basic WebGL render check.
  - `?quality=low` — Caps DPR at `1.0`, disables shadow maps, uses `512×288` portal render target.

## Required Assets

- Fonts: `public/assets/fonts/bentonsans-extracomp-black.otf`, `public/assets/fonts/Tungsten-Semibold.otf`
- Comic & Monitor Layers: `public/assets/comic/*.png` (including `monitor-bg-frame.png`, `monitor-fg-character.png` via `scripts/prepare_monitor_layers.py`)
- Character Video: `public/assets/walk/{walk-packed.mp4,walk-preview.webm,walk-poster.png,walk-motion.json,walk-metadata.json}` (via `scripts/process_walk.py`)
- Audio: `public/assets/audio/*.mp3` (10 files)

## Validation & Known Limitations

- **Production Build**: `npm run build` passes cleanly.
- **Browser Validation**: Automated headless Chrome/Playwright inspection is unavailable in this CLI environment (`google-chrome`, `chromium`, `playwright`, and Chrome `DevToolsActivePort` are not installed); live verification is performed via the running Vite dev server (`http://localhost:5174/?debug=full`).
- **MacBook Pro Mid-2015 (Intel Iris Pro 5200)**: Real-time planar reflections and post-processing bloom are omitted; `WebGLRenderTarget` portal is released immediately after monitor entry (`13.1s`).

## Global Layout & Navigation (Step 5.13.1)

- **Design Tokens** (`src/styles/tokens.css`): Centralized Marvel-inspired palette (`--marvel-red: #D90000`, `--cinematic-red: #A51B06`, `--dark-vignette: #420000`, `--midnight-black: #0A0A0A`, `--metallic-silver: #B9BDBB`, `--brushed-steel: #687576`, `--body-text: #E5E5E5`) and `@font-face` declarations for `BentonSansExtraComp` and `TungstenSemibold`.
- **Structure** (`index.html`): `<section id="home">` (housing the WebGL hero), `<main id="portfolio-main">` with prepared hidden containers (`#about`, `#skills`, `#projects`, `#experience`, `#education`, `#github`, `#contact`), and `<footer id="site-footer" hidden>`.
- **Navigation** (`src/components/Navbar.js`): Remains hidden during the cinematic intro (`body.intro-locked`), reveals smoothly when the 3D `KALPESH` logo reaches the top-left corner (`onNavReveal`), transitions to a dark sticky header on scroll, disables unpopulated section links (zero broken anchors), and includes a keyboard-accessible mobile drawer (`Escape` + focus management).

## About Me: Origin Story (Step 5.13.3)

- **Section** (`#about`, `src/components/AboutSection.js`): Chapter `01 — THE BEGINNING / ORIGIN STORY` with `BentonSansExtraComp` muted brushed-silver heading (`#B9BDBB → #687576`).
- **Two-Column Layout**: Lazy-loaded `public/assets/comic/comic-me.png` inside a halftone-accented comic panel on the left; `KALPESH MEVADA` (`Developer • Creator • Student`), biography paragraphs, 4 staggered info cards (`EDUCATION`, `FOCUS`, `LOCATION`, `PASSION`), and social links (`GitHub`, `Instagram`, `YouTube • Code & Life with KP`) on the right.
- **Navigation & Scroll**: Enables `#about` in `Navbar`, connects `SCROLL TO EXPLORE` from `#home` to `#about` with `scroll-margin-top: var(--nav-height)`, and reveals elements via `IntersectionObserver` (respecting `prefers-reduced-motion`).

## Skills: Superpowers (Step 5.13.4)

- **Configuration** (`src/config/skills.js`): Six structured categories (`FRONTEND DEVELOPMENT`, `BACKEND DEVELOPMENT`, `DATABASE SYSTEMS`, `ARTIFICIAL INTELLIGENCE`, `DEVELOPER TOOLS`, `CREATIVE TECHNOLOGY`) distinguishing `core` vs. `exploring` technologies with zero fake percentages.
- **Icons** (`src/utils/techIcons.js`): Self-contained inline SVG icons for all 36 technologies (distinct `HTML5`, `CSS3` with `3`, `JavaScript`, `Java`, `Git`, `GitHub`, `MongoDB`, `PostgreSQL`, etc.) with zero external CDN requests.
- **Component & Navigation** (`src/components/SkillsSection.js`): 3-column desktop / 2-column tablet / 1-column mobile grid with `SYS-01`–`SYS-06` IDs, targeting brackets, viewport-gated hover scan lines, staggered chip reveal, and `#skills` active navigation integration.

## Projects: The Multiverse (Step 5.13.5)

- **Configuration** (`src/config/projects.js`): Centralized database of 10 projects (`F.R.I.D.A.Y.`, `KP WIKI`, `STUDENT MANAGEMENT SYSTEM`, `DHANCHAKRA`, `CINEMATIC PORTFOLIO`, `WORLD OF MSD`, `LIFEPULSE – AOA`, `TZONE`, `MAHAKALI EVENT & DECORATION`, `TERRITORY X 07`) with verified URLs/technologies only.
- **Asset Directories** (`public/assets/projects/<project>/`): Created for all 10 projects; branded CSS fallback posters (`PROD-01`–`PROD-10`) render cleanly when optional `poster.webp`/`thumbnail.webp` files are not yet present.
- **Component & Modal** (`src/components/ProjectsSection.js`): Featured `F.R.I.D.A.Y.` banner, category filter tabs (`All`, `Artificial Intelligence`, `Full Stack`, `Web Applications`, `Creative Development`, `Other`), 3-column/2-column/1-column responsive poster grid, accessible details modal (`Escape`, focus management, scroll lock), and `#projects` navigation + hero `VIEW PROJECTS` scroll integration.

## Experience: Missions (Step 5.13.6)

- **Configuration** (`src/config/experience.js`): Five verified missions (`MSN-01 PROJECT F.R.I.D.A.Y.`, `MSN-02 FULL STACK DEVELOPMENT`, `MSN-03 STUDENT MANAGEMENT SYSTEM`, `MSN-04 HACKATHONS AND INNOVATION` labeled as Exploration & Preparation, `MSN-05 CODE & LIFE WITH KP`). Supports `Professional Experience` category for future verified records without rendering an empty employment timeline.
- **Component & Integration** (`src/components/ExperienceSection.js`): Vertical alternating desktop timeline (single-column on mobile), animated timeline spine, classified dossier cards, related project modal triggers (`portfolio:open-project`), and `#experience` active navigation integration.

## Education: Cinematic Academic Timeline (Step 5.13.7)

- **Configuration** (`src/config/education.js`): Phase `01 — THE FOUNDATION` (`BCA`, `Gokul Global University`, Sidhpur, with general learning areas), Phase `02 — THE EVOLUTION` (`MCA`, `Silver Oak University` / `Silver Oak College of Computer Application`, Ahmedabad, `Currently pursuing`, `Semester 1` subjects `MDC5001C`, `CAM5001C`, `CAM5021C`, `CAM5011C`), and decorative Phase `03 — TO BE CONTINUED...`.
- **University Asset Directories**: `public/assets/education/gokul-global-university/` and `public/assets/education/silver-oak-university/` (displaying a graduation-cap academic fallback when optional campus/logo files are absent).
- **Component & Integration** (`src/components/EducationSection.js`): Connected timeline, accessible expandable Semester 1 subject panel, `Student Management System` project modal link, and `#education` active navigation integration.

## GitHub: Developer Command Centre (Step 5.13.8)

- **Configuration & Service** (`src/config/github.js`, `src/utils/githubService.js`): Unauthenticated public GitHub REST API integration for `kp-code-dev` (`/users/kp-code-dev`, paginated `/repos`, bounded-concurrency `/repos/:name/languages` with fallback to primary language counts). Uses `AbortController` timeouts (`10s`), request deduplication, 60-minute `localStorage` caching, offline/rate-limit fallback, and zero frontend API tokens.
- **Contribution Calendar**: Supports authenticated GraphQL `contributionCalendar` via an optional secure server-side endpoint (`contributionsEndpoint`); when unconfigured, displays an honest unavailable notice with a direct link to `https://github.com/kp-code-dev`.
- **Component & Navigation** (`src/components/GitHubSection.js`): Lazy-loaded via `IntersectionObserver` (`250px` rootMargin) so the cinematic intro is never delayed; includes profile panel, scoped statistics, segmented language bar, sortable/filterable repository cards with `Load More`, and `#github` navigation integration.

## Contact: Assemble (Step 5.13.9)

- **Configuration & Serverless Endpoint** (`src/config/contact.js`, `api/contact.js`, `.env.example`):
  - `POST /api/contact` validates fields server-side (`name`, `email`, `missionType`, `subject`, `message`), enforces 16 KB body limit, checks honeypot (`website`), applies per-IP rate limiting, validates `CONTACT_ALLOWED_ORIGIN`, sanitizes headers/HTML, and uses Resend when `CONTACT_RECIPIENT_EMAIL`, `CONTACT_SENDER_EMAIL`, and `EMAIL_PROVIDER_API_KEY` are configured (returning `503 not_configured` otherwise).
  - No secrets are placed in `VITE_*` variables or committed (`.env` / `.env.*` excluded in `.gitignore`).
- **Component & Integration** (`src/components/ContactSection.js`): Two-column layout with collaboration areas, verified social cards (`GitHub /kp-code-dev`, `Instagram /kp.code.dev`, `Code & Life with KP`), `Gujarat, India` location, accessible form validation, `aria-live="polite"` status states (`IDLE`, `SUBMITTING`, `SUCCESS`, `ERROR`, `NOT CONFIGURED`), and `#contact` + hero `CONTACT ME` scroll integration.

## Footer & Resume: Cinematic End Credits (Step 5.13.10)

- **Resume Directory & Service** (`public/assets/resume/`, `src/config/resume.js`, `src/utils/resumeService.js`): Expects `Kalpesh-Mevada-Resume.pdf`. Validates `%PDF-` / `application/pdf` before enabling preview or download so HTML SPA fallbacks are never treated as valid PDFs. Provides accessible preview modal (`Escape`, focus trapping, focus restoration, scroll lock).
- **Footer** (`src/components/FooterSection.js`, `#footer`): Static negative-space SVG `KALPESH` metallic plate, `THE END... OR IS IT?`, `EXPLORE` navigation links, `CONNECT` social links, `RESUME` actions, `REPLAY CINEMATIC INTRO`, `BACK TO TOP`, and dynamic copyright year.
- **Asset Licensing Notice**: `bentonsans-extracomp-black.otf`, `Tungsten-Semibold.otf`, and `marvel-theme.mp3` are third-party assets requiring appropriate licensing verification prior to public commercial deployment.

## Global Cinematic Scroll Animations (Step 5.13.11)

- **Centralized Controller** (`src/animations/ScrollController.js`):
  - Single shared `IntersectionObserver` across `#about`, `#skills`, `#projects`, `#experience`, `#education`, `#github`, `#contact`, and `#footer`, suspended during the cinematic intro and activated once the hero/navigation reveals (reset cleanly on `Replay`).
  - Top scroll progress bar (`transform: scaleX()`), hero scroll darkening + subtle `translate3d` parallax (desktop `> 900px`, `high`/`medium` quality only), `focusin` and `hashchange` accessibility reveals, and `prefers-reduced-motion` support.
- **Timing & Quality Tokens** (`src/styles/tokens.css`, `src/styles/main.css`): `--anim-fast` (`200ms`), `--anim-standard` (`520ms`), `--anim-heading` (`750ms`), `--anim-stagger` (`70ms`), and `html[data-quality="high|medium|low"]` scaling.

## Browser Compatibility & Fallbacks (Step 5.14.9)

- **Minimum Runtime Requirements**: ES2020 JavaScript (`vite.config.js` build target `['es2020', 'chrome87', 'safari15', 'firefox78', 'edge88']`) and **WebGL 2** for the 3D cinematic experience (`three ^0.187.0`).
- **Central Feature Detection** (`src/utils/QualityEngine.js`): `detectBrowserCapabilities()` inspects WebGL 2/1, video/audio codecs, `IntersectionObserver`, `ResizeObserver`, `localStorage`, and CSS features without user-agent sniffing.
- **Graceful Fallbacks**:
  - Missing WebGL 2 or `webglcontextlost` activates the accessible HTML/CSS static hero fallback (`showError()`), keeping all portfolio sections and navigation accessible.
  - Missing/blocked video playback falls back to the transparent static character poster (`walk-final.webp` / `walk-poster.png`).
  - Missing `IntersectionObserver` reveals all sections immediately in `ScrollController`.
  - Safari compatibility includes `-webkit-backdrop-filter`, `webkit-playsinline`/`muted` video attributes, callback/Promise `decodeAudioData`, and `pageshow` bfcache sampling reset.
- **Verification**: Static fallback, capability detection, and production build checks passed in Node/Vite; live cross-browser visual and physical device runs are documented in `documentation/performance/STEP-5.14.9-BROWSER-COMPATIBILITY.md`.

## Core Web Vitals & Production Packaging (Step 5.14.10)

- **Code Splitting** (`vite.config.js`, `src/main.js`): `TitleScene` and dev-only `PerformanceMonitor` load via dynamic `import()`, and `three` / `opentype.js` are split into dedicated cacheable vendor chunks (`index-*.js` entry reduced from `984.17 kB` to `113.86 kB`, `32.54 kB` gzip).
- **Production Asset Pruning**: `pruneUnusedProductionAssets()` excludes unused unoptimized originals from `dist/` (`107 MB` -> `9.8 MB`) while keeping `public/` originals intact and preserving all `optimized/` assets and fallbacks (`walk-poster.png`).
- **SEO & Metadata** (`index.html`, `public/favicon.svg`, `public/robots.txt`): Added page title, meta description, Open Graph/Twitter metadata, `Person`/`WebSite` JSON-LD, favicon, and robots directives.
- **Audit Status**: Production build metrics are verified in `documentation/performance/STEP-5.14.10-CORE-WEB-VITALS-LIGHTHOUSE.md`; Lighthouse CLI and live browser Core Web Vitals runs are pending local Chrome/Lighthouse execution.

## Memory & Resource Management (Step 5.14.11)

- **Bounded LRU Asset Cache** (`src/utils/AssetManager.js`): Enforces `maxCacheEntries` (`48`) and `maxEstimatedBytes` (`64 MB`), supports `pin()`/`unpin()`/`release()`, protects critical/active assets from eviction, and re-arms cancelled optional assets on replay.
- **Media & Three.js Disposal** (`AudioManager.js`, `ComicIntro.js`, `MonitorTransition.js`, `TitleScene.js`): Disconnects completed/stopped Web Audio nodes, cancels fade timers, releases `WebGLRenderTarget` after monitor transition, pauses walking video on completion, and disposes scene geometries, materials, and textures on teardown.
- **Diagnostics**: `?debug=performance` reports `CACHE`, `AUDIO` (active nodes & estimated PCM MB), `RT`, and `REPLAYS` alongside FPS and Web Vitals. See `documentation/performance/STEP-5.14.11-MEMORY-RESOURCE-MANAGEMENT.md`.

## Final Performance Acceptance & Project Status (Step 5.14.12)

- **Readiness Classification**: `READY WITH DOCUMENTED CONDITIONS` (see `documentation/performance/DEPLOYMENT-READINESS-CHECKLIST.md`).
- **Production Build**: `npm run build` succeeds (`dist/` = `9.9 MB`, initial entry JS `115.01 kB` / `32.89 kB` gzip, 0 missing runtime assets, 0 exposed client secrets).
- **Debug Modes (Dev Only)**: `?debug=performance` (FPS, frame-time percentiles, draw calls, quality state, cache, audio, Web Vitals), `?debug=full`, `?debug=cube|static|walk|monitor|comic|hero`, and `?quality=auto|low|medium|high`.
- **Pre-Release Conditions**: Verify third-party licences (`bentonsans-extracomp-black.otf`, `Tungsten-Semibold.otf`, `marvel-theme.mp3`), configure `api/contact.js` environment variables (`.env.example`), add `public/assets/resume/Kalpesh-Mevada-Resume.pdf`, and complete live browser/Lighthouse/mobile device sign-off prior to Step 5.15 deployment.
