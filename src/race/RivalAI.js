// Rivals drive in road coordinates (distance + lateral offset) and expose a world-space
// body {x, z, vx, vz, heading}, so they share collision code with the player.
const KMH = 3.6;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const RIVAL_PROFILES = [
  { vehicleId: 'laseta', color: 0x176f9d, topSpeed: 176, acceleration: 22, cornering: 14.8, lane: -2.6 },
  { vehicleId: 'neksa', color: 0x15181c, topSpeed: 167, acceleration: 21, cornering: 14, lane: 2.6 },
  { vehicleId: 'damaska', color: 0xf2f3f5, topSpeed: 156, acceleration: 20, cornering: 13.8, lane: -1.4 }
];

// Only for the supercar race.
export const SPORT_RIVAL_PROFILES = [
  { vehicleId: 'boron', color: 0xb52e27, topSpeed: 268, acceleration: 37, cornering: 19, lane: -2.6 },
  { vehicleId: 'boron', color: 0x15181c, topSpeed: 262, acceleration: 36, cornering: 18, lane: 2.6 },
  { vehicleId: 'boron', color: 0x176f9d, topSpeed: 256, acceleration: 35, cornering: 17.2, lane: -1.4 }
];

// Corner limits plus a backward pass, so rivals brake before a corner and not inside it.
export function buildSpeedProfile(track, cornering, topSpeed, braking = 14) {
  const count = track.samples.length;
  const profile = track.samples.map(({ curvature }) =>
    Math.min(topSpeed / KMH, Math.sqrt(cornering / Math.max(1e-4, Math.abs(curvature)))));
  for (let i = count * 2 - 1; i >= 0; i--) {
    const next = profile[(i + 1) % count];
    profile[i % count] = Math.min(profile[i % count], Math.sqrt(next * next + 2 * braking * track.spacing));
  }
  return profile;
}

// Grid slot 0 is pole position; everyone starts behind the line.
export function gridSlot(track, slot) {
  const progress = -8 - slot * 7;
  const lateral = slot % 2 === 0 ? -2.6 : 2.6;
  return { progress, lateral, ...track.pointAt(progress, lateral) };
}

function syncBody(rival, track) {
  const point = track.pointAt(rival.progress, rival.lateral);
  const { sin, cos } = { sin: Math.sin(point.heading), cos: Math.cos(point.heading) };
  rival.x = point.x;
  rival.z = point.z;
  rival.heading = point.heading - Math.atan2(rival.lateralSpeed, Math.max(8, rival.speed)) * 0.9;
  rival.vx = -sin * rival.speed + cos * rival.lateralSpeed;
  rival.vz = -cos * rival.speed - sin * rival.lateralSpeed;
}

export function createRival(track, profile, slot) {
  const rival = {
    profile,
    slot,
    speeds: buildSpeedProfile(track, profile.cornering, profile.topSpeed)
  };
  resetRival(rival, track);
  return rival;
}

export function resetRival(rival, track) {
  const start = gridSlot(track, rival.slot);
  rival.progress = start.progress;
  rival.lateral = start.lateral;
  rival.targetLateral = start.lateral;
  rival.speed = 0;
  rival.lateralSpeed = 0;
  rival.finishTime = null;
  syncBody(rival, track);
}

export function updateRival(rival, others, track, playerProgress, dt, paceScale = 1) {
  const { profile } = rival;
  const index = Math.floor(track.wrapDistance(rival.progress) / track.spacing) % track.samples.length;
  // Mild rubber banding keeps the pack close without making the result predetermined.
  const gap = playerProgress - rival.progress;
  const pace = (1 + clamp(gap / 150, -1, 1) * 0.06) * paceScale;
  let targetSpeed = rival.speeds[index] * pace;

  // Move to the inside of the corner, then look for traffic ahead.
  const ahead = track.sampleAt(rival.progress + 25).curvature;
  let wanted = profile.lane - clamp(ahead * 180, -1, 1) * 2.4;
  let nearest = 26;
  for (const other of others) {
    if (other === rival) continue;
    const distance = other.progress - rival.progress;
    if (distance <= 0 || distance >= nearest || Math.abs(other.lateral - rival.lateral) > 2.6) continue;
    nearest = distance;
    wanted = other.lateral > 0 ? other.lateral - 3.4 : other.lateral + 3.4;
    if (distance < 7) targetSpeed = Math.min(targetSpeed, Math.max(3, other.speedMs - 0.5));
  }
  const limit = track.halfWidth - 1.4;
  rival.targetLateral = clamp(wanted, -limit, limit);

  const fade = 1 - 0.75 * clamp(rival.speed / ((profile.topSpeed * paceScale) / KMH), 0, 1) ** 2;
  if (rival.speed < targetSpeed) rival.speed = Math.min(targetSpeed, rival.speed + (profile.acceleration / KMH) * fade * dt);
  else rival.speed = Math.max(targetSpeed, rival.speed - 16 * dt);

  const maxSideways = Math.min(5, rival.speed * 0.2);
  const desired = clamp((rival.targetLateral - rival.lateral) * 1.4, -maxSideways, maxSideways);
  rival.lateralSpeed += clamp(desired - rival.lateralSpeed, -12 * dt, 12 * dt);
  rival.lateral += rival.lateralSpeed * dt;
  const wall = track.wallOffset - 1.05;
  if (Math.abs(rival.lateral) > wall) {
    rival.lateral = Math.sign(rival.lateral) * wall;
    rival.lateralSpeed *= -0.3;
    rival.speed *= 0.97;
  }

  const curvature = track.sampleAt(rival.progress).curvature;
  // Heading grows to the left, so the inside of a left bend is negative lateral.
  rival.progress += (rival.speed * dt) / Math.max(0.6, 1 + curvature * rival.lateral);
  syncBody(rival, track);
}

// Writes a collision result (changed x, z, vx, vz) back into road coordinates.
export function absorbCollision(rival, track) {
  const road = track.project(rival.x, rival.z, rival.progress);
  rival.progress += track.deltaDistance(track.wrapDistance(rival.progress), road.s);
  rival.lateral = road.lateral;
  const sin = Math.sin(road.heading);
  const cos = Math.cos(road.heading);
  rival.speed = Math.max(0, -rival.vx * sin - rival.vz * cos);
  rival.lateralSpeed = clamp(rival.vx * cos - rival.vz * sin, -7, 7);
}
