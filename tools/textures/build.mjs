// Downloads the CC0 photo textures from Poly Haven and packs them for the game (needs ffmpeg).
// Usage: node tools/textures/build.mjs [folder-for-downloads]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const raw = process.argv[2] ?? fs.mkdtempSync(path.join(os.tmpdir(), 'textures-'));
const out = new URL('../../public/textures/', import.meta.url);
const target = (name) => path.join(import.meta.dirname, '../../public/textures', name + '.webp');
fs.mkdirSync(out, { recursive: true });

// name in the game: [Poly Haven asset, size, maps, colour correction]
const SURFACES = {
  asphalt: ['asphalt_02', 1024, ['Diffuse', 'nor_gl', 'Rough']],
  concrete: ['concrete_wall_006', 512, ['Diffuse', 'nor_gl'], 'hue=s=0.3,eq=gamma=1.75'],
  pavers: ['concrete_pavers', 512, ['Diffuse', 'nor_gl'], 'hue=s=0.4,eq=gamma=1.5'],
  dirt: ['dirt_floor', 512, ['Diffuse', 'nor_gl'], 'hue=s=0.62,eq=gamma=1.15'],
  plaster: ['plastered_wall_03', 512, ['Diffuse']],
  bark: ['bark_willow', 256, ['Diffuse']]
};
const SKY = 'qwantani_sunset_puresky';
// Where the sun sits in the finished panorama, as a share of its width: west-south-west in the game.
const SUN_AT = 150 / 360 + 0.5;

const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28 });

async function download(url, file) {
  if (!fs.existsSync(file)) {
    const response = await fetch(url, { headers: { 'User-Agent': 'texture-build/1.0' } });
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  return file;
}
const listing = async (asset) => (await fetch(`https://api.polyhaven.com/files/${asset}`, { headers: { 'User-Agent': 'texture-build/1.0' } })).json();

await Promise.all(Object.entries(SURFACES).map(async ([name, [asset, size, maps, correction]]) => {
  const files = await listing(asset);
  for (const map of maps) {
    const source = await download(files[map]['1k'].jpg.url, path.join(raw, `${asset}-${map}.jpg`));
    const suffix = { Diffuse: '', nor_gl: '-normal', Rough: '-rough' }[map];
    ffmpeg('-i', source, '-vf', `scale=${size}:${size}:flags=lanczos${map === 'Diffuse' && correction ? ',' + correction : ''}`, '-c:v', 'libwebp', '-quality', map === 'nor_gl' ? '86' : '78', target(name + suffix));
  }
}));

const sky = await download((await listing(SKY)).tonemapped.url, path.join(raw, SKY + '.jpg'));
const [w, h] = [512, 256];
const pixels = ffmpeg('-i', sky, '-vf', `scale=${w}:${h}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-');
const columns = Array.from({ length: w }, (_, x) => {
  let sum = 0;
  for (let y = Math.round(h * 0.4); y < h / 2; y++) sum += Math.max(0, pixels[y * w + x] - 200);
  return sum;
});
const angle = Math.atan2(...['sin', 'cos'].map((f) => columns.reduce((sum, v, x) => sum + v * Math[f]((x / w) * 2 * Math.PI), 0)));
const sun = ((angle / (2 * Math.PI)) + 1) % 1;
const shift = ((sun - SUN_AT) % 1 + 1) % 1;
console.log('sun at', sun.toFixed(3), 'turned by', shift.toFixed(3));
// Only the upper half is kept; the game paints the haze below the horizon.
ffmpeg('-i', sky, '-filter_complex',
  `[0]scale=4096:2048,crop=4096:1024:0:0,split[a][b];[a]crop=${Math.round(4096 * (1 - shift))}:1024:${Math.round(4096 * shift)}:0[r];[b]crop=${Math.round(4096 * shift)}:1024:0:0[l];[r][l]hstack`,
  '-c:v', 'libwebp', '-quality', '82', target('sky'));
