import * as THREE from 'three';
import { portfolio } from '../config/portfolio.js';
import { animationConfig } from '../config/animation.js';
import { assets } from '../config/assets.js';
import {
  loadOpenTypeFont,
  createCutoutPlateShapes,
  createSolidTextShapes,
  createSolidTextLetterGroups,
  findBestCorridorPoint,
  computeMinWallClearance,
  prepareCutoutPlateGeometry,
  validateGeometry,
  applyVerticalMetallicGradient,
} from '../utils/fontGeometry.js';
import {
  createBrushedSteelMaterial,
  createCinematicStudioEnvMap,
  createCrimsonBackdropShaderMaterial,
  createCorridorWallShaderMaterial,
  createGlossyCorridorFloorMaterial,
} from '../utils/materials.js';
import { WalkCharacter } from '../components/WalkCharacter.js';
import { ComicIntro } from './ComicIntro.js';
import { MonitorTransition } from './MonitorTransition.js';
import { AudioManager } from '../utils/AudioManager.js';
import { assetManager } from '../utils/AssetManager.js';

const FONT_PATHS = {
  marvel: `${import.meta.env.BASE_URL}assets/fonts/bentonsans-extracomp-black.otf`,
  studio: `${import.meta.env.BASE_URL}assets/fonts/Tungsten-Semibold.otf`,
};

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Smoothly map animation time t (0..7.5s) to arc-length parameter u (0..1).
 */
function mapTimeToSplineU(t) {
  if (t <= 0) return 0;
  if (t >= 7.5) return 1;

  if (t < 2.0) {
    return 0.18 * (t / 2.0);
  }
  if (t < 4.0) {
    const k = (t - 2.0) / 2.0;
    return 0.18 + 0.26 * k;
  }
  if (t < 6.0) {
    const k = (t - 4.0) / 2.0;
    return 0.44 + 0.38 * easeInOutCubic(k);
  }
  const k = (t - 6.0) / 1.5;
  return 0.82 + 0.18 * easeOutCubic(k);
}

function createFallbackTexture() {
  const data = new Uint8Array([40, 8, 12, 255]);
  const tex = new THREE.DataTexture(data, 1, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class TitleScene {
  /**
   * @param {HTMLElement} container
   * @param {{
   *   quality?: 'high' | 'low',
   *   mode?: 'cinematic' | 'static' | 'cube',
   *   onReady?: () => void,
   *   onStateChange?: (state: { letterbox: boolean, showSkip: boolean }) => void
   * }} options
   */
  constructor(container, options = {}) {
    this.container = container;
    this.quality = options.quality || 'high';
    this.mode = options.mode || 'cinematic';
    this.onReady = options.onReady || (() => {});
    this.onStateChange = options.onStateChange || (() => {});
    this.onHeroProgress = options.onHeroProgress || (() => {});
    this.onKickerProgress = options.onKickerProgress || (() => {});
    this.onProgress = options.onProgress || (() => {});
    this.onNavReveal = options.onNavReveal || (() => {});
    this.onPortfolioReady = options.onPortfolioReady || (() => {});
    this.onFrameSample = options.onFrameSample || null;
    this.onQualitySample = options.onQualitySample || null;
    this.onContextLost = options.onContextLost || (() => {});

    this.timer = new THREE.Timer();
    this.timer.connect(document);

    this.elapsed = 0;
    this.replayCount = 0;
    this.isDisposed = false;
    this.rafId = null;
    this._loggedFirstFrame = false;

    this.totalWidth = 16;
    this.totalHeight = 3.6;
    this.titleCenter = new THREE.Vector3(0, 0, 0);
    this.extrudeDepth = 4.2;
    this.heroCameraZ = 30.0;

    this.corridorTextures = [];
    this.corridorWallMat = null;
    this.deepPlateGroup = null;
    this.shallowPlateGroup = null;
    this.glossyFloorMesh = null;
    this.backdropMesh = null;
    this.backdropMat = null;
    this.shadowPlane = null;
    this.farWallLight = null;
    this.sweepLight = null;
    this.mouseLight = null;
    this.mouseTarget = new THREE.Vector2(0, 0);
    this.debugCube = null;
    this.walkCharacter = null;
    this.comicIntro = null;
    this.monitorTransition = null;
    this.audioManager = new AudioManager();
    this._themeStarted = false;
    this._themeFadedOut = false;

    this._assetsLoaded = 0;
    this._assetsTotal = 23; // 2 fonts + 9 comic + 10 audio + walk + monitor
    this._fpsSmooth = 60;

    this._isHomeVisible = true;
    this._needsHeroRender = true;
    this._shadowBaked = false;
    this._initHomeVisibilityObserver();

    this.leftGroup = null;
    this.rightGroup = null;
    this.leftGroupStartX = 0;
    this.plateWidth = 8.4;
    this.plateHeight = 3.0;
    this.portfolioLetterPivots = [];
    this.portfolioBars = [];
    this.jobTitleGroup = null;
    this.jobLetterPivots = [];
    this._lastHeroAlpha = -1;
    this._lastKickerAlpha = -1;
    this._navRevealed = false;
    this._portfolioReady = false;

    this.cameraCurve = null;
    this.lookAtCurve = null;
    this.corridorPoint = { x: 0, y: 0, clearance: 0, cutoutPolys: [], islandPolys: [] };
    this.leftGroupX = 0;

    this._lastTexCycle = -1;
    this._lastLetterbox = null;
    this._lastShowSkip = null;

    this.reducedMotion =
      animationConfig.accessibility.respectReducedMotion &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this._initRenderer();
    this._initSceneAndCamera();
    this._initLights();
  }

  _getViewportSize() {
    const width = this.container.clientWidth || window.innerWidth || 1280;
    const height = this.container.clientHeight || window.innerHeight || 720;
    return { width, height: Math.max(1, height) };
  }

  _getMaxPixelRatio(quality) {
    if (quality === 'low') return 0.75;
    if (quality === 'medium') return 1.0;
    return animationConfig.performance.maxPixelRatio; // 1.5 cap for high quality
  }

  _initRenderer() {
    const { width, height } = this._getViewportSize();
    const isLow = this.quality === 'low';
    const pixelRatio = Math.min(window.devicePixelRatio || 1, this._getMaxPixelRatio(this.quality));

    if (typeof WebGL2RenderingContext === 'undefined') {
      throw new Error('WebGL 2 is not supported by this browser');
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: isLow ? false : animationConfig.performance.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = !isLow;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this._onWebGLContextLost = (e) => {
      e.preventDefault();
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      console.warn('[TitleScene] WebGL context lost');
      this.onContextLost(new Error('WebGL context lost'));
    };
    this._onWebGLContextRestored = () => {
      console.info('[TitleScene] WebGL context restored');
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this._onWebGLContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this._onWebGLContextRestored, false);

    this.container.appendChild(this.renderer.domElement);
    console.info('[TitleScene] 1. WebGLRenderer initialized', { width, height, pixelRatio });
  }

  _initSceneAndCamera() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#140103');
    this.scene.environment = createCinematicStudioEnvMap(this.renderer);

    const { width, height } = this._getViewportSize();
    // Narrow 24 deg FOV for minimal perspective distortion (near-orthographic final framing)
    this.camera = new THREE.PerspectiveCamera(24, width / height, 0.05, 160);

    this.titleGroup = new THREE.Group();
    this.scene.add(this.titleGroup);
    console.info('[TitleScene] 2. Scene, environment map, and camera initialized');
  }

  _initLights() {
    const isLow = this.quality === 'low';

    const ambient = new THREE.AmbientLight('#ffffff', 0.35);
    this.scene.add(ambient);

    // Controlled key light: near-frontal with subtle top-left offset for short contact shadows
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.15);
    keyLight.position.set(-1.2, 1.8, 30);
    keyLight.castShadow = !isLow;
    if (!isLow) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 45;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.radius = 5;
    }
    this.scene.add(keyLight);

    const goldRim = new THREE.DirectionalLight('#ffd89b', 0.55);
    goldRim.position.set(10, 5, 14);
    this.scene.add(goldRim);

    const fillLight = new THREE.DirectionalLight('#e6eaec', 0.45);
    fillLight.position.set(0, -4, 16);
    this.scene.add(fillLight);

    this.farWallLight = new THREE.PointLight('#fff0cc', 4.0, 10, 1.5);
    this.scene.add(this.farWallLight);

    this.sweepLight = new THREE.SpotLight('#ffffff', 0, 42, Math.PI / 5, 0.85, 1.1);
    this.sweepLight.position.set(-14, 3.0, 16.0);
    this.sweepLight.target.position.set(0, 0, 0);
    this.scene.add(this.sweepLight);
    this.scene.add(this.sweepLight.target);

    // Subtle mouse-responsive metallic lighting (activates after character stops)
    this.mouseLight = new THREE.PointLight('#dce4e8', 0, 48, 1.0);
    this.mouseLight.position.set(0, 0, 20);
    this.scene.add(this.mouseLight);
  }

  _initHomeVisibilityObserver() {
    const home = document.getElementById('home');
    if (!home || !('IntersectionObserver' in window)) return;
    this._homeObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          this._isHomeVisible = entry.isIntersecting;
          if (this._isHomeVisible) {
            this._needsHeroRender = true;
          }
        }
      },
      { threshold: 0.01 }
    );
    this._homeObserver.observe(home);
  }

  setPointerNDC(x, y) {
    this.mouseTarget.set(x, y);
    this._needsHeroRender = true;
  }

  /**
   * Initialize the requested mode ('cube', 'static', or 'cinematic').
   */
  async init() {
    if (this.mode === 'cube') {
      this._initDebugCube();
      this.onStateChange({ letterbox: false, showSkip: false });
      this.onReady();
      this._animate();
      return;
    }

    console.info('[TitleScene] 3. Loading fonts, textures, comic intro, and walking video...');
    const walkChar = new WalkCharacter(this.quality);
    const { width: vw, height: vh } = this._getViewportSize();
    const comicIntro =
      (this.mode === 'cinematic' || this.mode === 'comic') && !this.reducedMotion
        ? new ComicIntro(this.renderer, vw / vh)
        : null;
    const monitorTransition =
      (this.mode === 'cinematic' || this.mode === 'comic' || this.mode === 'monitor') &&
      !this.reducedMotion
        ? new MonitorTransition(this.renderer, vw / vh, this.quality)
        : null;

    const bumpProgress = (n = 1) => {
      this._assetsLoaded = Math.min(this._assetsTotal, this._assetsLoaded + n);
      this.onProgress(this._assetsLoaded, this._assetsTotal);
    };
    this.onProgress(0, this._assetsTotal);

    const [marvelFont, studioFont, textures] = await Promise.all([
      loadOpenTypeFont(FONT_PATHS.marvel).then((f) => {
        bumpProgress(1);
        return f;
      }),
      loadOpenTypeFont(FONT_PATHS.studio).then((f) => {
        bumpProgress(1);
        return f;
      }),
      this._loadAllImages(bumpProgress),
      this.mode !== 'static' ? walkChar.init().then(() => bumpProgress(1)) : Promise.resolve(),
      comicIntro ? comicIntro.init() : Promise.resolve(),
      monitorTransition ? monitorTransition.init() : Promise.resolve(),
      this.audioManager.preloadAll((n) => bumpProgress(n)),
      this.audioManager.preloadAll((n) => bumpProgress(n)),
    ]);
    this.comicIntro = comicIntro;
    this.monitorTransition = monitorTransition;

    this.corridorTextures = textures.length > 0 ? textures : [createFallbackTexture()];
    console.info('[TitleScene] 4. Fonts & textures loaded', {
      marvelGlyphs: marvelFont.glyphs.length,
      studioGlyphs: studioFont.glyphs.length,
      texturesLoaded: this.corridorTextures.length,
    });

    this._buildBackdrop();
    this._buildTitleAndCorridorGeometry(marvelFont, studioFont);
    this._computeHeroCameraDistanceFromBounds();
    this._layoutHeroElements();

    if (this.mode !== 'static') {
      this.walkCharacter = walkChar;
      this.scene.add(this.walkCharacter.group);
      this.walkCharacter.updateViewportBounds(this.camera, this.heroCameraZ, this.titleCenter);
    }

    if (this.mode === 'static' || this.reducedMotion) {
      this.camera.position.set(this.titleCenter.x, this.titleCenter.y, this.heroCameraZ);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.titleCenter.x, this.titleCenter.y, 0);
      if (this.deepPlateGroup) this.deepPlateGroup.visible = false;
      if (this.shallowPlateGroup) this.shallowPlateGroup.visible = true;
      if (this.shadowPlane) this.shadowPlane.visible = true;
      if (this.backdropMat) {
        this.backdropMat.uniforms.uOpacity.value = 1.0;
        this.backdropMesh.visible = true;
      }
      if (this.corridorWallMat) {
        this.corridorWallMat.uniforms.uCorridorMix.value = 0.0;
      }
      if (this.reducedMotion && this.walkCharacter) {
        this.walkCharacter.jumpToEnd();
        this._updateHeroTransform(8.0);
      }
      this.renderer.compile(this.scene, this.camera);
      this.onStateChange({ letterbox: false, showSkip: false });
      this._navRevealed = true;
      this._portfolioReady = true;
      if (this.leftGroup && this.reducedMotion) this.leftGroup.visible = false;
      this.onNavReveal(true);
      this.onPortfolioReady();
      this.onReady();
      this._animate();
      console.info('[TitleScene] 5. Static title mode ready');
      return;
    }

    if (this.mode === 'walk') {
      this.camera.position.set(this.titleCenter.x, this.titleCenter.y, this.heroCameraZ);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.titleCenter.x, this.titleCenter.y, 0);
      if (this.deepPlateGroup) this.deepPlateGroup.visible = false;
      if (this.shallowPlateGroup) this.shallowPlateGroup.visible = true;
      if (this.shadowPlane) this.shadowPlane.visible = true;
      if (this.backdropMat) {
        this.backdropMat.uniforms.uOpacity.value = 1.0;
        this.backdropMesh.visible = true;
      }
      this.renderer.compile(this.scene, this.camera);
      this.elapsed = 10.0;
      this.walkCharacter.start();
      this.onStateChange({ letterbox: false, showSkip: true });
      this.onReady();
      this._animate();
      console.info('[TitleScene] 5. Debug walk mode ready');
      return;
    }

    if (this.mode === 'hero') {
      this.skipIntro();
      this.onReady();
      this._animate();
      console.info('[TitleScene] 5. Debug hero mode ready');
      return;
    }

    try {
      this._buildGlossyFloor();
      this._buildCameraSpline();
      this.renderer.compile(this.scene, this.camera);
      console.info('[TitleScene] 5. Shaders compiled, starting cinematic flight');

      this.elapsed = 0;
      this._updateAnimation(0);
    } catch (corridorErr) {
      console.warn('[TitleScene] Corridor init failed, falling back to static title:', corridorErr);
      this.mode = 'static';
      this.camera.position.set(this.titleCenter.x, this.titleCenter.y, this.heroCameraZ);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.titleCenter.x, this.titleCenter.y, 0);
      if (this.deepPlateGroup) this.deepPlateGroup.visible = false;
      if (this.shallowPlateGroup) this.shallowPlateGroup.visible = true;
      if (this.shadowPlane) this.shadowPlane.visible = true;
      if (this.backdropMat) {
        this.backdropMat.uniforms.uOpacity.value = 1.0;
        this.backdropMesh.visible = true;
      }
      if (this.corridorWallMat) {
        this.corridorWallMat.uniforms.uCorridorMix.value = 0.0;
      }
      this.onStateChange({ letterbox: false, showSkip: false });
    }

    this.onReady();
    this._animate();
  }

  _initDebugCube() {
    const geo = new THREE.BoxGeometry(2.2, 2.2, 2.2);
    validateGeometry(geo, 'debugCube');
    const mat = createBrushedSteelMaterial();
    this.debugCube = new THREE.Mesh(geo, mat);
    this.scene.add(this.debugCube);
    this.camera.position.set(0, 0, 7);
    this.camera.lookAt(0, 0, 0);
    console.info('[TitleScene] Debug cube initialized');
  }

  async _loadAllImages(onOneDone = () => {}) {
    const loader = new THREE.TextureLoader();
    const urls = Object.values(assets.comic);

    const loadOne = (url) =>
      new Promise((resolve) => {
        loader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.anisotropy = this.quality === 'low' ? 2 : 4;
            onOneDone(1);
            resolve(tex);
          },
          undefined,
          (err) => {
            console.warn(`[TitleScene] Texture failed to load: ${url}`, err);
            onOneDone(1);
            resolve(null);
          }
        );
      });

    return (await Promise.all(urls.map(loadOne))).filter(Boolean);
  }

  _buildBackdrop() {
    const { width, height } = this._getViewportSize();
    const pr = this.renderer.getPixelRatio();
    this.backdropMat = createCrimsonBackdropShaderMaterial();
    this.backdropMat.uniforms.uAspect.value = width / height;
    this.backdropMat.uniforms.uResolution.value.set(width * pr, height * pr);
    this.backdropMat.uniforms.uOpacity.value = 0.0;

    // Large frustum-covering backdrop plane unaffected by scene lighting & tone mapping
    const geo = new THREE.PlaneGeometry(160, 90);
    this.backdropMesh = new THREE.Mesh(geo, this.backdropMat);
    this.backdropMesh.position.set(0, 0, -4.35);
    this.scene.add(this.backdropMesh);

    // Transparent shadow-catcher right behind the shallow 0.045-deep final title
    const shadowGeo = new THREE.PlaneGeometry(80, 45);
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.34, transparent: true });
    this.shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowPlane.position.set(0, 0, -0.12);
    this.shadowPlane.receiveShadow = true;
    this.shadowPlane.visible = false;
    this.scene.add(this.shadowPlane);
  }

  _buildTitleAndCorridorGeometry(marvelFont, studioFont) {
    const steelMat = createBrushedSteelMaterial();
    const texA = this.corridorTextures[0];
    const texB = this.corridorTextures[1] || texA;
    this.corridorWallMat = createCorridorWallShaderMaterial(texA, texB);

    const curveSegments = this.quality === 'low' ? 8 : 14;
    const bevelSegments = this.quality === 'low' ? 2 : 4;

    const marvelFontSize = 3.2;
    const plateData = createCutoutPlateShapes(
      marvelFont,
      portfolio.titleName,
      marvelFontSize,
      0.026,
      0.32,
      0.28
    );

    const halfTitleHeight = plateData.height * 0.5;

    this.corridorPoint = findBestCorridorPoint(
      plateData.cutoutOutlines,
      plateData.islandShapes,
      plateData.width,
      plateData.height
    );

    const deepExtrudeSettings = {
      depth: this.extrudeDepth,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.016,
      bevelOffset: 0,
      bevelSegments,
      curveSegments,
    };

    const shallowDepth = 0.045;
    const shallowExtrudeSettings = {
      depth: shallowDepth,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.010,
      bevelOffset: 0,
      bevelSegments,
      curveSegments,
    };

    const leftGroup = new THREE.Group();

    // A. Deep corridor geometry (visible during corridor flight)
    this.deepPlateGroup = new THREE.Group();
    const deepPlateGeo = new THREE.ExtrudeGeometry(plateData.plateShape, deepExtrudeSettings);
    prepareCutoutPlateGeometry(deepPlateGeo, plateData.width, plateData.height, this.extrudeDepth);
    applyVerticalMetallicGradient(deepPlateGeo, halfTitleHeight, 0);
    validateGeometry(deepPlateGeo, 'KALPESH_deep_plate');

    const deepPlateMesh = new THREE.Mesh(deepPlateGeo, [steelMat, this.corridorWallMat]);
    deepPlateMesh.position.z = -this.extrudeDepth;
    this.deepPlateGroup.add(deepPlateMesh);

    plateData.islandShapes.forEach((islandShape, idx) => {
      const islandGeo = new THREE.ExtrudeGeometry(islandShape, deepExtrudeSettings);
      applyVerticalMetallicGradient(islandGeo, halfTitleHeight, 0);
      validateGeometry(islandGeo, `KALPESH_deep_island_${idx}`);
      const islandMesh = new THREE.Mesh(islandGeo, [steelMat, this.corridorWallMat]);
      islandMesh.position.z = -this.extrudeDepth;
      this.deepPlateGroup.add(islandMesh);
    });
    leftGroup.add(this.deepPlateGroup);

    // B. Shallow final title geometry (1-2% of letter height, zero coplanar overlap)
    this.shallowPlateGroup = new THREE.Group();
    this.shallowPlateGroup.visible = false;

    const shallowPlateGeo = new THREE.ExtrudeGeometry(plateData.plateShape, shallowExtrudeSettings);
    applyVerticalMetallicGradient(shallowPlateGeo, halfTitleHeight, 0);
    validateGeometry(shallowPlateGeo, 'KALPESH_shallow_plate');

    const shallowPlateMesh = new THREE.Mesh(shallowPlateGeo, steelMat);
    shallowPlateMesh.position.z = -shallowDepth;
    shallowPlateMesh.castShadow = true;
    shallowPlateMesh.receiveShadow = true;
    this.shallowPlateGroup.add(shallowPlateMesh);

    plateData.islandShapes.forEach((islandShape, idx) => {
      const islandGeo = new THREE.ExtrudeGeometry(islandShape, shallowExtrudeSettings);
      applyVerticalMetallicGradient(islandGeo, halfTitleHeight, 0);
      validateGeometry(islandGeo, `KALPESH_shallow_island_${idx}`);
      const islandMesh = new THREE.Mesh(islandGeo, steelMat);
      islandMesh.position.z = -shallowDepth;
      islandMesh.castShadow = true;
      islandMesh.receiveShadow = true;
      this.shallowPlateGroup.add(islandMesh);
    });
    leftGroup.add(this.shallowPlateGroup);

    // Right section — PORTFOLIO (matching shallow depth, bevel, and vertical metallic gradient)
    const plateHeight = plateData.height;
    const barHeight = plateHeight * 0.052;
    const barGap = plateHeight * 0.068;
    const targetStudioHeight = plateHeight - 2 * barHeight - 2 * barGap;

    const unitStudio = createSolidTextLetterGroups(studioFont, portfolio.subtitle, 1.0, 0.055);
    const studioFontSize = targetStudioHeight / unitStudio.height;
    const studioData = createSolidTextLetterGroups(
      studioFont,
      portfolio.subtitle,
      studioFontSize,
      0.055
    );

    const studioExtrudeSettings = {
      depth: shallowDepth,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.010,
      bevelOffset: 0,
      bevelSegments,
      curveSegments,
    };

    const rightGroup = new THREE.Group();
    this.portfolioLetterPivots = [];
    this.portfolioBars = [];

    studioData.letters.forEach((letterInfo, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(letterInfo.centerX, 0, 0);

      letterInfo.shapes.forEach((shape, sIdx) => {
        const letterGeo = new THREE.ExtrudeGeometry(shape, studioExtrudeSettings);
        applyVerticalMetallicGradient(letterGeo, halfTitleHeight, 0);
        validateGeometry(letterGeo, `PORTFOLIO_letter_${idx}_${sIdx}`);
        const letterMesh = new THREE.Mesh(letterGeo, steelMat);
        letterMesh.position.z = -shallowDepth;
        letterMesh.castShadow = true;
        letterMesh.receiveShadow = true;
        pivot.add(letterMesh);
      });

      rightGroup.add(pivot);
      this.portfolioLetterPivots.push({
        pivot,
        localCenterX: letterInfo.centerX,
      });
    });

    const createBarMesh = (yCenter, label) => {
      const bw = studioData.width * 0.5;
      const bh = barHeight * 0.5;
      const barShape = new THREE.Shape();
      barShape.moveTo(-bw, -bh);
      barShape.lineTo(bw, -bh);
      barShape.lineTo(bw, bh);
      barShape.lineTo(-bw, bh);
      barShape.closePath();

      const barGeo = new THREE.ExtrudeGeometry(barShape, {
        ...studioExtrudeSettings,
        bevelThickness: 0.010,
        bevelSize: 0.008,
      });
      applyVerticalMetallicGradient(barGeo, halfTitleHeight, yCenter);
      validateGeometry(barGeo, label);
      const barMesh = new THREE.Mesh(barGeo, steelMat);
      barMesh.position.set(0, yCenter, -shallowDepth);
      barMesh.castShadow = true;
      barMesh.receiveShadow = true;
      return barMesh;
    };

    const barOffsetY = plateHeight * 0.5 - barHeight * 0.5;
    const topBar = createBarMesh(barOffsetY, 'PORTFOLIO_top_bar');
    const bottomBar = createBarMesh(-barOffsetY, 'PORTFOLIO_bottom_bar');
    rightGroup.add(topBar);
    rightGroup.add(bottomBar);
    this.portfolioBars.push(topBar, bottomBar);

    const sectionGap = plateHeight * 0.14;
    this.totalWidth = plateData.width + sectionGap + studioData.width;
    this.totalHeight = plateHeight;
    this.plateWidth = plateData.width;
    this.plateHeight = plateData.height;

    leftGroup.position.x = -this.totalWidth * 0.5 + plateData.width * 0.5;
    rightGroup.position.x = this.totalWidth * 0.5 - studioData.width * 0.5;
    this.leftGroupX = leftGroup.position.x;
    this.leftGroupStartX = leftGroup.position.x;
    this.leftGroup = leftGroup;
    this.rightGroup = rightGroup;

    this.titleGroup.add(leftGroup);
    this.titleGroup.add(rightGroup);

    // Build 2-line 3D metallic job title: FULL STACK / DEVELOPER (left-aligned hero)
    this._buildJobTitleGeometry(studioFont, steelMat, studioExtrudeSettings);
  }

  _buildJobTitleGeometry(font, steelMat, extrudeSettings) {
    this.jobTitleGroup = new THREE.Group();
    this.jobLetterPivots = [];

    const lineFontSize = 1.85;
    const line1 = createSolidTextLetterGroups(font, 'FULL STACK', lineFontSize, 0.065);
    const line2 = createSolidTextLetterGroups(font, 'DEVELOPER', lineFontSize, 0.065);

    const lineGap = line1.height * 0.32;
    const totalJobH = line1.height + lineGap + line2.height;
    const halfJobH = totalJobH * 0.5;
    const maxLineW = Math.max(line1.width, line2.width);

    const addLine = (lineData, yCenter, tag) => {
      // Left-align both lines to x = 0 in jobTitleGroup local space
      const alignOffsetX = lineData.width * 0.5;
      lineData.letters.forEach((letterInfo, idx) => {
        const pivot = new THREE.Group();
        pivot.position.set(letterInfo.centerX + alignOffsetX, yCenter, 0);
        pivot.rotation.y = -Math.PI * 0.5;
        pivot.visible = false;

        letterInfo.shapes.forEach((shape, sIdx) => {
          const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
          applyVerticalMetallicGradient(geo, halfJobH, yCenter);
          validateGeometry(geo, `JOB_${tag}_${idx}_${sIdx}`);
          const mesh = new THREE.Mesh(geo, steelMat);
          mesh.position.z = -0.045;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          pivot.add(mesh);
        });

        this.jobTitleGroup.add(pivot);
        this.jobLetterPivots.push(pivot);
      });
    };

    const y1 = totalJobH * 0.5 - line1.height * 0.5;
    const y2 = -totalJobH * 0.5 + line2.height * 0.5;
    addLine(line1, y1, 'L1');
    addLine(line2, y2, 'L2');

    this.jobTitleGroup.userData.width = maxLineW;
    this.jobTitleGroup.userData.height = totalJobH;
    this.scene.add(this.jobTitleGroup);
  }

  _buildGlossyFloor() {
    const floorGeo = new THREE.PlaneGeometry(this.totalWidth * 0.9, this.extrudeDepth + 3.0);
    const floorMat = createGlossyCorridorFloorMaterial();
    this.glossyFloorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.glossyFloorMesh.rotation.x = -Math.PI * 0.5;
    this.glossyFloorMesh.position.set(
      this.leftGroupX,
      -this.totalHeight * 0.5 - 0.02,
      -this.extrudeDepth * 0.5 + 0.5
    );
    this.scene.add(this.glossyFloorMesh);
  }

  _computeHeroCameraDistanceFromBounds() {
    this.titleGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.titleGroup);
    const size = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(this.titleCenter);
    this.totalWidth = size.x || this.totalWidth;
    this.totalHeight = size.y || this.totalHeight;

    const { width, height } = this._getViewportSize();
    const aspect = width / height;
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalf = Math.tan(vFovRad * 0.5);

    // Match reference: title spans ~84% on desktop, ~88% on narrow portrait
    const widthFill = aspect < 1.0 ? 0.88 : 0.84;
    const effectiveAspect = Math.min(aspect, 2.25);
    const distForWidth = (this.totalWidth / widthFill) / (2 * tanHalf * effectiveAspect);
    const distForHeight = (this.totalHeight / 0.62) / (2 * tanHalf);
    this.heroCameraZ = Math.max(distForWidth, distForHeight, 22.0);
  }

  _buildCameraSpline() {
    const cx = this.leftGroupX + this.corridorPoint.x;
    const cy = this.corridorPoint.y;
    const topWallY = this.totalHeight * 0.5;
    const tx = this.titleCenter.x;
    const ty = this.titleCenter.y;

    if (this.farWallLight) {
      this.farWallLight.position.set(cx, cy, 0.15);
    }

    this.cameraCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(cx, cy, -3.75),
        new THREE.Vector3(cx, cy, -1.65),
        new THREE.Vector3(cx, cy + 0.35, 0.65),
        new THREE.Vector3(cx * 0.75, topWallY + 1.1, 3.2),
        new THREE.Vector3(tx + (cx - tx) * 0.22, ty + topWallY * 0.38, this.heroCameraZ * 0.48),
        new THREE.Vector3(tx, ty, this.heroCameraZ),
      ],
      false,
      'catmullrom',
      0.5
    );
    this.cameraCurve.arcLengthDivisions = 400;

    this.lookAtCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(cx, cy, 1.5),
        new THREE.Vector3(cx, cy, 2.0),
        new THREE.Vector3(cx * 0.85, cy * 0.5, 0.0),
        new THREE.Vector3(tx + (cx - tx) * 0.35, ty + 0.1, -0.3),
        new THREE.Vector3(tx, ty, 0),
        new THREE.Vector3(tx, ty, 0),
      ],
      false,
      'catmullrom',
      0.5
    );
    this.lookAtCurve.arcLengthDivisions = 400;
  }

  validateFlight() {
    if (!this.cameraCurve) {
      return { valid: true, minClearance: 0, maxSpeedRatio: 1 };
    }
    const samples = 200;
    let minClearance = Infinity;
    let minStep = Infinity;
    let maxStep = 0;
    let prevPt = null;

    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const pt = this.cameraCurve.getPointAt(u);

      if (pt.z >= -this.extrudeDepth && pt.z <= 0.02) {
        const localX = pt.x - this.leftGroupX;
        const c = computeMinWallClearance(
          localX,
          pt.y,
          this.corridorPoint.cutoutPolys,
          this.corridorPoint.islandPolys
        );
        if (c < minClearance) minClearance = c;
      }

      if (prevPt) {
        const step = pt.distanceTo(prevPt);
        if (step < minStep) minStep = step;
        if (step > maxStep) maxStep = step;
      }
      prevPt = pt;
    }

    return {
      valid: minClearance > 0.08,
      minClearance: Number(minClearance.toFixed(4)),
      maxSpeedRatio: Number((maxStep / Math.max(1e-6, minStep)).toFixed(2)),
    };
  }

  resize() {
    this._needsHeroRender = true;
    const { width, height } = this._getViewportSize();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.backdropMat) {
      const pr = this.renderer.getPixelRatio();
      this.backdropMat.uniforms.uAspect.value = width / height;
      this.backdropMat.uniforms.uResolution.value.set(width * pr, height * pr);
    }

    if (this.mode === 'cube') return;

    this._computeHeroCameraDistanceFromBounds();
    if (this.mode === 'cinematic' && this.cameraCurve) {
      this._buildCameraSpline();
    }
    if (this.mode === 'static' || this.mode === 'walk' || this.reducedMotion || this.elapsed >= 7.5) {
      this.camera.position.set(this.titleCenter.x, this.titleCenter.y, this.heroCameraZ);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.titleCenter.x, this.titleCenter.y, 0);
    }
    if (this.walkCharacter) {
      this.walkCharacter.updateViewportBounds(this.camera, this.heroCameraZ, this.titleCenter);
    }
    this.comicIntro?.resize(width / height);
    this.monitorTransition?.resize(width / height);
    this._layoutHeroElements();
  }

  _layoutHeroElements() {
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const visH = 2 * Math.tan(vFovRad * 0.5) * this.heroCameraZ;
    const rawVisW = visH * this.camera.aspect;
    const visW = Math.min(rawVisW, visH * 2.1);

    const isPortrait = this.camera.aspect < 1.0;

    // Top-left permanent navigation logo target
    const navScale = isPortrait
      ? Math.min(0.26, (visW * 0.28) / this.plateWidth)
      : Math.min(0.28, (visW * 0.14) / this.plateWidth);
    const padX = visW * 0.045;
    const padY = visH * 0.055;
    this.navLogoTarget = {
      x: this.titleCenter.x - visW * 0.5 + padX + (this.plateWidth * navScale) * 0.5,
      y: this.titleCenter.y + visH * 0.5 - padY - (this.plateHeight * navScale) * 0.5,
      scale: navScale,
    };

    // Left-aligned 2-line FULL STACK / DEVELOPER heading
    if (this.jobTitleGroup) {
      const jobW = this.jobTitleGroup.userData.width || 8;
      const maxJobW = isPortrait ? visW * 0.86 : visW * 0.44;
      const jobScale = Math.min(1.0, maxJobW / jobW);
      this.jobTitleGroup.scale.setScalar(jobScale);
      this.jobTitleGroup.position.set(
        this.titleCenter.x - visW * 0.5 + padX,
        this.titleCenter.y + (isPortrait ? visH * 0.18 : visH * 0.06),
        0
      );
    }
  }

  _updateHeroTransform(videoTime) {
    // 1. KALPESH plate -> top-left navigation logo (0.4s -> 3.8s)
    if (this.leftGroup && this.navLogoTarget) {
      const pLogo = Math.max(0, Math.min(1, (videoTime - 0.4) / 3.4));
      const eLogo = easeInOutCubic(pLogo);
      this.leftGroup.position.x = THREE.MathUtils.lerp(this.leftGroupStartX, this.navLogoTarget.x, eLogo);
      this.leftGroup.position.y = THREE.MathUtils.lerp(0, this.navLogoTarget.y, eLogo);
      this.leftGroup.scale.setScalar(THREE.MathUtils.lerp(1.0, this.navLogoTarget.scale, eLogo));

      if (pLogo >= 0.99 && !this._navRevealed) {
        this._navRevealed = true;
        this.leftGroup.visible = false;
        this.onNavReveal(true);
      }
    }

    // 2. PORTFOLIO letters rotate/swing shut sequentially behind walking character (1.2s -> 4.8s)
    if (videoTime >= 1.2) {
      this.audioManager.playCue('portfolio_swing', 'metalSwing');
    }
    const nLetters = this.portfolioLetterPivots.length;
    this.portfolioLetterPivots.forEach(({ pivot }, idx) => {
      const startT = 1.2 + (idx / Math.max(1, nLetters - 1)) * 2.8;
      const dur = 0.75;
      const p = Math.max(0, Math.min(1, (videoTime - startT) / dur));
      const e = easeInOutCubic(p);
      pivot.rotation.y = e * (Math.PI * 0.5);
      pivot.scale.x = Math.max(0.01, 1.0 - e * 0.99);
      pivot.visible = p < 0.995;
    });

    // Smoothly retract horizontal metallic bars (1.4s -> 4.2s)
    const pBars = Math.max(0, Math.min(1, (videoTime - 1.4) / 2.8));
    const eBars = easeInOutCubic(pBars);
    this.portfolioBars.forEach((bar) => {
      bar.scale.x = Math.max(0.001, 1.0 - eBars);
      bar.visible = pBars < 0.995;
    });

    // 3. FULL STACK / DEVELOPER sequential letter-opening animation (4.2s -> 6.8s)
    if (videoTime >= 4.2) {
      this.audioManager.playCue('job_swing', 'metalSwing');
    }
    const nJob = this.jobLetterPivots.length;
    this.jobLetterPivots.forEach((pivot, idx) => {
      const startT = 4.2 + (idx / Math.max(1, nJob - 1)) * 2.0;
      const dur = 0.65;
      const p = Math.max(0, Math.min(1, (videoTime - startT) / dur));
      if (p <= 0.001) {
        pivot.visible = false;
        pivot.rotation.y = -Math.PI * 0.5;
        pivot.scale.x = 0.01;
      } else {
        pivot.visible = true;
        const e = easeOutCubic(p);
        pivot.rotation.y = -Math.PI * 0.5 * (1.0 - e);
        pivot.scale.x = 0.01 + 0.99 * e;
      }
    });

    // 4. Hero description & buttons fade-in (6.2s -> 7.8s)
    const heroAlpha = Math.max(0, Math.min(1, (videoTime - 6.2) / 1.6));
    if (Math.abs(heroAlpha - this._lastHeroAlpha) > 0.005) {
      this._lastHeroAlpha = heroAlpha;
      this.onHeroProgress(easeOutCubic(heroAlpha));
    }

    // 4b. Introductory kicker ("HELLO, I'M KALPESH") reveals only after heading finishes (6.8s -> 7.6s)
    const kickerAlpha = Math.max(0, Math.min(1, (videoTime - 6.8) / 0.8));
    if (Math.abs(kickerAlpha - this._lastKickerAlpha) > 0.005) {
      this._lastKickerAlpha = kickerAlpha;
      this.onKickerProgress(easeOutCubic(kickerAlpha));
    }

    if (
      !this._portfolioReady &&
      this._navRevealed &&
      (videoTime >= 7.8 || (this.walkCharacter && this.walkCharacter.isFinished))
    ) {
      this._portfolioReady = true;
      this.onPortfolioReady();
    }

    // 5. Subtle interactive mouse-responsive metallic lighting after character stops
    if (this.mouseLight) {
      const active = videoTime >= 7.8 ? 1.0 : 0.0;
      if (active && !this._themeFadedOut) {
        this._themeFadedOut = true;
        this.audioManager.fadeOutTheme(2.2);
      }
      this.mouseLight.intensity = THREE.MathUtils.lerp(
        this.mouseLight.intensity,
        active * 0.45,
        0.08
      );
      const tx = this.mouseTarget.x * 8.0;
      const ty = this.mouseTarget.y * 5.0;
      this.mouseLight.position.x = THREE.MathUtils.lerp(this.mouseLight.position.x, tx, 0.08);
      this.mouseLight.position.y = THREE.MathUtils.lerp(this.mouseLight.position.y, ty, 0.08);
    }
  }

  _resetHeroTransform() {
    if (this.leftGroup) {
      this.leftGroup.visible = true;
      this.leftGroup.position.set(this.leftGroupStartX, 0, 0);
      this.leftGroup.scale.setScalar(1.0);
    }
    this.portfolioLetterPivots.forEach(({ pivot }) => {
      pivot.rotation.y = 0;
      pivot.scale.x = 1.0;
      pivot.visible = true;
    });
    this.portfolioBars.forEach((bar) => {
      bar.scale.x = 1.0;
      bar.visible = true;
    });
    this.jobLetterPivots.forEach((pivot) => {
      pivot.rotation.y = -Math.PI * 0.5;
      pivot.scale.x = 0.01;
      pivot.visible = false;
    });
    if (this.mouseLight) {
      this.mouseLight.intensity = 0;
    }
    this._lastHeroAlpha = 0;
    this._lastKickerAlpha = 0;
    this._navRevealed = false;
    this.onHeroProgress(0);
    this.onKickerProgress(0);
    this.onNavReveal(false);
  }

  setQuality(quality) {
    if (quality === this.quality) return;
    this.quality = quality;
    this._needsHeroRender = true;
    const isLow = quality === 'low';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._getMaxPixelRatio(quality)));
    this.renderer.shadowMap.enabled = !isLow;
    this.walkCharacter?.setQuality(quality);
    if (this.backdropMat) {
      const { width, height } = this._getViewportSize();
      const pr = this.renderer.getPixelRatio();
      this.backdropMat.uniforms.uResolution.value.set(width * pr, height * pr);
    }
  }

  skipIntro() {
    if (this.mode === 'static' || this.mode === 'cube' || this._portfolioReady) return;
    assetManager.cancelOptional();
    if (this.comicIntro) {
      this.comicIntro.isComplete = true;
    }
    if (this.monitorTransition) {
      this.monitorTransition.isComplete = true;
      this.monitorTransition.releaseRenderTarget();
    }
    this.elapsed = 18.2;
    this.audioManager.stopAll();
    if (this.mode === 'cinematic' || this.mode === 'comic' || this.mode === 'monitor' || this.mode === 'hero') {
      this._updateAnimation(0);
    }
    if (this.walkCharacter) {
      this.walkCharacter.jumpToEnd();
      this._updateHeroTransform(8.0);
    }
    this._lastHeroAlpha = 1;
    this._lastKickerAlpha = 1;
    this.onHeroProgress(1);
    this.onKickerProgress(1);
    this._navRevealed = true;
    this._portfolioReady = true;
    if (this.leftGroup) this.leftGroup.visible = false;
    this.onNavReveal(true);
    this.onPortfolioReady();
    this.onStateChange({ letterbox: false, showSkip: false });
  }

  replay() {
    if (this.mode === 'walk') {
      this.elapsed = 10.0;
      this._portfolioReady = false;
      this._resetHeroTransform();
      this.walkCharacter?.reset();
      this.walkCharacter?.start();
      this.onStateChange({ letterbox: false, showSkip: true });
      return;
    }
    if (this.mode !== 'cinematic' && this.mode !== 'comic' && this.mode !== 'monitor') return;
    this.replayCount++;
    this.audioManager.resetCues();
    this._themeStarted = false;
    this._themeFadedOut = false;
    this._navRevealed = false;
    this._portfolioReady = false;
    this.onNavReveal(false);
    this._shadowBaked = false;
    this._needsHeroRender = true;
    this.renderer.shadowMap.autoUpdate = true;
    this.comicIntro?.reset();
    this.monitorTransition?.reset();
    this.elapsed = 0;
    this._lastTexCycle = -1;
    this._resetHeroTransform();
    this.walkCharacter?.reset();
    this._updateAnimation(0);
  }

  renderCorridorPortal(renderTarget, portalCamera, progress) {
    const startPos = this.cameraCurve.getPointAt(0);
    const startLook = this.lookAtCurve.getPointAt(0);

    // Match incoming monitor camera direction & hand off smoothly at z = -3.75
    portalCamera.fov = this.camera.fov;
    portalCamera.aspect = renderTarget.width / renderTarget.height;
    portalCamera.updateProjectionMatrix();
    portalCamera.position.set(
      startPos.x,
      startPos.y,
      THREE.MathUtils.lerp(-4.08, startPos.z, progress)
    );
    portalCamera.lookAt(startLook);

    if (this.deepPlateGroup) this.deepPlateGroup.visible = true;
    if (this.shallowPlateGroup) this.shallowPlateGroup.visible = false;
    if (this.shadowPlane) this.shadowPlane.visible = false;
    if (this.backdropMesh) this.backdropMesh.visible = false;
    if (this.glossyFloorMesh) {
      this.glossyFloorMesh.visible = true;
      this.glossyFloorMesh.material.opacity = 0.92;
    }
    if (this.corridorWallMat) {
      this.corridorWallMat.uniforms.uCorridorMix.value = 1.0;
      this.corridorWallMat.uniforms.uFarGlow.value = 1.0;
      this.corridorWallMat.uniforms.uTime.value = progress * 0.5;
    }

    this.renderer.setRenderTarget(renderTarget);
    this.renderer.render(this.scene, portalCamera);
  }

  _updateAnimation(dt) {
    this.elapsed += dt;
    const t = this.elapsed;

    const u = mapTimeToSplineU(t);
    const camPos = this.cameraCurve.getPointAt(u);
    const lookTarget = this.lookAtCurve.getPointAt(u);
    this.camera.position.copy(camPos);
    this.camera.lookAt(lookTarget);

    if (this.corridorWallMat && this.corridorTextures.length > 0) {
      const transitionDur = animationConfig.corridor.pictureTransition;
      const cycle = Math.floor(t / transitionDur);
      const cycleMix = (t % transitionDur) / transitionDur;

      if (cycle !== this._lastTexCycle) {
        this._lastTexCycle = cycle;
        const n = this.corridorTextures.length;
        this.corridorWallMat.uniforms.uTexA.value = this.corridorTextures[cycle % n];
        this.corridorWallMat.uniforms.uTexB.value = this.corridorTextures[(cycle + 1) % n];
      }

      this.corridorWallMat.uniforms.uMix.value = cycleMix;
      this.corridorWallMat.uniforms.uTime.value = t;

      const farGlow = t < 1.5 ? 1.0 : t < 3.6 ? 1.0 - easeOutCubic((t - 1.5) / 2.1) : 0.0;
      this.corridorWallMat.uniforms.uFarGlow.value = farGlow;
      if (this.farWallLight) {
        this.farWallLight.intensity = farGlow * 4.5;
      }

      const corridorMix =
        t < 4.2 ? 1.0 : t < 6.2 ? 1.0 - easeInOutCubic((t - 4.2) / 2.0) : 0.0;
      this.corridorWallMat.uniforms.uCorridorMix.value = corridorMix;
    }

    // Seamless transition from deep corridor geometry to shallow final title at t = 6.2s
    const useShallow = t >= 6.2;
    if (useShallow) {
      this.audioManager.playCue('title_metal_reveal', 'metalReveal');
    }
    if (this.deepPlateGroup) this.deepPlateGroup.visible = !useShallow;
    if (this.shallowPlateGroup) this.shallowPlateGroup.visible = useShallow;
    if (this.shadowPlane) this.shadowPlane.visible = useShallow;

    if (this.glossyFloorMesh) {
      const floorAlpha = t < 4.2 ? 0.92 : t < 6.0 ? 0.92 * (1 - easeOutCubic((t - 4.2) / 1.8)) : 0.0;
      this.glossyFloorMesh.material.opacity = floorAlpha;
      this.glossyFloorMesh.visible = floorAlpha > 0.01;
    }

    if (this.backdropMat && this.backdropMesh) {
      const bgAlpha = t < 4.0 ? 0.0 : t < 6.2 ? easeOutCubic((t - 4.0) / 2.2) : 1.0;
      this.backdropMat.uniforms.uOpacity.value = bgAlpha;
      this.backdropMesh.visible = bgAlpha > 0.01;
    }

    if (this.sweepLight) {
      if (t >= 7.5 && t <= 9.0) {
        const s = easeInOutCubic((t - 7.5) / 1.5);
        this.sweepLight.position.x = THREE.MathUtils.lerp(-14, 14, s);
        this.sweepLight.intensity = Math.sin(s * Math.PI) * 2.2;
      } else {
        this.sweepLight.intensity = 0;
      }
    }

    // 10.0s–18.0s: Real character entry after 1s title hold (9.0s–10.0s)
    if (this.walkCharacter && t >= 10.0) {
      if (!this.walkCharacter.isStarted) {
        this.walkCharacter.start();
      }
      this.walkCharacter.update();
      this._updateHeroTransform(this.walkCharacter.getVideoTime());
    }

    const letterbox = !this._portfolioReady && t < 8.6;
    const showSkip = !this._portfolioReady && t < 18.0 && !(this.walkCharacter && this.walkCharacter.isFinished);
    if (letterbox !== this._lastLetterbox || showSkip !== this._lastShowSkip) {
      this._lastLetterbox = letterbox;
      this._lastShowSkip = showSkip;
      this.onStateChange({ letterbox, showSkip });
    }
  }

  getDiagnostics() {
    let stage = 'hero';
    let stageElapsed = 0;
    let stageDuration = 0;
    let masterElapsed = 0;

    if (this.mode === 'static' || this.mode === 'hero' || this.mode === 'cube') {
      stage = this.mode;
    } else if (this.comicIntro && !this.comicIntro.isComplete) {
      stage = 'comic';
      stageElapsed = this.comicIntro.elapsed;
      stageDuration = 10.5;
      masterElapsed = stageElapsed;
    } else if (this.monitorTransition && !this.monitorTransition.isComplete) {
      stage = 'monitor';
      stageElapsed = this.monitorTransition.elapsed;
      stageDuration = 2.6;
      masterElapsed = 10.5 + stageElapsed;
    } else if (this.elapsed < 6.0) {
      stage = 'corridor';
      stageElapsed = this.elapsed;
      stageDuration = 6.0;
      masterElapsed = 13.1 + stageElapsed;
    } else if (this.elapsed < 10.0) {
      stage = 'title';
      stageElapsed = this.elapsed - 6.0;
      stageDuration = 4.0;
      masterElapsed = 13.1 + this.elapsed;
    } else if (this.elapsed < 18.0 && !(this.walkCharacter && this.walkCharacter.isFinished)) {
      stage = 'walk';
      stageElapsed = this.walkCharacter ? this.walkCharacter.getVideoTime() : this.elapsed - 10.0;
      stageDuration = 8.0;
      masterElapsed = 23.1 + stageElapsed;
    } else {
      stage = 'hero';
      stageElapsed = Math.max(0, this.elapsed - 18.0);
      stageDuration = 0;
      masterElapsed = 31.1 + stageElapsed;
    }

    const audioStatus = this.audioManager.isMuted
      ? 'muted'
      : this.audioManager.isUnlocked
        ? 'unlocked'
        : 'suspended';

    const v = this.walkCharacter?.video;
    const videoStatus = !v
      ? 'none'
      : v.ended || this.walkCharacter?.isFinished
        ? 'ended'
        : v.paused
          ? `paused (${v.currentTime.toFixed(1)}s)`
          : `playing (${v.currentTime.toFixed(1)}s)`;

    return {
      stage,
      stageElapsed: Number(stageElapsed.toFixed(2)),
      stageDuration,
      masterElapsed: Number(masterElapsed.toFixed(2)),
      fps: Math.round(this._fpsSmooth),
      audioStatus,
      videoStatus,
      assetsLoaded: this._assetsLoaded,
      assetsTotal: this._assetsTotal,
    };
  }

  _animate(timestamp) {
    if (this.isDisposed) return;
    this.rafId = requestAnimationFrame((ts) => this._animate(ts));

    this.timer.update(timestamp);
    const rawDt = this.timer.getDelta();
    if (rawDt > 0) {
      const instFps = 1 / rawDt;
      this._fpsSmooth = this._fpsSmooth * 0.9 + Math.min(120, instFps) * 0.1;
    }
    const dt = Math.min(rawDt, 0.05);

    if (this.mode === 'cube' && this.debugCube) {
      this.debugCube.rotation.x += dt * 0.8;
      this.debugCube.rotation.y += dt * 1.1;
    } else if (this.mode === 'walk' && this.walkCharacter) {
      this.elapsed += dt;
      this.walkCharacter.update();
      this._updateHeroTransform(this.walkCharacter.getVideoTime());
      if (this.walkCharacter.isFinished) {
        this.onStateChange({ letterbox: false, showSkip: false });
      }
    } else if (
      (this.mode === 'cinematic' || this.mode === 'comic' || this.mode === 'monitor') &&
      !this.reducedMotion
    ) {
      if (this.comicIntro && !this.comicIntro.isComplete) {
        this.onStateChange({ letterbox: true, showSkip: true });
        if (!this._themeStarted) {
          this._themeStarted = true;
          this.audioManager.startTheme(9.0);
        }
        const ct = this.comicIntro.elapsed;
        this.audioManager.playCue('comic_eyes', 'bassRumble');
        if (ct >= 1.2) this.audioManager.playCue('comic_flip_1', 'comicFlip');
        if (ct >= 2.3) this.audioManager.playCue('comic_keyboard', 'keyboard');
        if (ct >= 3.4) this.audioManager.playCue('comic_coffee', 'coffeeImpact');
        if (ct >= 4.5) this.audioManager.playCue('comic_zap', 'electricZap');
        if (ct >= 5.6) this.audioManager.playCue('comic_key', 'keyImpact');
        if (ct >= 6.7) this.audioManager.playCue('comic_flip_2', 'comicFlip');

        this.comicIntro.update(dt);
        return;
      }
      if (this.monitorTransition && !this.monitorTransition.isComplete) {
        this.onStateChange({ letterbox: true, showSkip: true });
        if (!this._themeStarted) {
          this._themeStarted = true;
          this.audioManager.startTheme(19.5);
        }
        this.audioManager.playCue('monitor_whoosh', 'cameraWhoosh');
        this.monitorTransition.update(dt, (rt, cam, p) => this.renderCorridorPortal(rt, cam, p));
        return;
      }
      this._updateAnimation(dt);
    }

    // Pause WebGL rendering when #home is scrolled completely offscreen
    if (!this._isHomeVisible) {
      return;
    }

    // In settled hero state, skip redundant renders unless pointer/resize/quality marked dirty
    const isHeroSettled =
      this.mode === 'static' ||
      this.mode === 'hero' ||
      this.reducedMotion ||
      (this.walkCharacter && this.walkCharacter.isFinished && this.elapsed >= 18.0);

    if (isHeroSettled) {
      // Bake shadow map once when hero settles to avoid per-frame shadow pass on Iris Pro 5200
      if (!this._shadowBaked && this.renderer.shadowMap.enabled) {
        this._shadowBaked = true;
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.shadowMap.autoUpdate = false;
      }

      if (this.mouseLight) {
        const tx = this.mouseTarget.x * 8.0;
        const ty = this.mouseTarget.y * 5.0;
        const dx = Math.abs(this.mouseLight.position.x - tx);
        const dy = Math.abs(this.mouseLight.position.y - ty);
        if (dx > 0.01 || dy > 0.01) {
          this._needsHeroRender = true;
        }
      }

      if (!this._needsHeroRender) {
        return;
      }
      this._needsHeroRender = false;
    }

    this.renderer.render(this.scene, this.camera);

    const sampleNow = performance.now();
    if (this.onQualitySample) {
      this.onQualitySample(sampleNow, !isHeroSettled, this.getDiagnostics().stage);
    }
    if (this.onFrameSample) {
      this.onFrameSample(sampleNow, this.renderer);
    }

    if (!this._loggedFirstFrame) {
      this._loggedFirstFrame = true;
      console.info('[TitleScene] 6. First frame rendered', {
        calls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
      });
    }
  }

  dispose() {
    this.isDisposed = true;
    this._homeObserver?.disconnect();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.audioManager?.dispose();
    this.comicIntro?.dispose();
    this.monitorTransition?.dispose();
    this.walkCharacter?.dispose();
    this.timer.dispose();
    this.scene?.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.corridorTextures.forEach((tex) => tex?.dispose?.());
    this.corridorTextures.length = 0;
    this.scene?.environment?.dispose?.();
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this._onWebGLContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this._onWebGLContextRestored);
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
