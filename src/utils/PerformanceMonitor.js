/**
 * Lightweight development-only Performance Monitor (?debug=performance).
 * - Zero extra requestAnimationFrame loops (samples from TitleScene._animate)
 * - Bounded 120-frame ring buffer excluding hidden-tab throttling
 * - Updates DOM at 4 Hz (250ms interval)
 * - Zero external network calls or personal data collection
 */
export class PerformanceMonitor {
  constructor() {
    this.maxSamples = 120;
    this.samples = [];
    this.longFrames = 0;
    this._lastSampleTs = 0;
    this._lastDomUpdate = 0;

    this.vitals = {
      fcpMs: null,
      lcpMs: null,
      cls: 0,
      inpMs: null,
      longTasks: 0,
    };
    this._observers = [];
    this._initWebVitalsObservers();

    this.el = document.createElement('pre');
    this.el.className = 'perf-monitor';
    this.el.textContent = 'Perf Monitor initializing...';
    document.body.appendChild(this.el);
  }

  _initWebVitalsObservers() {
    if (typeof PerformanceObserver === 'undefined') return;
    const observe = (type, cb, opts = {}) => {
      try {
        const obs = new PerformanceObserver((list) => cb(list.getEntries()));
        obs.observe({ type, buffered: true, ...opts });
        this._observers.push(obs);
      } catch {
        // Unsupported entryType
      }
    };

    observe('paint', (entries) => {
      for (const e of entries) {
        if (e.name === 'first-contentful-paint') {
          this.vitals.fcpMs = Math.round(e.startTime);
        }
      }
    });
    observe('largest-contentful-paint', (entries) => {
      const last = entries[entries.length - 1];
      if (last) this.vitals.lcpMs = Math.round(last.startTime);
    });
    observe('layout-shift', (entries) => {
      for (const e of entries) {
        if (!e.hadRecentInput) {
          this.vitals.cls += e.value;
        }
      }
    });
    observe('event', (entries) => {
      for (const e of entries) {
        if (e.interactionId && (this.vitals.inpMs === null || e.duration > this.vitals.inpMs)) {
          this.vitals.inpMs = Math.round(e.duration);
        }
      }
    }, { durationThreshold: 16 });
    observe('longtask', (entries) => {
      this.vitals.longTasks += entries.length;
    });
  }

  reset() {
    this.samples.length = 0;
    this.longFrames = 0;
    this._lastSampleTs = 0;
  }

  /**
   * Record one frame from the existing render loop.
   * @param {number} nowMs - performance.now() or RAF timestamp
   * @param {object} context
   */
  recordFrame(nowMs, context = {}) {
    if (document.hidden) {
      this._lastSampleTs = 0;
      return;
    }

    if (this._lastSampleTs > 0) {
      const dtMs = nowMs - this._lastSampleTs;
      // Ignore tab-switch spikes > 250ms
      if (dtMs > 0 && dtMs < 250) {
        this.samples.push(dtMs);
        if (this.samples.length > this.maxSamples) {
          this.samples.shift();
        }
        if (dtMs > 50) {
          this.longFrames++;
        }
      }
    }
    this._lastSampleTs = nowMs;

    if (nowMs - this._lastDomUpdate >= 250) {
      this._lastDomUpdate = nowMs;
      this._render(context);
    }
  }

  _percentile(sorted, p) {
    if (sorted.length === 0) return 0;
    const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
    return sorted[idx];
  }

  _render(ctx) {
    const n = this.samples.length;
    const currentMs = n > 0 ? this.samples[n - 1] : 0;
    const avgMs = n > 0 ? this.samples.reduce((a, b) => a + b, 0) / n : 0;
    const sorted = this.samples.slice().sort((a, b) => a - b);
    const maxMs = n > 0 ? sorted[n - 1] : 0;

    const currentFps = currentMs > 0 ? Math.round(1000 / currentMs) : 0;
    const avgFps = avgMs > 0 ? Math.round(1000 / avgMs) : 0;
    const minFps = maxMs > 0 ? Math.round(1000 / maxMs) : 0;

    const p50 = this._percentile(sorted, 50).toFixed(1);
    const p95 = this._percentile(sorted, 95).toFixed(1);
    const p99 = this._percentile(sorted, 99).toFixed(1);

    const mem = performance.memory
      ? `${(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1)} / ${(performance.memory.totalJSHeapSize / (1024 * 1024)).toFixed(1)} MB`
      : 'Unavailable (browser API)';

    this.el.textContent =
      `PERF MONITOR (DEV ONLY)\n` +
      `FPS:      ${currentFps} cur | ${avgFps} avg | ${minFps} min\n` +
      `FRAME:    ${avgMs.toFixed(1)}ms avg | p50:${p50} p95:${p95} p99:${p99}ms\n` +
      `LONG(>50):${this.longFrames}\n` +
      `JS HEAP:  ${mem}\n` +
      `CALLS:    ${ctx.calls ?? 'N/A'} | TRIS: ${ctx.triangles ?? 'N/A'}\n` +
      `GEOM/TEX: ${ctx.geometries ?? 'N/A'} / ${ctx.textures ?? 'N/A'} | PROGS: ${ctx.programs ?? 'N/A'}\n` +
      `CANVAS:   ${ctx.canvasSize ?? 'N/A'} (DPR ${ctx.dpr ?? 'N/A'})\n` +
      `QUALITY:  ${ctx.quality ?? 'N/A'} (${ctx.qualityState ?? 'N/A'}, swaps:${ctx.qualityTransitions ?? 0}) | PHASE: ${ctx.phase ?? 'N/A'}\n` +
      `Q-REASON: ${ctx.qualityReason ?? 'N/A'}\n` +
      `SCROLL:   ${ctx.scrollActive ? 'active' : 'suspended'} | VIDEO: ${ctx.videoStatus ?? 'N/A'}\n` +
      `ASSETS:   ${ctx.assetStats ? `${ctx.assetStats.completed}/${ctx.assetStats.totalRegistered} (pend:${ctx.assetStats.pending} act:${ctx.assetStats.active} hit:${ctx.assetStats.cacheHits} dup:${ctx.assetStats.deduped})` : 'N/A'}\n` +
      `CACHE:    ${ctx.assetStats ? `${ctx.assetStats.cachedCount} entries (pin:${ctx.assetStats.pinnedCount ?? 0} evict:${ctx.assetStats.evicted ?? 0} est:${((ctx.assetStats.estimatedCacheBytes ?? 0) / (1024 * 1024)).toFixed(1)}MB)` : 'N/A'}\n` +
      `AUDIO:    ${ctx.audioStats ? `nodes:${ctx.audioStats.activeNodes} bufs:${ctx.audioStats.decodedBuffers} estPCM:${(ctx.audioStats.estimatedPcmBytes / (1024 * 1024)).toFixed(1)}MB` : 'N/A'} | RT:${ctx.renderTargets ?? 0} | REPLAYS:${ctx.replayCount ?? 0}\n` +
      `VITALS:   FCP:${this.vitals.fcpMs ?? 'N/A'}ms LCP:${this.vitals.lcpMs ?? 'N/A'}ms CLS:${this.vitals.cls.toFixed(3)} INP:${this.vitals.inpMs ?? 'N/A'}ms LT:${this.vitals.longTasks}\n` +
      `WEBGL:    ${ctx.webglStatus ?? 'ok'} | GPU/CPU%: Unavailable`;
  }

  dispose() {
    for (const obs of this._observers) {
      obs.disconnect();
    }
    this._observers.length = 0;
    this.el?.remove();
  }
}
