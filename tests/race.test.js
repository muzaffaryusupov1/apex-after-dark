import test from 'node:test';
import assert from 'node:assert/strict';
import { wrapAngle } from '../src/world/Track.js';
import { track, configFor, idle, createDriver } from './helpers.js';
import { VEHICLE_CATALOG } from '../src/vehicle/VehicleCatalog.js';
import { createVehicleState, updateVehiclePhysics } from '../src/vehicle/VehicleController.js';
import { collideWithWalls, findCarContact } from '../src/race/Collision.js';
import { createRaceSimulation } from '../src/race/RaceSimulation.js';

const dt = 1 / 120;
const drive = (state, controls, seconds, config = configFor()) => {
  for (let t = 0; t < seconds; t += dt) updateVehiclePhysics(state, { ...idle, ...controls }, config, dt);
  return state;
};

test('track is a clean loop with drivable corners', () => {
  assert.ok(track.length > 2000 && track.length < 3500, `length ${track.length}`);
  const radius = 1 / Math.max(...track.samples.map((s) => Math.abs(s.curvature)));
  assert.ok(radius > 25, `tightest radius ${radius}`);
  // Separate parts of the lap must not touch each other.
  track.samples.forEach((a, i) => track.samples.forEach((b, j) => {
    const gap = Math.abs(track.deltaDistance(i * track.spacing, j * track.spacing));
    if (gap > 100) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 30, `sections ${i} and ${j} overlap`);
  }));
});

test('projection returns the position a point was made from', () => {
  for (let s = 0; s < track.length; s += 37) {
    for (const lateral of [-7, 0, 7]) {
      const point = track.pointAt(s, lateral);
      const road = track.project(point.x, point.z, s);
      assert.ok(Math.abs(track.deltaDistance(s, road.s)) < 0.6);
      assert.ok(Math.abs(road.lateral - lateral) < 0.2);
    }
  }
});

test('car accelerates, brakes to a stop and then reverses', () => {
  const state = drive(createVehicleState(), { throttle: true }, 12);
  assert.ok(state.speed > 120 && state.speed <= configFor().maxForwardSpeed, `speed ${state.speed}`);
  drive(state, { brake: true }, 2.6);
  assert.ok(state.speed < 5, `still ${state.speed}`);
  drive(state, { brake: true }, 3);
  assert.ok(state.speed < -30 && state.speed >= -38.01);
});

test('steering right turns right, and reverses in reverse gear', () => {
  const state = drive(createVehicleState(), { throttle: true, steerInput: 1 }, 1.5);
  assert.ok(state.x > 0 && state.heading < 0);
  const reverse = drive(createVehicleState(), { brake: true, steerInput: 1 }, 2);
  assert.ok(reverse.heading > 0);
});

test('handbrake starts a drift that charges boost and is recoverable', () => {
  const state = drive(createVehicleState(), { throttle: true }, 6);
  drive(state, { throttle: true, steerInput: 1 }, 0.8);
  const gripSlip = Math.abs(state.slipAngle);
  state.boost = 0;
  let maxSlip = 0;
  let drifted = false;
  for (let i = 0; i < 100; i++) {
    updateVehiclePhysics(state, { ...idle, throttle: true, handbrake: true, steerInput: 1 }, configFor(), dt);
    maxSlip = Math.max(maxSlip, Math.abs(state.slipAngle));
    drifted ||= state.drifting;
  }
  assert.ok(drifted && maxSlip > gripSlip * 1.8, `grip ${gripSlip}, drift ${maxSlip}`);
  assert.ok(maxSlip < 1.3, `spun out: ${maxSlip}`);
  assert.ok(state.boost > 5);
  drive(state, { throttle: true }, 1.5);
  assert.ok(Math.abs(state.slipAngle) < 0.05 && state.speed > 60);
});

test('walls contain the car at any speed and angle', () => {
  for (const kmh of [60, 150, 330]) {
    for (const angle of [0.2, 0.8, 1.5]) {
      const start = track.pointAt(60, 0);
      const state = createVehicleState({ ...start, heading: start.heading - angle });
      state.vx = -Math.sin(state.heading) * kmh / 3.6;
      state.vz = -Math.cos(state.heading) * kmh / 3.6;
      let hint = 60;
      let hits = 0;
      for (let i = 0; i < 240; i++) {
        updateVehiclePhysics(state, { ...idle, throttle: true }, configFor(), dt);
        const result = collideWithWalls(state, track, hint);
        hint = result.road.s;
        if (result.impact > 0) hits++;
        const lateral = Math.abs(track.project(state.x, state.z, hint).lateral);
        assert.ok(lateral <= track.wallOffset, `escaped to ${lateral}`);
      }
      assert.ok(hits > 0);
    }
  }
});

test('a race with nobody at the wheel: the pack drives round the parked player', () => {
  const race = createRaceSimulation(track);
  for (let i = 0; i < 60 * 90; i++) race.update(1 / 60, idle, configFor());
  assert.equal(race.position, 4);
  assert.ok(race.rivals.every((rival) => rival.finishTime > 30), 'every rival finishes');
});

test('ramming a rival separates the cars and slows the player', () => {
  const race = createRaceSimulation(track);
  let hit = false;
  for (let i = 0; i < 60 * 8; i++) {
    // Chases the nearest rival ahead, flat out.
    const { player } = race;
    const target = race.rivals.filter((rival) => rival.progress > race.progress).sort((a, b) => a.progress - b.progress)[0] ?? race.rivals[0];
    const turn = wrapAngle(Math.atan2(player.x - target.x, player.z - target.z) - player.heading);
    race.update(1 / 60, { ...idle, throttle: true, boosting: true, steerInput: Math.abs(turn) < 0.02 ? 0 : -Math.sign(turn) }, configFor());
    hit ||= race.events.some((event) => event.type === 'car');
    for (const rival of race.rivals) {
      const contact = findCarContact(race.player, rival);
      assert.ok(!contact || contact.depth < 0.5, `overlap ${contact?.depth}`);
    }
  }
  assert.ok(hit, 'a chasing player reaches a slower rival');
});

test('every car can finish, results do not depend on frame rate, bought cars beat the starter', () => {
  let starterTime = 0;
  for (const vehicle of VEHICLE_CATALOG) {
    const config = configFor(vehicle);
    const results = [30, 60, 144].map((fps) => {
      const race = createRaceSimulation(track);
      const driver = createDriver(config);
      for (let i = 0; i < fps * 150 && !race.finished; i++) race.update(1 / fps, driver(race), config);
      assert.ok(race.finished, `${vehicle.id} did not finish at ${fps} fps`);
      return race;
    });
    const times = results.map((race) => race.elapsed);
    starterTime ||= times[1];
    if (vehicle.price > 0) assert.ok(times[1] < starterTime, `${vehicle.id} is slower than the free car`);
    console.log(vehicle.id, times.map((t) => t.toFixed(1)).join(' / '), 'places', results.map((r) => r.position).join(),
      'rival gaps m', results[1].rivals.map((r) => Math.round(r.progress - results[1].progress)).join());
    assert.ok(Math.max(...times) - Math.min(...times) < 4, `times ${times}`);
  }
});
