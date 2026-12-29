// Pure track geometry (no rendering): shared by physics, AI, world building and the minimap.
// Convention: heading h drives towards (-sin h, -cos h); lateral is positive to the right.
const SAMPLE_SPACING = 2;

function catmullRom(a, b, c, d, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

function resample(points, spacing) {
  const lengths = [0];
  for (let i = 0; i < points.length; i++) {
    const next = points[(i + 1) % points.length];
    lengths.push(lengths[i] + Math.hypot(next[0] - points[i][0], next[1] - points[i][1]));
  }
  const total = lengths[points.length];
  const count = Math.round(total / spacing);
  const result = [];
  let index = 0;
  for (let i = 0; i < count; i++) {
    const target = (i / count) * total;
    while (lengths[index + 1] < target) index++;
    const t = (target - lengths[index]) / (lengths[index + 1] - lengths[index] || 1);
    const from = points[index];
    const to = points[(index + 1) % points.length];
    result.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
  }
  return result;
}

export function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function createTrack(definition) {
  const control = definition.points;
  const dense = [];
  for (let i = 0; i < control.length; i++) {
    const p = [-1, 0, 1, 2].map((o) => control[(i + o + control.length) % control.length]);
    for (let j = 0; j < 40; j++) {
      dense.push([0, 1].map((axis) => catmullRom(p[0][axis], p[1][axis], p[2][axis], p[3][axis], j / 40)));
    }
  }

  let points = resample(dense, SAMPLE_SPACING);
  // Smoothing removes curvature spikes, so corners feel constant and the AI brakes calmly.
  for (let pass = 0; pass < 60; pass++) {
    points = points.map((point, i) => {
      const before = points[(i - 1 + points.length) % points.length];
      const after = points[(i + 1) % points.length];
      return [0, 1].map((axis) => point[axis] * 0.5 + (before[axis] + after[axis]) * 0.25);
    });
  }
  points = resample(points, SAMPLE_SPACING);

  const count = points.length;
  let length = 0;
  for (let i = 0; i < count; i++) {
    const next = points[(i + 1) % count];
    length += Math.hypot(next[0] - points[i][0], next[1] - points[i][1]);
  }
  const spacing = length / count;

  const samples = points.map(([x, z], i) => {
    const before = points[(i - 1 + count) % count];
    const after = points[(i + 1) % count];
    return { x, z, heading: Math.atan2(-(after[0] - before[0]), -(after[1] - before[1])), curvature: 0 };
  });
  samples.forEach((sample, i) => {
    const before = samples[(i - 2 + count) % count];
    const after = samples[(i + 2) % count];
    sample.curvature = wrapAngle(after.heading - before.heading) / (4 * spacing);
  });

  const wrapDistance = (s) => ((s % length) + length) % length;

  // Signed shortest way from one lap position to another.
  function deltaDistance(from, to) {
    const delta = wrapDistance(to - from);
    return delta > length / 2 ? delta - length : delta;
  }

  function sampleAt(s) {
    const position = wrapDistance(s) / spacing;
    const index = Math.floor(position) % count;
    const t = position - Math.floor(position);
    const a = samples[index];
    const b = samples[(index + 1) % count];
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      heading: a.heading + wrapAngle(b.heading - a.heading) * t,
      curvature: a.curvature + (b.curvature - a.curvature) * t
    };
  }

  function pointAt(s, lateral = 0) {
    const sample = sampleAt(s);
    return {
      x: sample.x + Math.cos(sample.heading) * lateral,
      z: sample.z - Math.sin(sample.heading) * lateral,
      heading: sample.heading
    };
  }

  // Nearest road position. The hint keeps the search local, so nearby sections never swap.
  function project(x, z, hint = null) {
    let best = 0;
    let bestDistance = Infinity;
    const consider = (index) => {
      const sample = samples[index];
      const distance = (sample.x - x) ** 2 + (sample.z - z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    };
    if (hint === null) {
      for (let i = 0; i < count; i++) consider(i);
    } else {
      const center = Math.round(wrapDistance(hint) / spacing);
      for (let o = -15; o <= 15; o++) consider((center + o + count) % count);
    }
    const base = samples[best];
    const along = -(x - base.x) * Math.sin(base.heading) - (z - base.z) * Math.cos(base.heading);
    const s = wrapDistance(best * spacing + along);
    const road = sampleAt(s);
    const lateral = (x - road.x) * Math.cos(road.heading) - (z - road.z) * Math.sin(road.heading);
    return { s, lateral, heading: road.heading, curvature: road.curvature };
  }

  function clearance(x, z) {
    let nearest = Infinity;
    for (const sample of samples) nearest = Math.min(nearest, (sample.x - x) ** 2 + (sample.z - z) ** 2);
    return Math.sqrt(nearest);
  }

  return {
    ...definition, samples, length, spacing,
    wrapDistance, deltaDistance, sampleAt, pointAt, project, clearance
  };
}
