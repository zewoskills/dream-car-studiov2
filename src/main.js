// Точка входа: связывает стартовый экран, состояние, 3D-сцену, drift-интро, свайп-селектор P/N/D, звук V10 и тахометр.
import { DEFAULT_STATE } from './config.js';
import { createStore } from './state.js';
import { createScene } from './scene.js';
import { initPanel, initSummary } from './ui.js';
import { initChat } from './ai.js';
import { saveDesign, loadDesign } from './storage.js';
import { initLanding } from './landing.js';
import { createEngineAudio } from './audio.js';

const GEARS = ['P', 'N', 'D'];
const KNOB_TOP_PX = [6, 45, 84]; // P, N, D внутри 126px корпуса

async function init() {
  const shell = document.querySelector('.app-shell');
  const store = createStore(DEFAULT_STATE);
  const engineAudio = createEngineAudio();
  engineAudio.preload();

  const engineBtn = document.querySelector('#btn-engine-start');
  const gasWrap = document.querySelector('#gas-pedal-wrap');
  const gasPedal = document.querySelector('#btn-gas-pedal');
  const gearboxEl = document.querySelector('#gearbox');
  const gearKnob = document.querySelector('#gear-knob');
  const gearSlots = [...document.querySelectorAll('.gear-slot')];

  const tachNeedle = document.querySelector('#tach-needle');
  const tachSpeed = document.querySelector('#tach-speed');
  const tachGear = document.querySelector('#tach-gear');
  const rpmGauge = document.querySelector('#rpm-gauge');

  let sceneApi = null;
  let pendingIntro = false;
  let engineStarted = false;
  let engineStartTime = 0;
  let currentGear = 'P';
  let gasHeld = false;
  let draggingGear = false;

  // Физика стрелки тахометра, синхронизированная со звуком двигателя (0..10 тыс. об/мин -> -118°..+113°)
  let currentRpm = 0;
  let currentWheelSpeed = 0;
  let burnoutElapsed = 0;
  let lastTachTime = performance.now();

  const updateTachometer = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTachTime) / 1000));
    lastTachTime = now;
    const audioLevel = engineAudio.getAudioLevel();

    let targetRpm = 0;
    let rate = 2.4;

    if (engineStarted) {
      const startupAge = (now - engineStartTime) / 1000;
      if (gasHeld && currentGear === 'N') {
        // В нейтрали (N) — плавный набор оборотов без резкого рывка и фиксация на redline
        burnoutElapsed += dt;
        const revProgress = Math.min(1, burnoutElapsed / 1.15);
        const audioBoost = audioLevel > 0.02 ? audioLevel : 0.65;
        const hold = revProgress >= 0.95 ? Math.sin(now * 0.024) * 0.07 : 0;
        targetRpm = 0.9 + revProgress * (7.1 + audioBoost * 0.65) + hold;
        rate = revProgress < 0.95 ? 3.8 : 2.8;
      } else if (gasHeld && currentGear === 'D') {
        // В режиме D — плавный набор до отсечки синхронно с burnout.mp3
        burnoutElapsed += dt;
        const launch = Math.min(1, burnoutElapsed / 1.35);
        const audioBoost = audioLevel > 0.02 ? audioLevel : 0.7;
        const hold = launch >= 0.95 ? Math.sin(now * 0.028) * 0.09 : 0;
        targetRpm = 1.1 + launch * (7.0 + audioBoost * 0.6) + hold;
        rate = launch < 0.95 ? 3.6 : 2.8;
      } else if (startupAge < 1.65) {
        burnoutElapsed = 0;
        // Всплеск при запуске мотора (синхронно с startup_rev.mp3)
        const flare = Math.sin((startupAge / 1.65) * Math.PI);
        targetRpm = 0.9 + flare * (1.55 + audioLevel * 0.5);
        rate = 4.8;
      } else {
        burnoutElapsed = 0;
        targetRpm = 0.88 + audioLevel * 0.2 + Math.sin(now * 0.008) * 0.025;
        rate = 2.2;
      }
    } else {
      burnoutElapsed = 0;
      rate = 3.2;
    }

    currentRpm += (targetRpm - currentRpm) * Math.min(1, dt * rate);
    const angle = -118 + currentRpm * 23.1;
    tachNeedle.style.transform = `translate(-50%, -100%) rotate(${angle.toFixed(2)}deg)`;
    rpmGauge.classList.toggle('redline', currentRpm >= 8.0);

    // Скорость колёс на дисплее (только в режиме D при burnout, растёт вместе с оборотами)
    const targetSpeed = engineStarted && gasHeld && currentGear === 'D'
      ? Math.round(45 + Math.min(1, burnoutElapsed / 0.85) * 100)
      : 0;
    currentWheelSpeed += (targetSpeed - currentWheelSpeed) * Math.min(1, dt * (targetSpeed > 0 ? 3.0 : 4.0));
    tachSpeed.textContent = String(Math.round(currentWheelSpeed));

    requestAnimationFrame(updateTachometer);
  };
  requestAnimationFrame(updateTachometer);

  const syncGearUI = (snapKnob = true) => {
    const idx = Math.max(0, GEARS.indexOf(currentGear));
    gearboxEl.classList.toggle('is-locked', !engineStarted);
    gearboxEl.setAttribute('aria-valuenow', String(idx));
    gearboxEl.setAttribute('aria-valuetext', currentGear);

    gearSlots.forEach((slot) => {
      slot.classList.toggle('on', slot.dataset.gear === currentGear);
    });
    if (snapKnob) {
      gearKnob.style.top = `${KNOB_TOP_PX[idx]}px`;
    }

    tachGear.textContent = currentGear;
    const pedalLocked = !engineStarted || currentGear === 'P';
    gasPedal.classList.toggle('locked', pedalLocked);
    if (pedalLocked) {
      gasHeld = false;
      gasPedal.classList.remove('pressed');
      engineAudio.setThrottle(false, currentGear);
    }
  };

  const applyGear = (nextGear, snapKnob = true) => {
    if (!engineStarted) return;
    const resolved = sceneApi ? sceneApi.setGear(nextGear) : nextGear;
    if (resolved !== currentGear) {
      currentGear = resolved;
      burnoutElapsed = 0;
      if (currentGear === 'P') {
        sceneApi?.setGasPressed(false);
        engineAudio.setThrottle(false, currentGear);
      } else if (gasHeld) {
        engineAudio.setThrottle(true, currentGear);
      }
    }
    syncGearUI(snapKnob);
  };

  const resetCockpitUI = () => {
    engineStarted = false;
    currentGear = 'P';
    gasHeld = false;
    engineAudio.stopEngine();
    sceneApi?.resetEngine();
    engineBtn.hidden = false;
    engineBtn.classList.remove('is-vanishing');
    gasWrap.hidden = true;
    gasWrap.classList.remove('is-visible');
    syncGearUI(true);
  };

  const startIntro = () => {
    resetCockpitUI();
    if (!sceneApi) {
      pendingIntro = true;
      return;
    }
    shell.classList.add('intro-playing');
    document.querySelectorAll('.cam-btn').forEach((b) => {
      b.classList.toggle('on', b.dataset.cam === 'hero');
    });
    sceneApi.playDriftIntro(() => {
      shell.classList.remove('intro-playing');
    });
  };

  initLanding(startIntro);

  initPanel(document.querySelector('#panel'), store, {
    onSave: () => (saveDesign(store.get()) ? 'Дизайн сохранён в браузере.' : 'Не удалось сохранить: доступ запрещён.'),
    onReset() {
      store.update(DEFAULT_STATE);
      return 'Настройки сброшены.';
    },
    onLoad() {
      const design = loadDesign();
      if (!design) return 'Сохранённого дизайна нет.';
      store.update(design);
      return 'Дизайн загружен.';
    },
  });

  initSummary(document.querySelector('#summary'), store);
  initChat(store);

  const autoBtn = document.querySelector('#btn-autorotate');
  const soundBtn = document.querySelector('#btn-sound');
  const lightsBtn = document.querySelector('#btn-lights');
  const replayBtn = document.querySelector('#btn-replay-intro');
  const camButtons = [...document.querySelectorAll('.cam-btn')];
  const envButtons = [...document.querySelectorAll('.env-btn')];
  const syncEnvButtons = (s) => envButtons.forEach((b) => b.classList.toggle('on', b.dataset.env === s.environment));
  envButtons.forEach((b) => {
    b.onclick = () => store.update({ environment: b.dataset.env });
  });
  store.subscribe(syncEnvButtons);
  syncEnvButtons(store.get());

  const syncToggle = (btn, active) => {
    btn.setAttribute('aria-pressed', String(active));
    btn.querySelector('.dot-ind')?.classList.toggle('on', active);
  };

  const setGas = (pressed) => {
    if (!engineStarted || currentGear === 'P') {
      gasHeld = false;
      engineAudio.setThrottle(false, currentGear);
      return;
    }
    gasHeld = Boolean(pressed);
    gasPedal.classList.toggle('pressed', gasHeld);
    sceneApi?.setGasPressed(gasHeld);
    engineAudio.setThrottle(gasHeld, currentGear);
  };

  // Свайп / перетаскивание селектора P -> N -> D как в Car Parking
  const updateGearFromPointer = (clientY, snapKnob) => {
    const rect = gearboxEl.getBoundingClientRect();
    const minTop = KNOB_TOP_PX[0];
    const maxTop = KNOB_TOP_PX[2];
    const rawTop = clientY - rect.top - 18;
    const clampedTop = Math.max(minTop, Math.min(maxTop, rawTop));
    const ratio = (clampedTop - minTop) / (maxTop - minTop);

    if (!snapKnob) {
      gearKnob.style.top = `${clampedTop.toFixed(1)}px`;
    }
    const targetGear = ratio < 0.33 ? 'P' : ratio < 0.67 ? 'N' : 'D';
    applyGear(targetGear, snapKnob);
  };

  gearboxEl.addEventListener('pointerdown', (e) => {
    if (!engineStarted) return;
    e.preventDefault();
    draggingGear = true;
    gearboxEl.classList.add('is-dragging');
    gearboxEl.setPointerCapture(e.pointerId);
    updateGearFromPointer(e.clientY, false);
  });

  gearboxEl.addEventListener('pointermove', (e) => {
    if (!draggingGear || !engineStarted) return;
    updateGearFromPointer(e.clientY, false);
  });

  const endGearDrag = (e) => {
    if (!draggingGear) return;
    draggingGear = false;
    gearboxEl.classList.remove('is-dragging');
    if (e.pointerId !== undefined && gearboxEl.hasPointerCapture(e.pointerId)) {
      gearboxEl.releasePointerCapture(e.pointerId);
    }
    syncGearUI(true);
  };
  gearboxEl.addEventListener('pointerup', endGearDrag);
  gearboxEl.addEventListener('pointercancel', endGearDrag);

  engineBtn.addEventListener('click', () => {
    if (engineStarted) return;
    engineStarted = true;
    engineStartTime = performance.now();
    engineAudio.startEngine();
    sceneApi?.startEngine();
    syncGearUI(true);
    engineBtn.classList.add('is-vanishing');

    setTimeout(() => {
      engineBtn.hidden = true;
      gasWrap.hidden = false;
      requestAnimationFrame(() => gasWrap.classList.add('is-visible'));
    }, 360);
  });

  gasPedal.addEventListener('pointerdown', (e) => {
    if (!engineStarted || currentGear === 'P') return;
    e.preventDefault();
    gasPedal.setPointerCapture(e.pointerId);
    setGas(true);
  });
  ['pointerup', 'pointercancel'].forEach((type) => {
    gasPedal.addEventListener(type, () => setGas(false));
  });
  gasPedal.addEventListener('pointerleave', (e) => {
    if (!gasPedal.hasPointerCapture(e.pointerId)) setGas(false);
  });

  window.addEventListener('keydown', (e) => {
    if (!engineStarted || currentGear === 'P' || e.repeat) return;
    if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      setGas(true);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (!engineStarted) return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') setGas(false);
  });

  syncGearUI(true);

  try {
    let autoRotate = true;
    let lightsOn = true;
    let soundOn = true;

    sceneApi = await createScene(
      document.querySelector('#cv'),
      document.querySelector('#stage'),
      (isAuto) => {
        autoRotate = isAuto;
        syncToggle(autoBtn, autoRotate);
      },
      () => engineAudio.triggerBackfire(),
    );

    store.subscribe(sceneApi.applyState);
    sceneApi.applyState(store.get());
    document.querySelector('#loader').hidden = true;

    if (pendingIntro) {
      pendingIntro = false;
      startIntro();
    }

    autoBtn.onclick = () => {
      autoRotate = !autoRotate;
      sceneApi.setAutoRotate(autoRotate);
      syncToggle(autoBtn, autoRotate);
    };

    soundBtn.onclick = () => {
      soundOn = !soundOn;
      engineAudio.setMuted(!soundOn);
      syncToggle(soundBtn, soundOn);
    };

    lightsBtn.onclick = () => {
      lightsOn = !lightsOn;
      sceneApi.setLights(lightsOn);
      syncToggle(lightsBtn, lightsOn);
    };

    replayBtn?.addEventListener('click', startIntro);

    camButtons.forEach((btn) => {
      btn.onclick = () => {
        camButtons.forEach((b) => b.classList.toggle('on', b === btn));
        sceneApi.setCameraPreset(btn.dataset.cam);
      };
    });
  } catch (error) {
    const loader = document.querySelector('#loader');
    loader.classList.add('error');
    loader.textContent = `Не удалось загрузить 3D-модель: ${error.message}`;
  }
}

init();
