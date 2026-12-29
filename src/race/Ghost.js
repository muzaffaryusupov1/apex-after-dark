// Records a lap and plays the best one back. Samples are [time, x, z, heading, progress],
// stored as whole numbers to keep the save small.
const INTERVAL = 0.1;
const SCALE = [100, 100, 100, 1000, 10];

export function createGhostRecorder() {
  const samples = [];
  return {
    record({ elapsed, player, progress }, last = false) {
      if (!last && samples.length && elapsed - samples.at(-1)[0] < INTERVAL) return;
      samples.push([elapsed, player.x, player.z, player.heading, progress]);
    },
    save: () => samples.flatMap((sample) => sample.map((value, i) => Math.round(value * SCALE[i])))
  };
}

export function createGhost(data) {
  if (!Array.isArray(data) || data.length < 10 || data.length % 5 || !data.every(Number.isFinite)) return null;
  const samples = [];
  for (let i = 0; i < data.length; i += 5) samples.push(SCALE.map((scale, k) => data[i + k] / scale));

  // Interpolates between the two samples around "value" in the given column.
  function lookUp(column, value) {
    let low = 0;
    let high = samples.length - 1;
    if (value <= samples[0][column]) return samples[0];
    if (value >= samples[high][column]) return samples[high];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (samples[middle][column] <= value) low = middle;
      else high = middle;
    }
    const span = samples[high][column] - samples[low][column];
    const k = span > 0 ? (value - samples[low][column]) / span : 0;
    return samples[low].map((from, i) => from + (samples[high][i] - from) * k);
  }

  return {
    at(time) {
      const [, x, z, heading] = lookUp(0, time);
      return { x, z, heading };
    },
    // Positive: the player is behind the ghost by this many seconds.
    delta: (time, progress) => time - lookUp(4, progress)[0]
  };
}
