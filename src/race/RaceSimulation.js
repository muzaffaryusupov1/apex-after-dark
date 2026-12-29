import { createVehicleState, updateVehiclePhysics, refreshDerived } from '../vehicle/VehicleController.js';
import { collideWithWalls, findCarContact, resolveCarContact } from './Collision.js';
import { createDriftScore } from './DriftScore.js';
import { getRaceMode } from './RaceModes.js';
import { SPORT, rivalPaceFor } from '../vehicle/Tuning.js';
import { absorbCollision, createRival, gridSlot, resetRival, updateRival } from './RivalAI.js';

export const CHECKPOINTS = 6;
const STEP = 1 / 120;

// How strongly the player is sheltered by a car ahead: 0 (clean air) to 1.
export function draftStrength(player, rivals) {
  if (player.speedKmh < 90) return 0;
  let best = 0;
  for (const rival of rivals) {
    const gap = rival.progress - player.progress;
    if (gap < 4 || gap > 32) continue;
    const alignment = 1 - Math.max(0, Math.abs(rival.lateral - player.lateral) - 0.8) / 1.2;
    best = Math.max(best, Math.min(alignment, (32 - gap) / 14, 1));
  }
  return Math.max(0, best);
}

// The whole race without rendering. Fixed steps make handling identical at any frame rate.
export function createRaceSimulation(track, startMode = getRaceMode('sprint')) {
  const rosters = new Map();
  const race = { track, player: null, events: [] };

  // Every rival of the mode, including those already knocked out. race.rivals holds the active ones.
  function roster() {
    const { rivals: profiles } = race.mode;
    if (!rosters.has(profiles)) rosters.set(profiles, profiles.map((profile, slot) => createRival(track, profile, slot)));
    return rosters.get(profiles);
  }

  function setMode(mode) {
    race.mode = mode;
    race.totalDistance = track.length * mode.laps;
    reset();
  }

  function reset() {
    race.rivals = [...roster()];
    const start = gridSlot(track, race.rivals.length);
    race.player = createVehicleState(start);
    race.progress = start.progress;
    race.bestProgress = start.progress;
    race.lateral = start.lateral;
    race.offRoad = false;
    race.wrongWay = false;
    race.elapsed = 0;
    race.checkpoint = 0;
    race.position = race.rivals.length + 1;
    race.finished = false;
    race.knockoutAt = race.mode.knockoutEvery ?? Infinity;
    race.drift = race.mode.drift ? createDriftScore() : null;
    race.accumulator = 0;
    race.events.length = 0;
    race.rivals.forEach((rival) => resetRival(rival, track));
  }

  // The last car leaves the race; if that is the player, the race is over.
  function knockOutLast() {
    race.knockoutAt += race.mode.knockoutEvery;
    const last = race.rivals.reduce((a, b) => (b.progress < a.progress ? b : a));
    if (race.progress < last.progress) {
      race.finished = true;
      return;
    }
    race.rivals = race.rivals.filter((rival) => rival !== last);
    race.events.push({ type: 'knockout', vehicleId: last.profile.vehicleId });
    race.finished = race.rivals.length === 0;
  }

  function step(controls, config) {
    const { player, rivals, totalDistance } = race;
    race.elapsed += STEP;
    const draft = draftStrength({ speedKmh: player.speed, progress: race.progress, lateral: race.lateral }, rivals);
    // Builds up quickly and lingers for a moment: long enough to slingshot past.
    player.slipstream += (draft - player.slipstream) * (1 - Math.exp(-(draft > player.slipstream ? 4 : 1.5) * STEP));
    updateVehiclePhysics(player, controls, config, STEP, race.offRoad);

    const paceScale = rivalPaceFor(config, race.mode.requires ? SPORT : undefined);
    const traffic = [...rivals, { progress: race.progress, lateral: race.lateral, speedMs: player.speed / 3.6 }];
    for (const rival of rivals) rival.speedMs = rival.speed;
    for (const rival of rivals) updateRival(rival, traffic, track, race.progress, STEP, paceScale);

    for (let i = 0; i < rivals.length; i++) {
      const contact = findCarContact(player, rivals[i]);
      if (contact) {
        const impact = resolveCarContact(player, rivals[i], contact);
        refreshDerived(player);
        absorbCollision(rivals[i], track);
        if (impact > 1.5) race.events.push({ type: 'car', impact });
      }
      for (let j = i + 1; j < rivals.length; j++) {
        const between = findCarContact(rivals[i], rivals[j]);
        if (!between) continue;
        resolveCarContact(rivals[i], rivals[j], between);
        absorbCollision(rivals[i], track);
        absorbCollision(rivals[j], track);
      }
    }

    const previous = track.wrapDistance(race.progress);
    const wall = collideWithWalls(player, track, previous);
    if (wall.impact > 1.5) race.events.push({ type: 'wall', impact: wall.impact, side: wall.side });
    race.progress += track.deltaDistance(previous, wall.road.s);
    const metres = race.progress - race.bestProgress;
    race.bestProgress = Math.max(race.bestProgress, race.progress);
    race.lateral = wall.road.lateral;
    race.offRoad = Math.abs(race.lateral) > track.halfWidth + 0.3;
    race.wrongWay = Math.abs(player.speed) > 15 &&
      -player.vx * Math.sin(wall.road.heading) - player.vz * Math.cos(wall.road.heading) < -4;

    for (const rival of rivals) {
      if (rival.finishTime === null && rival.progress >= totalDistance) rival.finishTime = race.elapsed;
    }
    race.position = 1 + rivals.filter((rival) => rival.finishTime !== null || rival.progress > race.progress).length;
    race.checkpoint = Math.max(race.checkpoint,
      Math.min(CHECKPOINTS, Math.floor((race.bestProgress / totalDistance) * CHECKPOINTS)));
    if (race.drift) {
      const event = race.drift.update({ drifting: player.drifting, slipAngle: player.slipAngle, metres, wallImpact: wall.impact }, STEP);
      if (event) race.events.push(event);
    }
    if (race.elapsed >= race.knockoutAt) knockOutLast();
    if (race.progress >= totalDistance) {
      // Crossing the line decides the place; rivals behind it cannot count as ahead.
      race.finished = true;
      race.drift?.finish();
    }
  }

  function update(dt, controls, config) {
    race.accumulator += Math.min(dt, 0.1);
    while (race.accumulator >= STEP && !race.finished) {
      step(controls, config);
      race.accumulator -= STEP;
    }
  }

  function launch(strength, config) {
    race.player.launch = strength;
    race.player.launchLeft = config.launchTime;
  }

  setMode(startMode);
  return Object.assign(race, { reset, setMode, roster, update, launch });
}
