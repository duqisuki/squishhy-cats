import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SquishyJellyEngine } from './jellyEngine.js';
import { CatAudioEngine } from './catAudio.js';
import {
  SUPPORTED_LANGS,
  detectBrowserLanguage,
  saveLanguagePreference,
  getDict,
} from './i18n.js';

// =========================================================================
// Playable Cat Roster (Cat #1 is ALWAYS the 1-to-1 Black Cat "Тостер" / "Toaster"!)
// =========================================================================
const CAT_ROSTER = [
  {
    id: 'toaster',
    featured: true,
    locked: false,
    thumbPhoto: './refs/cat_front.jpg',
    material: 'realistic',
    physics: 'jelly',
    env: 'cozy',
    cushion: true,
    pitch: 1.0,
  },
  {
    id: 'gummy',
    featured: false,
    locked: false,
    thumbVariant: 'variant-gummy',
    thumbEmoji: '🍇',
    material: 'gummy',
    physics: 'jelly',
    env: 'neon',
    cushion: false,
    pitch: 1.24,
  },
  {
    id: 'mochi',
    featured: false,
    locked: false,
    thumbVariant: 'variant-mochi',
    thumbEmoji: '🍡',
    material: 'mochi',
    physics: 'mochi',
    env: 'daylight',
    cushion: true,
    pitch: 1.12,
  },
  {
    id: 'caramel',
    featured: false,
    locked: false,
    thumbVariant: 'variant-caramel',
    thumbEmoji: '🍮',
    material: 'caramel',
    physics: 'trampoline',
    env: 'cozy',
    cushion: true,
    pitch: 1.06,
  },
  {
    id: 'soon',
    featured: false,
    locked: true,
    thumbVariant: 'variant-soon',
    thumbEmoji: '✨',
  },
];

const CAMERA_VIEWS = {
  hero:  { pos: [0.44, 0.44, 0.94], target: [-0.01, 0.11, 0.06] },
  face:  { pos: [0.22, 0.27, 0.56], target: [0.01, 0.22, 0.15] },
  paw:   { pos: [-0.28, 0.15, 0.66], target: [-0.08, 0.03, 0.39] },
  top:   { pos: [0.02, 1.02, 0.16], target: [0.0, 0.10, 0.05] },
  side:  { pos: [-0.95, 0.26, 0.05], target: [0.0, 0.13, 0.05] },
  under: { pos: [0.22, -0.34, 0.72], target: [0.0, 0.04, 0.28] },
};

const ENVIRONMENTS = {
  cozy: {
    bgTop: '#241e1d',
    bgBot: '#110f12',
    keyColor: 0xfff1e0,
    keyInt: 2.15,
    fillColor: 0xb7d2ff,
    fillInt: 0.95,
    rimColor: 0xffcfa6,
    rimInt: 2.35,
    hemiSky: 0xffe6cc,
    hemiGround: 0x221d24,
    hemiInt: 0.58,
  },
  neon: {
    bgTop: '#191430',
    bgBot: '#090912',
    keyColor: 0xe6e0ff,
    keyInt: 1.95,
    fillColor: 0x56d8ff,
    fillInt: 1.45,
    rimColor: 0xff6bd6,
    rimInt: 2.85,
    hemiSky: 0xb19cff,
    hemiGround: 0x161224,
    hemiInt: 0.65,
  },
  daylight: {
    bgTop: '#cfd8e4',
    bgBot: '#94a0b2',
    keyColor: 0xffffff,
    keyInt: 2.35,
    fillColor: 0xdceaff,
    fillInt: 1.15,
    rimColor: 0xffffff,
    rimInt: 1.95,
    hemiSky: 0xffffff,
    hemiGround: 0x5c6473,
    hemiInt: 0.82,
  },
};

// =========================================================================
// State & DOM Refs
// =========================================================================
let currentLang = detectBrowserLanguage();
let activeCatId = 'toaster';
let activeCatPitch = 1.0;
let modelsLoaded = false;
let waitingForModelAfterPick = false;

const canvas = document.getElementById('scene-canvas');
const fxLayer = document.getElementById('fx-layer');
const selectorOverlay = document.getElementById('cat-selector');
const catGridEl = document.getElementById('cat-grid');
const selectorLangPills = document.getElementById('selector-lang-pills');
const hudLangBtn = document.getElementById('btn-hud-lang');
const hudLangFlag = document.getElementById('hud-lang-flag');
const hudLangCode = document.getElementById('hud-lang-code');
const hudLangMenu = document.getElementById('hud-lang-menu');
const activeCatSubEl = document.getElementById('active-cat-sub');

const loaderEl = document.getElementById('loader');
const progressFill = document.getElementById('progress-fill');
const progressLabel = document.getElementById('progress-label');
const squishCounterEl = document.getElementById('squish-counter');
const moodEmojiEl = document.getElementById('mood-emoji');
const moodTextEl = document.getElementById('mood-text');

const chkCushion = document.getElementById('chk-cushion');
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
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

const pmrem = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
scene.environmentIntensity = 0.45;
roomEnv.dispose();

function makeBackdropTexture(topHex, botHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(256, 200, 30, 256, 256, 360);
  grad.addColorStop(0, topHex);
  grad.addColorStop(1, botHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.04, 25);
camera.position.set(...CAMERA_VIEWS.hero.pos);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 0.34;
controls.maxDistance = 2.4;
controls.maxPolarAngle = Math.PI * 0.88;
controls.target.set(...CAMERA_VIEWS.hero.target);
controls.update();

const hemiLight = new THREE.HemisphereLight(0xffe6cc, 0x221d24, 0.58);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.15);
keyLight.position.set(1.4, 2.1, 1.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.3;
keyLight.shadow.camera.far = 6.0;
keyLight.shadow.camera.left = -0.8;
keyLight.shadow.camera.right = 0.8;
keyLight.shadow.camera.top = 0.8;
keyLight.shadow.camera.bottom = -0.8;
keyLight.shadow.bias = -0.00035;
keyLight.shadow.normalBias = 0.014;
keyLight.shadow.radius = 4;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xb7d2ff, 0.95);
fillLight.position.set(-1.7, 1.1, 1.0);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffcfa6, 2.35);
rimLight.position.set(-0.3, 1.6, -2.1);
scene.add(rimLight);

const eyeGlintLight = new THREE.PointLight(0xffffff, 0.55, 2.8);
eyeGlintLight.position.set(-0.22, 0.42, 0.92);
scene.add(eyeGlintLight);

const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 256;
shadowCanvas.height = 256;
const sctx = shadowCanvas.getContext('2d');
const sgrad = sctx.createRadialGradient(128, 128, 18, 128, 128, 124);
sgrad.addColorStop(0, 'rgba(0,0,0,0.52)');
sgrad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
sgrad.addColorStop(1, 'rgba(0,0,0,0)');
sctx.fillStyle = sgrad;
sctx.fillRect(0, 0, 256, 256);
const shadowTex = new THREE.CanvasTexture(shadowCanvas);

const contactShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(0.85, 1.05),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
);
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.position.set(0, -0.004, 0.04);
contactShadow.visible = false;
scene.add(contactShadow);

const hoverRing = new THREE.Mesh(
  new THREE.RingGeometry(0.022, 0.029, 32),
  new THREE.MeshBasicMaterial({
    color: 0xd5dc76,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthTest: false,
  })
);
hoverRing.renderOrder = 10;
scene.add(hoverRing);

function applyEnvironment(envKey) {
  const env = ENVIRONMENTS[envKey];
  if (!env) return;
  if (scene.background && scene.background.isTexture) scene.background.dispose();
  scene.background = makeBackdropTexture(env.bgTop, env.bgBot);
  keyLight.color.setHex(env.keyColor);
  keyLight.intensity = env.keyInt;
  fillLight.color.setHex(env.fillColor);
  fillLight.intensity = env.fillInt;
  rimLight.color.setHex(env.rimColor);
  rimLight.intensity = env.rimInt;
  hemiLight.color.setHex(env.hemiSky);
  hemiLight.groundColor.setHex(env.hemiGround);
  hemiLight.intensity = env.hemiInt;

  document.querySelectorAll('#env-modes .chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.env === envKey);
  });
}
applyEnvironment('cozy');

// =========================================================================
// Load Blender Hunyuan3D GLB Models (preloaded smoothly in background!)
// =========================================================================
const audio = new CatAudioEngine();
const loader = new GLTFLoader();

let catRoot = null;
let cushionRoot = null;
let jellyEngine = null;
let catMeshesForRaycast = [];
let originalBodyMaterial = null;
let gummyBodyMaterial = null;
let mochiBodyMaterial = null;
let caramelBodyMaterial = null;
let bodyMeshObj = null;

let interactionMode = 'knead';
let squishCount = 0;
let lastInteractionTime = 0;
let currentMood = 'calm';
let camLerp = null;

function setProgress(pct, text) {
  progressFill.style.width = `${pct}%`;
  progressLabel.textContent = text || `${Math.round(pct)}%`;
}

function applyCatMaterial(matKey) {
  if (!bodyMeshObj) return;
  if (matKey === 'realistic') bodyMeshObj.material = originalBodyMaterial;
  else if (matKey === 'gummy') bodyMeshObj.material = gummyBodyMaterial;
  else if (matKey === 'mochi') bodyMeshObj.material = mochiBodyMaterial;
  else if (matKey === 'caramel') bodyMeshObj.material = caramelBodyMaterial;

  document.querySelectorAll('#material-modes .chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.mat === matKey);
  });
}

function applyCatProfile(catId, triggerWelcome = false) {
  const cfg = CAT_ROSTER.find((c) => c.id === catId && !c.locked) || CAT_ROSTER[0];
  activeCatId = cfg.id;
  activeCatPitch = cfg.pitch || 1.0;

  applyCatMaterial(cfg.material);
  applyEnvironment(cfg.env);

  if (cushionRoot) cushionRoot.visible = cfg.cushion;
  contactShadow.visible = !cfg.cushion;
  chkCushion.checked = cfg.cushion;

  if (jellyEngine) {
    jellyEngine.applyPreset(cfg.physics);
    syncSlidersFromParams();
    document.querySelectorAll('#physics-presets .chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.preset === cfg.physics);
    });
    if (triggerWelcome) {
      jellyEngine.resetDeformation();
      setTimeout(() => jellyEngine.triggerWholeJiggle(), 140);
    }
  }

  updateActiveCatHeader();
  renderCatGrid();
}

async function loadModels() {
  try {
    const dict = getDict(currentLang);
    setProgress(18, dict.loadingCat);
    const catGltf = await new Promise((resolve, reject) => {
      loader.load(
        './models/cat_squishy.glb',
        resolve,
        (xhr) => {
          if (xhr.total) {
            const p = 18 + (xhr.loaded / xhr.total) * 62;
            setProgress(p, `${Math.round(p)}%`);
          }
        },
        reject
      );
    });

    catRoot = catGltf.scene;
    catRoot.name = 'SquishyCatRoot';

    catRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      catMeshesForRaycast.push(obj);

      const n = obj.name.toLowerCase();
      const mat = obj.material;
      if (mat && mat.isMeshStandardMaterial) {
        if (n.includes('body') || n.includes('torso') || n.includes('hunyuan') || obj.geometry.attributes.position.count > 5000) {
          bodyMeshObj = obj;
          mat.envMapIntensity = 0.28;
          mat.roughness = 0.84;
          mat.needsUpdate = true;
          originalBodyMaterial = mat;

          gummyBodyMaterial = new THREE.MeshPhysicalMaterial({
            map: mat.map,
            normalMap: mat.normalMap,
            color: new THREE.Color(0xb096f5),
            roughness: 0.08,
            metalness: 0.02,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            transmission: 0.58,
            thickness: 0.35,
            ior: 1.44,
            attenuationColor: new THREE.Color(0x5e34a8),
            attenuationDistance: 0.25,
            sheen: 0.65,
            sheenColor: new THREE.Color(0xd5c4ff),
            envMapIntensity: 1.45,
          });

          mochiBodyMaterial = new THREE.MeshPhysicalMaterial({
            map: mat.map,
            color: new THREE.Color(0xeae2dc),
            emissive: new THREE.Color(0x28211f),
            emissiveIntensity: 0.55,
            roughness: 0.82,
            metalness: 0.0,
            sheen: 1.0,
            sheenRoughness: 0.42,
            sheenColor: new THREE.Color(0xffefe2),
            clearcoat: 0.06,
            envMapIntensity: 0.68,
          });

          caramelBodyMaterial = new THREE.MeshPhysicalMaterial({
            map: mat.map,
            color: new THREE.Color(0xffb45c),
            emissive: new THREE.Color(0x3a1c06),
            emissiveIntensity: 0.55,
            roughness: 0.22,
            metalness: 0.06,
            clearcoat: 0.88,
            clearcoatRoughness: 0.12,
            sheen: 0.5,
            sheenColor: new THREE.Color(0xffe1a8),
            envMapIntensity: 1.25,
          });
        } else if (n.includes('eye')) {
          mat.roughness = 0.03;
          mat.envMapIntensity = 1.45;
          mat.needsUpdate = true;
        }
      }
    });

    scene.add(catRoot);
    jellyEngine = new SquishyJellyEngine(catRoot);

    setProgress(85, getDict(currentLang).loadingCushion);
    const cushGltf = await new Promise((resolve, reject) => {
      loader.load('./models/floral_cushion.glb', resolve, undefined, reject);
    });
    cushionRoot = cushGltf.scene;
    cushionRoot.traverse((o) => {
      if (o.isMesh) {
        o.receiveShadow = true;
        o.castShadow = true;
        if (o.material && o.material.isMeshStandardMaterial) {
          o.material.color.setHex(0xb8a89c);
          o.material.roughness = 0.94;
          o.material.envMapIntensity = 0.35;
          o.material.needsUpdate = true;
        }
      }
    });
    scene.add(cushionRoot);

    modelsLoaded = true;
    setProgress(100, getDict(currentLang).loadingDone);
    applyCatProfile(activeCatId, false);

    if (waitingForModelAfterPick) {
      waitingForModelAfterPick = false;
      setTimeout(() => {
        loaderEl.classList.add('hidden');
        jellyEngine.triggerWholeJiggle();
      }, 160);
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
  activeCatSubEl.textContent = `${catInfo.name} • ${catInfo.subtitle}`;
  document.title = `${dict.siteTitle} — ${catInfo.name}`;
}

function renderLanguageControls() {
  // 1. Clean universal language pills in the welcome selector (no Windows flag-letter duplication!)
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

  // 2. HUD dropdown trigger & menu
  const curMeta = SUPPORTED_LANGS.find((l) => l.code === currentLang) || SUPPORTED_LANGS[0];
  hudLangFlag.textContent = '🌐';
  hudLangCode.textContent = curMeta.label;

  hudLangMenu.innerHTML = '';
  for (const l of SUPPORTED_LANGS) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `lang-menu-item${l.code === currentLang ? ' active' : ''}`;
    item.dataset.lang = l.code;
    item.innerHTML = `<span style="opacity:0.65;min-width:22px;font-size:11px">${l.label}</span><span>${l.native}</span>`;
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
    if (cat.featured) card.classList.add('featured');
    if (cat.locked) card.classList.add('locked');
    if (!cat.locked && cat.id === activeCatId) card.classList.add('selected');

    const badgeHtml = cat.featured
      ? `<span class="cat-card-badge">${dict.selectFeaturedBadge}</span>`
      : cat.locked
        ? `<span class="cat-card-badge muted">${dict.selectSoonBadge}</span>`
        : '';

    const thumbHtml = cat.thumbPhoto
      ? `<div class="cat-thumb"><img src="${cat.thumbPhoto}" alt="${info.name}" /></div>`
      : `<div class="cat-thumb ${cat.thumbVariant || ''}"><span class="cat-thumb-emoji">${cat.thumbEmoji || '🐱'}</span></div>`;

    const tagsHtml = (info.tags || [])
      .map((t) => `<span class="cat-tag">${t}</span>`)
      .join('');

    const ctaHtml = cat.locked
      ? `<div class="cat-play-cta">${dict.selectSoonBadge}</div>`
      : `<div class="cat-play-cta">${dict.selectPlayBtn} →</div>`;

    card.innerHTML = `
      ${badgeHtml}
      ${thumbHtml}
      <div class="cat-card-title-row">
        <span class="cat-card-name">${info.name}</span>
      </div>
      <div class="cat-card-subtitle">${info.subtitle}</div>
      <p class="cat-card-desc">${info.desc}</p>
      ${tagsHtml ? `<div class="cat-tags">${tagsHtml}</div>` : ''}
      ${ctaHtml}
    `;

    if (!cat.locked) {
      card.addEventListener('click', () => enterPlaygroundWithCat(cat.id));
    }

    catGridEl.appendChild(card);
  }
}

function enterPlaygroundWithCat(catId) {
  audio.unlock();
  selectorOverlay.classList.add('hidden');
  applyCatProfile(catId, modelsLoaded);

  if (!modelsLoaded) {
    waitingForModelAfterPick = true;
    loaderEl.classList.remove('hidden');
  } else {
    audio.playSquish(0.7, activeCatPitch);
  }
}

function setLanguage(langCode, persist = false) {
  const dict = getDict(langCode);
  currentLang = langCode;
  if (persist) saveLanguagePreference(langCode);

  document.documentElement.lang = langCode;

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

  // Update radius unit & mood text immediately
  if (jellyEngine) {
    valRadius.textContent = `${Number(jellyEngine.params.radius).toFixed(2)}${dict.unitMeter}`;
  } else {
    valRadius.textContent = `0.12${dict.unitMeter}`;
  }

  const moodPair = dict.moods[currentMood] || dict.moods.calm;
  moodEmojiEl.textContent = moodPair[0];
  moodTextEl.textContent = moodPair[1];

  updateActiveCatHeader();
  renderLanguageControls();
  renderCatGrid();
}

// =========================================================================
// Visual Comic Popups & Cute Particles
// =========================================================================
function spawnPopText(clientX, clientY, text) {
  const el = document.createElement('div');
  el.className = 'fx-pop';
  el.textContent = text;
  el.style.left = `${clientX}px`;
  el.style.top = `${clientY - 12}px`;
  fxLayer.appendChild(el);
  setTimeout(() => el.remove(), 980);
}

function spawnParticles(clientX, clientY, icons = ['✨', '💛'], count = 4) {
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'fx-particle';
    p.textContent = icons[i % icons.length];
    p.style.left = `${clientX}px`;
    p.style.top = `${clientY}px`;
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.7;
    const dist = 34 + Math.random() * 44;
    p.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(ang) * dist - 28}px`);
    fxLayer.appendChild(p);
    setTimeout(() => p.remove(), 920);
  }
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
    const icons =
      zone === 'nose' ? ['✨', '🖤', '💫'] :
      zone === 'white_toe' ? ['🤍', '🐾', '✨'] :
      zone === 'cheeks' || zone === 'chin_locket' ? ['💛', '✨', '🐾'] :
      ['🍮', '✨', '💛'];
    spawnParticles(clientX, clientY, icons, 4);
  }
}

function updateMoodDisplay(energy) {
  const idleSec = (performance.now() - lastInteractionTime) / 1000;
  let nextMood = 'calm';
  if (energy > 0.65) nextMood = 'jelly';
  else if (jellyEngine && jellyEngine.grab.active && interactionMode === 'knead') nextMood = 'purr';
  else if (squishCount > 0 && idleSec < 4.5) nextMood = 'happy';

  if (nextMood === currentMood) return;
  currentMood = nextMood;

  const dict = getDict(currentLang);
  const [emoji, label] = dict.moods[nextMood] || dict.moods.calm;
  moodEmojiEl.textContent = emoji;
  moodTextEl.textContent = label;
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

function updatePointerNDC(e) {
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

function raycastCat() {
  if (!catMeshesForRaycast.length) return null;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(catMeshesForRaycast, false);
  return hits.length ? hits[0] : null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (!selectorOverlay.classList.contains('hidden')) return;
  if (e.button !== 0 || interactionMode === 'orbit' || !jellyEngine) return;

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

  if (interactionMode === 'poke') {
    const zone = jellyEngine.addPoke(hit.point, worldNormal, 1.32);
    audio.playSquish(0.95, (zone === 'nose' ? 1.35 : 1.0) * activeCatPitch);
    if (zone === 'nose' || zone === 'white_toe' || Math.random() < 0.45) {
      audio.playZoneReaction(zone);
    }
    bumpSquishCounter(zone, e.clientX, e.clientY, true);
  } else {
    const zone = jellyEngine.startGrab(hit.point, worldNormal, interactionMode);
    audio.playSquish(0.72, 0.95 * activeCatPitch);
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
  if (jellyEngine) {
    jellyEngine.setEyeTarget(pointerNDC.x, pointerNDC.y);
  }

  if (isPointerDownOnCat && e.pointerId === activePointerId && jellyEngine) {
    if (interactionMode === 'poke') {
      const hit = raycastCat();
      if (hit && performance.now() - lastPopupTime > 120) {
        const wn = hit.face
          ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
          : new THREE.Vector3(0, 1, 0);
        jellyEngine.addPoke(hit.point, wn, 0.85);
        audio.playSquish(0.65, 1.08 * activeCatPitch);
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
      jellyEngine.updateGrab(delta, hit ? hit.point : null, wn);

      const speed = delta.length();
      audio.setPurrIntensity(Math.min(1.0, 0.35 + speed * 4.0));
      jellyEngine.purrTremor = Math.min(1.0, 0.4 + speed * 4.5);
      if (hit && performance.now() - lastPopupTime > 260) {
        audio.playSquish(0.45, (0.9 + Math.random() * 0.2) * activeCatPitch);
        lastPopupTime = performance.now();
      }
    }
    return;
  }

  if (selectorOverlay.classList.contains('hidden') && interactionMode !== 'orbit' && catMeshesForRaycast.length) {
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
  if (jellyEngine) {
    if (interactionMode !== 'poke') {
      jellyEngine.releaseGrab();
      audio.playSquish(0.68, 1.18 * activeCatPitch);
    }
    jellyEngine.purrTremor = 0;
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
  hudLangMenu.classList.toggle('hidden');
});
window.addEventListener('click', (e) => {
  if (!hudLangMenu.classList.contains('hidden') && !e.target.closest('.lang-dropdown-wrap')) {
    hudLangMenu.classList.add('hidden');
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
  if (!jellyEngine) return;
  audio.unlock();
  jellyEngine.triggerSlamBounce();
  bumpSquishCounter('haunches', window.innerWidth * 0.5, window.innerHeight * 0.36, true);
});

document.getElementById('btn-jiggle').addEventListener('click', () => {
  if (!jellyEngine) return;
  audio.unlock();
  jellyEngine.triggerWholeJiggle();
  audio.playSquish(1.0, 0.88 * activeCatPitch);
  bumpSquishCounter('back', window.innerWidth * 0.5, window.innerHeight * 0.42, true);
});

document.getElementById('btn-reset').addEventListener('click', () => {
  if (jellyEngine) jellyEngine.resetDeformation();
  flyCameraTo('hero');
});

const btnAudio = document.getElementById('btn-audio');
const audioIcon = document.getElementById('audio-icon');
btnAudio.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.enabled;
  audio.setEnabled(next);
  btnAudio.classList.toggle('active', next);
  audioIcon.textContent = next ? '🔊' : '🔇';
});

const compareCard = document.getElementById('compare-card');
const btnCompare = document.getElementById('btn-compare');
const compareImg = document.getElementById('compare-img');
btnCompare.addEventListener('click', () => {
  const closed = compareCard.classList.toggle('hidden');
  btnCompare.classList.toggle('active', !closed);
});
document.getElementById('btn-compare-close').addEventListener('click', () => {
  compareCard.classList.add('hidden');
  btnCompare.classList.remove('active');
});
document.querySelectorAll('.compare-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.compare-tab').forEach((t) => t.classList.remove('active'));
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
  if (!jellyEngine) return;
  const dict = getDict(currentLang);
  slJelliness.value = jellyEngine.params.jelliness;
  slBounciness.value = jellyEngine.params.bounciness;
  slRadius.value = jellyEngine.params.radius;
  valJelliness.textContent = Number(jellyEngine.params.jelliness).toFixed(2);
  valBounciness.textContent = Number(jellyEngine.params.bounciness).toFixed(2);
  valRadius.textContent = `${Number(jellyEngine.params.radius).toFixed(2)}${dict.unitMeter}`;
}

document.querySelectorAll('#physics-presets .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#physics-presets .chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    if (jellyEngine) {
      jellyEngine.applyPreset(btn.dataset.preset);
      syncSlidersFromParams();
      jellyEngine.triggerWholeJiggle();
      audio.playSquish(0.8, 1.05 * activeCatPitch);
    }
  });
});

slJelliness.addEventListener('input', () => {
  const v = parseFloat(slJelliness.value);
  valJelliness.textContent = v.toFixed(2);
  if (jellyEngine) jellyEngine.params.jelliness = v;
});
slBounciness.addEventListener('input', () => {
  const v = parseFloat(slBounciness.value);
  valBounciness.textContent = v.toFixed(2);
  if (jellyEngine) jellyEngine.params.bounciness = v;
});
slRadius.addEventListener('input', () => {
  const v = parseFloat(slRadius.value);
  valRadius.textContent = `${v.toFixed(2)}${getDict(currentLang).unitMeter}`;
  if (jellyEngine) jellyEngine.params.radius = v;
});

document.querySelectorAll('#material-modes .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyCatMaterial(btn.dataset.mat);
    if (jellyEngine) jellyEngine.triggerWholeJiggle();
    audio.playSquish(0.75, 1.15 * activeCatPitch);
  });
});

document.querySelectorAll('#env-modes .chip').forEach((btn) => {
  btn.addEventListener('click', () => applyEnvironment(btn.dataset.env));
});

chkCushion.addEventListener('change', (e) => {
  const showCushion = e.target.checked;
  if (cushionRoot) cushionRoot.visible = showCushion;
  contactShadow.visible = !showCushion;
});
document.getElementById('chk-eyetrack').addEventListener('change', (e) => {
  if (jellyEngine) jellyEngine.eyeTrackEnabled = e.target.checked;
});

function flyCameraTo(viewKey) {
  const preset = CAMERA_VIEWS[viewKey];
  if (!preset) return;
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
    enterPlaygroundWithCat(activeCatId);
    return;
  }
  if (!selectorOverlay.classList.contains('hidden')) return;

  if (e.key === '1') setMode('knead');
  else if (e.key === '2') setMode('poke');
  else if (e.key === '3') setMode('stretch');
  else if (e.key === '4') setMode('orbit');
  else if (e.code === 'Space') {
    e.preventDefault();
    if (jellyEngine) {
      audio.unlock();
      jellyEngine.triggerSlamBounce();
    }
  } else if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') {
    if (jellyEngine) jellyEngine.resetDeformation();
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
// Boot i18n, Start Preloading GLB, and Start 60fps Render Loop
// =========================================================================
setLanguage(currentLang, false);
loadModels();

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

  if (jellyEngine) {
    const energy = jellyEngine.update(dt, () => {
      audio.playSlamBoing();
      spawnParticles(window.innerWidth * 0.5, window.innerHeight * 0.54, ['🍮', '✨', '💫', '🐾'], 8);
    });

    const dropH = jellyEngine.global.dropY;
    const sq = jellyEngine.global.squash;
    const shScale = (1.0 - sq * 0.45) * (1.0 + dropH * 0.85);
    contactShadow.scale.set(shScale, shScale, 1);
    contactShadow.material.opacity = Math.max(0.18, 0.72 - dropH * 1.6);

    updateMoodDisplay(energy);
  }

  renderer.render(scene, camera);
}

animate();
