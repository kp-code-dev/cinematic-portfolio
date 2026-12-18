import * as THREE from 'three';

/**
 * Create procedural brushed stainless-steel textures with fine horizontal grain.
 * @returns {{ colorMap: THREE.CanvasTexture, roughnessMap: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }}
 */
export function createBrushedSteelTextures() {
  const width = 1024;
  const height = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d');

  // Neutral near-1.0 base so vertexColors (#B9BDBB..#687576) control the exact tone
  cCtx.fillStyle = '#f2f3f4';
  cCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#737373';
  rCtx.fillRect(0, 0, width, height);

  // Deterministic pseudo-random for consistent grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Fine horizontal brushed streaks (subtle ±5% grain)
  for (let y = 0; y < height; y++) {
    const baseShade = 238 + Math.floor((rand() - 0.5) * 16);
    const roughShade = 110 + Math.floor((rand() - 0.5) * 26);

    cCtx.fillStyle = `rgb(${baseShade}, ${baseShade}, ${baseShade})`;
    cCtx.fillRect(0, y, width, 1);

    rCtx.fillStyle = `rgb(${roughShade}, ${roughShade}, ${roughShade})`;
    rCtx.fillRect(0, y, width, 1);
  }

  // Micro horizontal hairlines for anisotropic stainless-steel look
  for (let i = 0; i < 4200; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 30 + rand() * 220;
    const bright = rand() > 0.5;
    const alpha = 0.03 + rand() * 0.07;

    cCtx.fillStyle = bright
      ? `rgba(255, 255, 255, ${alpha})`
      : `rgba(140, 146, 148, ${alpha})`;
    cCtx.fillRect(x, y, len, 1);

    rCtx.fillStyle = bright
      ? `rgba(85, 85, 85, ${alpha})`
      : `rgba(145, 145, 145, ${alpha})`;
    rCtx.fillRect(x, y, len, 1);
  }

  const configure = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    // ExtrudeGeometry uses world-space UVs; scale repeat to match logo size
    tex.repeat.set(0.35, 0.35);
    tex.anisotropy = 8;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  const colorMap = configure(colorCanvas, true);
  const roughnessMap = configure(roughCanvas, false);

  return {
    colorMap,
    roughnessMap,
    bumpMap: roughnessMap,
  };
}

/**
 * Create the calibrated brushed stainless-steel PBR material for the 3D title.
 * Uses vertexColors for the smooth vertical silver-grey gradient (#B9BDBB -> #687576).
 * @returns {THREE.MeshStandardMaterial}
 */
export function createBrushedSteelMaterial() {
  const { colorMap, roughnessMap, bumpMap } = createBrushedSteelTextures();

  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    vertexColors: true,
    map: colorMap,
    roughnessMap,
    bumpMap,
    bumpScale: 0.0025,
    metalness: 0.85,
    roughness: 0.45,
    envMapIntensity: 0.5,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  });
}

/**
 * Create a controlled studio environment map with soft, even panels
 * (no harsh white center hotspot or dark mirror patches).
 * @param {THREE.WebGLRenderer} renderer
 * @returns {THREE.Texture}
 */
export function createCinematicStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#303436');

  const addPanel = (color, intensity, pos, size, lookAt = new THREE.Vector3(0, 0, 0)) => {
    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt);
    envScene.add(mesh);
  };

  // Soft overhead & angled studio fill panels (no central white hotspot)
  addPanel('#e8ecee', 1.35, [-6, 8, 8], [12, 5]);
  addPanel('#e2e6e8', 1.15, [7, 7, 7], [10, 5]);
  addPanel('#c8cfd2', 0.9, [0, -7, 6], [16, 5]);
  addPanel('#b8bfc2', 0.85, [-10, 1, 4], [6, 10]);

  const rt = pmrem.fromScene(envScene, 0.05);
  pmrem.dispose();
  return rt.texture;
}

/**
 * Create a circular radial crimson background shader unaffected by scene lighting & exposure.
 * Colour stops:
 *   0%:   #F00000
 *   30%:  #D90000
 *   55%:  #A50000
 *   80%:  #590000
 *   100%: #200000
 * Includes subtle dithering to eliminate gradient banding.
 * @returns {THREE.ShaderMaterial}
 */
export function createCrimsonBackdropShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 1.0 },
      uAspect: { value: 16 / 9 },
      uResolution: { value: new THREE.Vector2(1280, 720) },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uAspect;
      uniform vec2 uResolution;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        // Screen-space circular radial distance centered at 50% 50% of the viewport
        vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
        vec2 d = (screenUv - 0.5) * vec2(uAspect, 1.0);
        float maxR = length(vec2(0.5 * uAspect, 0.5));
        float r = clamp(length(d) / maxR, 0.0, 1.0);

        vec3 c0 = vec3(0.9412, 0.0, 0.0); // #F00000 at 0%
        vec3 c1 = vec3(0.8510, 0.0, 0.0); // #D90000 at 30%
        vec3 c2 = vec3(0.6471, 0.0, 0.0); // #A50000 at 55%
        vec3 c3 = vec3(0.3490, 0.0, 0.0); // #590000 at 80%
        vec3 c4 = vec3(0.1255, 0.0, 0.0); // #200000 at 100%

        vec3 col = c0;
        if (r < 0.30) {
          col = mix(c0, c1, smoothstep(0.0, 0.30, r));
        } else if (r < 0.55) {
          col = mix(c1, c2, smoothstep(0.30, 0.55, r));
        } else if (r < 0.80) {
          col = mix(c2, c3, smoothstep(0.55, 0.80, r));
        } else {
          col = mix(c3, c4, smoothstep(0.80, 1.0, r));
        }

        // Subtle 8-bit dithering to prevent visible gradient banding
        col += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), uOpacity);
      }
    `,
  });
}

/**
 * Lightweight GLSL shader for the interior hollow-letter corridor walls.
 * Features:
 * - Softening & golden-light dissolve of current image (uTexA)
 * - Luminance-first emergence & sharpening of next image (uTexB)
 * - Subtle UV drift, controlled brightness, far-wall golden glow, & red metallic reflections
 * - Smooth transition into dark-crimson brushed metal when title reveals (uCorridorMix -> 0)
 *
 * @param {THREE.Texture} texA
 * @param {THREE.Texture} texB
 * @returns {THREE.ShaderMaterial}
 */
export function createCorridorWallShaderMaterial(texA, texB) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTexA: { value: texA },
      uTexB: { value: texB },
      uMix: { value: 0.0 },
      uTime: { value: 0.0 },
      uFarGlow: { value: 1.0 },
      uCorridorMix: { value: 1.0 },
      uTexelSize: { value: new THREE.Vector2(1 / 512, 1 / 512) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexA;
      uniform sampler2D uTexB;
      uniform float uMix;
      uniform float uTime;
      uniform float uFarGlow;
      uniform float uCorridorMix;
      uniform vec2 uTexelSize;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      // Lightweight 5-tap blur compatible with Intel Iris Pro 5200
      vec3 sampleSoft(sampler2D tex, vec2 uv, float radius) {
        vec2 off = uTexelSize * radius;
        vec3 c = texture2D(tex, uv).rgb * 0.36;
        c += texture2D(tex, uv + vec2(off.x, 0.0)).rgb * 0.16;
        c += texture2D(tex, uv - vec2(off.x, 0.0)).rgb * 0.16;
        c += texture2D(tex, uv + vec2(0.0, off.y)).rgb * 0.16;
        c += texture2D(tex, uv - vec2(0.0, off.y)).rgb * 0.16;
        return c;
      }

      void main() {
        // Subtle continuous drift without distorting aspect ratio
        vec2 drift = vec2(uTime * 0.014, sin(uTime * 0.25) * 0.008);
        vec2 uv = fract(vUv + drift);

        float m = clamp(uMix, 0.0, 1.0);

        // 1. Current image softens as transition begins
        float blurA = smoothstep(0.0, 0.65, m) * 5.0;
        vec3 colA = sampleSoft(uTexA, uv, blurA);

        // 2. Colours dissolve into warm golden light
        vec3 goldLight = vec3(1.0, 0.78, 0.34);
        float goldDissolve = smoothstep(0.15, 0.75, m) * (1.0 - smoothstep(0.75, 1.0, m));
        colA = mix(colA, goldLight * (0.45 + 0.55 * dot(colA, vec3(0.299, 0.587, 0.114))), smoothstep(0.1, 0.7, m));

        // 3. Next image sharpens from soft to crisp
        float blurB = (1.0 - smoothstep(0.35, 1.0, m)) * 5.0;
        vec3 colB = sampleSoft(uTexB, uv, blurB);

        // 4. Bright regions of next image appear first
        float lumB = dot(colB, vec3(0.299, 0.587, 0.114));
        float revealB = smoothstep(1.05 - m * 1.35, 1.2 - m * 0.95, lumB);
        revealB = mix(revealB, 1.0, smoothstep(0.65, 1.0, m));

        vec3 imgCol = mix(colA, colB, clamp(revealB * m * 1.25, 0.0, 1.0));
        imgCol += goldLight * goldDissolve * 0.22;

        // Controlled brightness so faces/images are never overexposed
        imgCol = clamp(imgCol * 0.78, 0.0, 0.88);

        // Corridor lighting: dim side walls + subtle crimson reflection + far-wall golden-white glow
        float depthNorm = clamp(vUv.y, 0.0, 1.0); // 0 = start (-depth), 1 = far end (z=0)
        float sideDim = 0.22 + 0.58 * smoothstep(0.05, 0.88, depthNorm);
        vec3 redBounce = vec3(0.24, 0.02, 0.03) * (0.4 + 0.6 * abs(vWorldNormal.x));
        vec3 farLight = vec3(1.0, 0.91, 0.72) * pow(depthNorm, 3.2) * uFarGlow * 0.75;

        vec3 corridorColor = imgCol * sideDim + redBounce + farLight;

        // Final title metallic interior wall color (dark brushed steel with subtle crimson tint)
        float viewShade = 0.45 + 0.55 * abs(vWorldNormal.y);
        vec3 metalWallColor = vec3(0.42, 0.36, 0.37) * viewShade + vec3(0.10, 0.01, 0.02);

        vec3 finalCol = mix(metalWallColor, corridorColor, uCorridorMix);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

/**
 * Lightweight dark glossy floor material for subtle corridor reflections.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createGlossyCorridorFloorMaterial() {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#140305'),
    roughness: 0.16,
    metalness: 0.68,
    envMapIntensity: 0.9,
    transparent: true,
    opacity: 0.92,
  });
}

