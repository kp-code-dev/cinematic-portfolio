import './styles/tokens.css';
import './styles/main.css';
import { Navbar } from './components/Navbar.js';
import { initAboutSection } from './components/AboutSection.js';
import { initSkillsSection } from './components/SkillsSection.js';
import { initProjectsSection } from './components/ProjectsSection.js';
import { initExperienceSection } from './components/ExperienceSection.js';
import { initEducationSection } from './components/EducationSection.js';
import { initGitHubSection } from './components/GitHubSection.js';
import { initContactSection } from './components/ContactSection.js';
import { initFooterSection } from './components/FooterSection.js';
import { ScrollController } from './animations/ScrollController.js';
import { assetManager } from './utils/AssetManager.js';
import { QualityEngine } from './utils/QualityEngine.js';
import { animationConfig } from './config/animation.js';

const APP_STATE = {
  LOADING: 'LOADING',
  CINEMATIC_INTRO: 'CINEMATIC_INTRO',
  HERO_TRANSITION: 'HERO_TRANSITION',
  PORTFOLIO_ACTIVE: 'PORTFOLIO_ACTIVE',
  REPLAYING: 'REPLAYING',
  STATIC_FALLBACK: 'STATIC_FALLBACK',
};

let appState = APP_STATE.LOADING;

const app = document.getElementById('app');

if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

function normalizeHomeHash() {
  const target = `${window.location.pathname}${window.location.search}#home`;
  if (window.location.hash !== '#home') {
    history.replaceState(null, '', target);
  }
}

function setScrollLocked(locked) {
  document.documentElement.classList.toggle('intro-locked', locked);
  document.body.classList.toggle('intro-locked', locked);
}

// Reset scroll & hash to #home on every full page load/refresh
window.scrollTo({ top: 0, behavior: 'auto' });
normalizeHomeHash();
setScrollLocked(true);

const loadingEl = document.createElement('div');
loadingEl.className = 'loading-overlay';
loadingEl.setAttribute('role', 'status');
loadingEl.setAttribute('aria-live', 'polite');
loadingEl.innerHTML = `
  <div class="loading-box">
    <div class="loading-brand-row" aria-hidden="true">
      <svg class="loading-kalpesh-svg" viewBox="0 0 360 112">
        <defs>
          <linearGradient id="loadSteelGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#B9BDBB" />
            <stop offset="50%" stop-color="#929C9B" />
            <stop offset="100%" stop-color="#687576" />
          </linearGradient>
          <mask id="loadKalpeshMask">
            <rect width="360" height="112" fill="#ffffff" />
            <text x="180" y="93" text-anchor="middle" fill="#000000" font-family="BentonSansExtraComp, TungstenSemibold, sans-serif" font-weight="900" font-size="102" letter-spacing="4">KALPESH</text>
          </mask>
        </defs>
        <rect width="360" height="112" fill="url(#loadSteelGrad)" mask="url(#loadKalpeshMask)" />
      </svg>
      <span class="loading-portfolio-sub">PORTFOLIO</span>
    </div>
    <div id="loadingText" class="loading-status-text">Initializing experience...</div>
    <div class="loading-track"><div id="loadingFill" class="loading-fill"></div></div>
    <div id="loadingPct" class="loading-pct">0%</div>
    <div class="loading-tagline">CODE. CREATE. EVOLVE.</div>
    <button type="button" id="loadingSkipBtn" class="cinematic-btn loading-skip-btn">Skip Intro</button>
  </div>
`;
document.body.appendChild(loadingEl);
const loadingTextEl = document.getElementById('loadingText');
const loadingFillEl = document.getElementById('loadingFill');
const loadingPctEl = document.getElementById('loadingPct');
const loadingSkipBtn = document.getElementById('loadingSkipBtn');

const topBar = document.createElement('div');
topBar.className = 'letterbox-bar letterbox-top hidden-top';
const bottomBar = document.createElement('div');
bottomBar.className = 'letterbox-bar letterbox-bottom hidden-bottom';
document.body.appendChild(topBar);
document.body.appendChild(bottomBar);

const controlsBar = document.createElement('div');
controlsBar.className = 'controls-bar';

const params = new URLSearchParams(window.location.search);
const qualityParam = params.get('quality');
const urlQualityOverride = ['auto', 'low', 'medium', 'high'].includes(qualityParam)
  ? qualityParam
  : undefined;

const debugParam = import.meta.env.DEV ? params.get('debug') : null;
const validModes = ['cube', 'static', 'walk', 'monitor', 'comic', 'hero'];
const isFullDebug = import.meta.env.DEV && debugParam === 'full';
const isPerfDebug = import.meta.env.DEV && debugParam === 'performance';
const mode = validModes.includes(debugParam) ? debugParam : 'cinematic';

const qualityBtn = document.createElement('button');
qualityBtn.className = 'cinematic-btn';
qualityBtn.type = 'button';

const soundBtn = document.createElement('button');
soundBtn.className = 'cinematic-btn';
soundBtn.type = 'button';
soundBtn.textContent = 'Sound: On';

const skipBtn = document.createElement('button');
skipBtn.className = 'cinematic-btn is-hidden';
skipBtn.type = 'button';
skipBtn.textContent = 'Skip Intro';

controlsBar.appendChild(soundBtn);
controlsBar.appendChild(qualityBtn);
controlsBar.appendChild(skipBtn);
document.body.appendChild(controlsBar);

const heroKicker = document.createElement('p');
heroKicker.className = 'hero-kicker';
heroKicker.textContent = "HELLO, I'M KALPESH";
document.getElementById('home')?.appendChild(heroKicker);

const heroContent = document.createElement('div');
heroContent.className = 'hero-content';
heroContent.innerHTML = `
  <p class="hero-description">Building web applications and AI-powered experiences.</p>
  <div class="hero-actions">
    <button class="hero-btn-primary" type="button" id="viewProjectsBtn">VIEW PROJECTS</button>
    <button class="hero-btn-secondary" type="button" id="contactMeBtn">CONTACT ME</button>
  </div>
`;
document.getElementById('home')?.appendChild(heroContent);

const scrollExploreLink = document.createElement('a');
scrollExploreLink.href = '#about';
scrollExploreLink.className = 'scroll-explore-link';
scrollExploreLink.textContent = 'SCROLL TO EXPLORE';
document.getElementById('home')?.appendChild(scrollExploreLink);

initAboutSection();
initSkillsSection();
initProjectsSection();
initExperienceSection();
initEducationSection();
initGitHubSection();
initContactSection();
const scrollController = new ScrollController({ quality: 'medium' });

const updateQualityBtnLabel = (engine) => {
  qualityBtn.textContent =
    engine.mode === 'auto'
      ? `Quality: Auto (${engine.activeProfile})`
      : `Quality: ${engine.mode}`;
};

const qualityEngine = new QualityEngine({
  initialMode: urlQualityOverride,
  onQualityChange: (profileId) => {
    scene?.setQuality(profileId);
    scrollController.setQuality(profileId);
    updateQualityBtnLabel(qualityEngine);
  },
});

scrollController.setQuality(qualityEngine.activeProfile);
updateQualityBtnLabel(qualityEngine);

  initFooterSection({
    onReplay: () => {
      document.body.classList.remove('modal-open');
      window.scrollTo({ top: 0, behavior: 'auto' });
      normalizeHomeHash();
      appState = APP_STATE.REPLAYING;
      setScrollLocked(true);
      controlsBar.classList.remove('is-hidden');
      scrollController.suspendAndReset();
      perfMonitor?.reset();
      qualityEngine.resetSampling();
      navbar.hide();
      scene?.replay();
    },
  });

document.getElementById('viewProjectsBtn')?.addEventListener('click', () => {
  navbar.lockScrollSpyTo('projects');
  document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('contactMeBtn')?.addEventListener('click', () => {
  navbar.lockScrollSpyTo('contact');
  document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
});

scrollExploreLink.addEventListener('click', () => {
  navbar.lockScrollSpyTo('about');
});

function activateFinalHero(nextState = APP_STATE.PORTFOLIO_ACTIVE) {
  appState = nextState;
  window.scrollTo({ top: 0, behavior: 'auto' });
  normalizeHomeHash();
  setScrollLocked(false);
  controlsBar.classList.add('is-hidden');
  topBar.classList.add('hidden-top');
  bottomBar.classList.add('hidden-bottom');
  skipBtn.classList.add('is-hidden');
  navbar.reveal();
  navbar.setActive('home');
  scrollController.activate();
}

let fallbackShown = false;
function showError(err) {
  if (fallbackShown) return;
  fallbackShown = true;
  console.error('[Main] WebGL / Scene initialization failed, showing accessible hero fallback:', err);
  qualityEngine.triggerFallback(err?.message || 'WebGL unavailable');
  loadingEl.classList.add('fade-out');
  setTimeout(() => loadingEl.remove(), 500);

  // Accessible static HTML/CSS final portfolio hero fallback
  const fallbackNav = document.createElement('div');
  fallbackNav.className = 'fallback-nav';
  fallbackNav.textContent = 'KALPESH';
  document.body.appendChild(fallbackNav);

  const fallbackHeading = document.createElement('h1');
  fallbackHeading.className = 'fallback-heading';
  fallbackHeading.innerHTML = 'FULL STACK<br/>DEVELOPER';
  document.body.appendChild(fallbackHeading);

  const fallbackChar = document.createElement('img');
  fallbackChar.className = 'fallback-character';
  fallbackChar.src = `${import.meta.env.BASE_URL}assets/walk/walk-poster.png`;
  fallbackChar.alt = 'Kalpesh Mevada';
  document.body.appendChild(fallbackChar);

  heroContent.style.opacity = '1';
  heroContent.style.transform = 'translateY(0)';
  heroContent.style.pointerEvents = 'auto';
  heroKicker.style.opacity = '1';
  heroKicker.style.transform = 'translateY(0)';
  scrollExploreLink.style.opacity = '1';
  scrollExploreLink.style.pointerEvents = 'auto';
  activateFinalHero(APP_STATE.STATIC_FALLBACK);
}

let scene = null;
let diagEl = null;
let perfMonitor = null;

const navbar = new Navbar({
  onSoundToggle: () => {
    if (!scene?.audioManager) return false;
    const muted = scene.audioManager.toggleMute();
    soundBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
    return muted;
  },
});

if (isFullDebug) {
  diagEl = document.createElement('pre');
  diagEl.className = 'debug-diagnostics';
  document.body.appendChild(diagEl);
}

(async () => {
  try {
    if (isPerfDebug) {
      const { PerformanceMonitor } = await import('./utils/PerformanceMonitor.js');
      perfMonitor = new PerformanceMonitor();
    }
    const { TitleScene } = await import('./scenes/TitleScene.js');
    scene = new TitleScene(app, {
      quality: qualityEngine.activeProfile,
      mode,
      onProgress: (loaded, total) => {
        const pct = Math.round((loaded / Math.max(1, total)) * 100);
        let msg = 'Initializing experience...';
        if (pct >= 95) msg = 'System ready.';
        else if (pct >= 70) msg = 'Preparing cinematic assets...';
        else if (pct >= 35) msg = 'Loading comic artwork...';
        else if (pct >= 10) msg = 'Preparing core resources...';

        if (loadingTextEl) loadingTextEl.textContent = msg;
        if (loadingFillEl) loadingFillEl.style.width = `${pct}%`;
        if (loadingPctEl) loadingPctEl.textContent = `${pct}%`;
      },
      onReady: () => {
        if (appState === APP_STATE.LOADING) {
          appState = APP_STATE.CINEMATIC_INTRO;
        }
        loadingEl.classList.add('fade-out');
        setTimeout(() => loadingEl.remove(), 500);

        const validation = scene.validateFlight();
        if (!validation.valid) {
          console.warn('[Main] Camera corridor clearance warning:', validation);
        } else {
          console.info('[Main] Corridor flight validated:', validation);
        }

        if (isFullDebug && diagEl) {
          const updateDiag = () => {
            if (!scene || scene.isDisposed) return;
            const d = scene.getDiagnostics();
            diagEl.textContent =
              `STAGE:    ${d.stage}\n` +
              `TIME:     ${d.stageElapsed}s / ${d.stageDuration}s (master ${d.masterElapsed}s)\n` +
              `FPS:      ${d.fps}\n` +
              `AUDIO:    ${d.audioStatus}\n` +
              `VIDEO:    ${d.videoStatus}\n` +
              `ASSETS:   ${d.assetsLoaded}/${d.assetsTotal}`;
            requestAnimationFrame(updateDiag);
          };
          requestAnimationFrame(updateDiag);
        }
      },
      onStateChange: ({ letterbox, showSkip }) => {
        if (appState === APP_STATE.PORTFOLIO_ACTIVE || appState === APP_STATE.STATIC_FALLBACK) {
          topBar.classList.add('hidden-top');
          bottomBar.classList.add('hidden-bottom');
          skipBtn.classList.add('is-hidden');
          return;
        }
        topBar.classList.toggle('hidden-top', !letterbox);
        bottomBar.classList.toggle('hidden-bottom', !letterbox);
        skipBtn.classList.toggle('is-hidden', !showSkip);
      },
      onHeroProgress: (alpha) => {
        heroContent.style.opacity = String(alpha);
        heroContent.style.transform = `translateY(${((1 - alpha) * 14).toFixed(1)}px)`;
        heroContent.style.pointerEvents = alpha > 0.8 ? 'auto' : 'none';
        scrollExploreLink.style.opacity = String(alpha);
        scrollExploreLink.style.pointerEvents = alpha > 0.8 ? 'auto' : 'none';
      },
      onKickerProgress: (alpha) => {
        heroKicker.style.opacity = String(alpha);
        heroKicker.style.transform = `translateY(${((1 - alpha) * 10).toFixed(1)}px)`;
      },
      onNavReveal: (visible) => {
        if (visible) {
          if (appState === APP_STATE.CINEMATIC_INTRO || appState === APP_STATE.REPLAYING) {
            appState = APP_STATE.HERO_TRANSITION;
          }
          navbar.reveal();
          soundBtn.classList.add('is-hidden');
        } else {
          navbar.hide();
          scrollController.suspendAndReset();
          soundBtn.classList.remove('is-hidden');
        }
      },
      onPortfolioReady: () => {
        activateFinalHero(APP_STATE.PORTFOLIO_ACTIVE);
      },
      onQualitySample: (nowMs, isActiveRendering, phase) => {
        qualityEngine.recordFrame(nowMs, { isActiveRendering, phase });
      },
      onContextLost: (err) => showError(err),
      onFrameSample: perfMonitor
        ? (nowMs, renderer) => {
            const d = scene.getDiagnostics();
            const qd = qualityEngine.getDiagnostics(nowMs);
            const info = renderer.info;
            const gl = renderer.getContext();
            perfMonitor.recordFrame(nowMs, {
              calls: info.render.calls,
              triangles: info.render.triangles,
              geometries: info.memory.geometries,
              textures: info.memory.textures,
              programs: info.programs?.length ?? 'N/A',
              canvasSize: `${renderer.domElement.width}x${renderer.domElement.height}`,
              dpr: renderer.getPixelRatio(),
              quality: `${qd.mode}->${qd.activeProfile}`,
              qualityState: qd.state,
              qualityReason: qd.reason,
              qualityTransitions: qd.transitionCount,
              phase: d.stage,
              scrollActive: scrollController.isActive,
              videoStatus: d.videoStatus,
              assetStats: assetManager.getStats(),
              audioStats: scene.audioManager?.getStats(),
              renderTargets: scene.monitorTransition?.renderTarget ? 1 : 0,
              replayCount: scene.replayCount ?? 0,
              webglStatus: gl.isContextLost() ? 'LOST' : 'active',
            });
          }
        : null,
    });

    await scene.init();
  } catch (err) {
    showError(err);
  }
})();

skipBtn.addEventListener('click', () => scene?.skipIntro());
loadingSkipBtn?.addEventListener('click', () => {
  assetManager.cancelOptional();
  if (scene) {
    scene.skipIntro();
  } else {
    showError(new Error('Intro skipped during initialization'));
  }
});

qualityBtn.addEventListener('click', () => {
  const order = ['auto', 'high', 'medium', 'low'];
  const next = order[(order.indexOf(qualityEngine.mode) + 1) % order.length];
  qualityEngine.setMode(next);
  scrollController.setQuality(qualityEngine.activeProfile);
  scene?.setQuality(qualityEngine.activeProfile);
  updateQualityBtnLabel(qualityEngine);
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    qualityEngine.resetSampling();
  }
});

window.addEventListener('pageshow', (e) => {
  if (e.persisted) {
    qualityEngine.resetSampling();
  }
});

soundBtn.addEventListener('click', () => {
  if (!scene?.audioManager) return;
  const muted = scene.audioManager.toggleMute();
  soundBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
  navbar.setMuted(muted);
});

const unlockAudioOnce = () => {
  scene?.audioManager?.unlock();
};
window.addEventListener('pointerdown', unlockAudioOnce, { once: true });
window.addEventListener('keydown', unlockAudioOnce, { once: true });

let resizeRaf = null;
const scheduleResize = () => {
  if (resizeRaf !== null) return;
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = null;
    scene?.resize();
  });
};

if ('ResizeObserver' in window && app) {
  const ro = new ResizeObserver(scheduleResize);
  ro.observe(app);
} else {
  window.addEventListener('resize', scheduleResize);
}

window.addEventListener('pointermove', (e) => {
  const x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  const y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
  scene?.setPointerNDC(x, y);
});

window.addEventListener('keydown', (e) => {
  if (!scene) return;
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const inIntro =
    appState === APP_STATE.LOADING ||
    appState === APP_STATE.CINEMATIC_INTRO ||
    appState === APP_STATE.HERO_TRANSITION ||
    appState === APP_STATE.REPLAYING;

  if (
    inIntro &&
    animationConfig.accessibility.skipIntro &&
    (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')
  ) {
    scene.skipIntro();
  }
});
