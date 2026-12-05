import * as THREE from 'three';

/**
 * Photorealistic Pet-Portrait Studio Lighting & Procedural HDRI Engine
 * Generates bespoke high-dynamic-range studio softbox lightboxes via PMREMGenerator
 * plus sculpted 3-point + dual-rim directional lighting, eye catchlights,
 * real-time shadow-catching floor, and per-cat exposure calibration.
 */

export const LIGHTING_PRESETS = {
  portrait: {
    id: 'portrait',
    iconName: 'portrait',
    i18nKey: 'envPortrait',
    // Warm Dark studio velvet backdrop harmonized with the Warm Dark UI ramp
    bgCenter: '#2c2622',
    bgMid: '#181614',
    bgEdge: '#0f0e0d',
    haloColor: 'rgba(255, 206, 152, 0.12)',
    exposure: 0.96,
    envIntensity: 0.42,
    cushionTint: 0x9c8c80,
    floorShadowOpacity: 0.48,
    floorPoolColor: 'rgba(255, 224, 190, 0.13)',
    // Sculpted 3-point portrait studio rig (crisp volume & deep velvety blacks, zero washout!)
    key: { color: 0xfff2e0, intensity: 2.05, pos: [1.75, 1.85, 1.18] },
    fill: { color: 0x8fb8f5, intensity: 0.34, pos: [-1.95, 0.85, 0.85] },
    rim: { color: 0xffd09b, intensity: 1.38, pos: [-1.05, 1.45, -1.85] },
    rim2: { color: 0xa8c8ff, intensity: 0.32, pos: [1.45, 1.05, -1.60] },
    hemi: { sky: 0xffe8d2, ground: 0x120f14, intensity: 0.18 },
    eyeGlint: { color: 0xffffff, intensity: 0.38, pos: [-0.26, 0.46, 0.96] },
    // Balanced HDRI Softbox Lightbox (clean eye catchlights without flooding dark fur!)
    hdri: {
      roomWall: [0.035, 0.032, 0.04],
      roomFloor: [0.02, 0.018, 0.02],
      roomCeiling: [0.055, 0.052, 0.06],
      panels: [
        { pos: [3.4, 3.6, 2.6], lookAt: [0, 0.2, 0], size: [2.4, 1.9], color: [1.0, 0.94, 0.86], power: 3.4 },
        { pos: [-1.4, 2.1, 4.1], lookAt: [0, 0.25, 0], size: [0.55, 0.42], color: [1.0, 0.99, 0.97], power: 4.5 },
        { pos: [0.0, 5.2, -0.4], lookAt: [0, 0.2, 0], size: [3.2, 0.8], color: [1.0, 0.95, 0.88], power: 2.2 },
        { pos: [-2.6, 2.6, -3.8], lookAt: [0, 0.2, 0], size: [2.2, 2.0], color: [1.0, 0.82, 0.64], power: 3.8 },
        { pos: [-4.4, 1.6, 1.4], lookAt: [0, 0.2, 0], size: [2.8, 2.2], color: [0.62, 0.78, 1.0], power: 1.0 },
      ],
    },
  },

  sunset: {
    id: 'sunset',
    iconName: 'sunset',
    i18nKey: 'envSunset',
    // Golden-hour window sunlight with deep twilight-plum shadows
    bgCenter: '#462a24',
    bgMid: '#211622',
    bgEdge: '#0c0914',
    haloColor: 'rgba(255, 166, 92, 0.20)',
    exposure: 0.98,
    envIntensity: 0.44,
    cushionTint: 0xa68773,
    floorShadowOpacity: 0.52,
    floorPoolColor: 'rgba(255, 178, 108, 0.16)',
    key: { color: 0xffb268, intensity: 2.35, pos: [2.15, 1.18, 0.92] },
    fill: { color: 0x7398ff, intensity: 0.42, pos: [-1.85, 1.15, 1.15] },
    rim: { color: 0xff853b, intensity: 1.68, pos: [-1.25, 1.15, -1.85] },
    rim2: { color: 0xb88eff, intensity: 0.42, pos: [0.65, 1.65, -1.75] },
    hemi: { sky: 0xffcfa0, ground: 0x161020, intensity: 0.18 },
    eyeGlint: { color: 0xffe4c4, intensity: 0.42, pos: [0.42, 0.36, 0.92] },
    hdri: {
      roomWall: [0.05, 0.032, 0.06],
      roomFloor: [0.025, 0.015, 0.025],
      roomCeiling: [0.06, 0.05, 0.10],
      panels: [
        { pos: [4.2, 2.0, 1.6], lookAt: [0, 0.2, 0], size: [2.2, 2.5], color: [1.0, 0.68, 0.38], power: 4.2 },
        { pos: [3.6, 2.4, 2.6], lookAt: [0, 0.25, 0], size: [0.6, 0.6], color: [1.0, 0.86, 0.68], power: 5.0 },
        { pos: [-2.4, 2.1, -3.9], lookAt: [0, 0.2, 0], size: [2.6, 1.9], color: [1.0, 0.56, 0.28], power: 4.0 },
        { pos: [-4.2, 2.4, 1.8], lookAt: [0, 0.2, 0], size: [3.2, 2.4], color: [0.48, 0.66, 1.0], power: 1.4 },
      ],
    },
  },

  window: {
    id: 'window',
    iconName: 'window',
    i18nKey: 'envWindow',
    // Crisp Scandinavian daylight window — natural, bright, true-to-photo coat colors
    bgCenter: '#d8e1ec',
    bgMid: '#b2becf',
    bgEdge: '#7b899e',
    haloColor: 'rgba(255, 252, 244, 0.28)',
    exposure: 0.92,
    envIntensity: 0.50,
    cushionTint: 0xb8aba0,
    floorShadowOpacity: 0.36,
    floorPoolColor: 'rgba(255, 255, 255, 0.24)',
    key: { color: 0xfffaf2, intensity: 1.98, pos: [1.65, 2.25, 1.35] },
    fill: { color: 0xc2dcff, intensity: 0.56, pos: [-1.95, 1.35, 1.05] },
    rim: { color: 0xffffff, intensity: 1.15, pos: [-0.85, 1.75, -1.85] },
    rim2: { color: 0xfff3de, intensity: 0.36, pos: [1.55, 1.35, -1.45] },
    hemi: { sky: 0xf4f8ff, ground: 0x4f5664, intensity: 0.34 },
    eyeGlint: { color: 0xffffff, intensity: 0.42, pos: [-0.25, 0.52, 0.98] },
    hdri: {
      roomWall: [0.22, 0.24, 0.28],
      roomFloor: [0.12, 0.14, 0.16],
      roomCeiling: [0.30, 0.32, 0.36],
      panels: [
        { pos: [3.6, 3.4, 2.4], lookAt: [0, 0.2, 0], size: [3.0, 2.8], color: [1.0, 0.98, 0.94], power: 3.0 },
        { pos: [-4.2, 2.6, 1.6], lookAt: [0, 0.2, 0], size: [3.2, 2.4], color: [0.78, 0.89, 1.0], power: 1.8 },
        { pos: [0.0, 5.2, 0.3], lookAt: [0, 0.2, 0], size: [3.4, 2.2], color: [0.96, 0.98, 1.0], power: 2.0 },
        { pos: [-1.8, 3.0, -4.0], lookAt: [0, 0.2, 0], size: [2.6, 1.8], color: [1.0, 0.99, 0.96], power: 2.4 },
      ],
    },
  },

  neon: {
    id: 'neon',
    iconName: 'neon',
    i18nKey: 'envNeon',
    // Moody cyber-cozy midnight desk with crisp cyan + magenta rim glow
    bgCenter: '#231842',
    bgMid: '#120d24',
    bgEdge: '#06060e',
    haloColor: 'rgba(182, 108, 255, 0.20)',
    exposure: 0.98,
    envIntensity: 0.46,
    cushionTint: 0x8d849e,
    floorShadowOpacity: 0.54,
    floorPoolColor: 'rgba(130, 175, 255, 0.15)',
    key: { color: 0xf2e6ff, intensity: 1.75, pos: [1.45, 1.95, 1.38] },
    fill: { color: 0x30d4ff, intensity: 0.92, pos: [-1.95, 0.95, 0.95] },
    rim: { color: 0xff48c4, intensity: 2.15, pos: [-0.95, 1.45, -1.85] },
    rim2: { color: 0x42e0ff, intensity: 0.95, pos: [1.65, 1.15, -1.55] },
    hemi: { sky: 0xb99cff, ground: 0x100b1e, intensity: 0.18 },
    eyeGlint: { color: 0xd8f5ff, intensity: 0.46, pos: [-0.28, 0.45, 0.94] },
    hdri: {
      roomWall: [0.025, 0.022, 0.055],
      roomFloor: [0.015, 0.015, 0.03],
      roomCeiling: [0.04, 0.032, 0.08],
      panels: [
        { pos: [2.8, 3.6, 3.2], lookAt: [0, 0.2, 0], size: [2.0, 1.7], color: [0.96, 0.92, 1.0], power: 2.8 },
        { pos: [-4.1, 1.8, 1.4], lookAt: [0, 0.2, 0], size: [1.1, 3.2], color: [0.22, 0.86, 1.0], power: 4.2 },
        { pos: [-2.2, 2.6, -3.8], lookAt: [0, 0.2, 0], size: [2.4, 1.8], color: [1.0, 0.30, 0.78], power: 5.0 },
        { pos: [3.2, 2.0, -3.4], lookAt: [0, 0.2, 0], size: [1.4, 2.2], color: [0.46, 0.78, 1.0], power: 3.4 },
      ],
    },
  },
};

export const LIGHTING_ORDER = ['portrait', 'sunset', 'window', 'neon'];

/**
 * Generates an anti-banded radial studio portrait backdrop texture
 */
function makeStudioBackdropTexture(preset) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Primary vertical-offset portrait studio radial sweep
  const baseGrad = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.04, size * 0.5, size * 0.5, size * 0.72);
  baseGrad.addColorStop(0.0, preset.bgCenter);
  baseGrad.addColorStop(0.46, preset.bgMid);
  baseGrad.addColorStop(1.0, preset.bgEdge);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Soft studio spotlight halo behind the cat's head & ears
  const haloGrad = ctx.createRadialGradient(size * 0.52, size * 0.38, size * 0.02, size * 0.52, size * 0.40, size * 0.38);
  haloGrad.addColorStop(0.0, preset.haloColor);
  haloGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = haloGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle film-grain dither (+/- 1.5 luma) to eliminate dark-gradient banding on OLED/LCD displays
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  let seed = 1337;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n = ((seed >>> 24) / 255 - 0.5) * 3.0;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft luminous studio floor spotlight pool texture (used when cushion is hidden)
 */
function makeFloorPoolTexture(colorRgba) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  g.addColorStop(0.0, colorRgba);
  g.addColorStop(0.55, colorRgba.replace(/[\d.]+\)$/, '0.04)'));
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a procedural HDR studio lightbox scene and prefilters it into a PMREM environment map
 */
function buildStudioEnvTexture(pmrem, hdriCfg) {
  const envScene = new THREE.Scene();

  // Enclosed matte studio box (walls, floor, ceiling) so dark fur reflects deep studio contrast
  const roomGeo = new THREE.BoxGeometry(11, 9, 11);
  const wallMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(...hdriCfg.roomWall),
    side: THREE.BackSide,
    toneMapped: false,
  });
  const floorMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(...hdriCfg.roomFloor),
    side: THREE.BackSide,
    toneMapped: false,
  });
  const ceilMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(...hdriCfg.roomCeiling),
    side: THREE.BackSide,
    toneMapped: false,
  });
  const roomMesh = new THREE.Mesh(roomGeo, [wallMat, wallMat, ceilMat, floorMat, wallMat, wallMat]);
  roomMesh.position.y = 2.2;
  envScene.add(roomMesh);

  const disposables = [roomGeo, wallMat, floorMat, ceilMat];

  // Add HDR glowing softbox panels (values > 1.0 create true HDR specular catchlights!)
  for (const p of hdriCfg.panels) {
    const geo = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const col = new THREE.Color(p.color[0] * p.power, p.color[1] * p.power, p.color[2] * p.power);
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...p.pos);
    mesh.lookAt(...p.lookAt);
    envScene.add(mesh);
    disposables.push(geo, mat);
  }

  const renderTarget = pmrem.fromScene(envScene, 0.032);
  for (const d of disposables) d.dispose();
  return renderTarget;
}

export class StudioLightingController {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();

    this.activePresetId = 'portrait';
    this.angleDeg = 0;
    this.catTuning = { exposureMult: 1.0, keyMult: 1.0, fillMult: 1.0, rimMult: 1.0, envMult: 1.0 };

    // Cache prefiltered PMREM targets & backdrops so switching lights is instant & zero-stutter
    this.envCache = new Map();
    this.bgCache = new Map();

    // Rotatable rig centered on the cat
    this.rig = new THREE.Group();
    this.rig.name = 'StudioLightRig';
    this.scene.add(this.rig);

    this.hemiLight = new THREE.HemisphereLight(0xffe8d2, 0x161218, 0.28);
    this.scene.add(this.hemiLight);

    // Sculpted Key Light with tight high-res shadow frustum right around the cat
    this.keyLight = new THREE.DirectionalLight(0xfff0db, 2.75);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.4;
    this.keyLight.shadow.camera.far = 5.6;
    this.keyLight.shadow.camera.left = -0.68;
    this.keyLight.shadow.camera.right = 0.68;
    this.keyLight.shadow.camera.top = 0.68;
    this.keyLight.shadow.camera.bottom = -0.68;
    this.keyLight.shadow.bias = -0.00025;
    this.keyLight.shadow.normalBias = 0.0085;
    this.keyLight.shadow.radius = 3.5;
    this.keyLight.target.position.set(0, 0.12, 0.02);
    this.rig.add(this.keyLight);
    this.rig.add(this.keyLight.target);

    // Soft cool fill light
    this.fillLight = new THREE.DirectionalLight(0x91baf5, 0.62);
    this.rig.add(this.fillLight);

    // Primary fur rim / hair light
    this.rimLight = new THREE.DirectionalLight(0xffd19e, 2.85);
    this.rig.add(this.rimLight);

    // Secondary accent kicker light for 360° orbit depth
    this.rimLight2 = new THREE.DirectionalLight(0xc2d8ff, 0.95);
    this.rig.add(this.rimLight2);

    // Crisp eye-catchlight glint
    this.eyeGlintLight = new THREE.PointLight(0xffffff, 0.58, 3.0, 1.5);
    this.rig.add(this.eyeGlintLight);

    // Real-time studio floor group (shown when floral cushion is hidden — catches real directional shadows!)
    this.floorGroup = new THREE.Group();
    this.floorGroup.name = 'StudioShadowFloor';
    this.floorGroup.visible = false;
    this.scene.add(this.floorGroup);

    this.shadowFloorMat = new THREE.ShadowMaterial({ opacity: 0.44, transparent: true, depthWrite: false });
    this.shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), this.shadowFloorMat);
    this.shadowFloor.rotation.x = -Math.PI / 2;
    this.shadowFloor.position.set(0, -0.002, 0);
    this.shadowFloor.receiveShadow = true;
    this.floorGroup.add(this.shadowFloor);

    // Soft ambient-occlusion grounding disc under paws/belly
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = 256;
    aoCanvas.height = 256;
    const actx = aoCanvas.getContext('2d');
    const agrad = actx.createRadialGradient(128, 128, 16, 128, 128, 124);
    agrad.addColorStop(0.0, 'rgba(0,0,0,0.44)');
    agrad.addColorStop(0.52, 'rgba(0,0,0,0.16)');
    agrad.addColorStop(1.0, 'rgba(0,0,0,0)');
    actx.fillStyle = agrad;
    actx.fillRect(0, 0, 256, 256);
    this.aoTex = new THREE.CanvasTexture(aoCanvas);

    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 1.02),
      new THREE.MeshBasicMaterial({ map: this.aoTex, transparent: true, depthWrite: false, opacity: 0.56 })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(0, -0.004, 0.02);
    this.floorGroup.add(this.contactShadow);

    // Soft studio spotlight floor pool (subtle lift underneath cat when cushion is off)
    this.floorPoolMat = new THREE.MeshBasicMaterial({
      map: makeFloorPoolTexture(LIGHTING_PRESETS.portrait.floorPoolColor),
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    this.floorPool = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), this.floorPoolMat);
    this.floorPool.rotation.x = -Math.PI / 2;
    this.floorPool.position.set(0, -0.006, 0.02);
    this.floorGroup.add(this.floorPool);

    this.cushionMatRef = null;
  }

  setCushionMaterial(mat) {
    this.cushionMatRef = mat;
    this._syncCushionTint();
  }

  setFloorVisible(visible) {
    this.floorGroup.visible = Boolean(visible);
  }

  updateContactShadow(dropH, squash) {
    const shScale = (1.0 - squash * 0.42) * (1.0 + dropH * 0.85);
    this.contactShadow.scale.set(shScale, shScale, 1);
    this.contactShadow.material.opacity = Math.max(0.14, 0.56 - dropH * 1.45);
  }

  setCatCalibration(tuning) {
    this.catTuning = {
      exposureMult: 1.0,
      keyMult: 1.0,
      fillMult: 1.0,
      rimMult: 1.0,
      envMult: 1.0,
      ...(tuning || {}),
    };
    this._applyIntensities();
  }

  setLightAngle(deg) {
    this.angleDeg = ((Number(deg) % 360) + 360) % 360;
    const rad = THREE.MathUtils.degToRad(this.angleDeg);
    this.rig.rotation.y = rad;
    if (this.scene.environmentRotation) {
      this.scene.environmentRotation.y = rad;
    }
  }

  applyPreset(presetId) {
    const preset = LIGHTING_PRESETS[presetId] || LIGHTING_PRESETS.portrait;
    this.activePresetId = preset.id;

    // 1. Custom Procedural HDRI Lightbox (cached per preset)
    let envRT = this.envCache.get(preset.id);
    if (!envRT) {
      envRT = buildStudioEnvTexture(this.pmrem, preset.hdri);
      this.envCache.set(preset.id, envRT);
    }
    this.scene.environment = envRT.texture;

    // 2. Anti-banded Radial Studio Backdrop (cached per preset)
    let bgTex = this.bgCache.get(preset.id);
    if (!bgTex) {
      bgTex = makeStudioBackdropTexture(preset);
      this.bgCache.set(preset.id, bgTex);
    }
    this.scene.background = bgTex;

    // 3. Light colors & positions
    this.keyLight.color.setHex(preset.key.color);
    this.keyLight.position.set(...preset.key.pos);

    this.fillLight.color.setHex(preset.fill.color);
    this.fillLight.position.set(...preset.fill.pos);

    this.rimLight.color.setHex(preset.rim.color);
    this.rimLight.position.set(...preset.rim.pos);

    this.rimLight2.color.setHex(preset.rim2.color);
    this.rimLight2.position.set(...preset.rim2.pos);

    this.hemiLight.color.setHex(preset.hemi.sky);
    this.hemiLight.groundColor.setHex(preset.hemi.ground);

    this.eyeGlintLight.color.setHex(preset.eyeGlint.color);
    this.eyeGlintLight.position.set(...preset.eyeGlint.pos);

    // 4. Floor shadow & spotlight pool
    this.shadowFloorMat.opacity = preset.floorShadowOpacity;
    if (this.floorPoolMat.map) this.floorPoolMat.map.dispose();
    this.floorPoolMat.map = makeFloorPoolTexture(preset.floorPoolColor);
    this.floorPoolMat.needsUpdate = true;

    this._applyIntensities();
    this._syncCushionTint();
    this.setLightAngle(this.angleDeg);

    return preset;
  }

  _applyIntensities() {
    const preset = LIGHTING_PRESETS[this.activePresetId] || LIGHTING_PRESETS.portrait;
    const t = this.catTuning;

    this.renderer.toneMappingExposure = preset.exposure * t.exposureMult;
    this.scene.environmentIntensity = preset.envIntensity * t.envMult;

    this.keyLight.intensity = preset.key.intensity * t.keyMult;
    this.fillLight.intensity = preset.fill.intensity * t.fillMult;
    this.rimLight.intensity = preset.rim.intensity * t.rimMult;
    this.rimLight2.intensity = preset.rim2.intensity * t.rimMult;
    this.hemiLight.intensity = preset.hemi.intensity;
    this.eyeGlintLight.intensity = preset.eyeGlint.intensity;
  }

  _syncCushionTint() {
    if (!this.cushionMatRef) return;
    const preset = LIGHTING_PRESETS[this.activePresetId] || LIGHTING_PRESETS.portrait;
    this.cushionMatRef.color.setHex(preset.cushionTint);
    this.cushionMatRef.needsUpdate = true;
  }
}
