import test from 'node:test';
import assert from 'node:assert/strict';
import { track, configFor, idle, createDriver, fullTuning } from './helpers.js';
import { VEHICLE_CATALOG } from '../src/vehicle/VehicleCatalog.js';
import { PAINT_COLORS, applyTuning } from '../src/vehicle/Tuning.js';
import { createLaunchTimer } from '../src/race/LaunchStart.js';
import { createRaceSimulation, draftStrength } from '../src/race/RaceSimulation.js';
import { createVehicleState, updateVehiclePhysics } from '../src/vehicle/VehicleController.js';
import { createEconomyManager } from '../src/progression/EconomyManager.js';

function fakeStorage(save) {
  const data = new Map(save ? [['apexSaveV1', JSON.stringify(save)]] : []);
  globalThis.localStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

test('each upgrade makes the lap faster and rivals do not cancel it', () => {
  const run = (levels) => {
    const config = applyTuning(configFor(), levels);
    const race = createRaceSimulation(track);
    const driver = createDriver(config);
    for (let i = 0; i < 60 * 120 && !race.finished; i++) race.update(1 / 60, driver(race), config);
    assert.ok(race.finished);
    const lead = race.progress - Math.max(...race.rivals.map((rival) => rival.progress));
    console.log(JSON.stringify(levels), race.elapsed.toFixed(1), 'place', race.position, 'lead m', Math.round(lead));
    return { time: race.elapsed, lead };
  };
  const stock = run({});
  const full = run(fullTuning);
  for (const id of ['engine', 'tires']) assert.ok(run({ [id]: 3 }).time < stock.time, id);
  assert.ok(full.time < stock.time - 2 && full.lead > stock.lead);
});

test('brake and nitro upgrades work', () => {
  const stock = configFor();
  const tuned = applyTuning(stock, fullTuning);
  assert.ok(tuned.braking > stock.braking * 1.2 && tuned.boostDrain < stock.boostDrain * 0.7);
  assert.deepEqual(applyTuning(stock, {}), stock);
});

test('economy: upgrades cost money, stop at the maximum and survive a reload', () => {
  fakeStorage({ credits: 2100, ownedVehicleIds: ['damaska', 'neksa'], selectedVehicleId: 'neksa', racesCompleted: 2 });
  const economy = createEconomyManager(VEHICLE_CATALOG);
  for (let i = 0; i < 3; i++) assert.ok(economy.buyUpgrade('neksa', 'engine').success);
  assert.equal(economy.getState().credits, 200);
  assert.equal(economy.buyUpgrade('neksa', 'engine').reason, 'max-level');
  assert.deepEqual(economy.buyUpgrade('neksa', 'tires'), { success: false, reason: 'insufficient-funds', missing: 100 });
  assert.equal(economy.buyUpgrade('boron', 'engine').success, false, 'not owned');
  assert.ok(economy.buyPaint('neksa', PAINT_COLORS[1]).success);
  assert.equal(economy.buyPaint('neksa', PAINT_COLORS[1]).success, false);
  const reloaded = createEconomyManager(VEHICLE_CATALOG);
  assert.equal(reloaded.getState().credits, 50);
  assert.equal(reloaded.getTuning('neksa').levels.engine, 3);
  assert.equal(reloaded.getTuning('neksa').paint, PAINT_COLORS[1]);
});

test('economy: broken tuning data is repaired and a newly bought car can be tuned', () => {
  fakeStorage({ credits: 9000, ownedVehicleIds: ['damaska', 'neksa'], selectedVehicleId: 'neksa', tuning: { 'neksa': { levels: { engine: 99, tires: 'x' }, paint: 5 } } });
  const economy = createEconomyManager(VEHICLE_CATALOG);
  assert.deepEqual(economy.getTuning('neksa'), { levels: { engine: 3, tires: 0, brakes: 0, nitro: 0 }, paint: null });
  economy.purchase('laseta');
  assert.ok(economy.buyUpgrade('laseta', 'tires').success);
});

test('economy: removed cars are refunded once with their upgrades', () => {
  fakeStorage({ credits: 100, ownedVehicleIds: ['neksa', 'bmw-m5'], selectedVehicleId: 'bmw-m5', tuning: { 'bmw-m5': { levels: { engine: 2 }, paint: PAINT_COLORS[0] } } });
  const economy = createEconomyManager(VEHICLE_CATALOG);
  assert.equal(economy.refund, 4800 + 300 + 600 + 150);
  assert.equal(economy.getState().credits, 100 + economy.refund);
  assert.equal(economy.getState().selectedVehicleId, 'neksa');
  const reloaded = createEconomyManager(VEHICLE_CATALOG);
  assert.equal(reloaded.refund, 0);
  assert.equal(reloaded.getState().credits, 100 + economy.refund);
});

test('slipstream needs a car close ahead in the same line', () => {
  const player = { speedKmh: 180, progress: 100, lateral: 0 };
  assert.equal(draftStrength(player, [{ progress: 112, lateral: 0.3 }]), 1);
  assert.equal(draftStrength(player, [{ progress: 112, lateral: 4 }]), 0);
  assert.equal(draftStrength(player, [{ progress: 150, lateral: 0 }]), 0);
  assert.equal(draftStrength(player, [{ progress: 90, lateral: 0 }]), 0);
  assert.equal(draftStrength({ ...player, speedKmh: 40 }, [{ progress: 112, lateral: 0 }]), 0);
});

test('slipstream raises top speed', () => {
  const run = (slipstream) => {
    const state = createVehicleState();
    for (let i = 0; i < 120 * 25; i++) {
      state.slipstream = slipstream;
      updateVehiclePhysics(state, { ...idle, throttle: true }, configFor(), 1 / 120);
    }
    return state.speed;
  };
  assert.ok(run(1) > run(0) + 15);
});

test('launch timing: exact press wins, holding early or pressing late does not', () => {
  const strengthFor = (pressAt) => {
    const timer = createLaunchTimer();
    let result = null;
    for (let now = 0; now < 5000; now += 16) result ||= timer.update(now, 3000, now >= pressAt);
    return result?.strength ?? 0;
  };
  assert.equal(strengthFor(3000), 1);
  assert.equal(strengthFor(2900), 1);
  assert.equal(strengthFor(3250), 0.5);
  assert.equal(strengthFor(500), 0);
  assert.equal(strengthFor(3600), 0);

  const distance = (strength) => {
    const race = createRaceSimulation(track);
    race.launch(strength, configFor());
    for (let i = 0; i < 180; i++) race.update(1 / 60, { ...idle, throttle: true }, configFor());
    return race.progress;
  };
  assert.ok(distance(1) > distance(0) + 5);
});
