import { checkResumeAvailability, openResumePreview } from '../utils/resumeService.js';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'github', label: 'GitHub' },
  { id: 'contact', label: 'Contact' },
];

export class Navbar {
  /**
   * @param {{ onSoundToggle?: () => boolean }} options
   */
  constructor(options = {}) {
    this.onSoundToggle = options.onSoundToggle || (() => false);
    this.isVisible = false;
    this.isMobileOpen = false;
    this.activeId = 'home';

    this.header = null;
    this.desktopLinks = new Map();
    this.mobileLinks = new Map();
    this.soundBtn = null;
    this.mobileToggleBtn = null;
    this.mobileDrawer = null;
    this._scrollSpyRaf = null;
    this._scrollTargetId = null;
    this._scrollLockUntil = 0;

    this._build();
    this._bindEvents();
  }

  _build() {
    this.header = document.createElement('header');
    this.header.className = 'site-header';
    this.header.setAttribute('aria-label', 'Primary Navigation');

    const inner = document.createElement('div');
    inner.className = 'site-header-inner';

    // Permanent lightweight SVG KALPESH metallic logo (matches 3D plate)
    const logoHitArea = document.createElement('a');
    logoHitArea.href = '#home';
    logoHitArea.className = 'nav-logo-slot';
    logoHitArea.setAttribute('aria-label', 'KALPESH — Back to Home');
    logoHitArea.innerHTML = `
      <svg class="nav-kalpesh-svg" viewBox="0 0 360 112" aria-hidden="true">
        <defs>
          <linearGradient id="navSteelGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#C8CCCA" />
            <stop offset="50%" stop-color="#929C9B" />
            <stop offset="100%" stop-color="#687576" />
          </linearGradient>
          <mask id="navKalpeshMask">
            <rect width="360" height="112" fill="#ffffff" />
            <text x="180" y="93" text-anchor="middle" fill="#000000" font-family="BentonSansExtraComp, TungstenSemibold, sans-serif" font-weight="900" font-size="102" letter-spacing="4">KALPESH</text>
          </mask>
        </defs>
        <rect width="360" height="112" fill="url(#navSteelGrad)" mask="url(#navKalpeshMask)" />
      </svg>
    `;

    const nav = document.createElement('nav');
    nav.className = 'desktop-nav';
    nav.setAttribute('aria-label', 'Main sections');

    for (const item of NAV_ITEMS) {
      const link = document.createElement('a');
      link.className = 'nav-link';
      link.textContent = item.label;
      link.dataset.section = item.id;
      this._configureLinkState(link, item.id);
      this.desktopLinks.set(item.id, link);
      nav.appendChild(link);
    }

    const actions = document.createElement('div');
    actions.className = 'nav-actions';

    this.soundBtn = document.createElement('button');
    this.soundBtn.type = 'button';
    this.soundBtn.className = 'nav-utility-btn';
    this.soundBtn.textContent = 'Sound: On';
    this.soundBtn.setAttribute('aria-label', 'Toggle audio');

    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'nav-resume-btn';
    resumeBtn.textContent = 'Resume';
    this.resumeBtn = resumeBtn;

    checkResumeAvailability().then((status) => {
      if (!status.available) {
        resumeBtn.setAttribute('aria-disabled', 'true');
        resumeBtn.title = 'Resume PDF not yet uploaded';
      } else {
        resumeBtn.removeAttribute('aria-disabled');
        resumeBtn.title = 'Preview Resume';
      }
    });

    resumeBtn.addEventListener('click', () => {
      openResumePreview(resumeBtn);
    });

    this.mobileToggleBtn = document.createElement('button');
    this.mobileToggleBtn.type = 'button';
    this.mobileToggleBtn.className = 'mobile-menu-toggle';
    this.mobileToggleBtn.setAttribute('aria-expanded', 'false');
    this.mobileToggleBtn.setAttribute('aria-controls', 'mobile-nav-drawer');
    this.mobileToggleBtn.textContent = 'Menu';

    actions.appendChild(this.soundBtn);
    actions.appendChild(resumeBtn);
    actions.appendChild(this.mobileToggleBtn);

    inner.appendChild(logoHitArea);
    inner.appendChild(nav);
    inner.appendChild(actions);
    this.header.appendChild(inner);

    // Mobile drawer
    this.mobileDrawer = document.createElement('div');
    this.mobileDrawer.id = 'mobile-nav-drawer';
    this.mobileDrawer.className = 'mobile-nav-drawer';
    this.mobileDrawer.setAttribute('aria-hidden', 'true');

    const mobileList = document.createElement('nav');
    mobileList.className = 'mobile-nav-list';
    mobileList.setAttribute('aria-label', 'Mobile sections');

    for (const item of NAV_ITEMS) {
      const mLink = document.createElement('a');
      mLink.className = 'mobile-nav-link';
      mLink.textContent = item.label;
      mLink.dataset.section = item.id;
      this._configureLinkState(mLink, item.id);
      this.mobileLinks.set(item.id, mLink);
      mobileList.appendChild(mLink);
    }

    this.mobileDrawer.appendChild(mobileList);
    document.body.appendChild(this.header);
    document.body.appendChild(this.mobileDrawer);

    this.setActive('home');
  }

  _configureLinkState(link, sectionId) {
    const target = document.getElementById(sectionId);
    const existsAndVisible = target && !target.hasAttribute('hidden');
    if (existsAndVisible) {
      link.href = `#${sectionId}`;
      link.removeAttribute('aria-disabled');
      link.classList.remove('is-disabled');
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      link.classList.add('is-disabled');
    }
  }

  refreshAvailableSections() {
    for (const [id, link] of this.desktopLinks) {
      this._configureLinkState(link, id);
    }
    for (const [id, link] of this.mobileLinks) {
      this._configureLinkState(link, id);
    }
  }

  setActive(sectionId) {
    this.activeId = sectionId;
    for (const [id, link] of this.desktopLinks) {
      const active = id === sectionId;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    for (const [id, link] of this.mobileLinks) {
      const active = id === sectionId;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  lockScrollSpyTo(sectionId, durationMs = 950) {
    this._scrollTargetId = sectionId;
    this._scrollLockUntil = performance.now() + durationMs;
    this.setActive(sectionId);
  }

  syncActiveSection() {
    this._updateActiveSection();
  }

  _updateActiveSection() {
    if (!this.isVisible) return;

    const now = performance.now();
    if (this._scrollTargetId && now < this._scrollLockUntil) {
      const targetEl = document.getElementById(this._scrollTargetId);
      const headerH = this.header?.getBoundingClientRect().height || 76;
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        if (Math.abs(rect.top - headerH) > 24) {
          this.setActive(this._scrollTargetId);
          return;
        }
      }
    }
    this._scrollTargetId = null;

    const headerH = this.header?.getBoundingClientRect().height || 76;
    const refY = headerH + Math.min(140, window.innerHeight * 0.25);

    const docEl = document.documentElement;
    const atBottom = window.scrollY + window.innerHeight >= docEl.scrollHeight - 4;
    if (atBottom) {
      for (let i = NAV_ITEMS.length - 1; i >= 0; i--) {
        const el = document.getElementById(NAV_ITEMS[i].id);
        if (el && !el.hasAttribute('hidden')) {
          this.setActive(NAV_ITEMS[i].id);
          return;
        }
      }
    }

    let currentId = 'home';
    for (const item of NAV_ITEMS) {
      const el = document.getElementById(item.id);
      if (!el || el.hasAttribute('hidden')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.top <= refY) {
        currentId = item.id;
      }
    }
    this.setActive(currentId);
  }

  _scheduleScrollSpy() {
    if (this._scrollSpyRaf !== null) return;
    this._scrollSpyRaf = requestAnimationFrame(() => {
      this._scrollSpyRaf = null;
      this._updateActiveSection();
    });
  }

  _bindEvents() {
    this.soundBtn.addEventListener('click', () => {
      const muted = this.onSoundToggle();
      this.setMuted(muted);
    });

    this.mobileToggleBtn.addEventListener('click', () => {
      this.setMobileOpen(!this.isMobileOpen);
    });

    const handleNavLinkClick = (e) => {
      const link = e.target.closest('a[data-section], .nav-logo-slot');
      if (!link || link.classList.contains('is-disabled')) return;
      const targetId = link.dataset.section || 'home';
      this.lockScrollSpyTo(targetId);
      if (targetId === 'home') {
        e.preventDefault();
        history.pushState(null, '', `${window.location.pathname}${window.location.search}#home`);
        window.scrollTo({ top: 0 });
      }
    };
    this.header.addEventListener('click', handleNavLinkClick);

    this.mobileDrawer.addEventListener('click', (e) => {
      const link = e.target.closest('.mobile-nav-link');
      if (link && !link.classList.contains('is-disabled')) {
        const targetId = link.dataset.section || 'home';
        this.lockScrollSpyTo(targetId);
        this.setMobileOpen(false);
        if (targetId === 'home') {
          e.preventDefault();
          history.pushState(null, '', `${window.location.pathname}${window.location.search}#home`);
          window.scrollTo({ top: 0 });
        }
      }
    });

    const cancelSpyLock = () => {
      this._scrollTargetId = null;
      this._scrollLockUntil = 0;
    };
    window.addEventListener('wheel', cancelSpyLock, { passive: true });
    window.addEventListener('touchstart', cancelSpyLock, { passive: true });

    window.addEventListener(
      'scroll',
      () => {
        this.header.classList.toggle('is-sticky', window.scrollY > 24);
        this._scheduleScrollSpy();
      },
      { passive: true }
    );
    window.addEventListener('resize', () => this._scheduleScrollSpy(), { passive: true });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isMobileOpen) {
        this.setMobileOpen(false);
        this.mobileToggleBtn.focus();
      }
    });
  }

  setMuted(muted) {
    this.soundBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
  }

  setMobileOpen(open) {
    this.isMobileOpen = open;
    this.mobileDrawer.classList.toggle('is-open', open);
    this.mobileDrawer.setAttribute('aria-hidden', String(!open));
    this.mobileToggleBtn.setAttribute('aria-expanded', String(open));
    this.mobileToggleBtn.textContent = open ? 'Close' : 'Menu';
    document.body.classList.toggle('mobile-menu-open', open);

    if (open) {
      const firstEnabled = this.mobileDrawer.querySelector('.mobile-nav-link:not(.is-disabled)');
      firstEnabled?.focus();
    }
  }

  reveal() {
    if (this.isVisible) return;
    this.isVisible = true;
    this.refreshAvailableSections();
    this.header.classList.add('is-visible');
    this.syncActiveSection();
  }

  hide() {
    this.isVisible = false;
    this.setMobileOpen(false);
    this.header.classList.remove('is-visible');
    this.header.classList.remove('is-sticky');
  }

  dispose() {
    if (this._scrollSpyRaf !== null) cancelAnimationFrame(this._scrollSpyRaf);
    this.header?.remove();
    this.mobileDrawer?.remove();
  }
}
