// Движок звука Audi R8 V10:
// - Start/Idle: startup.mp3 (0.0s старт -> цикл холостого хода 3.4..13.8s)
// - N: мгновенный рывок singlerev.mp3 (0.11s) с плавным переходом в непрерывный redline.mp3 при удержании газа
// - D (Burnout): burnout.mp3 (старт с 0.06s -> цикл пробуксовки 1.25..3.65s)
export function createEngineAudio() {
  let ctx = null;
  let masterGain = null;
  let analyser = null;
  let timeData = null;

  let startupBuffer = null;
  let revBuffer = null;
  let redlineBuffer = null;
  let burnoutBuffer = null;
  let loadingPromise = null;

  let idleSource = null;
  let idleGain = null;
  let activeNodes = []; // [{ source, gain }]
  let activeMode = 'idle'; // 'idle' | 'N' | 'D'
  let smoothedLevel = 0;
  let isMuted = false;

  async function ensureLoaded() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = isMuted ? 0 : 0.94;

      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      timeData = new Uint8Array(analyser.frequencyBinCount);

      masterGain.connect(analyser);
      analyser.connect(ctx.destination);
    }

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (!loadingPromise) {
      loadingPromise = Promise.all([
        fetch('/audio/startup.mp3').then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)),
        fetch('/audio/singlerev.mp3').then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)),
        fetch('/audio/redline.mp3').then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)),
        fetch('/audio/burnout.mp3').then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)),
      ]).then(([sBuf, rBuf, rlBuf, bBuf]) => {
        startupBuffer = sBuf;
        revBuffer = rBuf;
        redlineBuffer = rlBuf;
        burnoutBuffer = bBuf;
      }).catch(() => {});
    }

    await loadingPromise;
  }

  function stopSource(src) {
    if (!src) return;
    try { src.stop(); } catch {}
    try { src.disconnect(); } catch {}
  }

  function fadeOutActive(now) {
    if (!activeNodes.length) return;
    const dying = activeNodes;
    activeNodes = [];
    dying.forEach(({ source, gain }) => {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.08);
      setTimeout(() => stopSource(source), 340);
    });
  }

  async function startEngine() {
    await ensureLoaded();
    if (!ctx || !startupBuffer) return;

    stopSource(idleSource);
    fadeOutActive(ctx.currentTime);
    idleSource = null;
    activeMode = 'idle';

    const now = ctx.currentTime;
    idleGain = ctx.createGain();
    idleGain.gain.setValueAtTime(0.01, now);
    idleGain.gain.linearRampToValueAtTime(0.7, now + 0.06);
    idleGain.connect(masterGain);

    idleSource = ctx.createBufferSource();
    idleSource.buffer = startupBuffer;
    idleSource.loop = true;
    idleSource.loopStart = 3.4;
    idleSource.loopEnd = Math.min(13.8, startupBuffer.duration - 0.1);
    idleSource.connect(idleGain);
    idleSource.start(now, 0.0);
  }

  // Полностью синхронный запуск перегазовки — ноль задержки при нажатии на газ
  function setThrottle(active, gear) {
    const nextMode = active && (gear === 'N' || gear === 'D') ? gear : 'idle';
    if (nextMode === activeMode) return;
    activeMode = nextMode;

    if (!ctx || !revBuffer || !redlineBuffer || !burnoutBuffer) return;
    if (ctx.state === 'suspended') ctx.resume();

    const now = ctx.currentTime;
    fadeOutActive(now);

    if (nextMode === 'idle') {
      if (idleGain) {
        idleGain.gain.cancelScheduledValues(now);
        idleGain.gain.setTargetAtTime(0.7, now, 0.1);
      }
      return;
    }

    if (idleGain) {
      idleGain.gain.cancelScheduledValues(now);
      idleGain.gain.setValueAtTime(0.06, now);
    }

    if (nextMode === 'N') {
      // 1) Мгновенный набор оборотов (singlerev.mp3 без повтора)
      const revGain = ctx.createGain();
      revGain.gain.setValueAtTime(0.95, now);
      revGain.gain.setValueAtTime(0.95, now + 0.52);
      revGain.gain.linearRampToValueAtTime(0.0, now + 0.85);
      revGain.connect(masterGain);

      const revSource = ctx.createBufferSource();
      revSource.buffer = revBuffer;
      revSource.loop = false;
      revSource.connect(revGain);
      revSource.start(now, 0.11);

      // 2) Бесшовный вход в непрерывный redline (redline.mp3, вырезанный из 4kto9krpm.mp3)
      const redlineGain = ctx.createGain();
      redlineGain.gain.setValueAtTime(0.0, now);
      redlineGain.gain.setValueAtTime(0.0, now + 0.48);
      redlineGain.gain.linearRampToValueAtTime(0.92, now + 0.78);
      redlineGain.connect(masterGain);

      const redlineSource = ctx.createBufferSource();
      redlineSource.buffer = redlineBuffer;
      redlineSource.loop = true;
      redlineSource.connect(redlineGain);
      redlineSource.start(now + 0.48);

      activeNodes.push(
        { source: revSource, gain: revGain },
        { source: redlineSource, gain: redlineGain },
      );
    } else {
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.95, now);
      bGain.connect(masterGain);

      const bSource = ctx.createBufferSource();
      bSource.buffer = burnoutBuffer;
      bSource.loop = true;
      bSource.loopStart = 1.25;
      bSource.loopEnd = 3.65;
      bSource.connect(bGain);
      bSource.start(now, 0.06);

      activeNodes.push({ source: bSource, gain: bGain });
    }
  }

  function stopEngine() {
    activeMode = 'idle';
    stopSource(idleSource);
    activeNodes.forEach(({ source }) => stopSource(source));
    activeNodes = [];
    idleSource = null;
    idleGain = null;
    smoothedLevel = 0;
  }

  function getAudioLevel() {
    if (!analyser || !timeData || !ctx || ctx.state !== 'running') return 0;
    analyser.getByteTimeDomainData(timeData);
    let sum = 0;
    for (let i = 0; i < timeData.length; i++) {
      const v = (timeData[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / timeData.length);
    const norm = Math.min(1, rms * 3.1);
    smoothedLevel += (norm - smoothedLevel) * 0.25;
    return smoothedLevel;
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    if (masterGain && ctx) {
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(isMuted ? 0 : 0.94, ctx.currentTime, 0.03);
    }
  }

  function preload() {
    ensureLoaded().catch(() => {});
  }


  function triggerBackfire() {
    if (!ctx || !masterGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const offsets = [0, 0.085, 0.175];
    offsets.forEach((off, idx) => {
      if (idx === 2 && Math.random() < 0.4) return;
      const t = now + off;
      // Короткий шум выхлопа
      const len = Math.floor(ctx.sampleRate * 0.09);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620 + Math.random() * 340, t);
      bp.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.65 - idx * 0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      noise.connect(bp);
      bp.connect(gain);
      gain.connect(masterGain);
      noise.start(t);

      // Низкочастотный хлопок («поп-бэнг»)
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145 - idx * 12, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.08);
      oscGain.gain.setValueAtTime(0.42 - idx * 0.08, t);
      oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(oscGain);
      oscGain.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  }

  return { startEngine, setThrottle, stopEngine, getAudioLevel, triggerBackfire, setMuted, preload };
}
