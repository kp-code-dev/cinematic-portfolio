# Deployment Readiness Checklist (Pre-Step 5.15)

## Overall Classification: `READY WITH DOCUMENTED CONDITIONS`

### Local Technical Readiness
- [x] Production build succeeds cleanly (`npm run build` -> `1.17s`, `dist/` = `9.9 MB`, zero errors).
- [x] Code splitting active (`index` `115.01 kB`, `TitleScene` `67.09 kB`, `three-vendor` `566.14 kB`, `opentype-vendor` `239.48 kB`).
- [x] All required runtime assets present in `dist/` (`0` missing).
- [x] Zero private credentials or API keys in `dist/` client bundles.
- [x] `.env` excluded in `.gitignore`; only `.env.example` present.

### Required Conditions Before Public Release (Step 5.15)
- [ ] **Asset Licensing**: Obtain commercial/public web licences or replace `bentonsans-extracomp-black.otf`, `Tungsten-Semibold.otf`, and `marvel-theme.mp3`.
- [ ] **Contact Service Env Vars**: Configure `CONTACT_RECIPIENT_EMAIL`, `CONTACT_SENDER_EMAIL`, `EMAIL_PROVIDER_API_KEY`, and `CONTACT_ALLOWED_ORIGIN` in hosting environment.
- [ ] **Resume PDF**: Place valid `public/assets/resume/Kalpesh-Mevada-Resume.pdf` if resume preview/download should be active.
- [ ] **Domain Metadata & Headers**: Finalize `canonical`, `og:url`, absolute `og:image`, `sitemap.xml`, Brotli/Gzip compression, immutable asset caching, and byte-range video headers.
- [ ] **Live Browser & Device Sign-Off**: Run Lighthouse (Desktop & Mobile), Chrome 150 / Safari 17.6 visual checks, and Samsung Galaxy A07 5G physical testing.
