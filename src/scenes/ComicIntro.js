import * as THREE from 'three';
import { assets } from '../config/assets.js';

const PANEL_ORDER = [
  { key: 'eyes', url: assets.comic.eyes, pos: [0, 0, 0], size: 2.6, rotZ: -0.02 },
  { key: 'headphones', url: assets.comic.headphones, pos: [3.2, 0.7, 0.15], size: 2.5, rotZ: 0.03 },
  { key: 'hands', url: assets.comic.hands, pos: [-2.9, -2.1, 0.1], size: 2.6, rotZ: -0.03 },
  { key: 'coffee', url: assets.comic.coffee, pos: [0.4, -2.3, 0.2], size: 2.3, rotZ: 0.02 },
  { key: 'cables', url: assets.comic.cables, pos: [3.6, -2.0, 0.12], size: 2.5, rotZ: -0.02 },
  { key: 'lastKey', url: assets.comic.lastKey, pos: [-3.1, 1.4, 0.18], size: 2.4, rotZ: 0.025 },
  { key: 'developer', url: assets.comic.developer, pos: [0.2, 2.5, 0.08], size: 2.9, rotZ: -0.015 },
  { key: 'portrait', url: assets.comic.portrait, pos: [3.4, 2.8, 0.16], size: 2.8, rotZ: 0.02 },
  { key: 'monitor', url: assets.comic.monitor, pos: [0.0, -4.7, 0.05], size: 3.1, rotZ: 0.0 },
];

export const COMIC_DURATION = 10.5;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class ComicIntro {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {number} aspect
   */
  constructor(renderer, aspect) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#070203');

    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.05, 60);
    this.elapsed = 0;
    this.isComplete = false;

    this.panelMaterials = [];
    this.cameraCurve = null;
    this.lookAtCurve = null;
    this.redLight = null;
    this.goldLight = null;

    this._initLights();
  }

  _initLights() {
    const ambient = new THREE.AmbientLight('#2b1518', 0.45);
    this.scene.add(ambient);

    this.redLight = new THREE.PointLight('#d4121a', 3.5, 14, 1.4);
    this.redLight.position.set(0, 0, 2.0);
    this.scene.add(this.redLight);

    this.goldLight = new THREE.PointLight('#ffd27d', 2.2, 16, 1.3);
    this.goldLight.position.set(2, 2, 3.5);
    this.scene.add(this.goldLight);
  }

  async init() {
    const loader = new THREE.TextureLoader();

    // Wide comic page backing sheet covering 21:9 and 32:9 ultrawide displays
    const pageGeo = new THREE.PlaneGeometry(26, 18);
    const pageMat = new THREE.MeshStandardMaterial({
      color: '#0e0b0c',
      roughness: 0.9,
      metalness: 0.05,
    });
    const pageMesh = new THREE.Mesh(pageGeo, pageMat);
    pageMesh.position.set(0, -0.8, -0.2);
    this.scene.add(pageMesh);

    const textures = await Promise.all(
      PANEL_ORDER.map(
        (item) =>
          new Promise((resolve) => {
            loader.load(
              item.url,
              (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.minFilter = THREE.LinearMipmapLinearFilter;
                tex.magFilter = THREE.LinearFilter;
                resolve(tex);
              },
              undefined,
              () => resolve(null)
            );
          })
      )
    );

    const camPoints = [];
    const lookPoints = [];

    PANEL_ORDER.forEach((item, idx) => {
      const tex = textures[idx];
      const img = tex?.image;
      const imgAspect = img && img.height ? img.width / img.height : 16 / 9;

      const h = item.size;
      const w = h * imgAspect;

      // Dark ink comic panel border
      const borderGeo = new THREE.PlaneGeometry(w + 0.14, h + 0.14);
      const borderMat = new THREE.MeshBasicMaterial({ color: '#050506' });
      const borderMesh = new THREE.Mesh(borderGeo, borderMat);
      borderMesh.position.set(item.pos[0], item.pos[1], item.pos[2] - 0.01);
      borderMesh.rotation.z = item.rotZ;
      this.scene.add(borderMesh);

      // Panel artwork with subtle film grain, vignette, and golden/red tint control
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTex: { value: tex },
          uTime: { value: 0 },
          uFade: { value: 1.0 },
          uRedFocus: { value: idx === 0 ? 1.0 : 0.0 },
        },
        transparent: true,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uTex;
          uniform float uTime;
          uniform float uFade;
          uniform float uRedFocus;
          varying vec2 vUv;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }

          void main() {
            vec3 col = texture2D(uTex, vUv).rgb;
            // Subtle comic paper vignette & screen reflection
            float d = length(vUv - 0.5) * 1.35;
            col *= 1.0 - smoothstep(0.45, 1.15, d) * 0.35;

            // Deep red opening tint on Scene 1 (eyes)
            vec3 redTint = vec3(1.15, 0.28, 0.28);
            col = mix(col, col * redTint, uRedFocus * 0.75);

            // Subtle film grain
            float grain = (hash(vUv * 512.0 + fract(uTime * 12.0)) - 0.5) * 0.045;
            col += grain;

            gl_FragColor = vec4(clamp(col, 0.0, 1.0), uFade);
          }
        `,
      });

      const panelGeo = new THREE.PlaneGeometry(w, h);
      const panelMesh = new THREE.Mesh(panelGeo, mat);
      panelMesh.position.set(item.pos[0], item.pos[1], item.pos[2]);
      panelMesh.rotation.z = item.rotZ;
      this.scene.add(panelMesh);
      this.panelMaterials.push(mat);

      // Camera waypoints: Scene 1 (eyes) starts very close (z=1.15) and pulls back
      const zDist = idx === 0 ? 1.15 : idx === PANEL_ORDER.length - 1 ? 2.6 : 3.2;
      camPoints.push(new THREE.Vector3(item.pos[0], item.pos[1], item.pos[2] + zDist));
      lookPoints.push(new THREE.Vector3(item.pos[0], item.pos[1], item.pos[2]));
    });

    // Final push-in into monitor.png (9.1s -> 10.5s)
    const last = PANEL_ORDER[PANEL_ORDER.length - 1];
    camPoints.push(new THREE.Vector3(last.pos[0], last.pos[1], last.pos[2] + 0.45));
    lookPoints.push(new THREE.Vector3(last.pos[0], last.pos[1], last.pos[2]));

    this.cameraCurve = new THREE.CatmullRomCurve3(camPoints, false, 'catmullrom', 0.45);
    this.cameraCurve.arcLengthDivisions = 400;

    this.lookAtCurve = new THREE.CatmullRomCurve3(lookPoints, false, 'catmullrom', 0.45);
    this.lookAtCurve.arcLengthDivisions = 400;

    this.renderer.compile(this.scene, this.camera);
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  reset() {
    this.elapsed = 0;
    this.isComplete = false;
  }

  update(dt) {
    if (this.isComplete) return;
    this.elapsed += dt;

    const t = this.elapsed;
    if (t >= COMIC_DURATION) {
      this.isComplete = true;
      return;
    }

    const u = Math.max(0, Math.min(1, t / COMIC_DURATION));
    const camPos = this.cameraCurve.getPointAt(u);
    const lookTarget = this.lookAtCurve.getPointAt(u);
    this.camera.position.copy(camPos);
    this.camera.lookAt(lookTarget);

    // Move warm golden & red lights gently with camera
    this.redLight.position.set(camPos.x - 0.8, camPos.y + 0.3, camPos.z - 0.6);
    this.goldLight.position.set(camPos.x + 1.2, camPos.y + 0.8, camPos.z - 0.4);

    // Scene 1 (0..1.2s): dark screen fade-in + deep red eyes focus -> normalizes
    const fadeIn = t < 0.45 ? easeInOutCubic(t / 0.45) : 1.0;
    const fadeOut = t > COMIC_DURATION - 0.8 ? 1.0 - easeInOutCubic((t - (COMIC_DURATION - 0.8)) / 0.8) : 1.0;
    const redFocus = t < 1.2 ? 1.0 - easeInOutCubic(t / 1.2) : 0.0;

    this.panelMaterials.forEach((mat, idx) => {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uFade.value = fadeIn * fadeOut;
      if (idx === 0) {
        mat.uniforms.uRedFocus.value = redFocus;
      }
    });

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.scene?.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    this.panelMaterials.forEach((m) => m.dispose());
    this.panelMaterials.length = 0;
    if (this.textures) {
      Object.values(this.textures).forEach((tex) => tex?.dispose?.());
    }
  }
}
