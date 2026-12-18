import { contactConfig } from '../config/contact.js';
import {
  checkResumeAvailability,
  openResumePreview,
  downloadResume,
  closeResumePreview,
} from '../utils/resumeService.js';

const EXPLORE_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'Origin Story' },
  { id: 'skills', label: 'Superpowers' },
  { id: 'projects', label: 'The Multiverse' },
  { id: 'experience', label: 'Missions' },
  { id: 'education', label: 'Education' },
  { id: 'github', label: 'Command Centre' },
  { id: 'contact', label: 'Assemble' },
];

export function initFooterSection({ onReplay } = {}) {
  const footer = document.getElementById('footer');
  if (!footer) return;

  footer.removeAttribute('hidden');
  footer.className = 'site-footer';
  footer.setAttribute('aria-label', 'End Credits Footer');

  const exploreHtml = EXPLORE_LINKS.filter((item) => {
    const el = document.getElementById(item.id);
    return el && !el.hasAttribute('hidden');
  })
    .map((item) => `<a href="#${item.id}" class="footer-link">${item.label}</a>`)
    .join('');

  const socialsHtml = contactConfig.socials
    .map(
      (s) =>
        `<a href="${s.url}" target="_blank" rel="noopener noreferrer" class="footer-link">${s.name} <span class="footer-handle">${s.handle}</span></a>`
    )
    .join('');

  const currentYear = new Date().getFullYear();

  footer.innerHTML = `
    <div class="footer-inner">
      <div class="footer-brand-block reveal-item">
        <!-- Static negative-space KALPESH brushed-silver SVG plate (no extra WebGL renderer) -->
        <svg class="footer-kalpesh-svg" viewBox="0 0 360 112" role="img" aria-label="KALPESH">
          <defs>
            <linearGradient id="footerSteelGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#B9BDBB" />
              <stop offset="25%" stop-color="#A6AEAC" />
              <stop offset="50%" stop-color="#929C9B" />
              <stop offset="75%" stop-color="#7E8989" />
              <stop offset="100%" stop-color="#687576" />
            </linearGradient>
            <mask id="kalpeshCutoutMask">
              <rect width="360" height="112" fill="#ffffff" />
              <text
                x="180"
                y="93"
                text-anchor="middle"
                fill="#000000"
                font-family="BentonSansExtraComp, TungstenSemibold, sans-serif"
                font-weight="900"
                font-size="102"
                letter-spacing="4"
              >KALPESH</text>
            </mask>
          </defs>
          <rect width="360" height="112" fill="url(#footerSteelGrad)" mask="url(#kalpeshCutoutMask)" />
        </svg>
        <div class="footer-role-subtitle">FULL STACK DEVELOPER</div>
      </div>

      <div class="footer-closing-block reveal-item">
        <h2 class="footer-closing-heading">THE END... OR IS IT?</h2>
        <p class="footer-closing-tagline">Every ending is the beginning of a new creation.</p>
        <p class="footer-brand-tagline">CODE. CREATE. EVOLVE.</p>
      </div>

      <div class="footer-divider" aria-hidden="true"></div>

      <div class="footer-columns reveal-item">
        <div class="footer-col">
          <h3 class="footer-col-title">EXPLORE</h3>
          <nav class="footer-nav-list" aria-label="Footer navigation">
            ${exploreHtml}
          </nav>
        </div>

        <div class="footer-col">
          <h3 class="footer-col-title">CONNECT</h3>
          <div class="footer-nav-list">
            ${socialsHtml}
          </div>
        </div>

        <div class="footer-col">
          <h3 class="footer-col-title">RESUME</h3>
          <div id="footerResumeActions" class="footer-resume-actions">
            <span class="footer-resume-status">Checking availability...</span>
          </div>
        </div>
      </div>

      <div class="footer-cinematic-actions reveal-item">
        <button type="button" id="footerReplayBtn" class="footer-replay-btn">
          REPLAY CINEMATIC INTRO
        </button>
        <button type="button" id="footerBackToTopBtn" class="footer-top-btn">
          BACK TO TOP
        </button>
      </div>

      <div class="footer-credits-block reveal-item">
        <div class="footer-credit-main">DESIGNED &amp; DEVELOPED BY KALPESH MEVADA</div>
        <div class="footer-copyright">© ${currentYear} Kalpesh Mevada. All rights reserved.</div>
        <div class="footer-disclaimer">
          An independent cinematic developer portfolio. Not affiliated with Marvel Studios or The Walt Disney Company.
          Third-party fonts and audio assets are subject to their respective licenses before public commercial deployment.
        </div>
      </div>
    </div>
  `;

  const resumeBox = footer.querySelector('#footerResumeActions');
  checkResumeAvailability().then((status) => {
    if (status.available) {
      resumeBox.innerHTML = `
        <button type="button" id="footerViewResumeBtn" class="footer-resume-btn">View Resume</button>
        <button type="button" id="footerDownloadResumeBtn" class="footer-resume-btn is-secondary">Download Resume</button>
      `;
      resumeBox
        .querySelector('#footerViewResumeBtn')
        ?.addEventListener('click', (e) => openResumePreview(e.currentTarget));
      resumeBox
        .querySelector('#footerDownloadResumeBtn')
        ?.addEventListener('click', downloadResume);
    } else {
      resumeBox.innerHTML = `
        <span class="footer-resume-unavailable">
          Resume PDF not yet uploaded (<code>Kalpesh-Mevada-Resume.pdf</code>).
        </span>
      `;
    }
  });

  footer.querySelector('#footerReplayBtn')?.addEventListener('click', () => {
    closeResumePreview();
    document.querySelectorAll('.project-modal-backdrop.is-open').forEach((m) => {
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
    });
    document.body.classList.remove('modal-open');
    window.scrollTo({ top: 0, behavior: 'instant' });
    onReplay?.();
  });

  footer.querySelector('#footerBackToTopBtn')?.addEventListener('click', () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('home')?.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
    });
  });
}
