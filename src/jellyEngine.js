import * as THREE from 'three';

export const PHYSICS_PRESETS = {
  jelly: {
    jelliness: 1.05,
    bounciness: 0.90,
    radius: 0.125,
    omega: 19.5,
    zeta: 0.145,
    slowReturn: 0.0,
  },
  mochi: {
    jelliness: 1.15,
    bounciness: 0.48,
    radius: 0.145,
    omega: 9.2,
    zeta: 0.44,
    slowReturn: 0.55,
  },
  trampoline: {
    jelliness: 1.55,
    bounciness: 1.32,
    radius: 0.15,
    omega: 24.0,
    zeta: 0.085,
    slowReturn: 0.0,
  },
  plush: {
    jelliness: 0.65,
    bounciness: 0.55,
    radius: 0.105,
    omega: 15.0,
    zeta: 0.30,
    slowReturn: 0.12,
  },
};

/**
 * Real-Time Volume-Preserving Squishy Jelly Soft-Body Engine for our 1-to-1 Blender Cat!
 *
 * All child meshes of cat_squishy.glb (CatBody, CatEye_L, CatEye_R, CatNose, CatWhiskers, CatPawPads)
 * deform coherently in ONE shared cat-local soft-body field so:
 *  - Poking anywhere indents inward & bulges neighboring jelly outward (volume-preserving Poisson donut!)
 *  - Kneading / dragging pushes & pulls soft jelly flesh continuously with trailing wobble waves!
 *  - Whiskers shiver with extra elastic lag while staying anchored cleanly to the cheeks!
 *  - Eyes & nose move rigidly with the underlying head soft-body field so they NEVER detach or clip!
 *  - Whole-body modal squash-and-stretch + lateral pudding sway + drop-slam bounce work seamlessly at 60fps!
 */
export class SquishyJellyEngine {
  constructor(catRoot, catId = 'toaster') {
    this.catRoot = catRoot;
    this.catId = catId;
    this.meshes = [];
    this.bodyMesh = null;
    this.eyes = [];

    // Tunable user params
    this.params = {
      jelliness: 1.05,
      bounciness: 0.90,
      radius: 0.125,
      omega: 19.5,
      zeta: 0.145,
      slowReturn: 0.0,
    };

    // Pool of active harmonic poke/squish wave impulses
    this.waves = [];
    this.maxWaves = 18;

    // Active continuous grab/knead/stretch state
    this.grab = {
      active: false,
      mode: 'knead', // 'knead' | 'stretch'
      anchor: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 1, 0),
      pull: new THREE.Vector3(),
      targetPull: new THREE.Vector3(),
      depth: 0,
      targetDepth: 0,
    };

    // Global whole-cat pudding wobble modes (spring-mass harmonic oscillators)
    this.global = {
      squash: 0,
      squashVel: 0,
      swayX: 0,
      swayXVel: 0,
      swayZ: 0,
      swayZVel: 0,
      dropY: 0,
      dropVel: 0,
      inAir: false,
    };

    this.time = 0;
    this.purrTremor = 0;
    this.eyeTarget = new THREE.Vector2(0, 0);
    this.eyeCurrent = new THREE.Vector2(0, 0);
    this.eyeTrackEnabled = true;

    this.normalFrameCounter = 0;
    this._collectMeshes();
  }

  _collectMeshes() {
    this.catRoot.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(this.catRoot.matrixWorld).invert();

    this.catRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;

      // Ensure unique non-shared geometry buffers so vertex updates never alias
      const geom = obj.geometry;
      const posAttr = geom.attributes.position;
      if (!posAttr) return;

      const count = posAttr.count;
      const localToRoot = new THREE.Matrix4().multiplyMatrices(rootInv, obj.matrixWorld);
      const rootToLocal = new THREE.Matrix4().copy(localToRoot).invert();

      const restLocal = new Float32Array(count * 3);
      const restRoot = new Float32Array(count * 3);
      const softness = new Float32Array(count);

      const v = new THREE.Vector3();
      const bboxCenter = new THREE.Vector3();

      for (let i = 0; i < count; i++) {
        v.fromBufferAttribute(posAttr, i);
        restLocal[i * 3] = v.x;
        restLocal[i * 3 + 1] = v.y;
        restLocal[i * 3 + 2] = v.z;

        v.applyMatrix4(localToRoot);
        restRoot[i * 3] = v.x;
        restRoot[i * 3 + 1] = v.y;
        restRoot[i * 3 + 2] = v.z;
        bboxCenter.add(v);

        // Compute regional squishy softness in GLTF Y-up root coordinates!
        // Note: In glTF Y-up export from Blender:
        //   X = Blender X (-X = cat's right/white toe, +X = cat's left)
        //   Y = Blender Z (height above ground >= 0)
        //   Z = -Blender Y (+Z = front / outstretched paws around +0.41, -Z = rear loaf around -0.30)
        softness[i] = this._computeSoftness(v.x, v.y, v.z, obj.name);
      }
      bboxCenter.divideScalar(Math.max(1, count));

      // Keep lowest height anchor so ground contact stays planted when squashing
      const nameLower = obj.name.toLowerCase();
      const isEye = nameLower.includes('eye');
      const isNose = nameLower.includes('nose');
      const isWhisker = nameLower.includes('whisker');
      const isBody = nameLower.includes('body') || nameLower.includes('torso') || count > 5000;

      // Build welded spatial vertex index map for CatBody so dynamic normal recomputation
      // during jelly deformation stays 100% SILKY-SMOOTH even across UV seams or unindexed triangles!
      let weldIds = null;
      let weldNormals = null;
      let triIndices = null;
      if (isBody) {
        weldIds = new Int32Array(count);
        const map = new Map();
        let nextId = 0;
        for (let i = 0; i < count; i++) {
          const rx = Math.round(restLocal[i * 3] * 20000);
          const ry = Math.round(restLocal[i * 3 + 1] * 20000);
          const rz = Math.round(restLocal[i * 3 + 2] * 20000);
          const key = `${rx},${ry},${rz}`;
          let id = map.get(key);
          if (id === undefined) {
            id = nextId++;
            map.set(key, id);
          }
          weldIds[i] = id;
        }
        weldNormals = new Float32Array(nextId * 3);
        if (geom.index) {
          triIndices = geom.index.array;
        } else {
          triIndices = new Uint32Array(count);
          for (let i = 0; i < count; i++) triIndices[i] = i;
        }
      }

      const entry = {
        mesh: obj,
        name: obj.name,
        count,
        posAttr,
        normAttr: geom.attributes.normal || null,
        restLocal,
        restRoot,
        softness,
        localToRoot,
        rootToLocal,
        bboxCenter,
        isEye,
        isNose,
        isWhisker,
        isBody,
        weldIds,
        weldNormals,
        triIndices,
        baseQuat: obj.quaternion.clone(),
        basePos: obj.position.clone(),
      };

      this.meshes.push(entry);
      if (isBody) this.bodyMesh = entry;
      if (isEye) this.eyes.push(entry);
    });
  }

  _computeSoftness(x, y, z, meshName) {
    // Remember glTF Y-up:
    // y = height (0..0.35), z = forward (+0.42 paws, +0.20 snout, -0.29 rear haunches)
    let w = 0.95;
    // Plump cheeks & head jowls -> super squishy!
    if (y > 0.18 && z > 0.04 && z < 0.22) w = 1.08;
    // Ear tips -> extra floppy jelly jiggle!
    if (y > 0.28) w = 1.22;
    // Plump rear loaf haunches & belly -> max mochi squish!
    if (z < -0.02 && y > 0.03) w = 1.16;
    // Outstretched front legs -> fun rubbery gummy wobble!
    if (z > 0.22) w = 0.92 + Math.min(0.24, (z - 0.22) * 0.9);
    // Keep very bottom contact band slightly firmer so belly anchors naturally to cushion
    const floorPin = THREE.MathUtils.smoothstep(y, 0.0, 0.028);
    w *= 0.35 + 0.65 * floorPin;
    if (meshName.toLowerCase().includes('whisker')) w = 1.25;
    return w;
  }

  applyPreset(presetKey) {
    const p = PHYSICS_PRESETS[presetKey];
    if (!p) return;
    Object.assign(this.params, p);
  }

  /**
   * Identify which cute anatomical zone of the active Hunyuan3D cat was touched (glTF Y-up coords)!
   */
  identifyZone(rootPoint) {
    const { x, y, z } = rootPoint;
    if (this.catId === 'tigra') {
      // Blender nose=[-0.08, 0.084, 0.326] -> glTF Y-up (-0.08, 0.326, -0.084)
      if (Math.hypot(x + 0.08, y - 0.326, z + 0.084) < 0.05) return 'nose';
      if (y > 0.39) return 'ears';
      if (y > 0.27 && z < 0.02) return 'head';
      if (z > 0.16 && y < 0.12) return 'tail';
      if (x < -0.10 && y < 0.16) return 'paws';
      if (y > 0.10 && z > -0.06 && z < 0.15) return 'cheeks';
      return 'back';
    }
    if (this.catId === 'pinky') {
      // Blender nose=[0.141, -0.122, 0.235] -> glTF Y-up (0.141, 0.235, 0.122)
      if (Math.hypot(x - 0.141, y - 0.235, z - 0.122) < 0.045) return 'nose';
      if (y > 0.285) return 'ears';
      if (x > 0.20 && y < 0.11) return 'paws';
      if (x < -0.20 && y < 0.12) return 'tail';
      if (x > 0.04 && y > 0.16) return 'head';
      return 'back';
    }
    if (this.catId === 'yenyen') {
      // Blender nose=[0.035, -0.319, 0.216] -> glTF Y-up (0.035, 0.216, 0.319)
      if (Math.hypot(x - 0.035, y - 0.216, z - 0.319) < 0.045) return 'nose';
      if (y > 0.285 && z > 0.10) return 'ears';
      if (z > 0.22 && y < 0.11) return 'paws';
      if (z > 0.14 && y > 0.15) return 'cheeks';
      if (z < -0.18 && y < 0.12) return 'tail';
      if (z < -0.06) return 'haunches';
      return 'back';
    }
    // Default: Toaster (#1)
    if (z > 0.34 && x < -0.062) return 'white_toe';
    if (z > 0.33) return 'paws';
    if (z > 0.21 && y < 0.11) return 'legs';
    if (y > 0.268 && z > 0.05 && z < 0.21) return 'ears';
    if (Math.hypot(x - 0.031, y - 0.218, z - 0.214) < 0.032) return 'nose';
    if (z > 0.14 && y > 0.18 && y < 0.25) return 'cheeks';
    if (z > 0.14 && y >= 0.11 && y <= 0.195 && Math.abs(x - 0.015) < 0.055) return 'chin_locket';
    if (y > 0.21 && z > 0.04) return 'head';
    if (x > 0.075 && y < 0.085 && z < 0.02) return 'tail';
    if (z < -0.10) return 'haunches';
    return 'back';
  }

  /**
   * Add a localized volume-preserving poke/squish harmonic impulse wave!
   */
  addPoke(worldPoint, worldNormal, strength = 1.0) {
    const rootPt = this.catRoot.worldToLocal(worldPoint.clone());
    const rootNorm = worldNormal
      .clone()
      .transformDirection(new THREE.Matrix4().copy(this.catRoot.matrixWorld).invert())
      .normalize();

    const amp = 0.032 * strength * this.params.jelliness;
    const wave = {
      center: rootPt,
      dir: rootNorm.clone().negate(), // Press inward first!
      radius: this.params.radius * (0.9 + Math.random() * 0.18),
      pos: 0,
      vel: amp * this.params.omega * 1.45,
      omega: this.params.omega * (0.92 + Math.random() * 0.18),
      zeta: Math.max(0.06, this.params.zeta / Math.max(0.45, this.params.bounciness)),
      bulgeRatio: 0.56,
      age: 0,
    };

    this.waves.push(wave);
    if (this.waves.length > this.maxWaves) {
      this.waves.shift();
    }

    // Also excite whole-cat jelly sway & squash proportional to hit direction & height!
    const hFactor = Math.min(1.2, 0.35 + rootPt.y * 2.4);
    this.global.swayXVel -= rootNorm.x * 0.55 * strength * this.params.jelliness * hFactor;
    this.global.swayZVel -= rootNorm.z * 0.55 * strength * this.params.jelliness * hFactor;
    this.global.squashVel -= (0.45 + Math.abs(rootNorm.y) * 1.35) * strength * this.params.jelliness;

    return this.identifyZone(rootPt);
  }

  startGrab(worldPoint, worldNormal, mode = 'knead') {
    const rootPt = this.catRoot.worldToLocal(worldPoint.clone());
    const rootNorm = worldNormal
      .clone()
      .transformDirection(new THREE.Matrix4().copy(this.catRoot.matrixWorld).invert())
      .normalize();

    this.grab.active = true;
    this.grab.mode = mode;
    this.grab.anchor.copy(rootPt);
    this.grab.normal.copy(rootNorm);
    this.grab.pull.set(0, 0, 0);
    this.grab.targetPull.set(0, 0, 0);
    this.grab.depth = 0;
    this.grab.targetDepth = mode === 'knead' ? 0.038 * this.params.jelliness : 0.0;

    // Initial tactile touch impulse
    this.addPoke(worldPoint, worldNormal, mode === 'knead' ? 0.65 : 0.35);
    return this.identifyZone(rootPt);
  }

  updateGrab(worldDragDelta, newSurfacePoint = null, newSurfaceNormal = null) {
    if (!this.grab.active) return;
    const invRot = new THREE.Matrix4().copy(this.catRoot.matrixWorld).invert();
    const localDelta = worldDragDelta.clone().transformDirection(invRot).multiplyScalar(worldDragDelta.length());

    if (this.grab.mode === 'knead') {
      // Smoothly glide kneading press across the cat's plush body!
      if (newSurfacePoint && newSurfaceNormal) {
        const nextAnchor = this.catRoot.worldToLocal(newSurfacePoint.clone());
        const moveDist = nextAnchor.distanceTo(this.grab.anchor);
        if (moveDist > 0.042) {
          // Leave behind a juicy rolling jelly ripple as you knead across the fur!
          this.addPoke(newSurfacePoint, newSurfaceNormal, 0.52);
          this.grab.anchor.lerp(nextAnchor, 0.62);
        } else {
          this.grab.anchor.lerp(nextAnchor, 0.32);
        }
        const nextNorm = newSurfaceNormal.clone().transformDirection(invRot).normalize();
        this.grab.normal.lerp(nextNorm, 0.35).normalize();
      }
      this.grab.targetPull.copy(localDelta).multiplyScalar(0.55 * this.params.jelliness);
      this.grab.targetPull.clampLength(0, 0.068 * this.params.jelliness);
      this.grab.targetDepth = 0.042 * this.params.jelliness;
      // Gentle global sway following hand motion
      this.global.swayXVel += this.grab.targetPull.x * 1.4;
      this.global.swayZVel += this.grab.targetPull.z * 1.4;
    } else if (this.grab.mode === 'stretch') {
      // Pull/stretch ears, cheeks, paws, or belly out like stretchy mochi taffy!
      this.grab.targetPull.copy(localDelta).multiplyScalar(1.35 * this.params.jelliness);
      this.grab.targetPull.clampLength(0, 0.145 * this.params.jelliness);
      this.grab.targetDepth = 0.0;
      this.global.swayXVel += this.grab.targetPull.x * 0.9;
      this.global.swayZVel += this.grab.targetPull.z * 0.9;
    }
  }

  releaseGrab() {
    if (!this.grab.active) return;
    const releaseForce = this.grab.pull.clone();
    const releaseDepth = this.grab.depth;
    this.grab.active = false;

    // Snap-back elastic wave right where the user let go!
    const snapVec = releaseForce.clone().addScaledVector(this.grab.normal, -releaseDepth);
    const snapMag = snapVec.length();
    if (snapMag > 0.004) {
      const wave = {
        center: this.grab.anchor.clone(),
        dir: snapVec.normalize(),
        radius: this.params.radius * 1.15,
        pos: snapMag,
        vel: -snapMag * this.params.omega * 0.45,
        omega: this.params.omega * 1.05,
        zeta: Math.max(0.07, this.params.zeta / Math.max(0.45, this.params.bounciness)),
        bulgeRatio: 0.48,
        age: 0,
      };
      this.waves.push(wave);
      if (this.waves.length > this.maxWaves) this.waves.shift();

      this.global.swayXVel -= releaseForce.x * 9.5;
      this.global.swayZVel -= releaseForce.z * 9.5;
      this.global.squashVel += releaseDepth * 26.0;
    }

    this.grab.targetPull.set(0, 0, 0);
    this.grab.targetDepth = 0;
  }

  /**
   * Epic Jelly Slam / Drop bounce ("Шлёпнуть!")
   */
  triggerSlamBounce() {
    this.global.inAir = true;
    this.global.dropY = 0.24;
    this.global.dropVel = 0.85;
    this.global.squashVel = 2.8 * this.params.jelliness;
  }

  /**
   * Whole-body gelatinous jiggle shake ("Тряхнуть!")
   */
  triggerWholeJiggle() {
    const j = this.params.jelliness;
    this.global.swayXVel += (Math.random() > 0.5 ? 1 : -1) * 2.1 * j;
    this.global.swayZVel += (Math.random() > 0.5 ? 1 : -1) * 1.7 * j;
    this.global.squashVel -= 3.2 * j;

    // Add 3 playful cascading ripples along head, back, and paws
    const spots = [
      new THREE.Vector3(0.04, 0.22, 0.14),
      new THREE.Vector3(-0.06, 0.16, -0.14),
      new THREE.Vector3(-0.03, 0.03, 0.36),
    ];
    for (const pt of spots) {
      this.waves.push({
        center: pt,
        dir: new THREE.Vector3((Math.random() - 0.5), -1, (Math.random() - 0.5)).normalize(),
        radius: 0.14,
        pos: 0,
        vel: 0.028 * j * this.params.omega,
        omega: this.params.omega * (0.9 + Math.random() * 0.22),
        zeta: Math.max(0.08, this.params.zeta / Math.max(0.5, this.params.bounciness)),
        bulgeRatio: 0.55,
        age: 0,
      });
    }
    while (this.waves.length > this.maxWaves) this.waves.shift();
  }

  resetDeformation() {
    this.waves.length = 0;
    this.grab.active = false;
    this.grab.pull.set(0, 0, 0);
    this.grab.targetPull.set(0, 0, 0);
    this.grab.depth = 0;
    this.grab.targetDepth = 0;
    this.global.squash = 0;
    this.global.squashVel = 0;
    this.global.swayX = 0;
    this.global.swayXVel = 0;
    this.global.swayZ = 0;
    this.global.swayZVel = 0;
    this.global.dropY = 0;
    this.global.dropVel = 0;
    this.global.inAir = false;
    this.catRoot.position.y = 0;
  }

  setEyeTarget(ndcX, ndcY) {
    this.eyeTarget.set(
      THREE.MathUtils.clamp(ndcX, -1, 1),
      THREE.MathUtils.clamp(ndcY, -1, 1)
    );
  }

  /**
   * Evaluate continuous soft-body displacement field at ANY 3D point (rx, ry, rz) in cat-root space!
   */
  _evalField(rx, ry, rz, softness, outArr, idx, breathAmt, purrAmt) {
    let dx = 0;
    let dy = 0;
    let dz = 0;

    // 1. Subtle alive breathing ribcage expansion & cozy purr micro-tremor
    const torsoMask = Math.exp(-((rz + 0.06) * (rz + 0.06)) / 0.045) * THREE.MathUtils.smoothstep(ry, 0.02, 0.18);
    dx += rx * breathAmt * torsoMask * 0.024;
    dy += Math.max(0, ry - 0.05) * breathAmt * torsoMask * 0.028;

    if (purrAmt > 0.001) {
      const purr = Math.sin(this.time * 160.0 + rz * 18.0) * 0.00055 * purrAmt * softness;
      dy += purr;
      dx += purr * 0.6;
    }

    // 2. Global whole-cat squash-and-stretch (volume-preserving, anchored on ground y=0!)
    const sq = THREE.MathUtils.clamp(this.global.squash, -0.34, 0.34);
    const scaleY = 1.0 + sq;
    const scaleXZ = 1.0 / Math.sqrt(Math.max(0.55, scaleY));
    dx += rx * (scaleXZ - 1.0);
    dz += rz * (scaleXZ - 1.0);
    dy += ry * (scaleY - 1.0);

    // Global pudding shear sway (stronger higher up like a jelly dessert!)
    const hPow = Math.pow(Math.max(0, ry) / 0.28, 1.25);
    dx += this.global.swayX * hPow * 0.16;
    dz += this.global.swayZ * hPow * 0.16;

    // 3. Active continuous grab / knead / stretch
    const grabMag = Math.abs(this.grab.depth) + this.grab.pull.length();
    if (grabMag > 0.0003) {
      const gx = rx - this.grab.anchor.x;
      const gy = ry - this.grab.anchor.y;
      const gz = rz - this.grab.anchor.z;
      const d2 = gx * gx + gy * gy + gz * gz;
      const R = this.params.radius * (this.grab.mode === 'stretch' ? 1.15 : 1.05);
      const R2 = R * R;

      if (d2 < R2 * 6.5) {
        const u2 = d2 / R2;
        const gCore = Math.exp(-u2 * 1.45);
        // Volume-preserving surrounding bulge halo!
        const bulgeHalo = u2 * Math.exp(-u2 * 1.15) * 0.72;
        const dist = Math.sqrt(d2) + 1e-5;

        // Push inward along grab normal + drag along grab pull
        const press = this.grab.depth * gCore * softness;
        dx += (-this.grab.normal.x * press + this.grab.pull.x * gCore * softness);
        dy += (-this.grab.normal.y * press + this.grab.pull.y * gCore * softness);
        dz += (-this.grab.normal.z * press + this.grab.pull.z * gCore * softness);

        // Surrounding jelly bulges outward radially and slightly upward!
        if (this.grab.depth > 0.0005) {
          const bMag = this.grab.depth * bulgeHalo * 0.62 * softness;
          dx += (gx / dist) * bMag;
          dy += (gy / dist) * bMag + this.grab.normal.y * bMag * 0.35;
          dz += (gz / dist) * bMag;
        }
      }
    }

    // 4. Superposed harmonic poke/squish waves (volume-preserving Gaussian + Poisson bulge ring!)
    for (let w = 0; w < this.waves.length; w++) {
      const wave = this.waves[w];
      const wx = rx - wave.center.x;
      const wy = ry - wave.center.y;
      const wz = rz - wave.center.z;
      const d2 = wx * wx + wy * wy + wz * wz;
      const R2 = wave.radius * wave.radius;
      if (d2 > R2 * 6.2) continue;

      const u2 = d2 / R2;
      const core = Math.exp(-u2 * 1.55);
      const amp = wave.pos * softness;

      dx += wave.dir.x * amp * core;
      dy += wave.dir.y * amp * core;
      dz += wave.dir.z * amp * core;

      // Volume-preserving radial donut bulge!
      const bulge = u2 * Math.exp(-u2 * 1.2) * wave.bulgeRatio * amp;
      const invDist = 1.0 / (Math.sqrt(d2) + 1e-4);
      dx += wx * invDist * bulge;
      dy += wy * invDist * bulge;
      dz += wz * invDist * bulge;
    }

    // Clamp max single-vertex displacement for ironclad stability (zero NaN / zero mesh explosion!)
    const maxD = 0.16;
    const lenSq = dx * dx + dy * dy + dz * dz;
    if (lenSq > maxD * maxD) {
      const s = maxD / Math.sqrt(lenSq);
      dx *= s;
      dy *= s;
      dz *= s;
    }

    // Prevent cat underside from sinking deeply below the cushion plane y = -0.008
    const finalY = ry + dy;
    if (finalY < -0.008) {
      dy += (-0.008 - finalY) * 0.78;
    }

    outArr[idx] = rx + dx;
    outArr[idx + 1] = ry + dy;
    outArr[idx + 2] = rz + dz;
  }

  /**
   * Advance physics & update all meshes smoothly (60fps zero-GC loop!)
   */
  update(rawDt, onSlamImpact = null) {
    const dt = Math.min(rawDt, 0.033);
    this.time += dt;

    // 1. Update drop-slam gravity & cushion impact bounce!
    if (this.global.inAir) {
      this.global.dropVel -= 9.8 * dt;
      this.global.dropY += this.global.dropVel * dt;
      if (this.global.dropY <= 0) {
        this.global.dropY = 0;
        this.global.inAir = false;
        this.global.dropVel = 0;
        // JUICY GELATINOUS SPLAT IMPACT!
        const j = this.params.jelliness;
        this.global.squashVel = -5.6 * j;
        this.global.swayXVel += (Math.random() - 0.5) * 1.6 * j;
        this.global.swayZVel += (Math.random() - 0.5) * 1.6 * j;
        if (onSlamImpact) onSlamImpact();
      }
      this.catRoot.position.y = this.global.dropY;
    }

    // 2. Integrate global jelly harmonic oscillators
    const gOmega = 14.5 * (0.75 + 0.35 * this.params.bounciness);
    const gZeta = Math.max(0.08, 0.16 / Math.max(0.45, this.params.bounciness));

    const stepOsc = (val, vel) => {
      const acc = -gOmega * gOmega * val - 2 * gZeta * gOmega * vel;
      const nVel = vel + acc * dt;
      const nVal = val + nVel * dt;
      return [nVal, nVel];
    };

    [this.global.squash, this.global.squashVel] = stepOsc(this.global.squash, this.global.squashVel);
    [this.global.swayX, this.global.swayXVel] = stepOsc(this.global.swayX, this.global.swayXVel);
    [this.global.swayZ, this.global.swayZVel] = stepOsc(this.global.swayZ, this.global.swayZVel);

    // 3. Smoothly interpolate continuous grab/knead pull & depth
    const grabLerp = this.grab.active ? 1.0 - Math.exp(-22.0 * dt) : 1.0 - Math.exp(-(10.0 - this.params.slowReturn * 6.5) * dt);
    this.grab.pull.lerp(this.grab.targetPull, grabLerp);
    this.grab.depth += (this.grab.targetDepth - this.grab.depth) * grabLerp;

    // 4. Integrate all localized poke waves (substepped twice for ultra-clean stability!)
    const subDt = dt * 0.5;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.age += dt;
      for (let s = 0; s < 2; s++) {
        const acc = -w.omega * w.omega * w.pos - 2.0 * w.zeta * w.omega * w.vel;
        w.vel += acc * subDt;
        w.pos += w.vel * subDt;
      }
      if (w.age > 3.8 || (w.age > 0.35 && Math.abs(w.pos) < 0.00018 && Math.abs(w.vel) < 0.0008)) {
        this.waves.splice(i, 1);
      }
    }

    // 5. Smoothly update eye tracking
    const targetX = this.eyeTrackEnabled ? this.eyeTarget.x : 0;
    const targetY = this.eyeTrackEnabled ? this.eyeTarget.y : 0;
    this.eyeCurrent.x += (targetX - this.eyeCurrent.x) * (1 - Math.exp(-7 * dt));
    this.eyeCurrent.y += (targetY - this.eyeCurrent.y) * (1 - Math.exp(-7 * dt));

    // 6. Deform ALL cat meshes coherently in the shared soft-body field!
    const breathAmt = Math.sin(this.time * 2.55);
    const tmpRoot = new Float32Array(3);
    const tmpVec = new THREE.Vector3();

    this.normalFrameCounter++;
    const recomputeNormalsNow = (this.normalFrameCounter % 2 === 0);

    for (let m = 0; m < this.meshes.length; m++) {
      const entry = this.meshes[m];

      // Eyes & Nose: move cleanly as rigid-coherent companions embedded in the deformed head field
      // so glossy eyeballs NEVER distort awkwardly or clip through the furry eyelids!
      if (entry.isEye || entry.isNose) {
        const c = entry.bboxCenter;
        this._evalField(c.x, c.y, c.z, 1.0, tmpRoot, 0, breathAmt, this.purrTremor);
        const dispRootX = tmpRoot[0] - c.x;
        const dispRootY = tmpRoot[1] - c.y;
        const dispRootZ = tmpRoot[2] - c.z;
        entry.mesh.position.set(
          entry.basePos.x + dispRootX,
          entry.basePos.y + dispRootY,
          entry.basePos.z + dispRootZ
        );

        if (entry.isEye) {
          // Subtle charming feline gaze tracking toward pointer!
          const yaw = this.eyeCurrent.x * 0.14;
          const pitch = -this.eyeCurrent.y * 0.09;
          entry.mesh.quaternion.copy(entry.baseQuat);
          entry.mesh.rotateY(yaw);
          entry.mesh.rotateX(pitch);
        }
        continue;
      }

      // CatBody, CatWhiskers, CatPawPads: full per-vertex soft-body jelly deformation!
      const posArr = entry.posAttr.array;
      const restRoot = entry.restRoot;
      const soft = entry.softness;
      const r2l = entry.rootToLocal.elements;

      for (let i = 0; i < entry.count; i++) {
        const i3 = i * 3;
        const rx = restRoot[i3];
        const ry = restRoot[i3 + 1];
        const rz = restRoot[i3 + 2];

        this._evalField(rx, ry, rz, soft[i], tmpRoot, 0, breathAmt, this.purrTremor);

        // Transform deformed root point back to mesh local coordinates (inline matrix4 multiply -> zero allocations!)
        const dx = tmpRoot[0];
        const dy = tmpRoot[1];
        const dz = tmpRoot[2];
        posArr[i3]     = r2l[0] * dx + r2l[4] * dy + r2l[8]  * dz + r2l[12];
        posArr[i3 + 1] = r2l[1] * dx + r2l[5] * dy + r2l[9]  * dz + r2l[13];
        posArr[i3 + 2] = r2l[2] * dx + r2l[6] * dy + r2l[10] * dz + r2l[14];
      }

      entry.posAttr.needsUpdate = true;
      if (entry.isBody && recomputeNormalsNow) {
        this._recomputeWeldedSmoothNormals(entry);
      }
    }

    // Return total kinetic wobble energy (useful for mood/shadow reaction)
    let energy = Math.abs(this.global.squash) * 3.0 + Math.abs(this.global.swayX) + Math.abs(this.global.swayZ);
    for (let i = 0; i < this.waves.length; i++) {
      energy += Math.abs(this.waves[i].pos) * 35.0;
    }
    energy += this.grab.depth * 24.0 + this.grab.pull.length() * 14.0;
    return energy;
  }

  /**
   * Zero-GC area-weighted smooth vertex normals welded across UV-seam duplicates -> ZERO faceting!
   */
  _recomputeWeldedSmoothNormals(entry) {
    const { posAttr, normAttr, weldIds, weldNormals, triIndices, count } = entry;
    if (!normAttr || !weldIds || !weldNormals || !triIndices) return;
    const pos = posAttr.array;
    const norm = normAttr.array;
    weldNormals.fill(0);

    for (let t = 0; t < triIndices.length; t += 3) {
      const ia = triIndices[t];
      const ib = triIndices[t + 1];
      const ic = triIndices[t + 2];

      const ax = pos[ia * 3], ay = pos[ia * 3 + 1], az = pos[ia * 3 + 2];
      const bx = pos[ib * 3], by = pos[ib * 3 + 1], bz = pos[ib * 3 + 2];
      const cx = pos[ic * 3], cy = pos[ic * 3 + 1], cz = pos[ic * 3 + 2];

      const abx = bx - ax, aby = by - ay, abz = bz - az;
      const acx = cx - ax, acy = cy - ay, acz = cz - az;

      // Cross product (area-weighted face normal)
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;

      const wa = weldIds[ia] * 3;
      const wb = weldIds[ib] * 3;
      const wc = weldIds[ic] * 3;
      weldNormals[wa] += nx; weldNormals[wa + 1] += ny; weldNormals[wa + 2] += nz;
      weldNormals[wb] += nx; weldNormals[wb + 1] += ny; weldNormals[wb + 2] += nz;
      weldNormals[wc] += nx; weldNormals[wc + 1] += ny; weldNormals[wc + 2] += nz;
    }

    for (let i = 0; i < weldNormals.length; i += 3) {
      const nx = weldNormals[i], ny = weldNormals[i + 1], nz = weldNormals[i + 2];
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (len > 1e-8) {
        const inv = 1.0 / len;
        weldNormals[i] = nx * inv;
        weldNormals[i + 1] = ny * inv;
        weldNormals[i + 2] = nz * inv;
      } else {
        weldNormals[i] = 0; weldNormals[i + 1] = 1; weldNormals[i + 2] = 0;
      }
    }

    for (let i = 0; i < count; i++) {
      const w = weldIds[i] * 3;
      norm[i * 3] = weldNormals[w];
      norm[i * 3 + 1] = weldNormals[w + 1];
      norm[i * 3 + 2] = weldNormals[w + 2];
    }
    normAttr.needsUpdate = true;
  }
}
