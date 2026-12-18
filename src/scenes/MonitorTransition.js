import * as THREE from 'three';
import { animationConfig } from '../config/animation.js';

export const MONITOR_DURATION = animationConfig.monitor.duration; // 2.6s

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class MonitorTransition {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {number} aspect
   * @param {'high' | 'low'} quality
   */
  constructor(renderer, aspect, quality = 'high') {
    this.renderer = renderer;
    this.quality = quality;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#140103');

    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.05, 40);
    this.portalCamera = new THREE.PerspectiveCamera(32, 16 / 9, 0.05, 120);

    this.elapsed = 0;
    this.isComplete = false;

    this.renderTarget = null;
    this.bgFrameTex = null;
    this.portalMat = null;
    this.frameMat = null;

    this.cameraCurve = null;
    this.lookAtCurve = null;

    this._createRenderTarget();
  }

  _createRenderTarget() {
    if (this.renderTarget) return;
    const width = this.quality === 'low' ? 512 : 1024;
    const height = this.quality === 'low' ? 288 : 576;
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });
    console.info('[MonitorTransition] WebGLRenderTarget created:', { width, height });
  }

  async init() {
    const loader = new THREE.TextureLoader();
    this.bgFrameTex = await new Promise((resolve) => {
      loader.load(
        `${import.meta.env.BASE_URL}assets/comic/optimized/monitor-bg-frame.webp`,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          resolve(tex);
        },
        undefined,
        () => resolve(null)
      );
    });

    const stageW = 16 / 9 * 3.0;
    const stageH = 3.0;

    // 1. Live corridor portal quad behind the monitor screen cutout
    this.portalMat = new THREE.ShaderMaterial({
      uniforms: {
        uPortalTex: { value: this.renderTarget.texture },
        uTime: { value: 0 },
        uGoldGlow: { value: 0.35 },
      },
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uPortalTex;
        uniform float uTime;
        uniform float uGoldGlow;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          // Map portal texture cleanly into the screen cutout bounds [0.20..0.80, 0.25..0.90]
          vec2 screenUv = vec2(
            (vUv.x - 0.20) / 0.60,
            (vUv.y - 0.25) / 0.65
          );
          vec3 col = texture2D(uPortalTex, clamp(screenUv, 0.0, 1.0)).rgb;

          // Subtle golden screen illumination & light rays fading out as camera enters
          float dist = length(screenUv - 0.5);
          vec3 gold = vec3(1.0, 0.84, 0.52);
          col = mix(col, col + gold * 0.28 * (1.0 - dist * 0.5), uGoldGlow);

          // Subtle film grain
          col += (hash(vUv * 512.0 + fract(uTime * 10.0)) - 0.5) * 0.025;

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });

    const portalMesh = new THREE.Mesh(new THREE.PlaneGeometry(stageW, stageH), this.portalMat);
    portalMesh.position.set(0, 0, -0.08);
    this.scene.add(portalMesh);

    // 2. Monitor bezel + room + foreground character silhouette
    this.frameMat = new THREE.MeshBasicMaterial({
      map: this.bgFrameTex,
      transparent: true,
      opacity: 1.0,
      toneMapped: false,
    });
    const frameMesh = new THREE.Mesh(new THREE.PlaneGeometry(stageW, stageH), this.frameMat);
    frameMesh.position.set(0, 0, 0.0);
    this.scene.add(frameMesh);

    // 3. Smooth over-the-shoulder camera spline lifting above head & entering monitor screen
    this.cameraCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, -0.28, 3.65), // behind character's shoulder
        new THREE.Vector3(0.18, 0.14, 2.55), // lifting above shoulder/head
        new THREE.Vector3(0.06, 0.24, 1.35), // moving forward over head toward screen
        new THREE.Vector3(0.0, 0.22, 0.42),  // entering live monitor portal
      ],
      false,
      'catmullrom',
      0.5
    );
    this.cameraCurve.arcLengthDivisions = 200;

    this.lookAtCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 0.18, 0.0),
        new THREE.Vector3(0.0, 0.22, 0.0),
        new THREE.Vector3(0.0, 0.22, -0.5),
        new THREE.Vector3(0.0, 0.22, -1.5),
      ],
      false,
      'catmullrom',
      0.5
    );
    this.lookAtCurve.arcLengthDivisions = 200;

    this.renderer.compile(this.scene, this.camera);
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  reset() {
    this.elapsed = 0;
    this.isComplete = false;
    this._createRenderTarget();
    if (this.portalMat && this.renderTarget) {
      this.portalMat.uniforms.uPortalTex.value = this.renderTarget.texture;
    }
    if (this.frameMat) {
      this.frameMat.opacity = 1.0;
    }
  }

  /**
   * Render live 3D corridor portal into WebGLRenderTarget, then render over-the-shoulder shot.
   * @param {number} dt
   * @param {(rt: THREE.WebGLRenderTarget, cam: THREE.PerspectiveCamera, progress: number) => void} renderPortalFn
   */
  update(dt, renderPortalFn) {
    if (this.isComplete) return;
    this.elapsed += dt;

    const t = this.elapsed;
    if (t >= MONITOR_DURATION) {
      this.isComplete = true;
      this.releaseRenderTarget();
      return;
    }

    this._createRenderTarget();
    const u = Math.max(0, Math.min(1, t / MONITOR_DURATION));
    // Gentle acceleration into the monitor screen
    const easedU = Math.pow(u, 1.15);

    const camPos = this.cameraCurve.getPointAt(easedU);
    const lookTarget = this.lookAtCurve.getPointAt(easedU);
    this.camera.position.copy(camPos);
    this.camera.lookAt(lookTarget);

    // 1. Render live 3D corridor into WebGLRenderTarget
    renderPortalFn(this.renderTarget, this.portalCamera, easedU);

    // 2. Fade golden screen glow & monitor bezel smoothly near entry
    if (this.portalMat) {
      this.portalMat.uniforms.uTime.value = t;
      this.portalMat.uniforms.uGoldGlow.value = 0.35 * (1.0 - easeInOutCubic(u));
    }
    if (this.frameMat) {
      this.frameMat.opacity = u > 0.72 ? 1.0 - easeInOutCubic((u - 0.72) / 0.28) : 1.0;
    }

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }

  releaseRenderTarget() {
    if (this.renderTarget) {
      this.renderTarget.dispose();
      this.renderTarget = null;
    }
  }

  dispose() {
    this.releaseRenderTarget();
    this.scene?.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    this.bgFrameTex?.dispose();
    this.portalMat?.dispose();
    this.frameMat?.dispose();
  }
}
