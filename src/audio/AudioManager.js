import { createEngineSound } from './EngineSound.js';
import { createGearbox } from './Gearbox.js';

// Engines, nitro and wind are synthesised. Tyres and crashes are short recordings (made by
// tools/sounds/build.sh); until they load, synthesised versions play instead.
const RECORDINGS = { squeal: 'tire-squeal.wav', crash: 'crash-heavy.mp3', hit: 'hit-light.mp3' };

export function createAudioManager() {
  let context = null;
  let master = null;
  let noise = null;
  let wind = null;
  let squeal = null;
  let nitro = null;
  let engine = null;
  let profile = null;
  let gearbox = null;
  let volume = 0.55;
  const recordings = {};
  let tireLoop = null;
  let wasThrottle = false;
  let wasBoosting = false;

  // Looping noise through band-pass filters; one gain controls the result.
  function createNoiseLayer(bands) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const output = context.createGain();
    output.gain.value = 0;
    const filters = bands.map(([frequency, q, level]) => {
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = context.createGain();
      gain.gain.value = level;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(output);
      return filter;
    });
    output.connect(master);
    source.start();
    return { gain: output.gain, filters };
  }

  function ensureContext() {
    if (context) return true;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    try {
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = volume;
      // Keeps crashes, nitro and a screaming engine together from clipping.
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.18;
      master.connect(limiter);
      limiter.connect(context.destination);

      noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      wind = createNoiseLayer([[500, 0.5, 1]]);
      squeal = createNoiseLayer([[880, 14, 2.4], [1320, 18, 1.8], [2150, 10, 0.7]]);
      nitro = createNoiseLayer([[700, 0.8, 1], [2600, 0.9, 0.6]]);
      startEngine();
      loadRecordings();
      return true;
    } catch (error) {
      console.warn('Ovoz ishga tushmadi', error);
      context = null;
      return false;
    }
  }

  async function loadRecordings() {
    await Promise.all(Object.entries(RECORDINGS).map(async ([name, file]) => {
      try {
        const response = await fetch(import.meta.env.BASE_URL + 'sounds/' + file);
        if (!response.ok) throw new Error(String(response.status));
        recordings[name] = await context.decodeAudioData(await response.arrayBuffer());
      } catch (error) {
        console.warn('Ovoz yuklanmadi: ' + file, error);
      }
    }));
    if (!recordings.squeal) return;
    const source = context.createBufferSource();
    source.buffer = recordings.squeal;
    source.loop = true;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(master);
    source.start();
    tireLoop = { source, gain };
  }

  function playRecording(buffer, level) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    // A slightly different pitch each time, so repeated hits do not sound identical.
    source.playbackRate.value = 0.9 + Math.random() * 0.2;
    const gain = context.createGain();
    gain.gain.value = level;
    source.connect(gain);
    gain.connect(master);
    source.start();
  }

  function startEngine() {
    engine?.dispose();
    engine = profile ? createEngineSound(context, master, profile) : null;
  }

  function setEngine(nextProfile) {
    if (profile === nextProfile) return;
    profile = nextProfile;
    gearbox = createGearbox(profile);
    if (context) startEngine();
  }

  function setParam(param, value, timeConstant = 0.08) {
    if (param && context) param.setTargetAtTime(value, context.currentTime, timeConstant);
  }

  function fadeOut(peak, duration, startAt) {
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, startAt);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), startAt + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    envelope.connect(master);
    return envelope;
  }

  function playTone(frequency, duration, type = 'sine', peak = 0.12, delay = 0, endFrequency = frequency) {
    if (!context) return;
    const startAt = context.currentTime + delay;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startAt + duration);
    oscillator.connect(fadeOut(peak, duration, startAt));
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.025);
  }

  function playNoise({ frequency, q = 0.8, type = 'bandpass', duration, peak, delay = 0 }) {
    if (!context) return;
    const startAt = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.connect(filter);
    filter.connect(fadeOut(peak, duration, startAt));
    source.start(startAt, Math.random() * 1.5);
    source.stop(startAt + duration + 0.025);
  }

  // Unburnt fuel popping in the exhaust of the sportier cars.
  function playCrackle(count) {
    for (let i = 0; i < count; i++) {
      const delay = 0.04 + i * 0.07 + Math.random() * 0.05;
      playNoise({ frequency: 420 + Math.random() * 500, q: 1.2, duration: 0.05, peak: profile.crackle * (0.6 + Math.random() * 0.4), delay });
    }
  }

  function unlock() {
    if (ensureContext() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function setVolume(nextVolume) {
    volume = Math.min(1, Math.max(0, Number(nextVolume) || 0));
    setParam(master?.gain, volume, 0.04);
  }

  // freeRev: the car stands on the grid and the throttle only revs the engine.
  function update({ dt = 0, speed = 0, throttle = false, boosting = false, lateralVelocity = 0, active = false, freeRev = false }) {
    if (!context || !engine) return;
    const { rpm, load, shifted } = gearbox.update({ speed, throttle, freeRev, dt });
    engine.update({ rpm, load, active });
    const revs = rpm / profile.redline;
    if (active && shifted) {
      playNoise({ frequency: 260, duration: 0.07, peak: 0.12 });
      if (shifted > 0 && profile.crackle) playCrackle(2);
    }
    if (active && wasThrottle && !throttle && revs > 0.55 && profile.crackle) playCrackle(5);
    wasThrottle = throttle;

    const pace = Math.min(1, Math.abs(speed) / 260);
    setParam(wind.gain, active ? pace * pace * 0.3 : 0, 0.18);
    setParam(wind.filters[0].frequency, 350 + pace * 900, 0.2);

    const slide = Math.min(1, Math.max(0, (Math.abs(lateralVelocity) - 2.5) / 7));
    setParam(squeal.gain, active && !tireLoop ? slide * 0.42 : 0, 0.06);
    if (tireLoop) {
      setParam(tireLoop.gain.gain, active ? Math.sqrt(slide) * 0.9 : 0, active && slide > 0 ? 0.05 : 0.09);
      setParam(tireLoop.source.playbackRate, 0.86 + slide * 0.16 + (Math.random() - 0.5) * 0.06, 0.12);
    }
    // A slightly wandering pitch keeps the squeal from sounding like a whistle.
    const waver = 1 + slide * 0.12 + (Math.random() - 0.5) * 0.05;
    [880, 1320, 2150].forEach((frequency, i) => setParam(squeal.filters[i].frequency, frequency * waver, 0.04));

    const nitroOn = active && boosting;
    setParam(nitro.gain, nitroOn ? 0.2 : 0, nitroOn ? 0.05 : 0.14);
    setParam(nitro.filters[0].frequency, nitroOn ? 1150 : 500, nitroOn ? 0.5 : 0.1);
    if (nitroOn && !wasBoosting) playNoise({ frequency: 3200, duration: 0.35, peak: 0.3 });
    if (!nitroOn && wasBoosting) playNoise({ frequency: 1500, duration: 0.22, peak: 0.16 });
    wasBoosting = nitroOn;
  }

  return {
    unlock,
    setVolume,
    setEngine,
    getVolume: () => volume,
    update,
    playImpact: (strength = 0.5) => {
      const heavy = strength > 0.45;
      const recording = heavy ? recordings.crash : recordings.hit;
      if (recording) {
        playRecording(recording, heavy ? 0.7 + strength * 0.7 : 0.5 + strength * 1.6);
        playTone(100, 0.2, 'sine', 0.2 + strength * 0.4, 0, 42);
        return;
      }
      playTone(110, 0.24, 'sine', 0.5 + strength * 0.8, 0, 42);
      playNoise({ frequency: 700, type: 'lowpass', duration: 0.16 + strength * 0.14, peak: 0.5 + strength * 1.1 });
      if (heavy) for (const ring of [1730, 2590]) playNoise({ frequency: ring, q: 22, duration: 0.3, peak: strength, delay: 0.015 });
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
