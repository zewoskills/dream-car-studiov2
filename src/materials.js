// Материалы деталей модели. Название детали берётся из файла модели.
import * as THREE from 'three';

const SIDE = THREE.DoubleSide;
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, side: SIDE, ...extra });

const PAINT = {
  gloss: { metalness: 0.45, roughness: 0.28 },
  metallic: { metalness: 0.95, roughness: 0.32 },
  matte: { metalness: 0.15, roughness: 0.85 },
};

export function createMaterial(partName, state) {
  if (partName === 'body color') {
    return new THREE.MeshPhysicalMaterial({
      color: state.color,
      side: SIDE,
      ...PAINT[state.finish],
      clearcoat: state.finish === 'matte' ? 0 : 1,
      clearcoatRoughness: 0.05,
    });
  }
  if (partName === 'rims 1') return std(state.wheelColor, { metalness: 0.9, roughness: 0.25 });
  if (partName === 'tyre') return std(0x0c0c0e, { roughness: 0.9 });
  if (partName === 'glass window') {
    return new THREE.MeshPhysicalMaterial({ color: 0x05070a, side: SIDE, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.3 + state.tint * 0.65 });
  }
  if (partName === 'glass lamp' || partName === 'glass projector') {
    return new THREE.MeshPhysicalMaterial({ color: 0xdde6ee, side: SIDE, roughness: 0.05, transparent: true, opacity: 0.35 });
  }
  if (partName.startsWith('tail light')) return std(0xff2020, { emissive: 0xff1010, emissiveIntensity: 0.7 });
  if (partName === 'light') return std(0xfff4d6, { emissive: 0xfff4d6, emissiveIntensity: 1 });
  if (partName === 'chrome') return std(0xe8e8ea, { metalness: 1, roughness: 0.1 });
  if (/^(Alumin|metal)/.test(partName)) return std(0x9aa0a8, { metalness: 0.9, roughness: 0.35 });
  if (partName === 'black gloss') return std(0x08080a, { metalness: 0.3, roughness: 0.2 });
  if (partName === 'logo red') return std(0xc0201c, { roughness: 0.4 });
  return std(0x15161a, { roughness: 0.7 });
}
