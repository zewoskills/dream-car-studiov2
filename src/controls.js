// Плавное орбитальное управление камерой и переключение ракурсов.
import { CAMERA_PRESETS } from './config.js';

const DIST_MIN = 3.6;
const DIST_MAX = 12.5;
const clampDist = (value) => Math.max(DIST_MIN, Math.min(DIST_MAX, value));

export function attachOrbit(canvas, camera, onUserInteract) {
  let theta = CAMERA_PRESETS.hero.theta;
  let phi = CAMERA_PRESETS.hero.phi;
  let dist = CAMERA_PRESETS.hero.dist;
  let targetX = CAMERA_PRESETS.hero.target[0];
  let targetY = CAMERA_PRESETS.hero.target[1];
  let targetZ = CAMERA_PRESETS.hero.target[2];

  let goalTheta = theta;
  let goalPhi = phi;
  let goalDist = dist;
  let goalTarget = [...CAMERA_PRESETS.hero.target];
  let auto = true;
  let enabled = true;

  const pointers = new Map();

  const stopAuto = () => {
    if (auto) {
      auto = false;
      onUserInteract?.(false);
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    stopAuto();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!enabled) return;
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find((p) => p.pointerId !== e.pointerId);
      const before = Math.hypot(prev.clientX - other.clientX, prev.clientY - other.clientY);
      const after = Math.hypot(e.clientX - other.clientX, e.clientY - other.clientY);
      if (after > 0) goalDist = clampDist((goalDist * before) / after);
    } else {
      goalTheta -= (e.clientX - prev.clientX) * 0.0085;
      goalPhi = Math.max(0.04, Math.min(1.22, goalPhi + (e.clientY - prev.clientY) * 0.007));
    }
    pointers.set(e.pointerId, e);
  });

  ['pointerup', 'pointercancel'].forEach((type) => {
    canvas.addEventListener(type, (e) => pointers.delete(e.pointerId));
  });

  canvas.addEventListener('wheel', (e) => {
    if (!enabled) return;
    e.preventDefault();
    goalDist = clampDist(goalDist * (1 + e.deltaY * 0.001));
    stopAuto();
  }, { passive: false });

  return {
    setEnabled(val) {
      enabled = Boolean(val);
      if (!enabled) pointers.clear();
    },
    setAutoRotate(val) {
      auto = Boolean(val);
    },
    snapToPreset(name) {
      const preset = CAMERA_PRESETS[name];
      if (!preset) return;
      theta = goalTheta = preset.theta;
      phi = goalPhi = preset.phi;
      dist = goalDist = preset.dist;
      [targetX, targetY, targetZ] = preset.target;
      goalTarget = [...preset.target];
    },
    setPreset(name) {
      const preset = CAMERA_PRESETS[name];
      if (!preset) return;
      goalTheta = preset.theta;
      goalPhi = preset.phi;
      goalDist = preset.dist;
      goalTarget = [...preset.target];
      if (name !== 'hero') stopAuto();
    },
    update() {
      if (!enabled) return;
      if (auto) goalTheta += 0.0035;
      const damp = 0.1;
      theta += (goalTheta - theta) * damp;
      phi += (goalPhi - phi) * damp;
      dist += (goalDist - dist) * damp;
      targetX += (goalTarget[0] - targetX) * damp;
      targetY += (goalTarget[1] - targetY) * damp;
      targetZ += (goalTarget[2] - targetZ) * damp;

      camera.position.set(
        targetX + Math.cos(phi) * Math.sin(theta) * dist,
        targetY + Math.sin(phi) * dist,
        targetZ + Math.cos(phi) * Math.cos(theta) * dist,
      );
      camera.lookAt(targetX, targetY, targetZ);
    },
  };
}
