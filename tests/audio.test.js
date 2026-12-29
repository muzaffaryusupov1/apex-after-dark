import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLE_CATALOG } from '../src/vehicle/VehicleCatalog.js';
import { ENGINE_PROFILES } from '../src/audio/EngineProfiles.js';
import { createGearbox } from '../src/audio/Gearbox.js';
import { renderEngineLoop } from '../src/audio/EngineSound.js';

const RATE = 44100;
const energyAt = (samples, frequency) => {
  let re = 0;
  let im = 0;
  samples.forEach((value, i) => {
    re += value * Math.cos((2 * Math.PI * frequency * i) / RATE);
    im += value * Math.sin((2 * Math.PI * frequency * i) / RATE);
  });
  return Math.hypot(re, im) / samples.length;
};

for (const { id, handling } of VEHICLE_CATALOG) {
  const profile = ENGINE_PROFILES[id];

  test(`${id}: loop has the pitch of its engine and no click at the seam`, () => {
    for (const rpm of [1500, 3000, 6000]) {
      const loop = renderEngineLoop(profile, rpm, RATE);
      const firing = (rpm / 120) * profile.cylinders;
      assert.ok(loop.every(Number.isFinite));
      const steps = loop.map((value, i) => Math.abs(value - loop[(i + 1) % loop.length]));
      assert.ok(steps.at(-1) <= Math.max(...steps.slice(0, -1)), 'seam');
      const tones = [1, 2, 3].map((k) => energyAt(loop, firing * k));
      assert.ok(Math.max(...tones) > 5 * energyAt(loop, firing * 1.37), `rpm ${rpm}: ${tones}`);
    }
  });

  test(`${id}: gearbox uses every gear, stays in range and does not hunt`, () => {
    const gearbox = createGearbox(profile);
    const shifts = [];
    const top = handling.maxBoostSpeed;
    let gear = 0;
    for (let t = 0; t < 30; t += 1 / 60) {
      const state = gearbox.update({ speed: top * (1 - Math.exp(-t / 6)), throttle: true, dt: 1 / 60 });
      assert.ok(state.rpm >= profile.idle - 1 && state.rpm <= profile.redline + 1);
      if (state.shifted) shifts.push(state.shifted);
      gear = state.gear;
    }
    assert.equal(gear, profile.gears.length - 1);
    assert.ok(shifts.every((shift) => shift === 1), `shifts ${shifts}`);
    for (let t = 0; t < 3; t += 1 / 60) gear = gearbox.update({ speed: 0, throttle: false, dt: 1 / 60 }).gear;
    assert.equal(gear, 0);
  });
}
