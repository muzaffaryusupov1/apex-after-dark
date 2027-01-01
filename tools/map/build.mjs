// Turns OpenStreetMap data (© OpenStreetMap contributors, ODbL) into the compact map the game draws.
// Usage: node tools/map/build.mjs [saved-overpass.json]
// Coordinates: metres from the origin, x points east, z points south.
import fs from 'node:fs';
import { createTrack } from '../../src/world/Track.js';
import { URGENCH_TRACK } from '../../src/world/tracks/urgench.js';

const ORIGIN = { lat: 41.5536, lon: 60.6221 };
const BOX = '41.5475,60.612,41.5615,60.633';
const REACH = 330;
const ROAD_WIDTH = { secondary: 11, secondary_link: 8, tertiary: 11, residential: 7, living_street: 7, unclassified: 7, service: 4.5 };

async function download() {
  const query = `[out:json][timeout:50];(way["highway"](${BOX});nwr["building"](${BOX}););out geom;`;
  const response = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: query }) });
  if (!response.ok) throw new Error(`Overpass: ${response.status}`);
  return response.json();
}

const { elements } = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : await download();
const track = createTrack(URGENCH_TRACK);
const round = (value) => Math.round(value * 10) / 10;
const toMetres = ({ lat, lon }) => [round((lon - ORIGIN.lon) * 83250), round((ORIGIN.lat - lat) * 111200)];
const reach = (points) => Math.min(...points.map(([x, z]) => track.clearance(x, z)));

const roads = [];
const buildings = [];
for (const { id, tags = {}, geometry, members } of elements) {
  if (geometry && ROAD_WIDTH[tags.highway]) {
    const points = geometry.map(toMetres);
    if (reach(points) < REACH) roads.push({ width: ROAD_WIDTH[tags.highway], points: points.flat() });
  }
  if (!tags.building) continue;
  const outlines = geometry ? [geometry] : (members ?? []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry);
  for (const outline of outlines) {
    const points = outline.map(toMetres);
    points.pop(); // OSM repeats the first corner.
    const near = reach(points);
    if (points.length < 3 || near > REACH) continue;
    if (near < track.wallOffset + 1.5) {
      console.log('left out, too close to the road:', id, tags.name ?? '', near.toFixed(1));
      continue;
    }
    buildings.push({ id, levels: Number(tags['building:levels']) || 0, points: points.flat() });
  }
}
const lines = (items) => items.map((item) => JSON.stringify(item)).join(',\n');
fs.writeFileSync(new URL('../../src/world/tracks/urgench-map.json', import.meta.url),
  `{"roads":[\n${lines(roads)}\n],\n"buildings":[\n${lines(buildings)}\n]}\n`);
console.log(`${roads.length} roads, ${buildings.length} buildings, lap ${Math.round(track.length)} m`);
