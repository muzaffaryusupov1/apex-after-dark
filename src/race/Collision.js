import { wrapAngle } from '../world/Track.js';
import { refreshDerived } from '../vehicle/VehicleController.js';

const CAR_HALF_WIDTH = 1.05;
const CIRCLE_RADIUS = 1.08;
const CIRCLE_OFFSETS = [-1.25, 1.25];

// Keeps a vehicle between the walls. Returns impact speed in m/s (0 when there is no hit).
export function collideWithWalls(state, track, hint) {
  const road = track.project(state.x, state.z, hint);
  const limit = track.wallOffset - CAR_HALF_WIDTH;
  if (Math.abs(road.lateral) <= limit) return { impact: 0, side: 0, road };

  const side = Math.sign(road.lateral);
  const nx = Math.cos(road.heading) * side;
  const nz = -Math.sin(road.heading) * side;
  const depth = Math.abs(road.lateral) - limit;
  state.x -= nx * depth;
  state.z -= nz * depth;
  road.lateral = side * limit;

  const outward = state.vx * nx + state.vz * nz;
  if (outward > 0) {
    // Glancing hits scrape a little speed off; head-on hits cost most of it.
    state.vx -= nx * outward * 1.3;
    state.vz -= nz * outward * 1.3;
    const scrape = Math.max(0.55, 1 - outward * 0.018);
    state.vx *= scrape;
    state.vz *= scrape;
    const alongRoad = Math.cos(state.heading - road.heading) >= 0 ? road.heading : road.heading + Math.PI;
    state.heading += wrapAngle(alongRoad - state.heading) * Math.min(0.35, outward * 0.03);
    state.yawRate *= 0.4;
  }
  refreshDerived(state);
  return { impact: Math.max(0, outward), side, road };
}

// Two circles per car. Returns the contact normal (from a to b) and depth, or null.
export function findCarContact(a, b) {
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 36) return null;
  let deepest = null;
  for (const offsetA of CIRCLE_OFFSETS) {
    const ax = a.x - Math.sin(a.heading) * offsetA;
    const az = a.z - Math.cos(a.heading) * offsetA;
    for (const offsetB of CIRCLE_OFFSETS) {
      const dx = b.x - Math.sin(b.heading) * offsetB - ax;
      const dz = b.z - Math.cos(b.heading) * offsetB - az;
      const distance = Math.hypot(dx, dz);
      const depth = CIRCLE_RADIUS * 2 - distance;
      if (depth > 0 && (!deepest || depth > deepest.depth)) {
        deepest = distance > 0.001
          ? { nx: dx / distance, nz: dz / distance, depth }
          : { nx: Math.cos(a.heading), nz: -Math.sin(a.heading), depth };
      }
    }
  }
  return deepest;
}

// Equal-mass impulse. Mutates x, z, vx, vz of both bodies and returns the closing speed in m/s.
export function resolveCarContact(a, b, contact) {
  const { nx, nz, depth } = contact;
  a.x -= nx * depth * 0.5;
  a.z -= nz * depth * 0.5;
  b.x += nx * depth * 0.5;
  b.z += nz * depth * 0.5;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return 0;
  const impulse = closing * 0.65;
  a.vx -= nx * impulse;
  a.vz -= nz * impulse;
  b.vx += nx * impulse;
  b.vz += nz * impulse;
  return closing;
}
