// Состояние дизайна и проверка входных данных.
import { FINISHES, WHEEL_STYLES, WHEEL_SIZES, SUSPENSIONS, ENVIRONMENTS, PLATE_FRAMES } from './config.js';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (value) => typeof value === 'string' && HEX_RE.test(value);

// Возвращает только корректные поля. Всё лишнее и неверное отбрасывается.
export function sanitizeConfig(config) {
  const clean = {};
  if (!config || typeof config !== 'object') return clean;
  if (FINISHES.some(([id]) => id === config.finish)) clean.finish = config.finish;
  if (WHEEL_STYLES.some(([id]) => id === config.wheelStyle)) clean.wheelStyle = config.wheelStyle;
  const wSize = Number(config.wheelSize);
  if (WHEEL_SIZES.some(([sz]) => sz === wSize)) clean.wheelSize = wSize;
  if (isHexColor(config.color)) clean.color = config.color;
  if (isHexColor(config.wheelColor)) clean.wheelColor = config.wheelColor;
  if (isHexColor(config.caliperColor)) clean.caliperColor = config.caliperColor;
  if (config.glow === 'none' || isHexColor(config.glow)) clean.glow = config.glow;
  if (SUSPENSIONS.some(([id]) => id === config.suspension)) clean.suspension = config.suspension;
  if (ENVIRONMENTS.some(([id]) => id === config.environment)) clean.environment = config.environment;
  if (typeof config.plateText === 'string') {
    clean.plateText = config.plateText.replace(/[^A-Za-zА-Яа-яЁё0-9 \-_]/g, '').slice(0, 8);
  }
  if (PLATE_FRAMES.some(([id]) => id === config.plateFrame)) clean.plateFrame = config.plateFrame;
  const tint = Number(config.tint);
  if (config.tint !== undefined && Number.isFinite(tint)) clean.tint = Math.min(1, Math.max(0, tint));
  const camber = Number(config.camber);
  if (config.camber !== undefined && Number.isFinite(camber)) clean.camber = Math.min(10, Math.max(0, camber));
  return clean;
}

export function createStore(initial) {
  let state = { ...initial };
  const subscribers = new Set();
  return {
    get: () => state,
    update(patch) {
      state = { ...state, ...sanitizeConfig(patch) };
      subscribers.forEach((fn) => fn(state));
    },
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
  };
}
