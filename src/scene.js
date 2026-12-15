// 3D-сцена: студийный свет, модель Audi R8, кастомные диски, drift-интро, запуск двигателя и burnout.
import * as THREE from 'three';
import { createMaterial } from './materials.js';
import { attachOrbit } from './controls.js';
import { createCustomWheelSet } from './wheels.js';
import { CAMERA_PRESETS } from './config.js';
import { createEnvironments } from './environments.js';

const MODEL_UNITS = 0.001;

export const WHEEL_HUBS = [
  { id: 'FL', x: 0.819, y: 0.313, z: 1.217, isFront: true },
  { id: 'FR', x: -0.819, y: 0.313, z: 1.217, isFront: true },
  { id: 'RL', x: 0.818, y: 0.313, z: -1.426, isFront: false },
  { id: 'RR', x: -0.818, y: 0.313, z: -1.426, isFront: false },
];

const HUB_PARTS = new Set(['metal 2', 'metal 1', 'chrome', 'Aluminium 1', 'Aluminum 2']);

function radialTexture(inner, outer, size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildEnvironment(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(
    new THREE.SphereGeometry(50, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0x1e2430, side: THREE.BackSide }),
  ));

  const panels = [
    [0, 28, 0, 42, 1, 42, 4.5],
    [28, 10, 18, 1, 14, 34, 3.8],
    [-28, 10, -12, 1, 14, 34, 3.2],
    [0, 9, -34, 36, 8, 1, 2.8],
    [0, 6, 34, 28, 6, 1, 2.4],
  ];

  panels.forEach(([x, y, z, w, h, d, intensity]) => {
    const material = new THREE.MeshBasicMaterial();
    material.color.setScalar(intensity);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    panel.position.set(x, y, z);
    env.add(panel);
  });

  return new THREE.PMREMGenerator(renderer).fromScene(env).texture;
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xdce6ff, 0x262b36, 1.1));

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(6, 9, 5);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x8bb8ff, 1.05);
  rim.position.set(-6, 5, -6);
  scene.add(rim);
}

function buildShowroomRing() {
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(2.65, 2.68, 96),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, side: THREE.DoubleSide }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.005;
  return ringMesh;
}

function buildCarShadow() {
  const shadowMat = new THREE.MeshBasicMaterial({
    map: radialTexture('rgba(0,0,0,.72)', 'rgba(0,0,0,0)'),
    transparent: true,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.6), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.008;
  return shadow;
}

function isInsideWheelHub(x, y, z) {
  for (const hub of WHEEL_HUBS) {
    if (Math.abs(x - hub.x) < 0.14 && Math.hypot(y - hub.y, z - hub.z) < 0.22) return true;
  }
  return false;
}

function splitHubMesh(partName, positions, normals, indices, targetGroup) {
  const main = { pos: [], norm: [], idx: [], map: new Map() };
  const hub = { pos: [], norm: [], idx: [], map: new Map() };

  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t];
    const target = isInsideWheelHub(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2]) ? hub : main;
    for (let k = 0; k < 3; k++) {
      const oldIdx = indices[t + k];
      let newIdx = target.map.get(oldIdx);
      if (newIdx === undefined) {
        newIdx = target.pos.length / 3;
        target.map.set(oldIdx, newIdx);
        target.pos.push(positions[oldIdx * 3], positions[oldIdx * 3 + 1], positions[oldIdx * 3 + 2]);
        target.norm.push(normals[oldIdx * 3], normals[oldIdx * 3 + 1], normals[oldIdx * 3 + 2]);
      }
      target.idx.push(newIdx);
    }
  }

  const out = [];
  for (const [bucket, isHub] of [[main, false], [hub, true]]) {
    if (!bucket.idx.length) continue;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(bucket.pos, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.norm, 3));
    geom.setIndex(bucket.idx);
    const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial());
    targetGroup.add(mesh);
    out.push({ name: partName, mesh, isStockHub: isHub });
  }
  return out;
}

function splitWheelMesh(partName, positions, normals, indices, spinPivots) {
  const buckets = WHEEL_HUBS.map(() => ({ pos: [], norm: [], idx: [], map: new Map() }));

  const getQuadrant = (x, z) => {
    if (x >= 0 && z >= 0) return 0;
    if (x < 0 && z >= 0) return 1;
    if (x >= 0 && z < 0) return 2;
    return 3;
  };

  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t];
    const q = getQuadrant(positions[i0 * 3], positions[i0 * 3 + 2]);
    const bucket = buckets[q];
    const hub = WHEEL_HUBS[q];

    for (let k = 0; k < 3; k++) {
      const oldIdx = indices[t + k];
      let newIdx = bucket.map.get(oldIdx);
      if (newIdx === undefined) {
        newIdx = bucket.pos.length / 3;
        bucket.map.set(oldIdx, newIdx);
        bucket.pos.push(
          positions[oldIdx * 3] - hub.x,
          positions[oldIdx * 3 + 1] - hub.y,
          positions[oldIdx * 3 + 2] - hub.z,
        );
        bucket.norm.push(normals[oldIdx * 3], normals[oldIdx * 3 + 1], normals[oldIdx * 3 + 2]);
      }
      bucket.idx.push(newIdx);
    }
  }

  return buckets.map((b, q) => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
    geom.setIndex(b.idx);
    const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial());
    spinPivots[q].add(mesh);
    return { name: partName, mesh };
  });
}

async function loadParts(chassisGroup, spinPivots) {
  const [headerRes, binRes] = await Promise.all([fetch('/model/car.json'), fetch('/model/car.bin')]);
  if (!headerRes.ok || !binRes.ok) throw new Error('Файлы 3D-модели не найдены');
  const header = await headerRes.json();
  const buffer = await binRes.arrayBuffer();
  const { min, max } = header;
  const scale = [0, 1, 2].map((k) => (max[k] - min[k]) / 65535);

  const parts = [];
  for (const part of header.parts) {
    const quantized = new Int16Array(buffer, part.p, part.nv * 3);
    const normals8 = new Int8Array(buffer, part.n, part.nv * 4);
    const indices = new Uint32Array(buffer, part.i, part.ni);
    const positions = new Float32Array(part.nv * 3);
    const normals = new Float32Array(part.nv * 3);
    for (let i = 0; i < part.nv; i++) {
      for (let k = 0; k < 3; k++) {
        positions[i * 3 + k] = ((quantized[i * 3 + k] + 32768) * scale[k] + min[k]) * MODEL_UNITS;
        normals[i * 3 + k] = normals8[i * 4 + k] / 127;
      }
    }

    if (part.name === 'tyre' || part.name === 'rims 1') {
      parts.push(...splitWheelMesh(part.name, positions, normals, indices, spinPivots));
    } else if (HUB_PARTS.has(part.name)) {
      parts.push(...splitHubMesh(part.name, positions, normals, indices, chassisGroup));
    } else {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
      chassisGroup.add(mesh);
      parts.push({ name: part.name, mesh });
    }
  }
  return parts;
}

function createGlow(carRoot) {
  const spot = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 6.4),
    new THREE.MeshBasicMaterial({
      map: radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.95,
    }),
  );
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.025;
  const light = new THREE.PointLight(0xffffff, 7, 4.5);
  light.position.set(0, 0.14, 0);
  carRoot.add(spot, light);

  return {
    set(color) {
      const visible = color !== 'none';
      spot.visible = light.visible = visible;
      if (visible) {
        spot.material.color.set(color);
        light.color.set(color);
      }
    },
  };
}

// Система частиц дыма от задних колёс (для дрифта и burnout).
function createTireSmoke(scene) {
  const tex = radialTexture('rgba(225,230,238,0.58)', 'rgba(225,230,238,0)', 128);
  const pool = [];
  for (let i = 0; i < 140; i++) {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    scene.add(sprite);
    pool.push({ sprite, mat, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, size0: 0.25, size1: 1.4, op0: 0.4 });
  }

  let cursor = 0;
  return {
    emit(worldPos, dirX, dirZ, intensity = 1, spread = 0.5) {
      const p = pool[cursor];
      cursor = (cursor + 1) % pool.length;
      p.life = 0.001;
      p.maxLife = 0.85 + Math.random() * 0.55;
      p.sprite.position.set(
        worldPos.x + (Math.random() - 0.5) * 0.22,
        0.07 + Math.random() * 0.07,
        worldPos.z + (Math.random() - 0.5) * 0.22,
      );
      p.vx = -dirX * (1.0 + Math.random() * 0.9) + (Math.random() - 0.5) * spread;
      p.vy = 0.45 + Math.random() * 0.42;
      p.vz = -dirZ * (1.0 + Math.random() * 0.9) + (Math.random() - 0.5) * spread;
      p.size0 = 0.26 * Math.min(1.4, intensity);
      p.size1 = (1.35 + Math.random() * 0.55) * Math.min(1.5, 0.8 + intensity * 0.35);
      p.op0 = Math.min(0.55, 0.38 * intensity);
      p.mat.opacity = p.op0;
      p.sprite.scale.set(p.size0, p.size0, 1);
      p.sprite.visible = true;
    },
    update(dt) {
      for (const p of pool) {
        if (!p.sprite.visible) continue;
        p.life += dt;
        const k = p.life / p.maxLife;
        if (k >= 1) {
          p.sprite.visible = false;
          continue;
        }
        p.sprite.position.x += p.vx * dt;
        p.sprite.position.y += p.vy * dt;
        p.sprite.position.z += p.vz * dt;
        p.vx *= 0.96;
        p.vz *= 0.96;
        const s = p.size0 + (p.size1 - p.size0) * Math.sqrt(k);
        p.sprite.scale.set(s, s, 1);
        p.mat.opacity = p.op0 * (1 - k) * (1 - k);
      }
    },
    clear() {
      for (const p of pool) p.sprite.visible = false;
    },
  };
}


function createFlameTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, 'rgba(130, 210, 255, 0.95)');
  g.addColorStop(0.28, 'rgba(255, 115, 20, 0.95)');
  g.addColorStop(0.7, 'rgba(255, 65, 0, 0.55)');
  g.addColorStop(1, 'rgba(255, 40, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createExhaustFlames(chassisGroup) {
  const flameTex = createFlameTexture();
  const outerMat = new THREE.MeshBasicMaterial({
    map: flameTex,
    color: 0xff6b1a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0x7fd4ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const tips = [0.662, -0.662].map((x) => {
    const group = new THREE.Group();
    group.position.set(x, 0.268, -2.075);

    const outerGeom = new THREE.ConeGeometry(0.068, 0.42, 14, 1, true);
    outerGeom.rotateX(-Math.PI / 2);
    outerGeom.translate(0, 0, -0.21);
    const outer = new THREE.Mesh(outerGeom, outerMat);

    const coreGeom = new THREE.ConeGeometry(0.036, 0.22, 12);
    coreGeom.rotateX(-Math.PI / 2);
    coreGeom.translate(0, 0, -0.11);
    const core = new THREE.Mesh(coreGeom, coreMat);

    group.add(outer, core);
    group.visible = false;
    chassisGroup.add(group);
    return group;
  });

  const light = new THREE.PointLight(0xff5500, 0, 5.5, 1.8);
  light.position.set(0, 0.28, -2.35);
  chassisGroup.add(light);

  let timer = 0;
  let duration = 0;

  return {
    trigger() {
      timer = 0.001;
      duration = 0.25;
    },
    update(dt) {
      if (timer <= 0) return;
      timer += dt;
      if (timer >= duration) {
        timer = 0;
        tips.forEach((g) => { g.visible = false; });
        light.intensity = 0;
        return;
      }
      const p1 = Math.max(0, 1 - Math.abs(timer - 0.035) / 0.035);
      const p2 = Math.max(0, 1 - Math.abs(timer - 0.12) / 0.038);
      const p3 = Math.max(0, 1 - Math.abs(timer - 0.20) / 0.032) * 0.85;
      const intensity = Math.max(p1, p2, p3);

      tips.forEach((g, idx) => {
        g.visible = intensity > 0.05;
        const flicker = 0.85 + Math.random() * 0.45;
        g.scale.set(0.85 + intensity * 0.35, 0.85 + intensity * 0.35, (0.55 + intensity * 1.15) * flicker);
        g.rotation.z = (idx === 0 ? 1 : -1) * (Math.random() - 0.5) * 0.12;
      });
      outerMat.opacity = intensity * 0.95;
      coreMat.opacity = intensity * 0.85;
      light.intensity = intensity * 6.5;
    },
  };
}


function createCarbonTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14171d';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#242934';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillRect(16, 16, 16, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLicensePlate(chassisGroup) {
  const group = new THREE.Group();
  group.position.set(0, 0.562, -2.134);
  group.rotation.y = Math.PI;
  group.rotation.x = -0.04;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const plateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.49, 0.108, 0.008),
    [
      new THREE.MeshStandardMaterial({ color: 0x20242c }),
      new THREE.MeshStandardMaterial({ color: 0x20242c }),
      new THREE.MeshStandardMaterial({ color: 0x20242c }),
      new THREE.MeshStandardMaterial({ color: 0x20242c }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.12 }),
      new THREE.MeshStandardMaterial({ color: 0x111318 }),
    ],
  );
  plateMesh.position.z = 0.006;

  // Рамка-аксессуар вокруг номера
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.35, metalness: 0.55 });
  const carbonTex = createCarbonTexture();
  const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(0.518, 0.132, 0.008), frameMat);
  frameMesh.position.z = 0.001;

  // Нижняя декоративная планка рамки (ZDW Racing)
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xff5500, roughness: 0.3, metalness: 0.4 });
  const lipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.518, 0.018, 0.011), lipMat);
  lipMesh.position.set(0, -0.062, 0.003);

  // 4 крепёжных болта по углам
  const boltGeom = new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 10);
  boltGeom.rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshStandardMaterial({ color: 0xd0d6e0, metalness: 0.9, roughness: 0.2 });
  [
    [-0.22, 0.038],
    [0.22, 0.038],
    [-0.22, -0.038],
    [0.22, -0.038],
  ].forEach(([bx, by]) => {
    const bolt = new THREE.Mesh(boltGeom, boltMat);
    bolt.position.set(bx, by, 0.011);
    group.add(bolt);
  });

  group.add(frameMesh, lipMesh, plateMesh);
  chassisGroup.add(group);

  let lastText = null;
  let lastFrame = null;

  function drawPlate(text) {
    ctx.fillStyle = '#f3f5f8';
    ctx.fillRect(0, 0, 512, 128);

    // Тонкая чёрная кайма
    ctx.strokeStyle = '#181c24';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 118);

    // Левая полоса клуба ZDW
    ctx.fillStyle = '#12161f';
    ctx.fillRect(8, 8, 56, 112);
    ctx.fillStyle = '#ff5500';
    ctx.fillRect(8, 8, 56, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ZDW', 36, 22);
    ctx.fillStyle = '#d0d7e2';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('R8', 36, 78);

    // Номерной знак (до 8 символов)
    const label = (text || 'ZDW 777').trim() || ' ';
    ctx.fillStyle = '#12141a';
    const fontSize = label.length >= 7 ? 56 : 64;
    ctx.font = `900 ${fontSize}px "Arial Black", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 286, 68);
    tex.needsUpdate = true;
  }

  return {
    update(plateText, plateFrame) {
      const nextText = plateText ?? 'ZDW 777';
      const nextFrame = plateFrame || 'zdw';
      if (nextText !== lastText) {
        lastText = nextText;
        drawPlate(nextText);
      }
      if (nextFrame !== lastFrame) {
        lastFrame = nextFrame;
        const showFrame = nextFrame !== 'none';
        frameMesh.visible = showFrame;
        lipMesh.visible = nextFrame === 'zdw';

        if (nextFrame === 'carbon') {
          frameMat.map = carbonTex;
          frameMat.color.set(0xffffff);
          frameMat.metalness = 0.35;
          frameMat.roughness = 0.3;
        } else if (nextFrame === 'chrome') {
          frameMat.map = null;
          frameMat.color.set(0xe2e6ec);
          frameMat.metalness = 0.96;
          frameMat.roughness = 0.12;
        } else {
          frameMat.map = null;
          frameMat.color.set(0x14171e);
          frameMat.metalness = 0.45;
          frameMat.roughness = 0.4;
        }
        frameMat.needsUpdate = true;
      }
    },
  };
}

export async function createScene(canvas, stage, onAutoRotateChange, onBackfire) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c0e13');
  scene.fog = new THREE.FogExp2(0x0c0e13, 0.025);
  const camera = new THREE.PerspectiveCamera(36, 1.6, 0.1, 100);
  scene.environment = buildEnvironment(renderer);
  addLights(scene);
  const ringMesh = buildShowroomRing();
  scene.add(ringMesh);

  const carRoot = new THREE.Group();
  const chassisGroup = new THREE.Group();
  const shadowMesh = buildCarShadow();
  carRoot.add(shadowMesh, chassisGroup);
  scene.add(carRoot);
  const environments = createEnvironments(scene, [ringMesh, shadowMesh]);

  const steerPivots = [];
  const spinPivots = [];
  WHEEL_HUBS.forEach((hub) => {
    const steer = new THREE.Group();
    steer.position.set(hub.x, hub.y, hub.z);
    const spin = new THREE.Group();
    steer.add(spin);
    carRoot.add(steer);
    steerPivots.push(steer);
    spinPivots.push(spin);
  });

  const parts = await loadParts(chassisGroup, spinPivots);
  const customWheels = await createCustomWheelSet(spinPivots, steerPivots, WHEEL_HUBS);
  const glow = createGlow(carRoot);
  const flames = createExhaustFlames(chassisGroup);
  const licensePlate = createLicensePlate(chassisGroup);
  const smoke = createTireSmoke(scene);
  const orbit = attachOrbit(canvas, camera, onAutoRotateChange);

  let lightsOn = true;
  let flashBoost = 0;

  // Состояние двигателя, коробки передач (P/N/D) и burnout
  let engineRunning = false;
  let currentGear = 'P';
  let gasPressed = false;
  let revLevel = 0;
  let burnoutLevel = 0;
  let burnoutHoldTime = 0;
  let burnoutSmokeTimer = 0;
  let rearSpinSpeed = 0;
  let targetSuspY = 0;
  let currentSuspY = 0;
  let redlinePopCooldown = 0;

  // Параметры drift-интро
  const DRIFT_DURATION = 2.8;
  const SMOKE_TAIL = 1.0;
  const P0 = new THREE.Vector3(-14, 0, -12);
  const P1 = new THREE.Vector3(-4.2, 0, -1.2);
  const P2 = new THREE.Vector3(0, 0, 0);

  const heroCamPos = new THREE.Vector3(
    CAMERA_PRESETS.hero.target[0] + Math.cos(CAMERA_PRESETS.hero.phi) * Math.sin(CAMERA_PRESETS.hero.theta) * CAMERA_PRESETS.hero.dist,
    CAMERA_PRESETS.hero.target[1] + Math.sin(CAMERA_PRESETS.hero.phi) * CAMERA_PRESETS.hero.dist,
    CAMERA_PRESETS.hero.target[2] + Math.cos(CAMERA_PRESETS.hero.phi) * Math.cos(CAMERA_PRESETS.hero.theta) * CAMERA_PRESETS.hero.dist,
  );
  const heroTarget = new THREE.Vector3(...CAMERA_PRESETS.hero.target);

  let introActive = false;
  let introFinished = false;
  let introTime = 0;
  let smokeTimer = 0;
  let onIntroCompleteCb = null;

  const evalBezier = (s, out) => {
    const u = 1 - s;
    out.set(
      u * u * P0.x + 2 * u * s * P1.x + s * s * P2.x,
      0,
      u * u * P0.z + 2 * u * s * P1.z + s * s * P2.z,
    );
    return out;
  };

  const evalBezierTangent = (s, out) => {
    const u = 1 - s;
    out.set(
      2 * u * (P1.x - P0.x) + 2 * s * (P2.x - P1.x),
      0,
      2 * u * (P1.z - P0.z) + 2 * s * (P2.z - P1.z),
    ).normalize();
    return out;
  };

  const posTmp = new THREE.Vector3();
  const tanTmp = new THREE.Vector3();
  const rearWorldL = new THREE.Vector3();
  const rearWorldR = new THREE.Vector3();
  const camGoalPos = new THREE.Vector3();
  const camGoalTarget = new THREE.Vector3();

  const applyLights = () => {
    parts.forEach((p) => {
      if (p.name === 'light') {
        p.mesh.material.emissiveIntensity = (lightsOn ? 1.4 : 0.05) + flashBoost * 3.5;
      } else if (p.name.startsWith('tail light')) {
        p.mesh.material.emissiveIntensity = (lightsOn ? 0.95 : 0.15) + flashBoost * 2.5;
      }
    });
  };

  const playDriftIntro = (onComplete) => {
    onIntroCompleteCb = onComplete || null;
    introActive = true;
    introFinished = false;
    introTime = 0;
    smokeTimer = 0;
    engineRunning = false;
    currentGear = 'P';
    gasPressed = false;
    revLevel = 0;
    burnoutLevel = 0;
    burnoutHoldTime = 0;
    rearSpinSpeed = 0;
    smoke.clear();
    orbit.setEnabled(false);

    carRoot.position.copy(P0);
    carRoot.rotation.set(0, 0.9, 0);
    chassisGroup.position.set(0, 0, 0);
    chassisGroup.rotation.set(0, 0, 0);
    camera.position.set(-7.5, 1.75, -4.5);
    camera.lookAt(P0.x, 0.45, P0.z);
  };

  const startEngine = () => {
    engineRunning = true;
    flashBoost = 1;
    applyLights();
    setTimeout(() => { flashBoost = 0; applyLights(); }, 180);
    setTimeout(() => { flashBoost = 0.85; applyLights(); }, 300);
    setTimeout(() => { flashBoost = 0; applyLights(); }, 460);
  };

  const setGear = (gear) => {
    if (!engineRunning) {
      currentGear = 'P';
      return 'P';
    }
    if (['P', 'N', 'D'].includes(gear)) currentGear = gear;
    if (currentGear === 'P') gasPressed = false;
    return currentGear;
  };

  const setGasPressed = (pressed) => {
    const next = Boolean(pressed) && engineRunning && currentGear !== 'P';
    if (gasPressed && !next && revLevel > 0.35) {
      flames.trigger();
      onBackfire?.();
    }
    gasPressed = next;
  };

  const resetEngine = () => {
    engineRunning = false;
    currentGear = 'P';
    gasPressed = false;
    revLevel = 0;
    burnoutLevel = 0;
    burnoutHoldTime = 0;
    rearSpinSpeed = 0;
    chassisGroup.position.set(0, 0, 0);
    chassisGroup.rotation.set(0, 0, 0);
  };

  const resize = () => {
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  let lastTime = performance.now();

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const elapsed = now * 0.001;

    if (introActive) {
      introTime += dt;
      const t = Math.min(1, introTime / DRIFT_DURATION);
      const ease = 1 - Math.pow(1 - t, 3);

      evalBezier(ease, posTmp);
      evalBezierTangent(ease, tanTmp);
      carRoot.position.copy(posTmp);

      const travelYaw = Math.atan2(tanTmp.x, tanTmp.z);
      const slipFade = t < 0.76 ? 1 : 1 - (t - 0.76) / 0.24;
      const slipAngle = 0.72 * slipFade;
      const alignBlend = t < 0.78 ? 0 : Math.pow((t - 0.78) / 0.22, 1.5);
      carRoot.rotation.y = (travelYaw + slipAngle) * (1 - alignBlend);

      const roll = -0.075 * slipFade;
      const dipWindow = t > 0.84 ? Math.sin(((t - 0.84) / 0.16) * Math.PI) : 0;
      chassisGroup.rotation.set(0.024 * dipWindow, 0, roll);

      const spinVel = 28 * (1 - t);
      spinPivots.forEach((p) => { p.rotation.x += spinVel * dt; });
      const counterSteer = -0.48 * slipFade;
      steerPivots[0].rotation.y = counterSteer;
      steerPivots[1].rotation.y = counterSteer;

      if (introTime <= DRIFT_DURATION + SMOKE_TAIL) {
        smokeTimer += dt;
        const emitInterval = t < 0.9 ? 0.025 : 0.06;
        if (smokeTimer >= emitInterval) {
          smokeTimer = 0;
          carRoot.updateMatrixWorld(true);
          rearWorldL.set(WHEEL_HUBS[2].x, 0.04, WHEEL_HUBS[2].z).applyMatrix4(carRoot.matrixWorld);
          rearWorldR.set(WHEEL_HUBS[3].x, 0.04, WHEEL_HUBS[3].z).applyMatrix4(carRoot.matrixWorld);
          const fadeOut = introTime > DRIFT_DURATION ? 1 - (introTime - DRIFT_DURATION) / SMOKE_TAIL : 1;
          smoke.emit(rearWorldL, tanTmp.x, tanTmp.z, fadeOut);
          smoke.emit(rearWorldR, tanTmp.x, tanTmp.z, fadeOut);
        }
      }

      const camBlend = t < 0.65 ? 0 : (t - 0.65) / 0.35;
      const smoothCam = camBlend * camBlend * (3 - 2 * camBlend);
      camGoalPos.set(posTmp.x + 6.4, 1.55, posTmp.z + 6.8).lerp(heroCamPos, smoothCam);
      camGoalTarget.set(posTmp.x, 0.45, posTmp.z).lerp(heroTarget, smoothCam);
      camera.position.lerp(camGoalPos, 0.22);
      camera.lookAt(camGoalTarget);

      if (t >= 1 && !introFinished) {
        introFinished = true;
        carRoot.position.set(0, 0, 0);
        carRoot.rotation.set(0, 0, 0);
        chassisGroup.rotation.set(0, 0, 0);
        steerPivots[0].rotation.y = 0;
        steerPivots[1].rotation.y = 0;
        orbit.snapToPreset('hero');
        orbit.setEnabled(true);
        onIntroCompleteCb?.();
      }

      if (introTime >= DRIFT_DURATION + SMOKE_TAIL + 1.2) {
        introActive = false;
      }
    } else if (engineRunning) {
      const isRevving = gasPressed && currentGear !== 'P';
      const isBurnout = gasPressed && currentGear === 'D';

      if (isRevving) {
        revLevel = Math.min(1, revLevel + dt * 3.0);
      } else {
        revLevel = Math.max(0, revLevel - dt * 2.6);
      }

      if (isBurnout) {
        burnoutLevel = Math.min(1, burnoutLevel + dt * 2.2);
        burnoutHoldTime += dt;
        rearSpinSpeed += (52 - rearSpinSpeed) * Math.min(1, dt * 5.5);
      } else {
        burnoutLevel = Math.max(0, burnoutLevel - dt * 2.8);
        burnoutHoldTime = Math.max(0, burnoutHoldTime - dt * 2.0);
        rearSpinSpeed *= Math.pow(0.08, dt);
        if (rearSpinSpeed < 0.05) rearSpinSpeed = 0;
      }

      // В режиме D крутим ТОЛЬКО задние колёса (RL, RR); в N колёса стоят
      if (rearSpinSpeed > 0) {
        spinPivots[2].rotation.x += rearSpinSpeed * dt;
        spinPivots[3].rotation.x += rearSpinSpeed * dt;
      }

      // Мягкая вибрация от оборотов (в N и D) + приседание задней оси только в D
      const activeLoad = Math.max(revLevel * 0.65, burnoutLevel);
      const vibFreq = 42 + activeLoad * 36;
      const vibAmpY = 0.00025 + activeLoad * 0.00085;
      const vibAmpZ = 0.00045 + activeLoad * 0.00135;
      currentSuspY += (targetSuspY - currentSuspY) * Math.min(1, dt * 6.5);
      chassisGroup.position.y = currentSuspY - 0.006 * burnoutLevel + Math.sin(elapsed * vibFreq) * vibAmpY;

      if (isRevving && revLevel > 0.85) {
        redlinePopCooldown -= dt;
        if (redlinePopCooldown <= 0) {
          redlinePopCooldown = 0.65 + Math.random() * 0.7;
          flames.trigger();
          onBackfire?.();
        }
      } else {
        redlinePopCooldown = 0.25;
      }
      chassisGroup.rotation.x = -0.020 * burnoutLevel + Math.cos(elapsed * vibFreq * 0.8) * 0.0006 * activeLoad;
      chassisGroup.rotation.z = Math.sin(elapsed * vibFreq * 1.15) * vibAmpZ;

      // Дым из-под задних колёс только в режиме D (burnout)
      if (isBurnout && burnoutLevel > 0.15) {
        burnoutSmokeTimer += dt;
        const densityBoost = 1 + Math.min(0.85, burnoutHoldTime * 0.25);
        const interval = Math.max(0.014, 0.032 - burnoutHoldTime * 0.004);
        if (burnoutSmokeTimer >= interval) {
          burnoutSmokeTimer = 0;
          carRoot.updateMatrixWorld(true);
          rearWorldL.set(WHEEL_HUBS[2].x, 0.04, WHEEL_HUBS[2].z).applyMatrix4(carRoot.matrixWorld);
          rearWorldR.set(WHEEL_HUBS[3].x, 0.04, WHEEL_HUBS[3].z).applyMatrix4(carRoot.matrixWorld);
          // Дым уходит назад (-Z в локальных координатах авто) и вверх
          smoke.emit(rearWorldL, 0, 1, densityBoost, 0.85);
          smoke.emit(rearWorldR, 0, 1, densityBoost, 0.85);
        }
      }
    }

    if (!introActive && !engineRunning) {
      currentSuspY += (targetSuspY - currentSuspY) * Math.min(1, dt * 6.5);
      chassisGroup.position.y = currentSuspY;
    }
    flames.update(dt);
    environments.update(dt, elapsed);
    smoke.update(dt);
    orbit.update();
    renderer.render(scene, camera);
  });

  return {
    wheelPivots: spinPivots,
    playDriftIntro,
    startEngine,
    setGear,
    setGasPressed,
    resetEngine,
    setCameraPreset: (name) => orbit.setPreset(name),
    setAutoRotate: (enabled) => orbit.setAutoRotate(enabled),
    setLights(enabled) {
      lightsOn = Boolean(enabled);
      applyLights();
    },
    applyState(state) {
      const stockRimVisible = state.wheelStyle === 'stock';
      const stockScale = state.wheelSize === 19 ? 0.94 : state.wheelSize === 21 ? 1.06 : 1.0;

      parts.forEach((part) => {
        part.mesh.material.dispose();
        part.mesh.material = createMaterial(part.name, state);
        if (part.name === 'rims 1') {
          part.mesh.visible = stockRimVisible;
          part.mesh.scale.set(1, stockScale, stockScale);
        } else if (part.name === 'tyre') {
          part.mesh.visible = true;
        } else if (part.isStockHub) {
          part.mesh.visible = stockRimVisible;
        }
      });

      customWheels.apply(state);
      applyLights();
      glow.set(state.glow);
      targetSuspY = state.suspension === 'low' ? -0.044 : state.suspension === 'sport' ? -0.022 : 0;
      environments.setMode(state.environment);
      licensePlate.update(state.plateText, state.plateFrame);
      const camberRad = ((Number(state.camber) || 0) * Math.PI) / 180;
      steerPivots.forEach((steer, idx) => {
        steer.rotation.z = (WHEEL_HUBS[idx].x > 0 ? 1 : -1) * camberRad;
      });
    },
  };
}
