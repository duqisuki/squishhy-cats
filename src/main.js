import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { StudioLightingController, LIGHTING_PRESETS, LIGHTING_ORDER } from './studioLighting.js';
import { SquishyJellyEngine } from './jellyEngine.js';
import { CatAudioEngine } from './catAudio.js';
import { iconHtml } from './icons.js';
import {
  SUPPORTED_LANGS,
  detectBrowserLanguage,
  saveLanguagePreference,
  getDict,
} from './i18n.js';

// =========================================================================
// All 4 Real 1-to-1 Hunyuan3D Cats Roster!
// =========================================================================
const CAT_ROSTER = [
  {
    id: 'toaster',
    featured: true,
    modelUrl: './models/cat_squishy.glb',
    thumbPhoto: './refs/cat_front.jpg',
    thumbPos: 'center 24%',
    photos: ['./refs/cat_front.jpg', './refs/cat_three_quarter.jpg', './refs/cat_top.jpg'],
    cushion: true,
    pitch: 1.0,
    roughness: 0.78,
    specularIntensity: 0.28,
    envIntensity: 0.40,
    normalStrength: 0.78,
    lightTuning: { exposureMult: 1.02, keyMult: 1.04, fillMult: 0.96, rimMult: 1.42, envMult: 0.90 },
    views: {
      hero:  { pos: [0.44, 0.44, 0.94], target: [-0.01, 0.11, 0.06] },
      face:  { pos: [0.22, 0.27, 0.56], target: [0.01, 0.22, 0.15] },
      paw:   { pos: [-0.28, 0.15, 0.66], target: [-0.08, 0.03, 0.39] },
      top:   { pos: [0.02, 1.02, 0.16], target: [0.0, 0.10, 0.05] },
      side:  { pos: [-0.95, 0.26, 0.05], target: [0.0, 0.13, 0.05] },
      under: { pos: [0.22, -0.34, 0.72], target: [0.0, 0.04, 0.28] },
    },
  },
  {
    id: 'tigra',
    featured: false,
    modelUrl: './models/tigra_squishy.glb',
    thumbPhoto: './refs/tigra_front.jpg',
    thumbPos: 'center 20%',
    photos: ['./refs/tigra_front.jpg', './refs/tigra_three_quarter.jpg', './refs/tigra_top.jpg'],
    cushion: false,
    pitch: 1.12,
    roughness: 0.86,
    specularIntensity: 0.22,
    envIntensity: 0.34,
    normalStrength: 0.74,
    lightTuning: { exposureMult: 0.92, keyMult: 0.94, fillMult: 0.92, rimMult: 0.95, envMult: 0.84 },
    views: {
      hero:  { pos: [0.36, 0.58, 0.98], target: [-0.02, 0.18, 0.02] },
      face:  { pos: [-0.14, 0.38, 0.48], target: [-0.07, 0.33, -0.06] },
      paw:   { pos: [-0.42, 0.24, 0.64], target: [-0.14, 0.08, 0.08] },
      top:   { pos: [0.02, 1.08, 0.18], target: [0.0, 0.16, 0.0] },
      side:  { pos: [-0.95, 0.34, 0.10], target: [0.0, 0.18, 0.0] },
      under: { pos: [0.18, -0.30, 0.84], target: [0.0, 0.10, 0.0] },
    },
  },
  {
    id: 'pinky',
    featured: false,
    modelUrl: './models/pinky_squishy.glb',
    thumbPhoto: './refs/pinky_front.jpg',
    thumbPos: '68% 34%',
    photos: ['./refs/pinky_front.jpg', './refs/pinky_three_quarter.jpg', './refs/pinky_top.jpg'],
    cushion: true,
    pitch: 1.18,
    roughness: 0.84,
    specularIntensity: 0.22,
    envIntensity: 0.35,
    normalStrength: 0.78,
    lightTuning: { exposureMult: 1.0, keyMult: 1.02, fillMult: 0.98, rimMult: 1.12, envMult: 0.88 },
    views: {
      hero:  { pos: [0.34, 0.44, 0.96], target: [0.02, 0.14, 0.02] },
      face:  { pos: [0.22, 0.28, 0.54], target: [0.11, 0.23, 0.08] },
      paw:   { pos: [0.46, 0.22, 0.62], target: [0.26, 0.05, 0.08] },
      top:   { pos: [0.02, 1.04, 0.14], target: [0.0, 0.12, 0.0] },
      side:  { pos: [-0.92, 0.28, 0.16], target: [0.0, 0.14, 0.0] },
      under: { pos: [0.20, -0.32, 0.78], target: [0.0, 0.06, 0.0] },
    },
  },
  {
    id: 'yenyen',
    featured: false,
    modelUrl: './models/yenyen_squishy.glb',
    thumbPhoto: './refs/yenyen_front.jpg',
    thumbPos: 'center 46%',
    photos: ['./refs/yenyen_front.jpg', './refs/yenyen_three_quarter.jpg', './refs/yenyen_top.jpg'],
    cushion: true,
    pitch: 1.05,
    roughness: 0.86,
    specularIntensity: 0.22,
    envIntensity: 0.34,
    normalStrength: 0.74,
    lightTuning: { exposureMult: 0.92, keyMult: 0.95, fillMult: 0.92, rimMult: 0.95, envMult: 0.84 },
    views: {
      hero:  { pos: [0.42, 0.44, 0.86], target: [0.0, 0.15, 0.03] },
      face:  { pos: [0.08, 0.25, 0.64], target: [0.02, 0.21, 0.24] },
      paw:   { pos: [0.16, 0.16, 0.68], target: [0.0, 0.05, 0.26] },
      top:   { pos: [0.02, 0.98, 0.12], target: [0.0, 0.14, 0.0] },
      side:  { pos: [-0.88, 0.28, 0.04], target: [0.0, 0.16, 0.0] },
      under: { pos: [0.18, -0.32, 0.70], target: [0.0, 0.08, 0.0] },
    },
  },
];

// =========================================================================
// State & DOM Refs
// =========================================================================
let currentLang = detectBrowserLanguage();
let activeCatId = 'toaster';
let activeCatCfg = CAT_ROSTER[0];
let activeEnvKey = 'portrait';
let activeMaterialMode = 'realistic';
let activePhysicsPreset = 'jelly';
let interactionMode = 'knead';
let squishCount = 0;
let lastInteractionTime = 0;
let currentMood = 'calm';
let camLerp = null;

// Cache of loaded 3D cat rigs: { [catId]: { root, engine, meshes, bodyMesh, mats: { realistic, gummy, mochi } } }
const loadedCats = new Map();
let activeRig = null;
let cushionRoot = null;
let loadRequestToken = 0;

const canvas = document.getElementById('scene-canvas');
const fxLayer = document.getElementById('fx-layer');
const selectorOverlay = document.getElementById('cat-selector');
const catGridEl = document.getElementById('cat-grid');
const selectorLangPills = document.getElementById('selector-lang-pills');
const hudLangBtn = document.getElementById('btn-hud-lang');
const hudLangCode = document.getElementById('hud-lang-code');
const hudLangMenu = document.getElementById('hud-lang-menu');
const hudLightBtn = document.getElementById('btn-hud-light');
const hudLightIcon = document.getElementById('hud-light-icon');
const hudLightMenu = document.getElementById('hud-light-menu');
const hudLightItems = document.getElementById('hud-light-items');
const slHudLightAngle = document.getElementById('sl-hud-light-angle');
const valHudLightAngle = document.getElementById('val-hud-light-angle');
const slLightAngle = document.getElementById('sl-light-angle');
const valLightAngle = document.getElementById('val-light-angle');
const activeCatIndexEl = document.getElementById('active-cat-index');
const activeCatSubEl = document.getElementById('active-cat-sub');

const loaderEl = document.getElementById('loader');
const progressFill = document.getElementById('progress-fill');
const progressLabel = document.getElementById('progress-label');
const squishCounterEl = document.getElementById('squish-counter');
const moodDotEl = document.getElementById('mood-dot');
const moodTextEl = document.getElementById('mood-text');

// Hydrate all static Lucide icons from src/icons.js
document.querySelectorAll('[data-icon]').forEach((el) => {
  const name = el.dataset.icon;
  if (name) el.innerHTML = iconHtml(name);
});

const compareCard = document.getElementById('compare-card');
const btnCompare = document.getElementById('btn-compare');
const compareImg = document.getElementById('compare-img');
const compareTabs = Array.from(document.querySelectorAll('.compare-tab'));
const compareNotesEl = document.querySelector('.compare-notes');

const chkCushion = document.getElementById('chk-cushion');
const chkEyetrack = document.getElementById('chk-eyetrack');
const slJelliness = document.getElementById('sl-jelliness');
const slBounciness = document.getElementById('sl-bounciness');
const slRadius = document.getElementById('sl-radius');
const valJelliness = document.getElementById('val-jelliness');
const valBounciness = document.getElementById('val-bounciness');
const valRadius = document.getElementById('val-radius');

// =========================================================================
// Three.js Renderer, Scene & Lighting
// =========================================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.5));
renderer.setSize(window.innerWidth, window.innerHeight);
// Exact Blender 5.3 AgX color management for rich photorealistic fur & crisp highlights!
renderer.toneMapping = THREE.AgXToneMapping !== undefined ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.04, 25);
camera.position.set(...CAT_ROSTER[0].views.hero.pos);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 0.34;
controls.maxDistance = 2.5;
controls.maxPolarAngle = Math.PI * 0.88;
controls.target.set(...CAT_ROSTER[0].views.hero.target);
controls.update();

const studioLighting = new StudioLightingController(renderer, scene);

const hoverRing = new THREE.Mesh(
  new THREE.RingGeometry(0.020, 0.025, 32),
  new THREE.MeshBasicMaterial({
    color: 0xefe9de,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthTest: false,
  })
);
hoverRing.renderOrder = 10;
scene.add(hoverRing);

function renderLightMenu() {
  if (!hudLightItems) return;
  const dict = getDict(currentLang);
  hudLightItems.innerHTML = '';
  for (const envKey of LIGHTING_ORDER) {
    const preset = LIGHTING_PRESETS[envKey];
    const isActive = envKey === activeEnvKey;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `menu-item${isActive ? ' active' : ''}`;
    item.dataset.env = envKey;
    item.innerHTML = `
      <span class="ico">${iconHtml(preset.iconName)}</span>
      <span>${dict[preset.i18nKey] || envKey}</span>
      ${isActive ? `<span class="menu-item-check">${iconHtml('check')}</span>` : ''}
    `;
    item.addEventListener('click', () => {
      applyEnvironment(envKey);
      hudLightMenu.classList.add('hidden');
      hudLightBtn.classList.remove('active');
    });
    hudLightItems.appendChild(item);
  }
  const activePreset = LIGHTING_PRESETS[activeEnvKey] || LIGHTING_PRESETS.portrait;
  if (hudLightIcon) hudLightIcon.innerHTML = iconHtml(activePreset.iconName);
}

function applyLightAngle(deg) {
  const clean = Math.round(((Number(deg) % 360) + 360) % 360);
  studioLighting.setLightAngle(clean);
  if (slLightAngle) slLightAngle.value = String(clean);
  if (valLightAngle) valLightAngle.textContent = `${clean}°`;
  if (slHudLightAngle) slHudLightAngle.value = String(clean);
  if (valHudLightAngle) valHudLightAngle.textContent = `${clean}°`;
}

function applyEnvironment(envKey) {
  const resolved = LIGHTING_PRESETS[envKey] ? envKey : 'portrait';
  activeEnvKey = resolved;
  const preset = studioLighting.applyPreset(resolved);
  if (hudLightIcon) hudLightIcon.innerHTML = iconHtml(preset.iconName);

  document.querySelectorAll('#env-modes .chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.env === resolved);
  });
  renderLightMenu();
}
studioLighting.setCatCalibration(CAT_ROSTER[0].lightTuning);
applyEnvironment('portrait');

// =========================================================================
// Multi-Cat Ultra-HD Draco GLB Loader & Cache (Toaster, Tigra, Pinky, Yen-Yen!)
// =========================================================================
const audio = new CatAudioEngine();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');
dracoLoader.preload();

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

function enhanceTextureAnisotropy(mat) {
  if (!mat) return;
  for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
    const tex = mat[key];
    if (tex && tex.isTexture) {
      tex.anisotropy = maxAniso;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
    }
  }
}

function setProgress(pct, text) {
  const ratio = Math.max(0.04, Math.min(1, pct / 100));
  progressFill.style.transform = `scaleX(${ratio})`;
  progressLabel.textContent = text || `${Math.round(pct)}%`;
}

async function ensureCushionLoaded() {
  if (cushionRoot) return cushionRoot;
  const cushGltf = await new Promise((resolve, reject) => {
    loader.load('./models/floral_cushion.glb', resolve, undefined, reject);
  });
  cushionRoot = cushGltf.scene;
  cushionRoot.traverse((o) => {
    if (o.isMesh) {
      o.receiveShadow = true;
      o.castShadow = true;
      if (o.material && o.material.isMeshStandardMaterial) {
        enhanceTextureAnisotropy(o.material);
        const oldMat = o.material;
        const cushMat = new THREE.MeshPhysicalMaterial({
          map: oldMat.map,
          normalMap: oldMat.normalMap,
          color: new THREE.Color(0x9c8c80),
          roughness: 0.96,
          metalness: 0.0,
          specularIntensity: 0.14,
          sheen: 0.0,
          envMapIntensity: 0.24,
        });
        o.material = cushMat;
        oldMat.dispose();
        studioLighting.setCushionMaterial(cushMat);
      }
    }
  });
  scene.add(cushionRoot);
  return cushionRoot;
}

async function loadCatRig(cfg, showProgress = false) {
  if (loadedCats.has(cfg.id)) return loadedCats.get(cfg.id);

  const dict = getDict(currentLang);
  if (showProgress) setProgress(14, dict.loadingCat);

  const gltf = await new Promise((resolve, reject) => {
    loader.load(
      cfg.modelUrl,
      resolve,
      (xhr) => {
        if (showProgress && xhr.total) {
          const p = 14 + (xhr.loaded / xhr.total) * 76;
          setProgress(p, `${Math.round(p)}%`);
        }
      },
      reject
    );
  });

  const root = gltf.scene;
  root.name = `CatRig_${cfg.id}`;
  root.visible = false;
  scene.add(root);

  const engine = new SquishyJellyEngine(root, cfg.id);
  const meshes = [];
  let bodyMesh = null;
  let realisticMat = null;
  let gummyMat = null;
  let mochiMat = null;

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    meshes.push(obj);

    const n = obj.name.toLowerCase();
    const mat = obj.material;
    if (mat && mat.isMeshStandardMaterial) {
      enhanceTextureAnisotropy(mat);

      if (n.includes('body') || n.includes('torso') || n.includes('hunyuan') || n.includes('material') || obj.geometry.attributes.position.count > 5000) {
        bodyMesh = obj;
        const nStr = cfg.normalStrength || 0.72;
        realisticMat = new THREE.MeshPhysicalMaterial({
          map: mat.map,
          normalMap: mat.normalMap,
          normalScale: new THREE.Vector2(nStr, nStr),
          roughnessMap: mat.roughnessMap,
          metalnessMap: mat.metalnessMap,
          aoMap: mat.aoMap,
          aoMapIntensity: 0.85,
          color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
          roughness: cfg.roughness ?? 0.85,
          metalness: 0.0,
          ior: 1.36,
          specularIntensity: cfg.specularIntensity ?? 0.22,
          sheen: 0.0,
          envMapIntensity: cfg.envIntensity ?? 0.34,
          side: mat.side,
        });
        obj.material = realisticMat;
        mat.dispose();
        engine.patchMaterial(realisticMat, obj);

        gummyMat = new THREE.MeshPhysicalMaterial({
          map: mat.map,
          normalMap: mat.normalMap,
          normalScale: new THREE.Vector2(0.25, 0.25),
          color: new THREE.Color(0xc4b0f8),
          roughness: 0.08,
          metalness: 0.02,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          transmission: 0.56,
          thickness: 0.35,
          ior: 1.44,
          attenuationColor: new THREE.Color(0x6d42b8),
          attenuationDistance: 0.25,
          sheen: 0.6,
          sheenColor: new THREE.Color(0xdccfff),
          envMapIntensity: 1.35,
        });
        engine.patchMaterial(gummyMat, obj);

        mochiMat = new THREE.MeshPhysicalMaterial({
          map: mat.map,
          normalMap: mat.normalMap,
          normalScale: new THREE.Vector2(0.35, 0.35),
          color: new THREE.Color(0xf3ece6),
          roughness: 0.84,
          metalness: 0.0,
          sheen: 0.95,
          sheenRoughness: 0.44,
          sheenColor: new THREE.Color(0xffefe2),
          clearcoat: 0.05,
          envMapIntensity: 0.58,
        });
        engine.patchMaterial(mochiMat, obj);
      } else {
        // Whiskers & accessories deform in exact lockstep on GPU too!
        engine.patchMaterial(mat, obj);
      }
    }
  });

  const rig = {
    id: cfg.id,
    root,
    engine,
    meshes,
    bodyMesh,
    mats: { realistic: realisticMat, gummy: gummyMat, mochi: mochiMat },
  };
  loadedCats.set(cfg.id, rig);
  return rig;
}

function applyMaterialModeToActive(matKey) {
  activeMaterialMode = matKey;
  if (activeRig && activeRig.bodyMesh && activeRig.mats[matKey]) {
    activeRig.bodyMesh.material = activeRig.mats[matKey];
  }
  document.querySelectorAll('#material-modes .chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.mat === matKey);
  });
}

function syncCompareWidgetForActiveCat() {
  const dict = getDict(currentLang);
  const info = dict.cats[activeCatId] || dict.cats.toaster;
  const photos = activeCatCfg.photos || [];
  compareTabs.forEach((tab, idx) => {
    if (photos[idx]) tab.dataset.src = photos[idx];
    tab.classList.toggle('active', idx === 0);
  });
  if (photos[0]) compareImg.src = photos[0];

  if (compareNotesEl && info.compareNotes) {
    compareNotesEl.innerHTML = info.compareNotes
      .map((line) => `<li><span class="note-dot" aria-hidden="true"></span><span>${line}</span></li>`)
      .join('');
  }
}

async function activateCat(catId, hideSelector = false) {
  const cfg = CAT_ROSTER.find((c) => c.id === catId) || CAT_ROSTER[0];
  const myToken = ++loadRequestToken;
  activeCatId = cfg.id;
  activeCatCfg = cfg;

  if (hideSelector) selectorOverlay.classList.add('hidden');

  const alreadyCached = loadedCats.has(cfg.id);
  if (!alreadyCached && hideSelector) {
    loaderEl.classList.remove('hidden');
    setProgress(8, getDict(currentLang).loadingCat);
  }

  try {
    const [rig] = await Promise.all([loadCatRig(cfg, !alreadyCached && hideSelector), ensureCushionLoaded()]);
    if (myToken !== loadRequestToken) return; // Superseded by another rapid click

    // Hide previous cat, show newly activated cat
    for (const r of loadedCats.values()) {
      r.root.visible = r.id === cfg.id;
    }
    activeRig = rig;

    // Reset & apply active material + physics preset
    applyMaterialModeToActive('realistic');
    activeRig.engine.applyPreset(activePhysicsPreset);
    activeRig.engine.eyeTrackEnabled = chkEyetrack.checked;
    activeRig.engine.resetDeformation();
    syncSlidersFromParams();

    // Cushion & calibrated studio lighting setup per cat (preserves chosen lighting mood!)
    studioLighting.setCatCalibration(cfg.lightTuning);
    applyEnvironment(activeEnvKey);
    if (cushionRoot) cushionRoot.visible = cfg.cushion;
    studioLighting.setFloorVisible(!cfg.cushion);
    chkCushion.checked = cfg.cushion;

    // Smoothly frame this cat's tailored hero camera
    flyCameraTo('hero', !hideSelector);

    updateActiveCatHeader();
    syncCompareWidgetForActiveCat();
    renderCatGrid();

    if (hideSelector) {
      setProgress(100, getDict(currentLang).loadingDone);
      setTimeout(() => {
        loaderEl.classList.add('hidden');
        activeRig.engine.triggerWholeJiggle();
      }, alreadyCached ? 40 : 180);
    }
  } catch (err) {
    console.error('GLB Load Error:', err);
    progressLabel.textContent = getDict(currentLang).loadingError + err.message;
  }
}

// =========================================================================
// i18n Rendering & Cat Selection UI
// =========================================================================
function updateActiveCatHeader() {
  const dict = getDict(currentLang);
  const catInfo = dict.cats[activeCatId] || dict.cats.toaster;
  if (activeCatIndexEl) activeCatIndexEl.textContent = catInfo.index || '01';
  activeCatSubEl.textContent = catInfo.name;
  document.title = `${dict.siteTitle} — ${catInfo.name}`;
}

function renderLanguageControls() {
  selectorLangPills.innerHTML = '';
  for (const l of SUPPORTED_LANGS) {
    const btn = document.createElement('button');
    btn.className = `lang-pill-btn${l.code === currentLang ? ' active' : ''}`;
    btn.type = 'button';
    btn.dataset.lang = l.code;
    btn.title = l.native;
    btn.textContent = l.label;
    btn.addEventListener('click', () => setLanguage(l.code, true));
    selectorLangPills.appendChild(btn);
  }

  const curMeta = SUPPORTED_LANGS.find((l) => l.code === currentLang) || SUPPORTED_LANGS[0];
  hudLangCode.textContent = curMeta.label;

  hudLangMenu.innerHTML = '';
  for (const l of SUPPORTED_LANGS) {
    const isActive = l.code === currentLang;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `menu-item${isActive ? ' active' : ''}`;
    item.dataset.lang = l.code;
    item.innerHTML = `
      <span class="menu-item-code">${l.label}</span>
      <span>${l.native}</span>
      ${isActive ? `<span class="menu-item-check">${iconHtml('check')}</span>` : ''}
    `;
    item.addEventListener('click', () => {
      setLanguage(l.code, true);
      hudLangMenu.classList.add('hidden');
    });
    hudLangMenu.appendChild(item);
  }
}

function renderCatGrid() {
  const dict = getDict(currentLang);
  catGridEl.innerHTML = '';

  for (const cat of CAT_ROSTER) {
    const info = dict.cats[cat.id];
    if (!info) continue;

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'cat-card';
    card.dataset.catId = cat.id;
    if (cat.id === activeCatId) card.classList.add('selected');

    card.innerHTML = `
      <div class="cat-thumb">
        <img src="${cat.thumbPhoto}" alt="${info.name}" style="object-position: ${cat.thumbPos || 'center 25%'}" />
      </div>
      <div class="cat-card-body">
        <div class="cat-card-meta">
          <span class="cat-index">${info.index || '01'}</span>
          <span class="cat-card-subtitle">${info.subtitle}</span>
        </div>
        <div class="cat-card-title-row">
          <span class="cat-card-name">${info.name}</span>
          <span class="cat-card-arrow">${iconHtml('arrowUpRight')}</span>
        </div>
        <p class="cat-card-desc">${info.desc}</p>
      </div>
    `;

    card.addEventListener('click', () => {
      audio.unlock();
      audio.playSquish(0.7, cat.pitch);
      activateCat(cat.id, true);
    });

    catGridEl.appendChild(card);
  }
}

function setLanguage(langCode, persist = false) {
  const dict = getDict(langCode);
  currentLang = langCode;
  if (persist) saveLanguagePreference(langCode);

  document.documentElement.lang = langCode === 'zh' ? 'zh-Hans' : langCode;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (dict[key] !== undefined) el.textContent = dict[key];
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const key = el.dataset.i18nHtml;
    if (dict[key] !== undefined) el.innerHTML = dict[key];
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.dataset.i18nTitle;
    if (dict[key] !== undefined) el.title = dict[key];
  });

  if (activeRig) {
    valRadius.textContent = `${Number(activeRig.engine.params.radius).toFixed(2)}${dict.unitMeter}`;
  } else {
    valRadius.textContent = `0.12${dict.unitMeter}`;
  }

  moodTextEl.textContent = dict.moods[currentMood] || dict.moods.calm;
  if (moodDotEl) moodDotEl.classList.toggle('active', currentMood !== 'calm');

  updateActiveCatHeader();
  syncCompareWidgetForActiveCat();
  renderLanguageControls();
  renderLightMenu();
  renderCatGrid();
}

// =========================================================================
// Quiet Tactile Feedback (clean label + subtle ripple ring, zero emojis)
// =========================================================================
function spawnPopText(clientX, clientY, text) {
  const el = document.createElement('div');
  el.className = 'fx-pop';
  el.textContent = text;
  el.style.left = `${clientX}px`;
  el.style.top = `${clientY - 12}px`;
  fxLayer.appendChild(el);
  setTimeout(() => el.remove(), 780);
}

function spawnTouchRipple(clientX, clientY) {
  const ring = document.createElement('div');
  ring.className = 'fx-ripple';
  ring.style.left = `${clientX}px`;
  ring.style.top = `${clientY}px`;
  fxLayer.appendChild(ring);
  setTimeout(() => ring.remove(), 400);
}

function bumpSquishCounter(zone, clientX, clientY, showPopup = true) {
  squishCount++;
  squishCounterEl.textContent = String(squishCount);
  lastInteractionTime = performance.now();

  if (showPopup && clientX !== null) {
    const dict = getDict(currentLang);
    const list = dict.zones[zone] || dict.zones.back;
    const phrase = list[Math.floor(Math.random() * list.length)];
    spawnPopText(clientX, clientY, phrase);
    spawnTouchRipple(clientX, clientY);
  }
}

function updateMoodDisplay(energy) {
  const idleSec = (performance.now() - lastInteractionTime) / 1000;
  let nextMood = 'calm';
  if (energy > 0.65) nextMood = 'jelly';
  else if (activeRig && activeRig.engine.grab.active && interactionMode === 'knead') nextMood = 'purr';
  else if (squishCount > 0 && idleSec < 4.5) nextMood = 'happy';

  if (nextMood === currentMood) return;
  currentMood = nextMood;

  const dict = getDict(currentLang);
  moodTextEl.textContent = dict.moods[nextMood] || dict.moods.calm;
  if (moodDotEl) moodDotEl.classList.toggle('active', nextMood !== 'calm');
}

// =========================================================================
// Raycasting & Tactile Pointer Interaction
// =========================================================================
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const dragPlane = new THREE.Plane();
const dragStartWorld = new THREE.Vector3();
const dragCurrentWorld = new THREE.Vector3();

let isPointerDownOnCat = false;
let activePointerId = null;
let lastPopupTime = 0;
let lastHoverRayTime = 0;

function updatePointerNDC(e) {
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

function raycastCat() {
  if (!activeRig || !activeRig.meshes.length) return null;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(activeRig.meshes, false);
  return hits.length ? hits[0] : null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (!selectorOverlay.classList.contains('hidden')) return;
  if (e.button !== 0 || interactionMode === 'orbit' || !activeRig) return;

  audio.unlock();
  updatePointerNDC(e);
  const hit = raycastCat();
  if (!hit) return;

  isPointerDownOnCat = true;
  activePointerId = e.pointerId;
  controls.enabled = false;
  canvas.classList.add('squishing');
  try { canvas.setPointerCapture(e.pointerId); } catch {}

  const worldNormal = hit.face
    ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
    : camera.position.clone().sub(hit.point).normalize();

  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hit.point);
  dragStartWorld.copy(hit.point);

  const engine = activeRig.engine;
  const pitch = activeCatCfg.pitch || 1.0;

  if (interactionMode === 'poke') {
    const zone = engine.addPoke(hit.point, worldNormal, 1.32);
    audio.playSquish(0.95, (zone === 'nose' ? 1.35 : 1.0) * pitch);
    if (zone === 'nose' || zone === 'white_toe' || Math.random() < 0.45) {
      audio.playZoneReaction(zone);
    }
    bumpSquishCounter(zone, e.clientX, e.clientY, true);
  } else {
    const zone = engine.startGrab(hit.point, worldNormal, interactionMode);
    audio.playSquish(0.72, 0.95 * pitch);
    if (zone === 'nose' || zone === 'white_toe' || Math.random() < 0.35) {
      audio.playZoneReaction(zone);
    }
    const now = performance.now();
    bumpSquishCounter(zone, e.clientX, e.clientY, now - lastPopupTime > 380);
    lastPopupTime = now;
  }
});

canvas.addEventListener('pointermove', (e) => {
  updatePointerNDC(e);
  if (activeRig) {
    activeRig.engine.setEyeTarget(pointerNDC.x, pointerNDC.y);
  }

  if (isPointerDownOnCat && e.pointerId === activePointerId && activeRig) {
    const engine = activeRig.engine;
    const pitch = activeCatCfg.pitch || 1.0;

    if (interactionMode === 'poke') {
      const hit = raycastCat();
      if (hit && performance.now() - lastPopupTime > 120) {
        const wn = hit.face
          ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
          : new THREE.Vector3(0, 1, 0);
        engine.addPoke(hit.point, wn, 0.85);
        audio.playSquish(0.65, 1.08 * pitch);
        lastPopupTime = performance.now();
      }
      return;
    }

    raycaster.setFromCamera(pointerNDC, camera);
    if (raycaster.ray.intersectPlane(dragPlane, dragCurrentWorld)) {
      const delta = dragCurrentWorld.clone().sub(dragStartWorld);
      const hit = interactionMode === 'knead' ? raycastCat() : null;
      const wn =
        hit && hit.face
          ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
          : null;
      engine.updateGrab(delta, hit ? hit.point : null, wn);

      const speed = delta.length();
      audio.setPurrIntensity(Math.min(1.0, 0.35 + speed * 4.0));
      engine.purrTremor = Math.min(1.0, 0.4 + speed * 4.5);
      if (hit && performance.now() - lastPopupTime > 260) {
        audio.playSquish(0.45, (0.9 + Math.random() * 0.2) * pitch);
        lastPopupTime = performance.now();
      }
    }
    return;
  }

  if (selectorOverlay.classList.contains('hidden') && interactionMode !== 'orbit' && activeRig) {
    const nowMs = performance.now();
    if (nowMs - lastHoverRayTime < 30) return;
    lastHoverRayTime = nowMs;
    const hit = raycastCat();
    if (hit) {
      canvas.classList.add('on-cat');
      const wn = hit.face
        ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
        : new THREE.Vector3(0, 1, 0);
      hoverRing.position.copy(hit.point).addScaledVector(wn, 0.004);
      hoverRing.lookAt(hit.point.clone().add(wn));
      hoverRing.material.opacity = 0.65;
    } else {
      canvas.classList.remove('on-cat');
      hoverRing.material.opacity = 0.0;
    }
  } else {
    canvas.classList.remove('on-cat');
    hoverRing.material.opacity = 0.0;
  }
});

function endCatPointer(e) {
  if (!isPointerDownOnCat) return;
  if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
  isPointerDownOnCat = false;
  activePointerId = null;
  controls.enabled = true;
  canvas.classList.remove('squishing');
  if (activeRig) {
    if (interactionMode !== 'poke') {
      activeRig.engine.releaseGrab();
      audio.playSquish(0.68, 1.18 * (activeCatCfg.pitch || 1.0));
    }
    activeRig.engine.purrTremor = 0;
  }
  audio.setPurrIntensity(0);
}

canvas.addEventListener('pointerup', endCatPointer);
canvas.addEventListener('pointercancel', endCatPointer);
window.addEventListener('blur', () => endCatPointer(null));

// =========================================================================
// UI Controls Wiring
// =========================================================================
document.getElementById('btn-switch-cat').addEventListener('click', () => {
  renderCatGrid();
  selectorOverlay.classList.remove('hidden');
  hoverRing.material.opacity = 0;
});

hudLangBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  hudLightMenu.classList.add('hidden');
  hudLightBtn.classList.remove('active');
  hudLangMenu.classList.toggle('hidden');
});
hudLightBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  hudLangMenu.classList.add('hidden');
  const closed = hudLightMenu.classList.toggle('hidden');
  hudLightBtn.classList.toggle('active', !closed);
});
window.addEventListener('click', (e) => {
  if (!hudLangMenu.classList.contains('hidden') && !e.target.closest('.lang-dropdown-wrap')) {
    hudLangMenu.classList.add('hidden');
  }
  if (!hudLightMenu.classList.contains('hidden') && !e.target.closest('.light-dropdown-wrap')) {
    hudLightMenu.classList.add('hidden');
    hudLightBtn.classList.remove('active');
  }
});

function setMode(mode) {
  interactionMode = mode;
  document.querySelectorAll('#interaction-modes .dock-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  if (mode === 'orbit') hoverRing.material.opacity = 0;
}

document.querySelectorAll('#interaction-modes .dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

document.getElementById('btn-slam').addEventListener('click', () => {
  if (!activeRig) return;
  audio.unlock();
  activeRig.engine.triggerSlamBounce();
  bumpSquishCounter('haunches', window.innerWidth * 0.5, window.innerHeight * 0.36, true);
});

document.getElementById('btn-jiggle').addEventListener('click', () => {
  if (!activeRig) return;
  audio.unlock();
  activeRig.engine.triggerWholeJiggle();
  audio.playSquish(1.0, 0.88 * (activeCatCfg.pitch || 1.0));
  bumpSquishCounter('back', window.innerWidth * 0.5, window.innerHeight * 0.42, true);
});

document.getElementById('btn-reset').addEventListener('click', () => {
  if (activeRig) activeRig.engine.resetDeformation();
  flyCameraTo('hero');
});

const btnAudio = document.getElementById('btn-audio');
const audioIcon = document.getElementById('audio-icon');
btnAudio.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.enabled;
  audio.setEnabled(next);
  btnAudio.classList.toggle('active', next);
  audioIcon.innerHTML = iconHtml(next ? 'volume2' : 'volumeX');
});

btnCompare.addEventListener('click', () => {
  const closed = compareCard.classList.toggle('hidden');
  btnCompare.classList.toggle('active', !closed);
});
document.getElementById('btn-compare-close').addEventListener('click', () => {
  compareCard.classList.add('hidden');
  btnCompare.classList.remove('active');
});
compareTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    compareTabs.forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    compareImg.src = tab.dataset.src;
  });
});

const settingsDrawer = document.getElementById('settings-drawer');
const btnDrawer = document.getElementById('btn-drawer');
btnDrawer.addEventListener('click', () => {
  const closed = settingsDrawer.classList.toggle('hidden');
  btnDrawer.classList.toggle('active', !closed);
});
document.getElementById('btn-drawer-close').addEventListener('click', () => {
  settingsDrawer.classList.add('hidden');
  btnDrawer.classList.remove('active');
});

function syncSlidersFromParams() {
  if (!activeRig) return;
  const dict = getDict(currentLang);
  const p = activeRig.engine.params;
  slJelliness.value = p.jelliness;
  slBounciness.value = p.bounciness;
  slRadius.value = p.radius;
  valJelliness.textContent = Number(p.jelliness).toFixed(2);
  valBounciness.textContent = Number(p.bounciness).toFixed(2);
  valRadius.textContent = `${Number(p.radius).toFixed(2)}${dict.unitMeter}`;
}

document.querySelectorAll('#physics-presets .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    activePhysicsPreset = btn.dataset.preset;
    document.querySelectorAll('#physics-presets .chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    if (activeRig) {
      activeRig.engine.applyPreset(activePhysicsPreset);
      syncSlidersFromParams();
      activeRig.engine.triggerWholeJiggle();
      audio.playSquish(0.8, 1.05 * (activeCatCfg.pitch || 1.0));
    }
  });
});

slJelliness.addEventListener('input', () => {
  const v = parseFloat(slJelliness.value);
  valJelliness.textContent = v.toFixed(2);
  if (activeRig) activeRig.engine.params.jelliness = v;
});
slBounciness.addEventListener('input', () => {
  const v = parseFloat(slBounciness.value);
  valBounciness.textContent = v.toFixed(2);
  if (activeRig) activeRig.engine.params.bounciness = v;
});
slRadius.addEventListener('input', () => {
  const v = parseFloat(slRadius.value);
  valRadius.textContent = `${v.toFixed(2)}${getDict(currentLang).unitMeter}`;
  if (activeRig) activeRig.engine.params.radius = v;
});

document.querySelectorAll('#material-modes .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyMaterialModeToActive(btn.dataset.mat);
    if (activeRig) activeRig.engine.triggerWholeJiggle();
    audio.playSquish(0.75, 1.15 * (activeCatCfg.pitch || 1.0));
  });
});

document.querySelectorAll('#env-modes .chip').forEach((btn) => {
  btn.addEventListener('click', () => applyEnvironment(btn.dataset.env));
});
if (slLightAngle) {
  slLightAngle.addEventListener('input', () => applyLightAngle(slLightAngle.value));
}
if (slHudLightAngle) {
  slHudLightAngle.addEventListener('input', () => applyLightAngle(slHudLightAngle.value));
}

chkCushion.addEventListener('change', (e) => {
  const showCushion = e.target.checked;
  if (cushionRoot) cushionRoot.visible = showCushion;
  studioLighting.setFloorVisible(!showCushion);
});
chkEyetrack.addEventListener('change', (e) => {
  if (activeRig) activeRig.engine.eyeTrackEnabled = e.target.checked;
});

function flyCameraTo(viewKey, instant = false) {
  const views = activeCatCfg.views || CAT_ROSTER[0].views;
  const preset = views[viewKey] || views.hero;
  if (!preset) return;
  if (instant) {
    camLerp = null;
    camera.position.set(...preset.pos);
    controls.target.set(...preset.target);
    controls.update();
    return;
  }
  camLerp = {
    t: 0,
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(...preset.pos),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(...preset.target),
  };
}

document.querySelectorAll('#camera-views .chip').forEach((btn) => {
  btn.addEventListener('click', () => flyCameraTo(btn.dataset.view));
});

document.getElementById('btn-snapshot').addEventListener('click', () => {
  renderer.render(scene, camera);
  const link = document.createElement('a');
  link.download = `squishhy-cats-${activeCatId}-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  spawnPopText(window.innerWidth * 0.5, 92, getDict(currentLang).snapshotSaved);
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'Escape' && !selectorOverlay.classList.contains('hidden')) {
    activateCat(activeCatId, true);
    return;
  }
  if (!selectorOverlay.classList.contains('hidden')) return;

  if (e.key === '1') setMode('knead');
  else if (e.key === '2') setMode('poke');
  else if (e.key === '3') setMode('stretch');
  else if (e.key === '4') setMode('orbit');
  else if (e.code === 'Space') {
    e.preventDefault();
    if (activeRig) {
      audio.unlock();
      activeRig.engine.triggerSlamBounce();
    }
  } else if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') {
    if (activeRig) activeRig.engine.resetDeformation();
    flyCameraTo('hero');
  }
});

function handleResize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', handleResize);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(handleResize).observe(document.getElementById('canvas-wrap'));
}

// =========================================================================
// Boot i18n, Preload Cat #1 (Toaster) Behind Selector, and Start 60fps Loop
// =========================================================================
setLanguage(currentLang, false);
activateCat('toaster', false);

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (camLerp) {
    camLerp.t = Math.min(1, camLerp.t + dt * 2.6);
    const ease = 1 - Math.pow(1 - camLerp.t, 3);
    camera.position.lerpVectors(camLerp.startPos, camLerp.endPos, ease);
    controls.target.lerpVectors(camLerp.startTarget, camLerp.endTarget, ease);
    if (camLerp.t >= 1) camLerp = null;
  }

  controls.update();

  if (activeRig) {
    const energy = activeRig.engine.update(dt, () => {
      audio.playSlamBoing();
      spawnTouchRipple(window.innerWidth * 0.5, window.innerHeight * 0.54);
    });

    const dropH = activeRig.engine.global.dropY;
    const sq = activeRig.engine.global.squash;
    studioLighting.updateContactShadow(dropH, sq);

    updateMoodDisplay(energy);
  }

  renderer.render(scene, camera);
}

animate();
