// Engine sound made from the firing order: every cylinder adds a short pressure pulse, and the
// exhaust (fixed resonances) colours it. Loops are rendered once per car at three engine speeds.
const LOOP_REVS = [0.2, 0.5, 0.88];

// Small repeatable random generator, so a car always sounds the same.
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Returns a seamless loop holding a whole number of engine cycles (two turns each).
export function renderEngineLoop({ cylinders, uneven, rasp, drive, resonances }, rpm, sampleRate) {
  const random = createRandom(cylinders * 7919 + Math.round(rpm));
  const cycles = Math.max(4, Math.round(rpm / 120));
  const length = Math.round((cycles * 120 * sampleRate) / rpm);
  const pulses = new Float32Array(length);
  const strength = Array.from({ length: cylinders }, () => 1 + (random() - 0.5) * 2 * uneven);
  const spacing = length / (cycles * cylinders);
  const decay = 0.0022 * sampleRate;
  const pulseLength = Math.round(decay * 7);

  for (let i = 0; i < cycles * cylinders; i++) {
    const start = Math.round(i * spacing + (random() - 0.5) * spacing * 0.03);
    const level = strength[i % cylinders] * (0.96 + random() * 0.08);
    for (let t = 0; t < pulseLength; t++) {
      const thump = Math.exp(-t / decay) - Math.exp((-t * 5) / decay);
      const hiss = (random() * 2 - 1) * rasp * Math.exp(-t / (decay * 1.6));
      pulses[(start + t + length) % length] += level * (thump + hiss);
    }
  }

  const output = new Float32Array(length);
  for (const { frequency, gain, width } of [{ frequency: 0 }, ...resonances]) {
    if (!frequency) {
      for (let i = 0; i < length; i++) output[i] += pulses[i] * 0.45;
      continue;
    }
    const omega = (2 * Math.PI * frequency) / sampleRate;
    const alpha = Math.sin(omega) / (2 * width);
    const [b, a1, a2] = [alpha / (1 + alpha), (-2 * Math.cos(omega)) / (1 + alpha), (1 - alpha) / (1 + alpha)];
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    // The first pass only lets the filter settle, so the loop has no click at its seam.
    for (let i = 0; i < length * 2; i++) {
      const x = pulses[i % length];
      const y = b * (x - x2) - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      if (i >= length) output[i - length] += y * gain;
    }
  }

  const level = (values) => Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / length);
  const centre = (values) => {
    const mean = values.reduce((sum, value) => sum + value, 0) / length;
    for (let i = 0; i < length; i++) values[i] -= mean;
  };
  centre(output);
  const before = level(output);
  for (let i = 0; i < length; i++) output[i] = Math.tanh((output[i] / before) * drive);
  centre(output);
  const after = level(output);

  // Start every loop at the same point of the firing wave. Loops are blended while playing,
  // and out of step they would cancel each other.
  let re = 0;
  let im = 0;
  for (let i = 0; i < length; i++) {
    const angle = (2 * Math.PI * i) / spacing;
    re += output[i] * Math.cos(angle);
    im += output[i] * Math.sin(angle);
  }
  const offset = Math.round((Math.atan2(im, re) / (2 * Math.PI)) * spacing);
  return output.map((_, i) => (output[(i + offset + length) % length] * 0.25) / after);
}

export function createEngineSound(context, destination, profile) {
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.6;
  const master = context.createGain();
  master.gain.value = 0;
  filter.connect(master);
  master.connect(destination);

  const loops = LOOP_REVS.map((share) => {
    const rpm = profile.redline * share;
    const samples = renderEngineLoop(profile, rpm, context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = profile.idle / rpm; // Keeps the loops in step from the start.
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(filter);
    source.start();
    return { source, gain, rpm };
  });

  function update({ rpm, load, active }) {
    const now = context.currentTime;
    const revs = rpm / profile.redline;
    loops.forEach((loop, i) => {
      loop.source.playbackRate.setTargetAtTime(rpm / loop.rpm, now, 0.02);
      const below = LOOP_REVS[i - 1] ?? -1;
      const above = LOOP_REVS[i + 1] ?? 3;
      const share = revs < LOOP_REVS[i]
        ? (i === 0 ? 1 : (revs - below) / (LOOP_REVS[i] - below))
        : (i === LOOP_REVS.length - 1 ? 1 : (above - revs) / (above - LOOP_REVS[i]));
      loop.gain.gain.setTargetAtTime(Math.max(0, share), now, 0.03);
    });
    // Closed throttle sounds duller and quieter than pulling hard.
    filter.frequency.setTargetAtTime(350 + revs * 1500 + load * profile.brightness * (0.4 + revs * 0.6), now, 0.05);
    master.gain.setTargetAtTime(active ? profile.volume * (0.42 + revs * 0.28 + load * 0.3) : 0, now, active ? 0.05 : 0.1);
  }

  function dispose() {
    loops.forEach(({ source }) => source.stop());
    master.disconnect();
  }

  return { update, dispose };
}
