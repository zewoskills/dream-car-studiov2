// Панель настроек с вкладками: Стили, Кузов, Колёса, Опции.
import {
  BODY_COLORS, WHEEL_STYLES, WHEEL_SIZES, WHEEL_COLORS,
  CALIPER_COLORS, FINISHES, GLOWS, SUSPENSIONS, ENVIRONMENTS, PLATE_FRAMES, PRESETS, COLOR_NAMES,
} from './config.js';

const colorName = (hex) => COLOR_NAMES[hex] || hex;

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function markActive(button, active) {
  button.classList.toggle('on', active);
  button.setAttribute('aria-pressed', String(active));
}

function segment(store, key, options) {
  const row = el('div', 'row');
  const buttons = options.map(([value, label]) => {
    const button = el('button', 'btn', label);
    button.type = 'button';
    button.onclick = () => store.update({ [key]: value });
    row.append(button);
    return [value, button];
  });
  return { node: row, sync: (s) => buttons.forEach(([v, b]) => markActive(b, v === s[key])) };
}

function swatches(store, key, colors) {
  const wrap = el('div', 'swatches');
  const row = el('div', 'swatch-grid');
  const items = colors.map((color) => {
    const button = el('button', 'sw');
    button.type = 'button';
    button.style.background = color;
    button.setAttribute('aria-label', `Цвет: ${colorName(color)}`);
    button.title = colorName(color);
    button.onclick = () => store.update({ [key]: color });
    row.append(button);
    return [color, button];
  });

  const picker = el('input');
  picker.type = 'color';
  picker.setAttribute('aria-label', 'Свой цвет');
  picker.title = 'Свой цвет';
  picker.oninput = () => store.update({ [key]: picker.value });
  row.append(picker);

  const pick = el('p', 'pick');
  const pickName = el('b');
  pick.append('Выбрано: ', pickName);
  wrap.append(row, pick);

  return {
    node: wrap,
    sync(s) {
      items.forEach(([c, b]) => markActive(b, c === s[key]));
      picker.value = s[key];
      pickName.textContent = colorName(s[key]);
    },
  };
}


function camberRange(store, key) {
  const field = el('div', 'range-field');
  const input = el('input');
  Object.assign(input, { type: 'range', min: 0, max: 10, step: 0.5 });
  input.setAttribute('aria-label', 'Развал колёс (камбер)');
  input.oninput = () => store.update({ [key]: Number(input.value) });
  const value = el('output', 'range-value');
  field.append(input, value);
  return {
    node: field,
    sync(s) {
      const deg = Number(s[key] || 0);
      const pct = Math.round((deg / 10) * 100);
      input.value = deg;
      input.style.setProperty('--pct', `${pct}%`);
      value.textContent = deg === 0 ? '0°' : `-${deg}°`;
    },
  };
}

function range(store, key) {
  const field = el('div', 'range-field');
  const input = el('input');
  Object.assign(input, { type: 'range', min: 0, max: 1, step: 0.01 });
  input.setAttribute('aria-label', 'Тонировка стёкол');
  input.oninput = () => store.update({ [key]: Number(input.value) });
  const value = el('output', 'range-value');
  field.append(input, value);
  return {
    node: field,
    sync(s) {
      const percent = Math.round(s[key] * 100);
      input.value = s[key];
      input.style.setProperty('--pct', `${percent}%`);
      value.textContent = `${percent}%`;
    },
  };
}

function presets(store) {
  const grid = el('div', 'preset-grid');
  const buttons = PRESETS.map(([label, config]) => {
    const button = el('button', 'preset-card');
    button.type = 'button';

    const preview = el('span', 'preset-swatch');
    preview.style.background = config.color;
    const wheelDot = el('span', 'preset-wheel');
    wheelDot.style.background = config.wheelColor;
    preview.append(wheelDot);

    const meta = el('span', 'preset-meta');
    meta.append(el('strong', '', label), el('span', 'muted', colorName(config.color)));

    button.append(preview, meta);
    button.onclick = () => store.update(config);
    grid.append(button);
    return [config, button];
  });

  return {
    node: grid,
    sync: (s) => buttons.forEach(([config, b]) => markActive(b, Object.entries(config).every(([k, v]) => s[k] === v))),
  };
}


function plateInput(store, key) {
  const wrap = el('div', 'plate-field');
  const input = el('input', 'plate-input');
  Object.assign(input, { type: 'text', maxLength: 8, placeholder: 'ZDW 777' });
  input.setAttribute('aria-label', 'Текст на номере (до 8 символов)');
  input.oninput = () => {
    const clean = input.value.replace(/[^A-Za-zА-Яа-яЁё0-9 \-_]/g, '').slice(0, 8);
    if (input.value !== clean) input.value = clean;
    store.update({ [key]: clean });
  };
  const hint = el('span', 'plate-count');
  wrap.append(input, hint);
  return {
    node: wrap,
    sync(s) {
      if (document.activeElement !== input) input.value = s[key] || '';
      hint.textContent = `${(s[key] || '').length}/8`;
    },
  };
}

function group(title, items) {
  const box = el('section', 'group');
  const body = el('div', 'group-body');
  box.append(el('h3', '', title), body);
  items.forEach((item) => body.append(item.node));
  return box;
}

function designActions(handlers) {
  const wrap = el('div', 'footer-actions');
  const row = el('div', 'action-row');
  const save = el('button', 'btn on', 'Сохранить');
  const load = el('button', 'btn', 'Загрузить');
  const reset = el('button', 'btn ghost', 'Сброс');
  [save, load, reset].forEach((b) => { b.type = 'button'; });

  const status = el('p', 'status');
  status.setAttribute('aria-live', 'polite');

  save.onclick = () => { status.textContent = handlers.onSave(); };
  load.onclick = () => { status.textContent = handlers.onLoad(); };
  reset.onclick = () => { status.textContent = handlers.onReset(); };

  row.append(save, load, reset);
  wrap.append(row, status);
  return wrap;
}

export function initPanel(panelEl, store, handlers) {
  const contentEl = panelEl.querySelector('#panel-content');
  const footerEl = panelEl.querySelector('#panel-footer');
  const tabButtons = [...panelEl.querySelectorAll('.tab')];

  const tabData = {
    presets: [['Готовые образы', [presets(store)]]],
    body: [
      ['Цвет кузова', [swatches(store, 'color', BODY_COLORS)]],
      ['Тип покрытия', [segment(store, 'finish', FINISHES)]],
    ],
    wheels: [
      ['Модель дисков', [segment(store, 'wheelStyle', WHEEL_STYLES)]],
      ['Диаметр дисков', [segment(store, 'wheelSize', WHEEL_SIZES)]],
      ['Цвет дисков', [swatches(store, 'wheelColor', WHEEL_COLORS)]],
      ['Цвет суппортов', [swatches(store, 'caliperColor', CALIPER_COLORS)]],
      ['Развал колёс (камбер)', [camberRange(store, 'camber')]],
    ],
    extras: [
      ['Госномер и рамка', [plateInput(store, 'plateText'), segment(store, 'plateFrame', PLATE_FRAMES)]],
      ['Пневмоподвеска (клиренс)', [segment(store, 'suspension', SUSPENSIONS)]],
      ['Атмосфера и сцена', [segment(store, 'environment', ENVIRONMENTS)]],
      ['Тонировка стёкол', [range(store, 'tint')]],
      ['Неоновая подсветка днища', [segment(store, 'glow', GLOWS)]],
    ],
  };

  const controls = [];
  const panes = new Map();

  Object.entries(tabData).forEach(([key, sections]) => {
    const pane = el('div', 'tab-pane');
    pane.hidden = key !== 'presets';
    sections.forEach(([title, items]) => {
      pane.append(group(title, items));
      controls.push(...items);
    });
    contentEl.append(pane);
    panes.set(key, pane);
  });

  tabButtons.forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.tab;
      tabButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('on', active);
        b.setAttribute('aria-selected', String(active));
      });
      panes.forEach((pane, key) => { pane.hidden = key !== target; });
    };
  });

  footerEl.append(designActions(handlers));

  const sync = (state) => controls.forEach((c) => c.sync(state));
  store.subscribe(sync);
  sync(store.get());
}

function chip(text, color = null) {
  const node = el('span', 'chip');
  if (color) {
    const dot = el('span', 'dot');
    dot.style.background = color;
    node.append(dot);
  }
  node.append(text);
  return node;
}

export function initSummary(container, store) {
  const render = (s) => {
    const finish = FINISHES.find(([id]) => id === s.finish)?.[1] ?? s.finish;
    const wheelStyle = WHEEL_STYLES.find(([id]) => id === s.wheelStyle)?.[1] ?? s.wheelStyle;
    container.replaceChildren(
      chip(`${colorName(s.color)} · ${finish}`, s.color),
      chip(`${wheelStyle} ${s.wheelSize}"`, s.wheelColor),
      chip(`Суппорт`, s.caliperColor),
    );
  };
  store.subscribe(render);
  render(store.get());
}
