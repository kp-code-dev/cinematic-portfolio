export const QUALITY_STATE = {
  INITIALIZING: 'INITIALIZING',
  WARMING_UP: 'WARMING_UP',
  MONITORING: 'MONITORING',
  STABLE: 'STABLE',
  DOWNGRADE_PENDING: 'DOWNGRADE_PENDING',
  UPGRADE_PENDING: 'UPGRADE_PENDING',
  APPLYING_QUALITY: 'APPLYING_QUALITY',
  COOLDOWN: 'COOLDOWN',
  MANUAL_OVERRIDE: 'MANUAL_OVERRIDE',
  FALLBACK: 'FALLBACK',
};

export const QUALITY_PROFILES = {
  low: {
    id: 'low',
    maxDpr: 0.75,
    portalWidth: 256,
    portalHeight: 144,
    shadows: false,
    parallax: false,
    videoQuality: 'low',
  },
  medium: {
    id: 'medium',
    maxDpr: 1.0,
    portalWidth: 512,
    portalHeight: 288,
    shadows: true,
    parallax: true,
    videoQuality: 'medium',
  },
  high: {
    id: 'high',
    maxDpr: 1.5,
    portalWidth: 1024,
    portalHeight: 576,
    shadows: true,
    parallax: true,
    videoQuality: 'high',
  },
};

const STORAGE_KEY = 'kp_quality_pref_v1';
const STORAGE_VERSION = 1;

/**
 * Centralized, privacy-preserving browser feature detection (Step 5.14.9).
 * Uses feature detection rather than user-agent sniffing.
 */
export function detectBrowserCapabilities() {
  const hasWindow = typeof window !== 'undefined';
  const hasDoc = typeof document !== 'undefined';
  const hasNav = typeof navigator !== 'undefined';

  let localStorageSupported = false;
  if (hasWindow) {
    try {
      const k = '__kp_cap_test__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      localStorageSupported = true;
    } catch {
      localStorageSupported = false;
    }
  }

  let webgl2 = false;
  let webgl1 = false;
  let maxTextureSize = 0;
  let maxRenderbufferSize = 0;
  const webglExtensions = {
    anisotropic: false,
    colorBufferFloat: false,
    textureFloatLinear: false,
  };

  if (hasDoc) {
    try {
      const canvas = document.createElement('canvas');
      const gl2 = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
      if (gl2) {
        webgl2 = true;
        maxTextureSize = gl2.getParameter(gl2.MAX_TEXTURE_SIZE) || 0;
        maxRenderbufferSize = gl2.getParameter(gl2.MAX_RENDERBUFFER_SIZE) || 0;
        webglExtensions.anisotropic = Boolean(
          gl2.getExtension('EXT_texture_filter_anisotropic') ||
            gl2.getExtension('WEBKIT_EXT_texture_filter_anisotropic')
        );
        webglExtensions.colorBufferFloat = Boolean(gl2.getExtension('EXT_color_buffer_float'));
        webglExtensions.textureFloatLinear = Boolean(gl2.getExtension('OES_texture_float_linear'));
      }
      const gl1 = gl2 || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      webgl1 = Boolean(gl1);
    } catch {
      webgl2 = false;
      webgl1 = false;
    }
  }

  let mp4H264 = '';
  let webmVp9 = '';
  let requestVideoFrameCallback = false;
  if (hasDoc) {
    try {
      const v = document.createElement('video');
      if (typeof v.canPlayType === 'function') {
        mp4H264 = v.canPlayType('video/mp4; codecs="avc1.42E01E"');
        webmVp9 = v.canPlayType('video/webm; codecs="vp9"');
      }
      requestVideoFrameCallback = typeof v.requestVideoFrameCallback === 'function';
    } catch {
      // Ignore
    }
  }

  let mp3 = '';
  let aac = '';
  if (hasDoc) {
    try {
      const a = document.createElement('audio');
      if (typeof a.canPlayType === 'function') {
        mp3 = a.canPlayType('audio/mpeg');
        aac = a.canPlayType('audio/mp4; codecs="mp4a.40.2"');
      }
    } catch {
      // Ignore
    }
  }

  const cssSupports = (prop, val) => {
    try {
      return typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
        ? CSS.supports(prop, val)
        : false;
    } catch {
      return false;
    }
  };

  return {
    webgl: {
      webgl2,
      webgl1,
      maxTextureSize,
      maxRenderbufferSize,
      extensions: webglExtensions,
    },
    video: {
      mp4H264: mp4H264 || 'no',
      webmVp9: webmVp9 || 'no',
      requestVideoFrameCallback,
    },
    audio: {
      mp3: mp3 || 'no',
      aac: aac || 'no',
      webAudio: hasWindow && Boolean(window.AudioContext || window.webkitAudioContext),
    },
    images: {
      webp: true,
      svg: hasDoc && typeof document.createElementNS === 'function',
    },
    fonts: {
      fontFace: hasWindow && 'FontFace' in window,
    },
    apis: {
      intersectionObserver: hasWindow && 'IntersectionObserver' in window,
      resizeObserver: hasWindow && 'ResizeObserver' in window,
      abortController: typeof AbortController !== 'undefined',
      mediaCapabilities: hasNav && 'mediaCapabilities' in navigator,
      networkInformation: hasNav && 'connection' in navigator,
      deviceMemory: hasNav && 'deviceMemory' in navigator,
      localStorage: localStorageSupported,
      matchMedia: hasWindow && typeof window.matchMedia === 'function',
    },
    css: {
      grid: cssSupports('display', 'grid'),
      customProperties: cssSupports('--test', '0'),
      clamp: cssSupports('width', 'clamp(1px, 2vw, 3px)'),
      aspectRatio: cssSupports('aspect-ratio', '16 / 9'),
      dvh: cssSupports('height', '100dvh'),
      backdropFilter:
        cssSupports('backdrop-filter', 'blur(4px)') ||
        cssSupports('-webkit-backdrop-filter', 'blur(4px)'),
      maskImage:
        cssSupports('mask-image', 'linear-gradient(#000, #000)') ||
        cssSupports('-webkit-mask-image', 'linear-gradient(#000, #000)'),
    },
  };
}

export class QualityEngine {
  /**
   * @param {{
   *   initialMode?: 'auto' | 'low' | 'medium' | 'high',
   *   onQualityChange?: (profileId: string, mode: string, reason: string) => void,
   * }} options
   */
  constructor(options = {}) {
    this.onQualityChange = options.onQualityChange || (() => {});

    this.mode = 'auto';
    this.activeProfile = 'medium';
    this.pendingProfile = null;
    this.state = QUALITY_STATE.INITIALIZING;
    this.reason = 'Initial selection';
    this.transitionCount = 0;
    this.decisionLog = [];

    this._samples = [];
    this._maxSamples = 180;
    this._lastFrameTs = 0;
    this._warmupUntil = 0;
    this._cooldownUntil = 0;
    this._lowStreakStart = 0;
    this._highStreakStart = 0;

    // Configurable hysteresis thresholds
    this.warmupMs = 2500;
    this.cooldownMs = 8000;
    this.downgradeWindowMs = 2500;
    this.upgradeWindowMs = 10000;

    this.capabilities = detectBrowserCapabilities();
    this._initFromPreferences(options.initialMode);
  }

  _readStoredPref() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== STORAGE_VERSION) return null;
      if (!['auto', 'low', 'medium', 'high'].includes(parsed.mode)) return null;
      return parsed.mode;
    } catch {
      return null;
    }
  }

  _savePref(mode) {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: STORAGE_VERSION, mode })
      );
    } catch {
      // Ignore storage errors
    }
  }

  _detectInitialAutoProfile() {
    const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
    const mem = typeof navigator !== 'undefined' ? navigator.deviceMemory : undefined;
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;

    if (conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === '3g')) {
      return { profile: 'low', reason: 'Constrained network / Save-Data' };
    }
    if (mem !== undefined && mem <= 2) {
      return { profile: 'low', reason: 'Low device memory (<= 2 GB)' };
    }
    if ((mem !== undefined && mem <= 4) || (cores !== undefined && cores <= 4) || winW <= 768) {
      return { profile: 'medium', reason: 'Balanced initial profile' };
    }
    return { profile: 'medium', reason: 'Conservative auto start' };
  }

  _initFromPreferences(urlOverride) {
    const stored = this._readStoredPref();
    const chosen = urlOverride || stored || 'auto';
    this.mode = ['auto', 'low', 'medium', 'high'].includes(chosen) ? chosen : 'auto';

    if (this.mode === 'auto') {
      const init = this._detectInitialAutoProfile();
      this.activeProfile = init.profile;
      this.reason = init.reason;
      this.state = QUALITY_STATE.WARMING_UP;
      this._warmupUntil = this._now() + this.warmupMs;
    } else {
      this.activeProfile = this.mode;
      this.reason = `Manual ${this.mode}`;
      this.state = QUALITY_STATE.MANUAL_OVERRIDE;
    }
  }

  _now() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  getProfile() {
    return QUALITY_PROFILES[this.activeProfile] || QUALITY_PROFILES.medium;
  }

  setMode(newMode, nowMs = this._now()) {
    if (!['auto', 'low', 'medium', 'high'].includes(newMode)) return;
    this.mode = newMode;
    this._savePref(newMode);

    if (newMode === 'auto') {
      const init = this._detectInitialAutoProfile();
      this._applyProfile(init.profile, 'Switched to Auto', nowMs);
      this.state = QUALITY_STATE.WARMING_UP;
      this._warmupUntil = nowMs + this.warmupMs;
    } else {
      this._applyProfile(newMode, `Manual override (${newMode})`, nowMs);
      this.state = QUALITY_STATE.MANUAL_OVERRIDE;
    }
  }

  resetSampling(nowMs = this._now()) {
    this._samples.length = 0;
    this._lastFrameTs = 0;
    this._lowStreakStart = 0;
    this._highStreakStart = 0;
    if (this.mode === 'auto' && this.state !== QUALITY_STATE.FALLBACK) {
      this.state = QUALITY_STATE.WARMING_UP;
      this._warmupUntil = nowMs + this.warmupMs;
    }
  }

  triggerFallback(reason = 'WebGL failure') {
    this.state = QUALITY_STATE.FALLBACK;
    this.activeProfile = 'low';
    this.reason = reason;
    this._logDecision('fallback', reason);
  }

  _applyProfile(targetProfile, reason, nowMs) {
    if (targetProfile === this.activeProfile) return;
    const prev = this.activeProfile;
    this.state = QUALITY_STATE.APPLYING_QUALITY;
    this.activeProfile = targetProfile;
    this.reason = reason;
    this.transitionCount++;
    this._samples.length = 0;
    this._lowStreakStart = 0;
    this._highStreakStart = 0;
    this._cooldownUntil = nowMs + this.cooldownMs;
    this._warmupUntil = nowMs + this.warmupMs;
    this._logDecision(`${prev} -> ${targetProfile}`, reason);
    this.onQualityChange(targetProfile, this.mode, reason);
  }

  _logDecision(transition, reason) {
    this.decisionLog.push({
      time: new Date().toISOString(),
      transition,
      reason,
    });
    if (this.decisionLog.length > 20) {
      this.decisionLog.shift();
    }
  }

  /**
   * Feed one active frame timestamp from the render loop (not called during idle hero or hidden tab).
   * @param {number} nowMs
   * @param {{ isActiveRendering?: boolean, phase?: string }} context
   */
  recordFrame(nowMs, context = {}) {
    if (this.mode !== 'auto' || this.state === QUALITY_STATE.FALLBACK) {
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) {
      this._lastFrameTs = 0;
      return;
    }
    if (!context.isActiveRendering) {
      this._lastFrameTs = 0;
      return;
    }

    if (nowMs < this._cooldownUntil) {
      this.state = QUALITY_STATE.COOLDOWN;
      this._lastFrameTs = nowMs;
      return;
    }

    if (nowMs < this._warmupUntil) {
      this.state = QUALITY_STATE.WARMING_UP;
      this._lastFrameTs = nowMs;
      return;
    }

    if (this._lastFrameTs > 0) {
      const dt = nowMs - this._lastFrameTs;
      if (dt > 0 && dt < 250) {
        this._samples.push(dt);
        if (this._samples.length > this._maxSamples) {
          this._samples.shift();
        }
      }
    }
    this._lastFrameTs = nowMs;

    if (this._samples.length < 24) {
      this.state = QUALITY_STATE.MONITORING;
      return;
    }

    const avgMs = this._samples.reduce((a, b) => a + b, 0) / this._samples.length;
    const avgFps = 1000 / avgMs;
    const sorted = this._samples.slice().sort((a, b) => a - b);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];

    // Evaluate downgrade thresholds (1 step at a time)
    const downgradeThreshold = this.activeProfile === 'high' ? 40 : 27;
    if (avgFps < downgradeThreshold) {
      this._highStreakStart = 0;
      if (!this._lowStreakStart) {
        this._lowStreakStart = nowMs;
        this.state = QUALITY_STATE.DOWNGRADE_PENDING;
      } else if (nowMs - this._lowStreakStart >= this.downgradeWindowMs) {
        const next = this.activeProfile === 'high' ? 'medium' : 'low';
        if (next !== this.activeProfile) {
          this._applyProfile(
            next,
            `Sustained ${avgFps.toFixed(1)} FPS (< ${downgradeThreshold}) during ${context.phase || 'active'}`,
            nowMs
          );
          this.state = QUALITY_STATE.COOLDOWN;
        }
      }
      return;
    }

    this._lowStreakStart = 0;

    // Evaluate conservative upgrade (never from idle hero; requires 10s sustained headroom)
    const canUpgrade =
      this.activeProfile !== 'high' &&
      avgFps >= 55 &&
      p95 < 22 &&
      context.phase !== 'monitor' &&
      context.phase !== 'walk';

    if (canUpgrade) {
      if (!this._highStreakStart) {
        this._highStreakStart = nowMs;
        this.state = QUALITY_STATE.UPGRADE_PENDING;
      } else if (nowMs - this._highStreakStart >= this.upgradeWindowMs) {
        const next = this.activeProfile === 'low' ? 'medium' : 'high';
        this._applyProfile(next, `Sustained ${avgFps.toFixed(1)} FPS headroom`, nowMs);
        this.state = QUALITY_STATE.COOLDOWN;
      }
      return;
    }

    this._highStreakStart = 0;
    this.state = QUALITY_STATE.STABLE;
  }

  getDiagnostics(nowMs = this._now()) {
    const cooldownSec = Math.max(0, (this._cooldownUntil - nowMs) / 1000);
    return {
      mode: this.mode,
      activeProfile: this.activeProfile,
      state: this.state,
      reason: this.reason,
      transitionCount: this.transitionCount,
      cooldownRemainingSec: Number(cooldownSec.toFixed(1)),
      capabilities: this.capabilities,
    };
  }
}
