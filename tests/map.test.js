import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { track } from './helpers.js';
import { createCityMap } from '../src/world/CityMap.js';

const data = JSON.parse(fs.readFileSync(new URL('../src/world/tracks/urgench-map.json', import.meta.url), 'utf8'));
const map = createCityMap(data, track);

test('buildings and the canal stay clear of the road and its walls', () => {
  for (let s = 0; s < track.length; s += 3) {
    const { x, z } = track.pointAt(s);
    assert.ok(map.buildingDistance(x, z) > track.wallOffset + 1, `building at ${s.toFixed(0)} m`);
    assert.ok(map.canalDistance(x, z) > track.wallOffset + 0.5, `canal at ${s.toFixed(0)} m: ${map.canalDistance(x, z).toFixed(1)}`);
  }
});

test('landmarks replace buildings that are in the map', () => {
  for (const { type, buildings } of track.landmarks) {
    for (const id of buildings) assert.ok(map.buildings.some((building) => building.id === id), `${type} ${id}`);
  }
});

test('a point inside an outline counts as inside', () => {
  const mall = track.landmarks.find(({ type }) => type === 'mall');
  assert.ok(map.buildingDistance(...mall.position) < -20);
});
