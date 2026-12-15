// Сохранение и загрузка дизайна в браузере (localStorage).
import { STORAGE_KEY } from './config.js';
import { sanitizeConfig } from './state.js';

export function saveDesign(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

// Возвращает объект дизайна или null, если ничего не сохранено или данные повреждены.
export function loadDesign() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const design = sanitizeConfig(JSON.parse(raw));
    return Object.keys(design).length ? design : null;
  } catch {
    return null;
  }
}
