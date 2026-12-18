import { assetManager, ASSET_PRIORITY } from './AssetManager.js';

const AUDIO_BASE = `${import.meta.env.BASE_URL}assets/audio/optimized`;

const AUDIO_FILES = {
  theme: `${AUDIO_BASE}/marvel-theme.mp3`,
  bassRumble: `${AUDIO_BASE}/bass-rumble.mp3`,
  comicFlip: `${AUDIO_BASE}/comic-flip.mp3`,
  keyboard: `${AUDIO_BASE}/keyboard.mp3`,
  coffeeImpact: `${AUDIO_BASE}/coffee-impact.mp3`,
  electricZap: `${AUDIO_BASE}/electric-zap.mp3`,
  keyImpact: `${AUDIO_BASE}/key-impact.mp3`,
  cameraWhoosh: `${AUDIO_BASE}/camera-whoosh.mp3`,
  metalReveal: `${AUDIO_BASE}/metal-reveal.mp3`,
  metalSwing: `${AUDIO_BASE}/metal-swing.mp3`,
};

export const AUDIO_VOLUMES = {
  theme: 0.85,
  metalReveal: 0.40,
  metalSwing: 0.35,
  bassRumble: 0.30,
  cameraWhoosh: 0.30,
  comicFlip: 0.25,
  electricZap: 0.25,
  coffeeImpact: 0.20,
  keyImpact: 0.20,
  keyboard: 0.15,
};

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.buffers = new Map();
    this.activeSources = new Set();
    this.themeSource = null;

    this.isMuted = false;
    this.isUnlocked = false;
    this.baseMusicGain = AUDIO_VOLUMES.theme;

    this._triggeredCues = new Set();
    this._fadeOutTimer = null;
    this.onStateChange = () => {};
  }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : 1;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.baseMusicGain;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 1.0;
    this.sfxGain.connect(this.masterGain);

    this.isUnlocked = this.ctx.state === 'running';
  }

  async preloadAll(onAssetDone = () => {}) {
    this._ensureContext();
    if (!this.ctx) {
      onAssetDone(Object.keys(AUDIO_FILES).length);
      return;
    }

    const entries = Object.entries(AUDIO_FILES);
    await Promise.all(
      entries.map(async ([key, url]) => {
        const id = `audio:${key}`;
        assetManager.register({
          id,
          url,
          type: 'audio',
          priority: key === 'theme' || key === 'bassRumble' ? ASSET_PRIORITY.CRITICAL : ASSET_PRIORITY.CINEMATIC,
          critical: false,
          timeoutMs: 10000,
          retries: 1,
          fallback: () => null,
        });

        try {
          const buf = await assetManager.load(id, async (signal, onBytes) => {
            const res = await fetch(url, { signal });
            if (!res.ok) {
              const err = new Error(`HTTP ${res.status}`);
              err.permanent = res.status === 404;
              throw err;
            }
            const arr = await res.arrayBuffer();
            onBytes(arr.byteLength);
            return await new Promise((resolve, reject) => {
              const p = this.ctx.decodeAudioData(arr, resolve, reject);
              if (p && typeof p.then === 'function') {
                p.then(resolve, reject);
              }
            });
          });
          if (buf) this.buffers.set(key, buf);
        } catch (err) {
          console.warn(`[AudioManager] Failed to decode ${key}:`, err);
        } finally {
          onAssetDone(1);
        }
      })
    );
    console.info(`[AudioManager] Preloaded ${this.buffers.size}/${entries.length} audio assets`);
  }

  async unlock() {
    this._ensureContext();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }
    this.isUnlocked = this.ctx.state === 'running';
    this.onStateChange({ muted: this.isMuted, unlocked: this.isUnlocked });
    return this.isUnlocked;
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 1, this.ctx.currentTime, 0.04);
    }
    if (!this.isMuted) {
      this.unlock();
    }
    this.onStateChange({ muted: this.isMuted, unlocked: this.isUnlocked });
    return this.isMuted;
  }

  /**
   * Start marvel-theme.mp3 at offset (9.0s) so its 29.0s orchestral climax
   * aligns precisely with the KALPESH PORTFOLIO metallic title reveal (~19.5-20.6s).
   */
  startTheme(offsetSeconds = 9.0) {
    if (!this.ctx || !this.buffers.has('theme')) return;
    if (this.themeSource) {
      try {
        this.themeSource.stop();
      } catch {}
    }

    const buf = this.buffers.get('theme');
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.01, now);
    this.musicGain.gain.linearRampToValueAtTime(this.baseMusicGain, now + 0.8);

    src.connect(this.musicGain);
    src.start(now, Math.min(offsetSeconds, Math.max(0, buf.duration - 1)));
    this.themeSource = src;
    this.activeSources.add(src);
    src.onended = () => {
      try { src.disconnect(); } catch {}
      this.activeSources.delete(src);
      if (this.themeSource === src) this.themeSource = null;
    };
  }

  /**
   * Play a one-shot SFX once per cueId with gentle music ducking so soundtrack stays dominant.
   */
  playCue(cueId, key, gainValue = null, duckMusic = true) {
    if (this._triggeredCues.has(cueId)) return;
    this._triggeredCues.add(cueId);

    if (!this.ctx || !this.buffers.has(key)) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const buf = this.buffers.get(key);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const g = this.ctx.createGain();
    g.gain.value = gainValue ?? AUDIO_VOLUMES[key] ?? 0.25;
    src.connect(g);
    g.connect(this.sfxGain);

    const now = this.ctx.currentTime;
    if (duckMusic && this.themeSource && this.musicGain) {
      const duckDur = Math.min(buf.duration, 1.4);
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this.baseMusicGain * 0.82, now, 0.05);
      this.musicGain.gain.setTargetAtTime(this.baseMusicGain, now + duckDur * 0.7, 0.3);
    }

    src.start(now);
    this.activeSources.add(src);
    src.onended = () => {
      try { src.disconnect(); } catch {}
      try { g.disconnect(); } catch {}
      this.activeSources.delete(src);
    };
  }

  fadeOutTheme(durationSec = 2.0) {
    if (!this.ctx || !this.themeSource || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const src = this.themeSource;
    this.themeSource = null;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
    this.musicGain.gain.linearRampToValueAtTime(0.0001, now + durationSec);
    if (this._fadeOutTimer !== null) {
      clearTimeout(this._fadeOutTimer);
      this._fadeOutTimer = null;
    }
    this._fadeOutTimer = setTimeout(() => {
      this._fadeOutTimer = null;
      try {
        src.stop();
        src.disconnect();
      } catch {}
    }, durationSec * 1000 + 60);
  }

  stopAll() {
    if (this._fadeOutTimer !== null) {
      clearTimeout(this._fadeOutTimer);
      this._fadeOutTimer = null;
    }
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {}
    }
    this.activeSources.clear();
    this.themeSource = null;
    this._triggeredCues.clear();
  }

  getStats() {
    let estimatedPcmBytes = 0;
    for (const buf of this.buffers.values()) {
      estimatedPcmBytes += Math.round(buf.duration * buf.sampleRate * buf.numberOfChannels * 4);
    }
    return {
      activeNodes: this.activeSources.size,
      decodedBuffers: this.buffers.size,
      estimatedPcmBytes,
    };
  }

  resetCues() {
    this.stopAll();
  }

  dispose() {
    this.stopAll();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
