import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SquishyJellyEngine, PHYSICS_PRESETS } from './jellyEngine.js';
import { CatAudioEngine } from './catAudio.js';

// =========================================================================
// Zone-aware cute Russian micro-reactions!
// =========================================================================
const ZONE_PHRASES = {
  nose: ['Буп! 🖤', 'Носик-кнопка!', 'Пип! ✨', 'Не тыкай в нос 😼'],
  cheeks: ['Щёчки-моти! 🍡', 'Муррр~ 💛', 'Мягко!', 'Жмяк-жмяк!'],
  chin_locket: ['Белый подбородок! 🤍', 'Почеши горлышко~', 'Мурр-мурр!'],
  white_toe: ['Белый пальчик! 🤍🐾', 'Фирменная лапка!', 'Не щекочи пальчик!'],
  paws: ['Лапки-тянучки! 🐾', 'Длинные лапки!', 'Мягкие подушечки~'],
  legs: ['Лапка-желейка!', 'Тянууучки~', 'Бум-брынь!'],
  ears: ['Ушко-вертолёт! ✈️', 'Шевелит ушком~', 'Мяу?'],
  head: ['Погладь ещё! 💛', 'Мурр~', 'Спокойный босс 😼'],
  haunches: ['Плюшевая булочка! 🍞', 'Желейная попка!', 'Сквиииш! 🍮'],
  tail: ['Хвостик! 🐈‍⬛', 'Пружинка~', 'Мррр?'],
  back: ['Сквиш-желе! 🍮', 'Муррр~ 💛', 'Жмяк!', 'Мягчайший кот!'],
};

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
// App Bootstrap
// =========================================================================
const canvas = document.getElementById('scene-canvas');
const fxLayer = document.getElementById('fx-layer');
const loaderEl = document.getElementById('loader');
const progressFill = document.getElementById('progress-fill');
const progressLabel = document.getElementById('progress-label');
const squishCounterEl = document.getElementById('squish-counter');
const moodEmojiEl = document.getElementById('mood-emoji');
const moodTextEl = document.getElementById('mood-text');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true, // Enables crisp PNG snapshot download!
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

// Crisp studio environment reflections (makes glossy feline eyes, nose, and velvet black fur shine!)
const pmrem = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
scene.environmentIntensity = 0.45;
roomEnv.dispose();

// Radial studio backdrop texture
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
controls.maxPolarAngle = Math.PI * 0.88; // Allow orbiting underneath to admire the cute toe beans!
controls.target.set(...CAMERA_VIEWS.hero.target);
controls.update();

// Studio 4-light setup tuned specifically for rich jet-black cat fur readability!
const hemiLight = new THREE.HemisphereLight(0xffe9d4, 0x2b2429, 0.78);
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

const fillLight = new THREE.DirectionalLight(0xbfd8ff, 1.25);
fillLight.position.set(-1.7, 1.1, 1.0);
scene.add(fillLight);

// Strong rim light separates the velvety black cat silhouette cleanly against every backdrop!
const rimLight = new THREE.DirectionalLight(0xffd2a8, 2.65);
rimLight.position.set(-0.3, 1.6, -2.1);
scene.add(rimLight);

// Soft subtle front eye-catch light so the olive-green eyes sparkle!
const eyeGlintLight = new THREE.PointLight(0xffffff, 0.55, 2.8);
eyeGlintLight.position.set(-0.22, 0.42, 0.92);
scene.add(eyeGlintLight);

// Ground soft contact shadow disc (stays crisp even if floral cushion is hidden!)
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
contactShadow.visible = false; // Cushion receives real soft PCF shadow; show disc only when cushion is hidden!
scene.add(contactShadow);

// Hover tactile preview ring on the cat's surface!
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
}
applyEnvironment('cozy');

// =========================================================================
// Load Blender GLB Models (cat_squishy.glb + floral_cushion.glb)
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
let bodyMeshObj = null;

let interactionMode = 'knead'; // 'knead' | 'poke' | 'stretch' | 'orbit'
let squishCount = 0;
let lastInteractionTime = 0;
let currentMood = 'calm';

// Smooth camera transition target
let camLerp = null;

function setProgress(pct, text) {
  progressFill.style.width = `${pct}%`;
  progressLabel.textContent = text || `${Math.round(pct)}%`;
}

async function loadModels() {
  try {
    setProgress(18, 'Загружаем 3D-модель кота…');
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
        // Identify primary fur body mesh for rich material mode switching
        if (n.includes('body') || n.includes('torso') || n.includes('hunyuan') || obj.geometry.attributes.position.count > 5000) {
          bodyMeshObj = obj;
          // Preserve Hunyuan3D photorealistic deep jet-black fur texture with subtle studio sheen!
          mat.envMapIntensity = 0.28;
          mat.roughness = 0.84;
          mat.needsUpdate = true;
          originalBodyMaterial = mat;

          // Build glossy translucent Blackberry Gummy Jelly material preserving 1-to-1 white markings!
          gummyBodyMaterial = new THREE.MeshPhysicalMaterial({
            map: mat.map,
            normalMap: mat.normalMap,
            normalScale: new THREE.Vector2(0.35, 0.35),
            color: new THREE.Color(0x9a88c8),
            roughness: 0.08,
            metalness: 0.02,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            transmission: 0.56,
            thickness: 0.35,
            ior: 1.44,
            attenuationColor: new THREE.Color(0x523482),
            attenuationDistance: 0.25,
            sheen: 0.6,
            sheenColor: new THREE.Color(0xc5b8ff),
            envMapIntensity: 1.45,
          });

          // Build ultra-soft matte Mochi Squish toy material preserving all markings!
          mochiBodyMaterial = new THREE.MeshPhysicalMaterial({
            map: mat.map,
            color: new THREE.Color(0xc8c2d8),
            roughness: 0.78,
            metalness: 0.0,
            sheen: 0.95,
            sheenRoughness: 0.45,
            sheenColor: new THREE.Color(0xffe7d6),
            clearcoat: 0.08,
            envMapIntensity: 0.75,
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

    setProgress(85, 'Загружаем цветочную подушку…');
    const cushGltf = await new Promise((resolve, reject) => {
      loader.load('./models/floral_cushion.glb', resolve, undefined, reject);
    });
    cushionRoot = cushGltf.scene;
    cushionRoot.traverse((o) => {
      if (o.isMesh) {
        o.receiveShadow = true;
        o.castShadow = true;
        if (o.material && o.material.isMeshStandardMaterial) {
          // Rich warm vintage rose blanket tone (prevents blowout under studio lights!)
          o.material.color.setHex(0xb8a89c);
          o.material.roughness = 0.94;
          o.material.envMapIntensity = 0.35;
          o.material.needsUpdate = true;
        }
      }
    });
    scene.add(cushionRoot);

    setProgress(100, 'Готово!');
    setTimeout(() => {
      loaderEl.classList.add('hidden');
      // Playful welcome bounce so the user immediately sees the cat is squishy jelly!
      setTimeout(() => {
        jellyEngine.triggerWholeJiggle();
      }, 220);
    }, 220);
  } catch (err) {
    console.error('Ошибка загрузки GLB:', err);
    progressLabel.textContent = 'Ошибка загрузки 3D-модели: ' + err.message;
  }
}

loadModels();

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
    const list = ZONE_PHRASES[zone] || ZONE_PHRASES.back;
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

  const map = {
    calm:  ['😼', 'Спокойный босс'],
    purr:  ['😻', 'Мурлычет от кайфа~'],
    jelly: ['🍮', 'Супер-сквиш желе!'],
    happy: ['😺', 'Довольный котик'],
  };
  const [emoji, label] = map[nextMood];
  moodEmojiEl.textContent = emoji;
  moodTextEl.textContent = label;
}

// =========================================================================
// Raycasting & Tactile Pointer Interaction (Squish on cat / Orbit on background!)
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
  // Right-click or middle-click ALWAYS orbits/pans camera
  if (e.button !== 0 || interactionMode === 'orbit' || !jellyEngine) return;

  audio.unlock();
  updatePointerNDC(e);
  const hit = raycastCat();
  if (!hit) return; // Dragging outside the cat smoothly orbits OrbitControls!

  // Pointer hit the cat! Temporarily disable OrbitControls so dragging squishes/kneads the cat!
  isPointerDownOnCat = true;
  activePointerId = e.pointerId;
  controls.enabled = false;
  canvas.classList.add('squishing');
  try { canvas.setPointerCapture(e.pointerId); } catch {}

  const worldNormal = hit.face
    ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
    : camera.position.clone().sub(hit.point).normalize();

  // Set drag plane perpendicular to camera passing through hit point
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hit.point);
  dragStartWorld.copy(hit.point);

  if (interactionMode === 'poke') {
    const zone = jellyEngine.addPoke(hit.point, worldNormal, 1.32);
    audio.playSquish(0.95, zone === 'nose' ? 1.35 : 1.0);
    if (zone === 'nose' || zone === 'white_toe' || Math.random() < 0.45) {
      audio.playZoneReaction(zone);
    }
    bumpSquishCounter(zone, e.clientX, e.clientY, true);
  } else {
    const zone = jellyEngine.startGrab(hit.point, worldNormal, interactionMode);
    audio.playSquish(0.72, 0.95);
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
      // Rapid continuous poking if dragging in poke mode!
      const hit = raycastCat();
      if (hit && performance.now() - lastPopupTime > 120) {
        const wn = hit.face
          ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
          : new THREE.Vector3(0, 1, 0);
        jellyEngine.addPoke(hit.point, wn, 0.85);
        audio.playSquish(0.65, 1.08);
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

      // Modulate cozy purr while kneading!
      const speed = delta.length();
      audio.setPurrIntensity(Math.min(1.0, 0.35 + speed * 4.0));
      jellyEngine.purrTremor = Math.min(1.0, 0.4 + speed * 4.5);
      if (hit && performance.now() - lastPopupTime > 260) {
        audio.playSquish(0.45, 0.9 + Math.random() * 0.2);
        lastPopupTime = performance.now();
      }
    }
    return;
  }

  // Hover tactile ring preview over cat surface
  if (interactionMode !== 'orbit' && catMeshesForRaycast.length) {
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
      audio.playSquish(0.68, 1.18);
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

// Slam & Jiggle & Reset buttons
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
  audio.playSquish(1.0, 0.88);
  bumpSquishCounter('back', window.innerWidth * 0.5, window.innerHeight * 0.42, true);
});

document.getElementById('btn-reset').addEventListener('click', () => {
  if (jellyEngine) jellyEngine.resetDeformation();
  flyCameraTo('hero');
});

// Audio toggle
const btnAudio = document.getElementById('btn-audio');
const audioIcon = document.getElementById('audio-icon');
btnAudio.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.enabled;
  audio.setEnabled(next);
  btnAudio.classList.toggle('active', next);
  audioIcon.textContent = next ? '🔊' : '🔇';
});

// Photo compare widget
const compareCard = document.getElementById('compare-card');
const btnCompare = document.getElementById('btn-compare');
const compareImg = document.getElementById('compare-img');
btnCompare.addEventListener('click', () => {
  const open = compareCard.classList.toggle('hidden');
  btnCompare.classList.toggle('active', !open);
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

// Settings drawer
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

// Physics presets & sliders
const slJelliness = document.getElementById('sl-jelliness');
const slBounciness = document.getElementById('sl-bounciness');
const slRadius = document.getElementById('sl-radius');
const valJelliness = document.getElementById('val-jelliness');
const valBounciness = document.getElementById('val-bounciness');
const valRadius = document.getElementById('val-radius');

function syncSlidersFromParams() {
  if (!jellyEngine) return;
  slJelliness.value = jellyEngine.params.jelliness;
  slBounciness.value = jellyEngine.params.bounciness;
  slRadius.value = jellyEngine.params.radius;
  valJelliness.textContent = Number(jellyEngine.params.jelliness).toFixed(2);
  valBounciness.textContent = Number(jellyEngine.params.bounciness).toFixed(2);
  valRadius.textContent = `${Number(jellyEngine.params.radius).toFixed(2)}м`;
}

document.querySelectorAll('#physics-presets .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#physics-presets .chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    if (jellyEngine) {
      jellyEngine.applyPreset(btn.dataset.preset);
      syncSlidersFromParams();
      jellyEngine.triggerWholeJiggle();
      audio.playSquish(0.8, 1.05);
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
  valRadius.textContent = `${v.toFixed(2)}м`;
  if (jellyEngine) jellyEngine.params.radius = v;
});

// Material switcher
document.querySelectorAll('#material-modes .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#material-modes .chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    if (!bodyMeshObj) return;
    const mode = btn.dataset.mat;
    if (mode === 'realistic') bodyMeshObj.material = originalBodyMaterial;
    else if (mode === 'gummy') bodyMeshObj.material = gummyBodyMaterial;
    else if (mode === 'mochi') bodyMeshObj.material = mochiBodyMaterial;
    if (jellyEngine) jellyEngine.triggerWholeJiggle();
    audio.playSquish(0.75, 1.15);
  });
});

// Environment switcher
document.querySelectorAll('#env-modes .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#env-modes .chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    applyEnvironment(btn.dataset.env);
  });
});

// Cushion & Eye-tracking toggles
document.getElementById('chk-cushion').addEventListener('change', (e) => {
  const showCushion = e.target.checked;
  if (cushionRoot) cushionRoot.visible = showCushion;
  contactShadow.visible = !showCushion;
});
document.getElementById('chk-eyetrack').addEventListener('change', (e) => {
  if (jellyEngine) jellyEngine.eyeTrackEnabled = e.target.checked;
});

// Smooth camera view presets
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

// Snapshot PNG capture
document.getElementById('btn-snapshot').addEventListener('click', () => {
  renderer.render(scene, camera);
  const link = document.createElement('a');
  link.download = `squishy-cat-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  spawnPopText(window.innerWidth * 0.5, 92, '📸 Фото сохранено!');
});

// Keyboard shortcuts (1-4 modes, Space slam, R reset)
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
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

// Responsive resize (including container ResizeObserver for embedded webviews)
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
// Main 60fps Render & Physics Loop
// =========================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  // Smooth camera view transition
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

    // Dynamic contact shadow squashes & fades smoothly with cat height & jelly squash!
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
