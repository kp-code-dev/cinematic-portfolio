import * as THREE from 'three';

const BASE = `${import.meta.env.BASE_URL}assets/walk`;

const VARIANT_URLS = {
  low: `${BASE}/optimized/walk-packed-low.mp4`,
  medium: `${BASE}/optimized/walk-packed-medium.mp4`,
  high: `${BASE}/optimized/walk-packed-high.mp4`,
};

export class WalkCharacter {
  constructor(quality = 'high') {
    this.quality = VARIANT_URLS[quality] ? quality : 'high';
    this.pendingQuality = null;

    this.group = new THREE.Group();
    this.group.visible = false;

    this.video = null;
    this.videoTexture = null;
    this.posterTexture = null;
    this.motionData = null;

    this.charMat = null;
    this.shadowMat = null;
    this.charMesh = null;
    this.shadowMesh = null;

    this.isStarted = false;
    this.isFinished = false;
    this.visibleWidthAtZ = 20;
    this.visibleHeightAtZ = 11.25;
    this.planeZ = 2.0;

    this._rvfcId = null;
    this._hasRvfc = false;
  }

  _getVideoUrl(q) {
    return VARIANT_URLS[q] || VARIANT_URLS.high;
  }

  /**
   * Preload only the selected quality video variant, walk-motion.json, and walk-final.webp.
   */
  async init() {
    const texLoader = new THREE.TextureLoader();
    const loadPoster = (url) =>
      new Promise((resolve) => {
        texLoader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = false;
            resolve(tex);
          },
          undefined,
          () => resolve(null)
        );
      });

    const [motionRes, webpTex] = await Promise.all([
      fetch(`${BASE}/walk-motion.json`).then((r) => {
        if (!r.ok) throw new Error(`Failed to load walk-motion.json (${r.status})`);
        return r.json();
      }),
      loadPoster(`${BASE}/optimized/walk-final.webp`),
    ]);

    this.motionData = motionRes;
    this.posterTexture = webpTex || (await loadPoster(`${BASE}/walk-poster.png`));

    this.video = document.createElement('video');
    this.video.src = this._getVideoUrl(this.quality);
    this.video.muted = true;
    this.video.setAttribute('muted', '');
    this.video.loop = false;
    this.video.playsInline = true;
    this.video.setAttribute('playsinline', '');
    this.video.setAttribute('webkit-playsinline', '');
    this.video.preload = 'auto';
    this.video.crossOrigin = 'anonymous';

    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        this.video.removeEventListener('canplaythrough', done);
        this.video.removeEventListener('canplay', done);
        this.video.removeEventListener('loadeddata', done);
        this.video.removeEventListener('error', onErr);
        resolve();
      };
      const onErr = () => {
        console.warn('[WalkCharacter] Video preload failed, static fallback active');
        done();
      };
      const timeoutId = setTimeout(() => {
        console.warn('[WalkCharacter] Video preload timeout, continuing with fallback');
        done();
      }, 8000);

      this.video.addEventListener('canplaythrough', done);
      this.video.addEventListener('canplay', done);
      this.video.addEventListener('loadeddata', done);
      this.video.addEventListener('error', onErr);
      this.video.load();
    });

    this.video.addEventListener('ended', () => {
      this._switchToStaticFinal();
    });

    this.videoTexture = new THREE.VideoTexture(this.video);
    this.videoTexture.colorSpace = THREE.SRGBColorSpace;
    this.videoTexture.minFilter = THREE.LinearFilter;
    this.videoTexture.magFilter = THREE.LinearFilter;
    this.videoTexture.generateMipmaps = false;

    this._hasRvfc = typeof this.video.requestVideoFrameCallback === 'function';
    if (this._hasRvfc) {
      // Disable automatic per-frame upload; upload only when a new video frame decodes
      this.videoTexture.autoUpdate = false;
    }

    this._buildMeshes();
  }

  _scheduleRvfc() {
    if (!this._hasRvfc || !this.video || this.isFinished || !this.isStarted) return;
    this._rvfcId = this.video.requestVideoFrameCallback(() => {
      if (this.videoTexture && !this.isFinished) {
        this.videoTexture.needsUpdate = true;
      }
      this._scheduleRvfc();
    });
  }

  _cancelRvfc() {
    if (this._rvfcId !== null && this.video && typeof this.video.cancelVideoFrameCallback === 'function') {
      this.video.cancelVideoFrameCallback(this._rvfcId);
      this._rvfcId = null;
    }
  }

  _switchToStaticFinal() {
    this.isFinished = true;
    this._cancelRvfc();
    if (this.video) {
      this.video.pause();
    }
    if (this.posterTexture) {
      if (this.charMat) this.charMat.uniforms.uUsePoster.value = 1.0;
      if (this.shadowMat) this.shadowMat.uniforms.uUsePoster.value = 1.0;
    }
  }

  setQuality(newQuality) {
    if (!VARIANT_URLS[newQuality] || newQuality === this.quality) return;
    if (this.isStarted && !this.isFinished) {
      // Apply pending quality change safely on next reset/replay
      this.pendingQuality = newQuality;
      return;
    }
    this._applyQualitySource(newQuality);
  }

  _applyQualitySource(newQuality) {
    this.quality = newQuality;
    this.pendingQuality = null;
    if (this.video) {
      const wasPaused = this.video.paused;
      this.video.src = this._getVideoUrl(newQuality);
      this.video.load();
      if (!wasPaused && this.isStarted && !this.isFinished) {
        this.video.play().catch(() => {});
      }
    }
  }

  getPlaybackStats() {
    if (!this.video) return { droppedFrames: 0, totalFrames: 0, quality: this.quality };
    const q = typeof this.video.getVideoPlaybackQuality === 'function'
      ? this.video.getVideoPlaybackQuality()
      : null;
    return {
      droppedFrames: q ? q.droppedVideoFrames : 0,
      totalFrames: q ? q.totalVideoFrames : 0,
      quality: this.quality,
    };
  }

  _buildMeshes() {
    const geo = new THREE.PlaneGeometry(2 / 3, 1);

    this.charMat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: this.videoTexture },
        uPoster: { value: this.posterTexture },
        uUsePoster: { value: 0.0 },
        uOpacity: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTex;
        uniform sampler2D uPoster;
        uniform float uUsePoster;
        uniform float uOpacity;
        varying vec2 vUv;

        void main() {
          vec4 posterSample = texture2D(uPoster, vUv);
          vec3 videoRgb = texture2D(uTex, vec2(vUv.x * 0.5, vUv.y)).rgb;
          float videoAlpha = smoothstep(0.03, 0.96, texture2D(uTex, vec2(0.5 + vUv.x * 0.5, vUv.y)).r);

          vec3 linearPoster = max(posterSample.rgb, vec3(0.0));

          vec3 posterRgb = mix(
              12.92 * linearPoster,
              1.055 * pow(linearPoster, vec3(1.0 / 2.4)) - 0.055,
              step(vec3(0.0031308), linearPoster)
          );

          vec3 rgb = mix(videoRgb, posterRgb, uUsePoster);
          float alpha = mix(videoAlpha, posterSample.a, uUsePoster) * uOpacity;

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(rgb, alpha);
        }
      `,
    });

    this.shadowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: this.videoTexture },
        uPoster: { value: this.posterTexture },
        uUsePoster: { value: 0.0 },
        uOpacity: { value: 0.11 },
      },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTex;
        uniform sampler2D uPoster;
        uniform float uUsePoster;
        uniform float uOpacity;
        varying vec2 vUv;

        float sampleShadowAlpha(vec2 uv) {
          float va = smoothstep(0.05, 0.92, texture2D(uTex, vec2(0.5 + uv.x * 0.5, uv.y)).r);
          float pa = texture2D(uPoster, uv).a;
          return mix(va, pa, uUsePoster);
        }

        void main() {
          vec2 off = vec2(0.014, 0.009);
          float a = sampleShadowAlpha(vUv) * 0.36;
          a += sampleShadowAlpha(vUv + vec2(off.x, 0.0)) * 0.16;
          a += sampleShadowAlpha(vUv - vec2(off.x, 0.0)) * 0.16;
          a += sampleShadowAlpha(vUv + vec2(0.0, off.y)) * 0.16;
          a += sampleShadowAlpha(vUv - vec2(0.0, off.y)) * 0.16;
          a *= uOpacity;
          if (a < 0.003) discard;
          gl_FragColor = vec4(0.04, 0.0, 0.01, a);
        }
      `,
    });

    this.shadowMesh = new THREE.Mesh(geo, this.shadowMat);
    this.shadowMesh.position.set(0.05, -0.02, -0.14);
    this.shadowMesh.renderOrder = 10;

    this.charMesh = new THREE.Mesh(geo, this.charMat);
    this.charMesh.position.set(0, 0, 0);
    this.charMesh.renderOrder = 11;

    this.group.add(this.shadowMesh);
    this.group.add(this.charMesh);
    this.group.position.z = this.planeZ;
  }

  updateViewportBounds(camera, heroCameraZ, titleCenter) {
    const dist = Math.max(1.0, heroCameraZ - this.planeZ);
    const vFovRad = THREE.MathUtils.degToRad(camera.fov);
    this.visibleHeightAtZ = 2 * Math.tan(vFovRad * 0.5) * dist;
    const rawW = this.visibleHeightAtZ * camera.aspect;
    // Cap effective stage width on 21:9 / 32:9 ultrawide so character stays balanced
    this.visibleWidthAtZ = Math.min(rawW, this.visibleHeightAtZ * 2.1);

    const isPortrait = camera.aspect < 1.0;
    const charHeight = this.visibleHeightAtZ * (isPortrait ? 0.52 : 0.90);
    this.group.scale.set(charHeight, charHeight, 1);

    const bottomY = titleCenter.y - this.visibleHeightAtZ * 0.5;
    this.group.position.y = bottomY + charHeight * 0.5;
    this._centerX = titleCenter.x;
    this._isPortrait = isPortrait;
  }

  _getHorizontalXForTime(videoTime) {
    if (!this.motionData || !this.motionData.frames.length) {
      return this._centerX + this.visibleWidthAtZ * (this._isPortrait ? 0.14 : 0.176);
    }

    const { frames, startNormalizedX, endNormalizedX, duration } = this.motionData;
    const tNorm = Math.max(0, Math.min(1, videoTime / Math.max(0.001, duration)));
    const idx = Math.min(frames.length - 1, Math.floor(tNorm * (frames.length - 1)));
    const nx = frames[idx].normalizedX;

    const span = Math.max(0.001, endNormalizedX - startNormalizedX);
    const progress = Math.max(0, Math.min(1.05, (nx - startNormalizedX) / span));
    const endTarget = this._isPortrait ? 0.16 : 0.176;
    const normOffset = THREE.MathUtils.lerp(-0.56, endTarget, progress);

    return this._centerX + normOffset * this.visibleWidthAtZ;
  }

  start() {
    if (this.isStarted) return;
    this.isStarted = true;
    this.isFinished = false;
    this.group.visible = true;

    if (this.charMat) this.charMat.uniforms.uUsePoster.value = 0.0;
    if (this.shadowMat) this.shadowMat.uniforms.uUsePoster.value = 0.0;

    if (this.video) {
      this.video.currentTime = 0;
      this._scheduleRvfc();
      this.video.play().catch((err) => {
        console.warn('[WalkCharacter] Autoplay blocked or failed, showing static final:', err);
        this.jumpToEnd();
      });
    }
  }

  jumpToEnd() {
    this.isStarted = true;
    this.group.visible = true;
    this._switchToStaticFinal();

    const finalTime = this.motionData ? this.motionData.duration : 8.0;
    this.group.position.x = this._getHorizontalXForTime(finalTime);
  }

  reset() {
    this._cancelRvfc();
    this.isStarted = false;
    this.isFinished = false;
    this.group.visible = false;

    if (this.pendingQuality) {
      this._applyQualitySource(this.pendingQuality);
    }

    if (this.charMat) this.charMat.uniforms.uUsePoster.value = 0.0;
    if (this.shadowMat) this.shadowMat.uniforms.uUsePoster.value = 0.0;

    if (this.video) {
      this.video.pause();
      this.video.currentTime = 0;
    }
  }

  getVideoTime() {
    if (!this.isStarted) return 0;
    if (this.isFinished) return this.motionData?.duration || 8.0;
    return this.video?.currentTime || 0;
  }

  update() {
    if (!this.group.visible || !this.isStarted) return;
    const currentTime = this.getVideoTime();
    this.group.position.x = this._getHorizontalXForTime(currentTime);
  }

  dispose() {
    this._cancelRvfc();
    if (this.video) {
      this.video.pause();
      this.video.src = '';
      this.video.load();
    }
    this.videoTexture?.dispose();
    this.posterTexture?.dispose();
    this.charMat?.dispose();
    this.shadowMat?.dispose();
  }
}
