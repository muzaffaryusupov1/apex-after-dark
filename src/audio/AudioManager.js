export function createAudioManager() {
  let context = null;
  let masterGain = null;
  let engineGain = null;
  let windGain = null;
  let tireGain = null;
  let boostGain = null;
  let enginePrimary = null;
  let engineHarmonic = null;
  let boostOscillator = null;
  let engineFilter = null;
  let windFilter = null;
  let tireFilter = null;
  let volume = 0.55;

  function ensureContext() {
    if (context) return true;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;

    try {
      context = new AudioContextClass();
      masterGain = context.createGain();
      masterGain.gain.value = volume;
      masterGain.connect(context.destination);

      engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 620;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);

      enginePrimary = context.createOscillator();
      enginePrimary.type = 'sawtooth';
      enginePrimary.frequency.value = 42;
      enginePrimary.connect(engineFilter);
      enginePrimary.start();

      engineHarmonic = context.createOscillator();
      engineHarmonic.type = 'triangle';
      engineHarmonic.frequency.value = 84;
      const harmonicGain = context.createGain();
      harmonicGain.gain.value = 0.22;
      engineHarmonic.connect(harmonicGain);
      harmonicGain.connect(engineFilter);
      engineHarmonic.start();

      const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const noiseData = noiseBuffer.getChannelData(0);
      for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;
      const noiseSource = context.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      windFilter = context.createBiquadFilter();
      windFilter.type = 'highpass';
      windFilter.frequency.value = 420;
      windGain = context.createGain();
      windGain.gain.value = 0;
      noiseSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);

      tireFilter = context.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 1250;
      tireFilter.Q.value = 0.7;
      tireGain = context.createGain();
      tireGain.gain.value = 0;
      noiseSource.connect(tireFilter);
      tireFilter.connect(tireGain);
      tireGain.connect(masterGain);
      noiseSource.start();

      boostOscillator = context.createOscillator();
      boostOscillator.type = 'square';
      boostOscillator.frequency.value = 95;
      boostGain = context.createGain();
      boostGain.gain.value = 0;
      boostOscillator.connect(boostGain);
      boostGain.connect(masterGain);
      boostOscillator.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  function setParam(param, value, timeConstant = 0.08) {
    if (param && context) param.setTargetAtTime(value, context.currentTime, timeConstant);
  }

  function playTone(frequency, duration, type = 'sine', peak = 0.12, delay = 0) {
    if (!context) return;
    const startAt = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    envelope.gain.setValueAtTime(0.0001, startAt);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), startAt + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(envelope);
    envelope.connect(masterGain);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.025);
  }

  function unlock() {
    if (ensureContext() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function setVolume(nextVolume) {
    volume = Math.min(1, Math.max(0, Number(nextVolume) || 0));
    setParam(masterGain?.gain, volume, 0.04);
  }

  function update({ speed = 0, throttle = false, boosting = false, lateralVelocity = 0, active = false }) {
    if (!context) return;
    const speedRatio = Math.min(1, Math.abs(speed) / 250);
    // Revs climb inside each gear and drop on the shift, like a real gearbox.
    const gears = [0, 45, 85, 130, 180, 275];
    const kmh = Math.min(274, Math.abs(speed));
    const gear = gears.findIndex((limit, i) => kmh >= limit && kmh < gears[i + 1]);
    const revs = (kmh - gears[gear]) / (gears[gear + 1] - gears[gear]);
    const engineFrequency = 48 + gear * 9 + revs * (gear === 0 ? 95 : 80) + (throttle ? 10 : 0);
    enginePrimary.frequency.setTargetAtTime(engineFrequency, context.currentTime, 0.07);
    engineHarmonic.frequency.setTargetAtTime(engineFrequency * 2.02, context.currentTime, 0.07);
    boostOscillator.frequency.setTargetAtTime(90 + speedRatio * 90, context.currentTime, 0.08);
    setParam(engineGain.gain, active ? 0.022 + speedRatio * 0.027 + (throttle ? 0.012 : 0) : 0, 0.12);
    setParam(windGain.gain, active ? speedRatio * 0.075 : 0, 0.18);
    const slide = Math.min(1, Math.max(0, (Math.abs(lateralVelocity) - 3) / 7));
    setParam(tireGain.gain, active ? slide * 0.065 : 0, 0.07);
    setParam(boostGain.gain, active && boosting ? 0.025 : 0, 0.06);
  }

  return {
    unlock,
    setVolume,
    getVolume: () => volume,
    update,
    playImpact: (strength = 0.5) => {
      playTone(70 + Math.random() * 25, 0.22, 'square', 0.05 + strength * 0.12);
      playTone(190 + Math.random() * 90, 0.09, 'sawtooth', 0.03 + strength * 0.06);
    },
    playUI: () => playTone(560, 0.055, 'sine', 0.045),
    playCountdown: (number = 1) => playTone(390 + number * 65, 0.13, 'triangle', 0.11),
    playGo: () => {
      playTone(880, 0.28, 'sine', 0.16);
      playTone(1175, 0.32, 'triangle', 0.09, 0.04);
    },
    playFinish: () => {
      playTone(660, 0.42, 'triangle', 0.13);
      playTone(880, 0.5, 'sine', 0.11, 0.12);
      playTone(1108, 0.62, 'sine', 0.09, 0.24);
    }
  };
}
