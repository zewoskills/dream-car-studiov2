// Настройки приложения: значения по умолчанию, палитры, пресеты и ракурсы камеры.

export const DEFAULT_STATE = {
  color: '#c0392b',
  finish: 'metallic',
  wheelStyle: 'stock',
  wheelColor: '#cfd3d8',
  wheelSize: 20,
  caliperColor: '#d92323',
  tint: 0.7,
  glow: 'none',
  suspension: 'stock',
  environment: 'studio',
  plateText: 'ZDW 777',
  plateFrame: 'zdw',
  camber: 0,
};

export const BODY_COLORS = [
  '#c0392b', '#e67e22', '#f2c94c', '#27ae60',
  '#1f6feb', '#8e44ad', '#f2f2f2', '#7f8c8d', '#15171c',
];

export const WHEEL_STYLES = [
  ['stock', 'Audi R8 Сток'],
  ['vossen_hf5', 'Vossen HF-5'],
  ['shiny_rim', 'Shiny Rim'],
];

export const WHEEL_SIZES = [
  [19, '19"'],
  [20, '20"'],
  [21, '21"'],
];

export const WHEEL_COLORS = [
  '#a87948', // Бронза
  '#cfd3d8', // Серебро
  '#2b2d33', // Графит
  '#16181e', // Чёрный глянец
  '#d9b44a', // Золото
  '#c0392b', // Красный
  '#1f6feb', // Синий
];

export const CALIPER_COLORS = [
  '#d92323', // Brembo Красный
  '#ff5500', // Оранжевый ZDW
  '#f2c94c', // Карбон-керамика Жёлтый
  '#2ecc71', // Кислотно-зелёный
  '#1f6feb', // Синий
  '#1a1d24', // Чёрный
];

export const FINISHES = [
  ['gloss', 'Глянец'],
  ['metallic', 'Металлик'],
  ['matte', 'Мат'],
];

export const GLOWS = [
  ['none', 'Выкл'],
  ['#2a6bff', 'Синяя'],
  ['#a020f0', 'Неон-фиолет'],
  ['#ff2a2a', 'Красная'],
  ['#18e07a', 'Зелёная'],
];


export const SUSPENSIONS = [
  ['low', 'Заниженная'],
  ['sport', 'Спорт'],
  ['stock', 'Сток'],
];

export const ENVIRONMENTS = [
  ['studio', 'Студия'],
  ['winter', 'Зима'],
  ['autumn', 'Осень'],
];

export const PLATE_FRAMES = [
  ['zdw', 'ZDW Racing'],
  ['carbon', 'Карбон'],
  ['chrome', 'Хром'],
  ['none', 'Без рамки'],
];

export const PRESETS = [
  ['Классика R8', { color: '#8a8d93', finish: 'metallic', wheelStyle: 'stock', wheelColor: '#cfd3d8', wheelSize: 20, caliperColor: '#d92323', tint: 0.55, glow: 'none' }],
  ['Vossen Bronze', { color: '#15171c', finish: 'matte', wheelStyle: 'vossen_hf5', wheelColor: '#a87948', wheelSize: 21, caliperColor: '#ff5500', tint: 0.9, glow: 'none' }],
  ['Shiny Track', { color: '#c0392b', finish: 'gloss', wheelStyle: 'shiny_rim', wheelColor: '#d9b44a', wheelSize: 20, caliperColor: '#f2c94c', tint: 0.75, glow: 'none' }],
  ['Cyber Neon', { color: '#1f6feb', finish: 'metallic', wheelStyle: 'vossen_hf5', wheelColor: '#cfd3d8', wheelSize: 21, caliperColor: '#2ecc71', tint: 0.85, glow: '#2a6bff' }],
  ['Белый люкс', { color: '#f2f2f2', finish: 'gloss', wheelStyle: 'vossen_hf5', wheelColor: '#16181e', wheelSize: 20, caliperColor: '#d92323', tint: 0.45, glow: 'none' }],
  ['Zewo Special', { color: '#1f6feb', finish: 'metallic', wheelStyle: 'shiny_rim', wheelColor: '#1f6feb', wheelSize: 21, caliperColor: '#1f6feb', suspension: 'low', camber: 3, tint: 0.85, glow: '#2a6bff', environment: 'autumn', plateText: 'Парасат', plateFrame: 'zdw' }],
];

export const CAMERA_PRESETS = {
  hero: { theta: 0.85, phi: 0.24, dist: 7.4, target: [0, 0.55, 0] },
  front: { theta: 0.0, phi: 0.16, dist: 6.6, target: [0, 0.52, 0.2] },
  side: { theta: Math.PI / 2, phi: 0.14, dist: 7.2, target: [0, 0.52, -0.1] },
  rear: { theta: Math.PI, phi: 0.2, dist: 6.6, target: [0, 0.55, -0.2] },
  wheel: { theta: 1.28, phi: 0.12, dist: 4.0, target: [0.65, 0.34, 1.15] },
  top: { theta: 0.5, phi: 1.18, dist: 8.6, target: [0, 0.4, 0] },
};

export const QUICK_PROMPTS = [
  'Собери дерзкий трек-лук',
  'Элегантный стиль на каждый день',
  'Какие диски подойдут к текущему цвету?',
];

export const COLOR_NAMES = {
  '#c0392b': 'Красный', '#1f6feb': 'Синий', '#f2c94c': 'Жёлтый', '#27ae60': 'Зелёный', '#f2f2f2': 'Белый',
  '#15171c': 'Чёрный', '#8e44ad': 'Фиолетовый', '#e67e22': 'Оранжевый', '#7f8c8d': 'Серый',
  '#cfd3d8': 'Серебристый', '#2b2d33': 'Графит', '#d9b44a': 'Золотой', '#8a8d93': 'Серый металлик',
  '#a87948': 'Бронзовый', '#16181e': 'Чёрный глянец', '#d92323': 'Красный Brembo', '#ff5500': 'Оранжевый ZDW',
  '#2ecc71': 'Кислотно-зелёный', '#1a1d24': 'Чёрный мат',
};

export const MAX_MESSAGE_LENGTH = 500;
export const STORAGE_KEY = 'dream-car-studio:design';
