/**
 * Centralized Global Cinematic Scroll Animation Controller (Step 5.13.11).
 * Coordinates:
 * - Single shared IntersectionObserver for all sections & [data-anim] presets
 * - Top scroll progress indicator (transform: scaleX)
 * - Lightweight transform-based parallax (disabled in low quality & reduced-motion)
 * - Hero scroll darkening transition
 * - Quality tiers (high | medium | low) and replay lifecycle
 */
export class ScrollController {
  constructor(options = {}) {
    this.quality = options.quality || 'high';
    this.isActive = false;
    this.observer = null;
    this.progressBar = null;
    this.heroShade = null;
    this.heroApp = document.getElementById('app');

    this._rafPending = false;
    this._reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._sections = [];
    this._parallaxEls = [];

    this._onScroll = this._onScroll.bind(this);
    this._onFocusIn = this._onFocusIn.bind(this);
    this._onHashChange = this._onHashChange.bind(this);

    this._initUI();
    this.setQuality(this.quality);
    this._bindGlobalListeners();
  }

  _initUI() {
    this.progressBar = document.createElement('div');
    this.progressBar.className = 'scroll-progress-bar';
    this.progressBar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(this.progressBar);

    const home = document.getElementById('home');
    if (home) {
      this.heroShade = document.createElement('div');
      this.heroShade.className = 'hero-scroll-shade';
      this.heroShade.setAttribute('aria-hidden', 'true');
      home.appendChild(this.heroShade);
    }

    this._sections = Array.from(
      document.querySelectorAll('#about, #skills, #projects, #experience, #education, #github, #contact, #footer')
    );

    // Register lightweight parallax targets
    this._parallaxEls = [
      { el: document.querySelector('.about-portrait-col'), speed: 14 },
      { el: document.querySelector('.featured-visual'), speed: 12 },
    ].filter((item) => item.el);
  }

  setQuality(quality) {
    this.quality = quality;
    document.documentElement.dataset.quality = quality;
    if (quality === 'low' || this._reducedMotion) {
      this._clearParallax();
    }
  }

  _clearParallax() {
    if (this.heroApp) this.heroApp.style.transform = '';
    for (const item of this._parallaxEls) {
      item.el.style.transform = '';
    }
  }

  _bindGlobalListeners() {
    window.addEventListener('scroll', this._onScroll, { passive: true });
    window.addEventListener('focusin', this._onFocusIn);
    window.addEventListener('hashchange', this._onHashChange);
  }

  _onFocusIn(e) {
    const sec = e.target?.closest?.('section, footer');
    if (sec && !sec.classList.contains('is-revealed')) {
      sec.classList.add('is-revealed');
    }
  }

  _onHashChange() {
    const id = window.location.hash.replace('#', '');
    if (!id) return;
    const target = document.getElementById(id);
    if (target) {
      target.classList.add('is-revealed');
    }
  }

  activate() {
    if (this.isActive) return;
    this.isActive = true;
    this.progressBar?.classList.add('is-visible');

    if (this._reducedMotion) {
      this._sections.forEach((s) => s.classList.add('is-revealed'));
      this._updateScrollEffects();
      return;
    }

    if (!this.observer && 'IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(
        (entries) => {
          if (!this.isActive) return;
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed', 'in-viewport');
            } else {
              entry.target.classList.remove('in-viewport');
            }
          }
        },
        { threshold: 0.04 }
      );
    }

    if (this.observer) {
      for (const sec of this._sections) {
        this.observer.observe(sec);
        const rect = sec.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.96) {
          sec.classList.add('is-revealed', 'in-viewport');
        }
      }
    } else {
      for (const sec of this._sections) {
        sec.classList.add('is-revealed', 'in-viewport');
      }
    }

    this._onHashChange();
    this._updateScrollEffects();
  }

  suspendAndReset() {
    this.isActive = false;
    this.observer?.disconnect();
    this.progressBar?.classList.remove('is-visible');
    if (this.progressBar) {
      this.progressBar.style.transform = 'scaleX(0)';
    }
    if (this.heroShade) {
      this.heroShade.style.opacity = '0';
    }
    this._clearParallax();
    for (const sec of this._sections) {
      sec.classList.remove('is-revealed', 'in-viewport');
    }
  }

  _onScroll() {
    if (!this.isActive || this._rafPending) return;
    this._rafPending = true;
    requestAnimationFrame(() => {
      this._rafPending = false;
      this._updateScrollEffects();
    });
  }

  _updateScrollEffects() {
    const scrollY = window.scrollY;
    const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, scrollY / docH));

    if (this.progressBar) {
      this.progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    const vh = Math.max(1, window.innerHeight);
    const heroRatio = Math.max(0, Math.min(1, scrollY / vh));

    if (this.heroShade) {
      this.heroShade.style.opacity = String((heroRatio * 0.65).toFixed(3));
    }

    // Safety net: ensure fast scrolling never leaves visible sections at opacity: 0
    if (this.isActive) {
      for (const sec of this._sections) {
        if (!sec.classList.contains('is-revealed')) {
          const rect = sec.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.96) {
            sec.classList.add('is-revealed', 'in-viewport');
          }
        }
      }
    }

    // Subtle transform-based parallax on high/medium desktop only
    const allowParallax =
      !this._reducedMotion &&
      this.quality !== 'low' &&
      window.innerWidth > 900;

    if (!allowParallax) {
      this._clearParallax();
      return;
    }

    const mult = this.quality === 'medium' ? 0.5 : 1.0;

    if (this.heroApp && scrollY <= vh) {
      this.heroApp.style.transform = `translate3d(0, ${(heroRatio * 20 * mult).toFixed(1)}px, 0)`;
    }

    for (const item of this._parallaxEls) {
      const rect = item.el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > vh) continue;
      const centerNorm = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
      const offset = Math.max(-22, Math.min(22, centerNorm * item.speed * mult));
      item.el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    }
  }

  dispose() {
    this.observer?.disconnect();
    window.removeEventListener('scroll', this._onScroll);
    window.removeEventListener('focusin', this._onFocusIn);
    window.removeEventListener('hashchange', this._onHashChange);
    this.progressBar?.remove();
    this.heroShade?.remove();
  }
}
