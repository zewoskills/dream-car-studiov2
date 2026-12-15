// Сезонные 3D-окружения для шоурума: Студия, Зима (ёлка + снегопад), Осень (асфальтовая дорога + листопад).
import * as THREE from 'three';

function createSnowflakeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.5, 'rgba(225, 240, 255, 0.65)');
  g.addColorStop(1, 'rgba(225, 240, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLeafTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);

  // Силуэт осеннего листа (белый, окрашивается через vertex/material color)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(32, 6);
  ctx.quadraticCurveTo(46, 18, 52, 28);
  ctx.quadraticCurveTo(44, 34, 48, 44);
  ctx.quadraticCurveTo(36, 46, 32, 54);
  ctx.quadraticCurveTo(28, 46, 16, 44);
  ctx.quadraticCurveTo(20, 34, 12, 28);
  ctx.quadraticCurveTo(18, 18, 32, 6);
  ctx.closePath();
  ctx.fill();

  // Черенок
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(32, 52);
  ctx.lineTo(32, 60);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Асфальтовая основа
  ctx.fillStyle = '#25262a';
  ctx.fillRect(0, 0, 512, 1024);

  // Зернистость асфальта
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 1024;
    const v = 26 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Бордюры по краям
  ctx.fillStyle = '#3b3732';
  ctx.fillRect(0, 0, 22, 1024);
  ctx.fillRect(490, 0, 22, 1024);

  // Боковые линии разметки
  ctx.fillStyle = 'rgba(235, 210, 170, 0.45)';
  ctx.fillRect(34, 0, 6, 1024);
  ctx.fillRect(472, 0, 6, 1024);

  // Прерывистая осевая линия
  ctx.fillStyle = 'rgba(245, 180, 75, 0.72)';
  for (let y = 16; y < 1024; y += 96) {
    ctx.fillRect(251, y, 10, 52);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSnowGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 24, 256, 256, 256);
  g.addColorStop(0, '#c8d9ec');
  g.addColorStop(0.55, '#9ab2cc');
  g.addColorStop(1, '#101c2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = `rgba(255,255,255,${(Math.random() * 0.28).toFixed(2)})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildChristmasTree(withOrnaments = true) {
  const tree = new THREE.Group();

  // Ствол
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 0.9, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.9 }),
  );
  trunk.position.y = 0.45;
  tree.add(trunk);

  const pineMat = new THREE.MeshStandardMaterial({ color: 0x134227, roughness: 0.85 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xe6f0fa, roughness: 0.65 });

  const tiers = [
    { y: 1.35, r: 1.35, h: 1.45 },
    { y: 2.25, r: 1.08, h: 1.3 },
    { y: 3.05, r: 0.82, h: 1.15 },
    { y: 3.75, r: 0.56, h: 0.95 },
    { y: 4.35, r: 0.34, h: 0.72 },
  ];

  tiers.forEach((t) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 16), pineMat);
    cone.position.y = t.y;
    tree.add(cone);

    const snowRim = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.9, t.h * 0.38, 16), snowCapMat);
    snowRim.position.y = t.y + t.h * 0.32;
    tree.add(snowRim);
  });

  const bulbs = [];
  if (withOrnaments) {
    const colors = [0xff5500, 0xffd54f, 0xef4444, 0x38bdf8, 0xffffff];
    const bulbGeom = new THREE.SphereGeometry(0.065, 10, 10);

    for (let i = 0; i < 28; i++) {
      const tierIdx = i % 4;
      const tier = tiers[tierIdx];
      const angle = i * 1.45 + tierIdx;
      const rad = tier.r * 0.76;
      const color = colors[i % colors.length];
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      const bulb = new THREE.Mesh(bulbGeom, mat);
      bulb.position.set(
        Math.cos(angle) * rad,
        tier.y - tier.h * 0.25 + (i % 2) * 0.16,
        Math.sin(angle) * rad,
      );
      tree.add(bulb);
      bulbs.push({ mat, phase: i * 0.7 });
    }

    // Звезда на макушке
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffdf6b,
      emissive: 0xffb830,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), starMat);
    star.position.y = 4.85;
    tree.add(star);

    const treeLight = new THREE.PointLight(0xffb35c, 4.5, 12, 1.6);
    treeLight.position.set(0, 2.8, 0.8);
    tree.add(treeLight);
  }

  return { tree, bulbs };
}


function buildAutumnTree(leafMaterials, seed = 1) {
  const tree = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x281c14, roughness: 0.94 });

  // Основной ствол
  const trunkH = 5.4 + (seed % 3) * 0.6;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, trunkH, 10), barkMat);
  trunk.position.y = trunkH / 2;
  tree.add(trunk);

  // Ветви, нависающие над дорогой
  const branchAngles = [0.4, 2.2, 3.8, 5.1];
  const foliageColors = [0xf4c430, 0xf39c12, 0xe67e22, 0xd35400];

  branchAngles.forEach((ang, idx) => {
    const bLen = 1.9 + (idx % 2) * 0.6;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, bLen, 8), barkMat);
    const startY = 2.6 + idx * 0.55;
    branch.position.set(
      Math.cos(ang) * (bLen * 0.42),
      startY + bLen * 0.25,
      Math.sin(ang) * (bLen * 0.42),
    );
    branch.rotation.z = -Math.cos(ang) * 0.72;
    branch.rotation.x = Math.sin(ang) * 0.72;
    tree.add(branch);

    // Пышная крона на ветке (золотисто-оранжевые соцветия + листья)
    const tipX = Math.cos(ang) * (bLen * 0.85);
    const tipY = startY + bLen * 0.55;
    const tipZ = Math.sin(ang) * (bLen * 0.85);

    const blob = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95 + (idx % 2) * 0.25, 1),
      new THREE.MeshStandardMaterial({
        color: foliageColors[(idx + seed) % foliageColors.length],
        roughness: 0.85,
      }),
    );
    blob.scale.set(1.25, 0.78, 1.15);
    blob.position.set(tipX, tipY, tipZ);
    tree.add(blob);

    // Детальные листья вокруг ветки
    for (let k = 0; k < 14; k++) {
      const leaf = new THREE.Mesh(
        new THREE.PlaneGeometry(0.32, 0.32),
        leafMaterials[(k + idx + seed) % leafMaterials.length],
      );
      leaf.position.set(
        tipX + Math.sin(k * 1.9 + seed) * 1.05,
        tipY + Math.cos(k * 1.3) * 0.55,
        tipZ + Math.cos(k * 2.3 + seed) * 1.05,
      );
      leaf.rotation.set(k * 0.7, k * 1.1, k * 0.5);
      tree.add(leaf);
    }
  });

  // Верхняя крона дерева
  const topCrown = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.35, 1),
    new THREE.MeshStandardMaterial({ color: foliageColors[seed % foliageColors.length], roughness: 0.85 }),
  );
  topCrown.scale.set(1.2, 0.85, 1.2);
  topCrown.position.y = trunkH - 0.3;
  tree.add(topCrown);

  return tree;
}

export function createEnvironments(scene, studioMeshes) {
  let currentMode = 'studio';
  const snowTex = createSnowflakeTexture();
  const leafTex = createLeafTexture();

  // ===== ЗИМА: снег, ёлки, снегопад =====
  const winterGroup = new THREE.Group();
  winterGroup.visible = false;

  const snowGround = new THREE.Mesh(
    new THREE.CircleGeometry(28, 64),
    new THREE.MeshStandardMaterial({
      map: createSnowGroundTexture(),
      roughness: 0.88,
      metalness: 0.04,
    }),
  );
  snowGround.rotation.x = -Math.PI / 2;
  snowGround.position.y = 0.002;
  winterGroup.add(snowGround);

  const mainTree = buildChristmasTree(true);
  mainTree.tree.position.set(-4.3, 0, -5.2);
  winterGroup.add(mainTree.tree);

  const sideTree1 = buildChristmasTree(true);
  sideTree1.tree.scale.setScalar(0.72);
  sideTree1.tree.position.set(4.9, 0, -6.4);
  winterGroup.add(sideTree1.tree);

  const sideTree2 = buildChristmasTree(false);
  sideTree2.tree.scale.setScalar(0.82);
  sideTree2.tree.position.set(-7.2, 0, -2.2);
  winterGroup.add(sideTree2.tree);

  const allBulbs = [...mainTree.bulbs, ...sideTree1.bulbs];

  // Снегопад (460 снежинок)
  const SNOW_COUNT = 460;
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  const snowMeta = [];
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 24;
    snowPos[i * 3 + 1] = Math.random() * 11;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 24;
    snowMeta.push({
      speed: 1.1 + Math.random() * 1.4,
      sway: 0.4 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const snowGeom = new THREE.BufferGeometry();
  snowGeom.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeom,
    new THREE.PointsMaterial({
      map: snowTex,
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  winterGroup.add(snowPoints);
  scene.add(winterGroup);

  // ===== ОСЕНЬ: дорога, опавшие листья на дороге и падающие листья =====
  const autumnGroup = new THREE.Group();
  autumnGroup.visible = false;

  const roadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 46),
    new THREE.MeshStandardMaterial({
      map: createRoadTexture(),
      roughness: 0.82,
      metalness: 0.08,
    }),
  );
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.y = 0.003;
  autumnGroup.add(roadMesh);

  // Осенняя земля по бокам дороги
  const vergeMat = new THREE.MeshStandardMaterial({ color: 0x2c1d12, roughness: 0.95 });
  const vergeL = new THREE.Mesh(new THREE.PlaneGeometry(24, 46), vergeMat);
  vergeL.rotation.x = -Math.PI / 2;
  vergeL.position.set(15.6, 0.001, 0);
  const vergeR = new THREE.Mesh(new THREE.PlaneGeometry(24, 46), vergeMat);
  vergeR.rotation.x = -Math.PI / 2;
  vergeR.position.set(-15.6, 0.001, 0);
  autumnGroup.add(vergeL, vergeR);

  // Тёплое закатное солнце для осенней сцены
  const autumnSun = new THREE.DirectionalLight(0xff9e44, 1.8);
  autumnSun.position.set(-8, 6, -10);
  autumnGroup.add(autumnSun);

  const leafColors = [0xff5500, 0xe67e22, 0xf39c12, 0xc0392b, 0xd35400];
  const leafGeom = new THREE.PlaneGeometry(0.16, 0.16);
  const leafMaterials = leafColors.map((c) => new THREE.MeshStandardMaterial({
    map: leafTex,
    color: c,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.75,
  }));

  const treeSpots = [
    [-4.1, -6.5, 1.05, 1],
    [-4.4, -1.5, 0.92, 2],
    [-4.0, 4.5, 1.1, 3],
    [4.1, -7.2, 1.0, 4],
    [4.5, -1.2, 1.12, 5],
    [4.2, 5.2, 0.95, 6],
  ];
  treeSpots.forEach(([tx, tz, sc, seed]) => {
    const t = buildAutumnTree(leafMaterials, seed);
    t.position.set(tx, 0, tz);
    t.scale.setScalar(sc);
    t.rotation.y = seed * 1.1;
    autumnGroup.add(t);
  });

  // Опавшие листья на асфальте и у обочины (360 штук)
  for (let i = 0; i < 360; i++) {
    const mat = leafMaterials[i % leafMaterials.length];
    const leaf = new THREE.Mesh(leafGeom, mat);
    // Больше листьев у обочин дороги, но часть прямо на асфальте вокруг авто
    const edgeBias = Math.random() < 0.62 ? (Math.random() < 0.5 ? 1 : -1) * (2.1 + Math.random() * 2.2) : (Math.random() - 0.5) * 4.4;
    leaf.position.set(edgeBias, 0.009 + Math.random() * 0.004, (Math.random() - 0.5) * 28);
    leaf.rotation.x = -Math.PI / 2;
    leaf.rotation.z = Math.random() * Math.PI * 2;
    const s = 0.75 + Math.random() * 0.9;
    leaf.scale.set(s, s, s);
    autumnGroup.add(leaf);
  }

  // Падающие сверху осенние листья (180 штук)
  const FALLING_LEAVES = 180;
  const fallingLeaves = [];
  for (let i = 0; i < FALLING_LEAVES; i++) {
    const mat = leafMaterials[i % leafMaterials.length];
    const mesh = new THREE.Mesh(leafGeom, mat);
    mesh.position.set(
      (Math.random() - 0.5) * 16,
      0.5 + Math.random() * 10,
      (Math.random() - 0.5) * 18,
    );
    const s = 0.8 + Math.random() * 0.75;
    mesh.scale.set(s, s, s);
    autumnGroup.add(mesh);
    fallingLeaves.push({
      mesh,
      fallSpeed: 0.7 + Math.random() * 0.85,
      swayAmp: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      spinX: (Math.random() - 0.5) * 2.5,
      spinY: (Math.random() - 0.5) * 2.5,
      spinZ: (Math.random() - 0.5) * 2.5,
    });
  }
  scene.add(autumnGroup);

  function setMode(mode) {
    const next = mode === 'winter' || mode === 'autumn' ? mode : 'studio';
    if (next === currentMode) return;
    currentMode = next;

    const isStudio = next === 'studio';
    const isWinter = next === 'winter';
    const isAutumn = next === 'autumn';

    studioMeshes.forEach((m) => { m.visible = isStudio; });
    winterGroup.visible = isWinter;
    autumnGroup.visible = isAutumn;

    if (isWinter) {
      scene.background.set('#0b1524');
      scene.fog = new THREE.FogExp2(0x0b1524, 0.032);
    } else if (isAutumn) {
      scene.background.set('#1c110b');
      scene.fog = new THREE.FogExp2(0x1c110b, 0.028);
    } else {
      scene.background.set('#0c0e13');
      scene.fog = new THREE.FogExp2(0x0c0e13, 0.025);
    }
  }

  function update(dt, elapsed) {
    if (currentMode === 'winter') {
      const attr = snowGeom.getAttribute('position');
      for (let i = 0; i < SNOW_COUNT; i++) {
        const m = snowMeta[i];
        let y = attr.array[i * 3 + 1] - m.speed * dt;
        let x = attr.array[i * 3] + Math.sin(elapsed * 1.1 + m.phase) * m.sway * dt;
        if (y < 0.02) {
          y = 10.5 + Math.random() * 1.5;
          x = (Math.random() - 0.5) * 24;
        }
        attr.array[i * 3] = x;
        attr.array[i * 3 + 1] = y;
      }
      attr.needsUpdate = true;

      // Мерцание гирлянд на новогодней ёлке
      for (let i = 0; i < allBulbs.length; i++) {
        const b = allBulbs[i];
        b.mat.emissiveIntensity = 1.1 + Math.sin(elapsed * 3.2 + b.phase) * 0.75;
      }
    } else if (currentMode === 'autumn') {
      for (let i = 0; i < fallingLeaves.length; i++) {
        const l = fallingLeaves[i];
        l.mesh.position.y -= l.fallSpeed * dt;
        l.mesh.position.x += Math.sin(elapsed * 1.4 + l.phase) * l.swayAmp * dt;
        l.mesh.position.z += Math.cos(elapsed * 1.0 + l.phase) * 0.35 * dt;
        l.mesh.rotation.x += l.spinX * dt;
        l.mesh.rotation.y += l.spinY * dt;
        l.mesh.rotation.z += l.spinZ * dt;
        if (l.mesh.position.y < 0.03) {
          l.mesh.position.y = 9.5 + Math.random() * 2;
          l.mesh.position.x = (Math.random() - 0.5) * 16;
          l.mesh.position.z = (Math.random() - 0.5) * 18;
        }
      }
    }
  }

  return { setMode, update };
}
