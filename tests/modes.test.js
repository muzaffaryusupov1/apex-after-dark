import test from 'node:test';
import assert from 'node:assert/strict';
import { track, configFor, idle, createDriver } from './helpers.js';
import { VEHICLE_CATALOG, getVehicleById } from '../src/vehicle/VehicleCatalog.js';
import { RACE_MODES, TIME_MEDALS, getRaceMode, resultRank } from '../src/race/RaceModes.js';
import { createRaceSimulation } from '../src/race/RaceSimulation.js';
import { createDriftScore } from '../src/race/DriftScore.js';
import { createGhost, createGhostRecorder } from '../src/race/Ghost.js';

function run(modeId, vehicleId, wrap = (controls) => controls, seconds = 260) {
  const config = configFor(getVehicleById(vehicleId));
  const race = createRaceSimulation(track, getRaceMode(modeId));
  const driver = createDriver(config);
  const events = [];
  for (let i = 0; i < 60 * seconds && !race.finished; i++) {
    race.update(1 / 60, wrap(driver(race), race), config);
    events.push(...race.events.splice(0));
  }
  return { race, events };
}

test('three laps are three times the distance and can be won', () => {
  const { race } = run('circuit', 'neksa');
  console.log('circuit neksa', race.elapsed.toFixed(1), 'place', race.position, 'gaps', race.rivals.map((r) => Math.round(r.progress - race.progress)).join());
  assert.ok(race.finished && Math.abs(race.totalDistance - track.length * 3) < 1e-6);
});

test('knockout: the last car goes every 20 seconds until one is left', () => {
  for (const { id } of VEHICLE_CATALOG) {
    const { race, events } = run('knockout', id);
    const out = events.filter((event) => event.type === 'knockout').length;
    console.log('knockout', id, race.elapsed.toFixed(1), 'place', race.position, 'out', out);
    assert.ok(race.finished);
    assert.equal(race.position, 4 - out);
  }
});

test('knockout: a parked player is the first to go, and a restart brings everyone back', () => {
  const { race } = run('knockout', 'neksa', () => idle);
  assert.ok(race.finished && Math.abs(race.elapsed - 20) < 0.1);
  assert.equal(race.position, 4);
  assert.equal(resultRank(race.mode, race, 'neksa'), 3);
  const won = run('knockout', 'boron').race;
  assert.equal(won.rivals.length, 0);
  won.reset();
  assert.equal(won.rivals.length, 3);
  assert.ok(won.rivals.every((rival) => rival.speed === 0 && rival.progress < 0));
});

test('supercar race: rivals keep up with the BO‘RON', () => {
  const { race } = run('supercar', 'boron');
  const gaps = race.rivals.map((rival) => Math.round(rival.progress - race.progress));
  console.log('supercar', race.elapsed.toFixed(1), 'place', race.position, 'gaps', gaps.join());
  assert.ok(race.finished && Math.max(...gaps) > -150, `gaps ${gaps}`);
});

test('time trial: medals are within reach of a clean lap in every car', () => {
  for (const { id } of VEHICLE_CATALOG) {
    const { race } = run('timetrial', id);
    console.log('timetrial', id, race.elapsed.toFixed(1), TIME_MEDALS[id].join());
    assert.equal(race.rivals.length, 0);
    assert.ok(resultRank(race.mode, race, id) <= 1);
  }
});

test('ghost repeats the recorded lap and measures the gap', () => {
  const recorder = createGhostRecorder();
  const states = [];
  const { race } = run('timetrial', 'neksa', (controls, live) => {
    recorder.record(live);
    states.push({ t: live.elapsed, x: live.player.x, z: live.player.z, progress: live.progress });
    return controls;
  });
  recorder.record(race, true);
  const data = recorder.save();
  assert.ok(JSON.stringify(data).length < 40000, 'small enough to store');
  const ghost = createGhost(JSON.parse(JSON.stringify(data)));
  for (const { t, x, z, progress } of states) {
    const at = ghost.at(t);
    assert.ok(Math.hypot(at.x - x, at.z - z) < 0.35);
    if (t > 2) assert.ok(Math.abs(ghost.delta(t + 1, progress) - 1) < 0.06);
  }
  assert.equal(createGhost(null), null);
  assert.equal(createGhost([1, 2, 3]), null);
});

test('drift score: chains multiply, walls burn them, standing circles earn nothing', () => {
  const slide = { drifting: true, slipAngle: 0.5, metres: 0.25, wallImpact: 0 };
  const rest = { drifting: false, slipAngle: 0, metres: 0.25, wallImpact: 0 };
  const play = (drift, input, seconds) => {
    const events = [];
    for (let t = 0; t < seconds; t += 1 / 120) events.push(drift.update(input, 1 / 120));
    return events.filter(Boolean);
  };
  const short = createDriftScore();
  play(short, slide, 1);
  assert.equal(play(short, rest, 1.5)[0].type, 'drift-banked');
  const long = createDriftScore();
  play(long, slide, 3);
  play(long, rest, 1.5);
  assert.ok(long.score > short.score * 6, `${long.score} / ${short.score}`);
  const crashed = createDriftScore();
  play(crashed, slide, 3);
  assert.equal(crashed.update({ ...slide, wallImpact: 8 }, 1 / 120).type, 'drift-lost');
  play(crashed, rest, 1.5);
  assert.equal(crashed.score, 0);
  const circling = createDriftScore();
  play(circling, { ...slide, metres: 0 }, 5);
  assert.equal(circling.finish(), 0);
});

test('drift mode: pulling the handbrake into corners scores in every car', () => {
  for (const { id } of VEHICLE_CATALOG) {
    let pull = 0;
    const { race, events } = run('drift', id, (controls, live) => {
      const curve = Math.abs(track.sampleAt(live.progress + 12).curvature);
      if (pull <= 0 && curve > 0.008 && live.player.speed > 75 && controls.steerInput) pull = 40;
      pull--;
      return pull > 12 ? { ...controls, handbrake: true, throttle: true, brake: false } : controls;
    });
    const count = (type) => events.filter((event) => event.type === type).length;
    console.log('drift', id, race.drift.score, 'best', race.drift.best, 'banked', count('drift-banked'), 'lost', count('drift-lost'), 'time', race.elapsed.toFixed(0));
    assert.ok(race.finished && race.drift.score > 0);
  }
});

test('every mode has a reward for each result and existing rivals', () => {
  for (const mode of RACE_MODES) {
    assert.equal(mode.rewards.length, 4);
    assert.ok(mode.rewards.every((reward, i) => i === 0 || reward < mode.rewards[i - 1]));
    assert.ok(mode.rivals.every(({ vehicleId }) => VEHICLE_CATALOG.some(({ id }) => id === vehicleId)));
  }
});
