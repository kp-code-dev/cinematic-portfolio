export const ASSET_STATE = {
  IDLE: 'IDLE',
  QUEUED: 'QUEUED',
  LOADING: 'LOADING',
  DECODING: 'DECODING',
  READY: 'READY',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  FALLBACK_READY: 'FALLBACK_READY',
};

export const ASSET_PRIORITY = {
  CRITICAL: 1,
  CINEMATIC: 2,
  WEBSITE: 3,
  ON_DEMAND: 4,
};

/**
 * Centralized Priority-Based Asset Manager (Step 5.14.5).
 * Handles bounded concurrency, request deduplication, in-memory caching,
 * AbortController cancellation, retries, timeouts, and readiness tracking.
 */
export class AssetManager {
  constructor() {
    this.entries = new Map();
    this.inFlight = new Map();
    this.cache = new Map();
    this.queue = [];
    this.activeCount = 0;

    // Adapt concurrency on Save-Data or slow 2g/3g connections
    const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
    const isSlow =
      conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === '3g');
    this.maxConcurrent = isSlow ? 2 : 4;

    // Bounded LRU cache policy (Step 5.14.11)
    this.maxCacheEntries = 48;
    this.maxEstimatedBytes = 64 * 1024 * 1024; // 64 MB estimated ceiling
    this._cacheMeta = new Map(); // id -> { lastUsedAt, estimatedBytes, pinned }

    this.stats = {
      cacheHits: 0,
      cacheMisses: 0,
      deduped: 0,
      completed: 0,
      failed: 0,
      cancelled: 0,
      evicted: 0,
      bytesLoaded: 0,
      currentPriority: ASSET_PRIORITY.CRITICAL,
    };

    this.onProgress = () => {};
  }

  register(entry) {
    if (!entry || !entry.id || !entry.url) {
      throw new Error(`Invalid asset manifest entry: ${JSON.stringify(entry)}`);
    }
    if (!this.entries.has(entry.id)) {
      this.entries.set(entry.id, {
        priority: ASSET_PRIORITY.CINEMATIC,
        critical: false,
        timeoutMs: 12000,
        retries: 1,
        state: ASSET_STATE.IDLE,
        controller: null,
        ...entry,
      });
    }
    return this.entries.get(entry.id);
  }

  getState(id) {
    return this.entries.get(id)?.state || ASSET_STATE.IDLE;
  }

  getCached(id) {
    return this.cache.get(id) ?? null;
  }

  load(id, loaderFn) {
    const entry = this.entries.get(id);
    if (!entry) return Promise.reject(new Error(`Unregistered asset: ${id}`));

    if (this.cache.has(id)) {
      this.stats.cacheHits++;
      entry.state = ASSET_STATE.READY;
      this._touchCache(id);
      return Promise.resolve(this.cache.get(id));
    }

    if (entry.state === ASSET_STATE.CANCELLED) {
      entry.state = ASSET_STATE.IDLE;
    }

    if (this.inFlight.has(id)) {
      this.stats.deduped++;
      return this.inFlight.get(id);
    }

    this.stats.cacheMisses++;
    entry.state = ASSET_STATE.QUEUED;

    const promise = new Promise((resolve, reject) => {
      this.queue.push({ entry, loaderFn, resolve, reject });
      this.queue.sort((a, b) => a.entry.priority - b.entry.priority);
      this._pump();
    }).finally(() => {
      this.inFlight.delete(id);
    });

    this.inFlight.set(id, promise);
    return promise;
  }

  _pump() {
    while (this.activeCount < this.maxConcurrent && this.queue.length > 0) {
      const task = this.queue.shift();
      if (task.entry.state === ASSET_STATE.CANCELLED) {
        task.reject(new Error(`Asset cancelled: ${task.entry.id}`));
        continue;
      }
      this.activeCount++;
      this._executeTask(task);
    }
  }

  async _executeTask({ entry, loaderFn, resolve, reject }) {
    this.stats.currentPriority = entry.priority;
    let attempt = 0;

    while (attempt <= entry.retries) {
      if (entry.state === ASSET_STATE.CANCELLED) {
        this.activeCount--;
        this._pump();
        reject(new Error(`Asset cancelled: ${entry.id}`));
        return;
      }

      const controller = new AbortController();
      entry.controller = controller;
      const timer = setTimeout(() => controller.abort(), entry.timeoutMs);

      try {
        entry.state = ASSET_STATE.LOADING;
        let lastBytes = 0;
        const result = await loaderFn(controller.signal, (bytes) => {
          if (bytes > 0) {
            this.stats.bytesLoaded += bytes;
            lastBytes += bytes;
          }
        });

        clearTimeout(timer);
        if (entry.state === ASSET_STATE.CANCELLED) {
          throw new Error('Cancelled after fetch');
        }

        entry.state = ASSET_STATE.READY;
        this.cache.set(entry.id, result);
        this._cacheMeta.set(entry.id, {
          lastUsedAt: Date.now(),
          estimatedBytes: lastBytes,
          pinned: Boolean(entry.critical),
        });
        this._evictIfNeeded(entry.id);
        this.stats.completed++;
        this._emitProgress(entry);

        this.activeCount--;
        this._pump();
        resolve(result);
        return;
      } catch (err) {
        clearTimeout(timer);
        const isAbort = err.name === 'AbortError' || entry.state === ASSET_STATE.CANCELLED;
        const isPermanent = err.permanent === true;

        if (isAbort || isPermanent || attempt >= entry.retries) {
          if (entry.state !== ASSET_STATE.CANCELLED) {
            entry.state = entry.fallback ? ASSET_STATE.FALLBACK_READY : ASSET_STATE.FAILED;
            this.stats.failed++;
          }
          this._emitProgress(entry);
          this.activeCount--;
          this._pump();
          if (entry.fallback) {
            resolve(entry.fallback());
          } else {
            reject(err);
          }
          return;
        }
        attempt++;
        await new Promise((r) => setTimeout(r, 350 * attempt));
      }
    }
  }

  cancelOptional() {
    for (const entry of this.entries.values()) {
      if (!entry.critical && entry.state !== ASSET_STATE.READY) {
        entry.state = ASSET_STATE.CANCELLED;
        entry.controller?.abort();
        this.stats.cancelled++;
      }
    }
    this.queue = this.queue.filter((t) => t.entry.state !== ASSET_STATE.CANCELLED);
  }

  _emitProgress(lastEntry) {
    const criticalEntries = Array.from(this.entries.values()).filter((e) => e.critical);
    const doneCritical = criticalEntries.filter(
      (e) => e.state === ASSET_STATE.READY || e.state === ASSET_STATE.FALLBACK_READY || e.state === ASSET_STATE.FAILED
    ).length;

    const total = Math.max(1, criticalEntries.length);
    const pct = Math.round((doneCritical / total) * 100);
    this.onProgress({
      loaded: doneCritical,
      total,
      percent: pct,
      lastId: lastEntry.id,
      priority: lastEntry.priority,
    });
  }

  _touchCache(id) {
    const meta = this._cacheMeta.get(id);
    if (meta) meta.lastUsedAt = Date.now();
  }

  pin(id) {
    const meta = this._cacheMeta.get(id);
    if (meta) meta.pinned = true;
  }

  unpin(id) {
    const meta = this._cacheMeta.get(id);
    if (meta) meta.pinned = false;
  }

  release(id) {
    const meta = this._cacheMeta.get(id);
    if (meta) meta.pinned = false;
    this.cache.delete(id);
    this._cacheMeta.delete(id);
    const entry = this.entries.get(id);
    if (entry && entry.state === ASSET_STATE.READY) {
      entry.state = ASSET_STATE.IDLE;
    }
  }

  _getEstimatedCacheBytes() {
    let total = 0;
    for (const meta of this._cacheMeta.values()) {
      total += meta.estimatedBytes || 0;
    }
    return total;
  }

  _evictIfNeeded(protectedId = null) {
    while (
      this.cache.size > this.maxCacheEntries ||
      this._getEstimatedCacheBytes() > this.maxEstimatedBytes
    ) {
      let oldestId = null;
      let oldestTs = Infinity;
      for (const [id, meta] of this._cacheMeta.entries()) {
        if (id === protectedId || meta.pinned || this.inFlight.has(id)) continue;
        if (meta.lastUsedAt < oldestTs) {
          oldestTs = meta.lastUsedAt;
          oldestId = id;
        }
      }
      if (!oldestId) break;
      this.release(oldestId);
      this.stats.evicted++;
    }
  }

  getStats() {
    let pinnedCount = 0;
    for (const meta of this._cacheMeta.values()) {
      if (meta.pinned) pinnedCount++;
    }
    return {
      ...this.stats,
      pending: this.queue.length,
      active: this.activeCount,
      totalRegistered: this.entries.size,
      cachedCount: this.cache.size,
      pinnedCount,
      estimatedCacheBytes: this._getEstimatedCacheBytes(),
    };
  }
}

export const assetManager = new AssetManager();
