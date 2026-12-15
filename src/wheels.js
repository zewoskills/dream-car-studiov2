// Загрузка реальных 3D-моделей дисков (Vossen HF-5, Shiny Rim) + тормозные диски и неподвижные суппорты.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function createRotorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9aa1ab';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  for (let r = 64; r < 124; r += 4) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#252930';
  for (let a = 0; a < 16; a++) {
    const baseAngle = (a / 16) * Math.PI * 2;
    for (let d = 0; d < 3; d++) {
      const r = 74 + d * 18;
      const ang = baseAngle + d * 0.08;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(ang) * r, 128 + Math.sin(ang) * r, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const rotorTex = createRotorTexture();

function createBrakeAssembly(isFront, caliperMat) {
  const rotorGroup = new THREE.Group();

  const rotorRadius = isFront ? 0.185 : 0.172;
  const rotorGeom = new THREE.CylinderGeometry(rotorRadius, rotorRadius, 0.022, 40);
  rotorGeom.rotateZ(Math.PI / 2);
  const rotorMat = new THREE.MeshStandardMaterial({
    map: rotorTex,
    metalness: 0.88,
    roughness: 0.34,
  });
  const rotor = new THREE.Mesh(rotorGeom, rotorMat);
  rotor.position.x = -0.068;

  const hatGeom = new THREE.CylinderGeometry(0.078, 0.082, 0.032, 28);
  hatGeom.rotateZ(Math.PI / 2);
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x1d2128, metalness: 0.7, roughness: 0.45 });
  const hat = new THREE.Mesh(hatGeom, hatMat);
  hat.position.x = -0.062;
  rotorGroup.add(rotor, hat);

  const caliperGroup = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.06), caliperMat);
  body.position.set(-0.056, 0, isFront ? -rotorRadius + 0.024 : rotorRadius - 0.024);
  body.rotation.x = isFront ? 0.35 : -0.35;

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.04), caliperMat);
  bridge.position.copy(body.position);
  bridge.position.x += 0.005;
  bridge.rotation.copy(body.rotation);

  caliperGroup.add(body, bridge);
  return { rotorGroup, caliperGroup };
}

function getVisibleBox(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  root.traverse((obj) => {
    if (obj.isMesh && obj.visible) {
      tmp.setFromObject(obj);
      box.union(tmp);
    }
  });
  return box;
}

export async function createCustomWheelSet(spinPivots, steerPivots, hubs) {
  const loader = new GLTFLoader();
  const [vossenGltf, shinyGltf] = await Promise.all([
    loader.loadAsync('/model/vossen_hf-5.glb'),
    loader.loadAsync('/model/shiny_rim.glb'),
  ]);

  const rimMat = new THREE.MeshStandardMaterial({
    color: '#a87948',
    metalness: 0.9,
    roughness: 0.24,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: '#d8dce2',
    metalness: 0.95,
    roughness: 0.15,
  });
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: '#d92323',
    metalness: 0.35,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });

  // 1. Vossen HF-5: поворачиваем на +90° вокруг Y, чтобы лицевая сторона смотрела в +X (наружу).
  const vossenNorm = new THREE.Group();
  const vossenScene = vossenGltf.scene;
  vossenScene.traverse((obj) => {
    if (!obj.isMesh) return;
    const matName = obj.material?.name || '';
    obj.material = matName === 'accent' ? accentMat : rimMat;
  });
  vossenScene.rotation.y = Math.PI / 2;
  vossenNorm.add(vossenScene);
  const vBox = getVisibleBox(vossenNorm);
  const vCenter = vBox.getCenter(new THREE.Vector3());
  const vSize = vBox.getSize(new THREE.Vector3());
  vossenScene.position.sub(vCenter);
  const vBaseRadius = Math.max(vSize.y, vSize.z) / 2 || 0.241;
  const vFitScale = 0.258 / vBaseRadius;

  // 2. Shiny Rim: убираем пол (Material.002 / Plane_4), сбрасываем наклон стенда на Sketchfab_model,
  // ставим ось диска вдоль X (rotation.z = +90°) и центрируем под шину Audi R8.
  const shinyNorm = new THREE.Group();
  const shinyScene = shinyGltf.scene;
  const sketchfabRoot = shinyScene.getObjectByName('Sketchfab_model');
  if (sketchfabRoot) {
    sketchfabRoot.quaternion.identity();
    sketchfabRoot.position.set(0, 0, 0);
    sketchfabRoot.scale.set(1, 1, 1);
  }
  shinyScene.traverse((obj) => {
    if (!obj.isMesh) return;
    const matName = obj.material?.name || '';
    if (matName === 'Material.002' || obj.name === 'Plane_4') {
      obj.visible = false;
      return;
    }
    obj.material = rimMat;
  });
  shinyScene.rotation.z = Math.PI / 2;
  shinyNorm.add(shinyScene);
  const sBox = getVisibleBox(shinyNorm);
  const sCenter = sBox.getCenter(new THREE.Vector3());
  const sSize = sBox.getSize(new THREE.Vector3());
  shinyScene.position.sub(sCenter);
  const sBaseRadius = Math.max(sSize.y, sSize.z) / 2 || 0.881;
  const sBaseWidth = sSize.x || 0.724;
  const sFitRadius = 0.258 / sBaseRadius;
  const sFitWidth = 0.22 / sBaseWidth;

  const assemblies = hubs.map((hub, idx) => {
    // Вращающаяся часть (диск колеса + тормозной ротор) на spinPivots
    const wheelRoot = new THREE.Group();
    if (hub.x < 0) wheelRoot.scale.x = -1;

    // Неподвижная часть (тормозной суппорт) на steerPivots — поворачивается с рулём, но не вращается с колесом
    const caliperRoot = new THREE.Group();
    if (hub.x < 0) caliperRoot.scale.x = -1;

    const { rotorGroup, caliperGroup } = createBrakeAssembly(hub.isFront, caliperMat);
    if (!hub.isFront) {
      rotorGroup.position.x = 0.012;
      caliperGroup.position.x = 0.012;
    }
    caliperRoot.add(caliperGroup);

    const vossenHolder = new THREE.Group();
    const vossenClone = vossenNorm.clone();
    // Задняя шина Audi R8 шире и вынесена на ~16мм наружу, выравниваем вылет и ширину, сохраняя одинаковый радиус с передом
    vossenClone.scale.set(hub.isFront ? 1.0 : 1.12, vFitScale, vFitScale);
    vossenHolder.add(vossenClone);
    vossenHolder.position.x = hub.isFront ? 0 : 0.016;

    const shinyHolder = new THREE.Group();
    const shinyClone = shinyNorm.clone();
    shinyClone.scale.set(hub.isFront ? sFitWidth : sFitWidth * 1.12, sFitRadius, sFitRadius);
    shinyHolder.add(shinyClone);
    shinyHolder.position.x = hub.isFront ? 0.013 : 0.024;

    wheelRoot.add(rotorGroup, vossenHolder, shinyHolder);
    spinPivots[idx].add(wheelRoot);
    steerPivots[idx].add(caliperRoot);

    return { wheelRoot, caliperRoot, rotorGroup, vossenHolder, shinyHolder };
  });

  return {
    apply(state) {
      const isVossen = state.wheelStyle === 'vossen_hf5';
      const isShiny = state.wheelStyle === 'shiny_rim';
      const isCustom = isVossen || isShiny;
      const sizeScale = state.wheelSize === 19 ? 0.94 : state.wheelSize === 21 ? 1.06 : 1.0;

      rimMat.color.set(state.wheelColor);
      caliperMat.color.set(state.caliperColor);

      assemblies.forEach(({ wheelRoot, caliperRoot, rotorGroup, vossenHolder, shinyHolder }) => {
        wheelRoot.visible = isCustom;
        caliperRoot.visible = isCustom;
        rotorGroup.visible = isCustom;
        vossenHolder.visible = isVossen;
        shinyHolder.visible = isShiny;

        vossenHolder.scale.set(1, sizeScale, sizeScale);
        shinyHolder.scale.set(1, sizeScale, sizeScale);
      });
    },
  };
}
