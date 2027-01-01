import { getSurfaceImage } from './SurfaceLibrary.js';

// Textures painted on canvases, some of them on top of a photo surface.
function canvasTexture(THREE, width, height, draw, { color = true, repeat = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function star(ctx, x, y, radius) {
  // Eight-pointed star (girih), the ornament seen on Uzbek panel houses.
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? radius * 0.62 : radius;
    ctx.lineTo(x + Math.cos((i * Math.PI) / 8) * r, y + Math.sin((i * Math.PI) / 8) * r);
  }
  ctx.closePath();
}

// Evening sky: a photo panorama with a warmer horizon, and haze below it.
export function createSkyTexture(THREE, haze) {
  const texture = canvasTexture(THREE, 4096, 2048, (ctx, w, h) => {
    const image = getSurfaceImage('sky');
    if (image) ctx.drawImage(image, 0, 0, w, h / 2);
    else {
      ctx.fillStyle = '#7f9cc4';
      ctx.fillRect(0, 0, w, h / 2);
    }
    const sunX = w * (150 / 360 + 0.5);
    const warm = ctx.createLinearGradient(0, h * 0.2, 0, h / 2);
    warm.addColorStop(0, 'rgba(255,150,90,0)');
    warm.addColorStop(0.6, 'rgba(255,168,118,.1)');
    warm.addColorStop(1, 'rgba(255,172,116,.55)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, w, h / 2);
    // Glow around the sun; drawn three times so it wraps around the seam.
    for (const x of [sunX - w, sunX, sunX + w]) {
      for (const [radius, tint] of [[1000, 'rgba(255,184,112,.42)'], [340, 'rgba(255,206,136,.6)'], [85, 'rgba(255,244,214,1)']]) {
        const y = h * 0.466;
        const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
        glow.addColorStop(0, tint);
        glow.addColorStop(1, tint.replace(/[\d.]+\)$/, '0)'));
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h / 2);
      }
    }
    const fade = ctx.createLinearGradient(0, h * 0.475, 0, h * 0.5);
    fade.addColorStop(0, haze + '00');
    fade.addColorStop(1, haze + 'cc');
    ctx.fillStyle = fade;
    ctx.fillRect(0, h * 0.475, w, h * 0.025);
    ctx.fillStyle = haze;
    ctx.fillRect(0, h / 2, w, h / 2);
  });
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

// Turns a painted height map into a normal map.
function toNormalTexture(THREE, canvas, strength) {
  const { width: w, height: h } = canvas;
  const source = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const height = (x, y) => source[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  return canvasTexture(THREE, w, h, (ctx) => {
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (height(x - 1, y) - height(x + 1, y)) * strength;
        const ny = (height(x, y + 1) - height(x, y - 1)) * strength;
        const length = Math.hypot(nx, ny, 1);
        const i = (y * w + x) * 4;
        image.data[i] = (nx / length) * 127 + 128;
        image.data[i + 1] = (ny / length) * 127 + 128;
        image.data[i + 2] = (1 / length) * 127 + 128;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }, { color: false, repeat: true });
}

// Paints the same tile four times: colour, light from inside, height, and roughness with metalness.
// paint(ctx, pick) draws in units of 100 per cell; pick(colour, glow, height, surface) returns one of them.
function createTileSet(THREE, columns, rows, cell, paint, strength) {
  const layers = ['map', 'emissiveMap', 'height', 'surface'];
  const result = {};
  layers.forEach((layer, index) => {
    const canvas = document.createElement('canvas');
    canvas.width = columns * cell;
    canvas.height = rows * cell;
    const ctx = canvas.getContext('2d', { willReadFrequently: layer === 'height' });
    ctx.scale(cell / 100, cell / 100);
    paint(ctx, (...values) => values[index], layer);
    if (layer === 'height') {
      result.normalMap = toNormalTexture(THREE, canvas, strength);
      return;
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 16;
    if (layer === 'surface') result.roughnessMap = result.metalnessMap = texture;
    else {
      texture.colorSpace = THREE.SRGBColorSpace;
      result[layer] = texture;
    }
  });
  return result;
}

const ROUGH = 'rgb(255,235,0)';
const SMOOTH = 'rgb(255,28,190)';
const PAINTED = 'rgb(255,120,20)';
export const BALCONIES = [1, 2, 6];

// Same numbers for every layer of a tile.
const noise = (a, b) => {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

function paintWall(ctx, pick, layer, columns, rows, wall) {
  ctx.fillStyle = pick(wall, '#000', '#b0b0b0', ROUGH);
  ctx.fillRect(0, 0, columns * 100, rows * 100);
  const plaster = getSurfaceImage('plaster');
  if (layer === 'map' && plaster) {
    ctx.globalCompositeOperation = 'overlay';
    for (let y = 0; y < rows; y += 2) for (let x = 0; x < columns; x += 2) ctx.drawImage(plaster, x * 100, y * 100, 200, 200);
    ctx.globalCompositeOperation = 'source-over';
  }
}

function paintGlass(ctx, pick, layer, x, y, w, h, seed, lit) {
  ctx.fillStyle = pick('#2c3947', lit ? '#c98a3e' : '#000', '#303030', SMOOTH);
  ctx.fillRect(x, y, w, h);
  if (layer !== 'map' && !(layer === 'emissiveMap' && lit)) return;
  // Curtains hang at the sides; the upper part mirrors the sky.
  if (noise(seed, 3) < 0.65) {
    ctx.fillStyle = pick(lit ? '#e8c48c' : ['#8d8579', '#7d8a8c', '#9a8a70'][Math.floor(noise(seed, 4) * 3)], '#8a5a26');
    const open = 0.18 + noise(seed, 5) * 0.3;
    ctx.fillRect(x, y, w * open, h);
    ctx.fillRect(x + w * (1 - open * 0.8), y, w * open * 0.8, h);
  }
  if (layer !== 'map') return;
  const shine = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  shine.addColorStop(0, 'rgba(214,226,238,.42)');
  shine.addColorStop(0.55, 'rgba(160,180,200,.1)');
  shine.addColorStop(1, 'rgba(0,0,0,.25)');
  ctx.fillStyle = shine;
  ctx.fillRect(x, y, w, h);
}

// One repeating piece of a facade as a set of maps.
export function createFacade(THREE, { columns, floors, wall, trim, ornament = false, balconies = false, litRatio = 0.2, cell = 128 }) {
  const middle = Math.floor(columns / 2);
  return createTileSet(THREE, columns, floors, cell, (ctx, pick, layer) => {
    paintWall(ctx, pick, layer, columns, floors, wall);
    // Panel joints, darker where the filling has weathered.
    for (let row = 0; row <= floors; row++) {
      ctx.fillStyle = pick(trim, '#000', '#6a6a6a', ROUGH);
      ctx.fillRect(0, row * 100 - 1.5, columns * 100, 3);
    }
    for (let column = 0; column <= columns; column += 2) ctx.fillRect(column * 100 - 1, 0, 2, floors * 100);

    for (let row = 0; row < floors; row++) {
      for (let column = 0; column < columns; column++) {
        const x = column * 100;
        const y = row * 100;
        const seed = row * 31 + column * 7 + 1;
        if (ornament && column === middle) {
          ctx.fillStyle = pick('#c9bea4', '#000', '#a0a0a0', PAINTED);
          ctx.fillRect(x + 12, y + 4, 76, 92);
          ctx.fillStyle = pick(row % 2 ? '#2f7f97' : '#36598c', '#000', '#d8d8d8', PAINTED);
          star(ctx, x + 50, y + 50, 36);
          ctx.fill();
          ctx.fillStyle = pick('#c39a4c', '#000', '#f0f0f0', PAINTED);
          star(ctx, x + 50, y + 50, 14);
          ctx.fill();
          continue;
        }
        ctx.save();
        ctx.translate(x, y);
        const wide = noise(seed, 1) < 0.35 ? 8 : 0;
        const [left, top, width, height] = [24 - wide, 20, 52 + wide * 2, 50];
        const lit = noise(seed, 2) < litRatio;
        // Reveal, frame, glass and the dirt that runs down from the sill.
        ctx.fillStyle = pick('#6e6353', '#000', '#585858', ROUGH);
        ctx.fillRect(left - 3, top - 3, width + 6, height + 6);
        const frame = noise(seed, 6) < 0.7 ? '#e4e3dd' : '#7a5a3c';
        ctx.fillStyle = pick(frame, '#000', '#8a8a8a', PAINTED);
        ctx.fillRect(left, top, width, height);
        const parts = wide ? 3 : 2;
        for (let i = 0; i < parts; i++) paintGlass(ctx, pick, layer, left + 3 + (i * (width - 3)) / parts, top + 3, (width - 3) / parts - 3, height - 6, seed + i * 0.1, lit);
        ctx.fillStyle = pick('#bdb7a9', '#000', '#e6e6e6', ROUGH);
        ctx.fillRect(left - 5, top + height + 2, width + 10, 4);
        if (layer === 'map') {
          const streak = ctx.createLinearGradient(0, top + height, 0, 100);
          streak.addColorStop(0, 'rgba(60,46,32,.34)');
          streak.addColorStop(1, 'rgba(60,46,32,0)');
          ctx.fillStyle = streak;
          for (let i = 0; i < 4; i++) ctx.fillRect(left + noise(seed, 10 + i) * width, top + height + 6, 2 + noise(seed, 20 + i) * 5, 24);
        }
        if (balconies && BALCONIES.includes(column)) {
          const tone = ['#93a2a2', '#ad8f6d', '#a4a88e', '#b9b3a2'][Math.floor(noise(seed, 8) * 4)];
          ctx.fillStyle = pick('#54493b', '#000', '#404040', ROUGH);
          ctx.fillRect(3, 92, 94, 7);
          ctx.fillStyle = pick(tone, '#000', '#ececec', PAINTED);
          ctx.fillRect(4, 58, 92, 35);
        }
        ctx.restore();
      }
    }
  }, 2.6);
}

export function createSignTexture(THREE, text, background = '#0d5c75', foreground = '#fff4d6', frame = true) {
  return canvasTexture(THREE, 512, 96, (ctx, w, h) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f0c667';
    ctx.lineWidth = 5;
    if (frame) ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = foreground;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 54px Arial, sans-serif';
    ctx.fillText(text, w / 2, h / 2 + 3, w - 50);
  });
}

export function createChevronTexture(THREE, direction) {
  return canvasTexture(THREE, 128, 128, (ctx) => {
    ctx.fillStyle = '#c4282d';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 26;
    ctx.beginPath();
    const tip = direction < 0 ? 34 : 94;
    const back = direction < 0 ? 86 : 42;
    ctx.moveTo(back, 14);
    ctx.lineTo(tip, 64);
    ctx.lineTo(back, 114);
    ctx.stroke();
  });
}

export function createGlowTexture(THREE) {
  return canvasTexture(THREE, 128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,205,130,.75)');
    gradient.addColorStop(0.5, 'rgba(255,180,95,.25)');
    gradient.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

// Street-level shops, one per bay: aluminium frames, lit goods behind glass, doors and shutters.
export function createShopfrontTextures(THREE, bays, cell = 192) {
  return createTileSet(THREE, bays, 1, cell, (ctx, pick, layer) => {
    paintWall(ctx, pick, layer, bays, 1, '#a59a86');
    for (let i = 0; i < bays; i++) {
      ctx.save();
      ctx.translate(i * 100, 0);
      ctx.fillStyle = pick(['#6e3434', '#2d4a5c', '#3a5b46', '#55585c'][i % 4], '#000', '#e0e0e0', PAINTED);
      ctx.fillRect(2, 3, 96, 17);
      if (i % 5 === 3) {
        // Roller shutter.
        for (let y = 24; y < 94; y += 4) {
          ctx.fillStyle = pick(y % 8 ? '#8e9396' : '#7c8184', '#000', y % 8 ? '#b0b0b0' : '#707070', PAINTED);
          ctx.fillRect(6, y, 88, 4);
        }
        ctx.restore();
        continue;
      }
      ctx.fillStyle = pick('#cfd2d2', '#000', '#c8c8c8', PAINTED);
      ctx.fillRect(4, 23, 92, 72);
      for (const [x, w, door] of [[7, 27, false], [36, 27, false], [66, 27, true]]) {
        ctx.fillStyle = pick('#4c4436', ['#a87436', '#b98a4e', '#8f7a5c', '#a8682c'][i % 4], '#303030', SMOOTH);
        ctx.fillRect(x, 26, w, door ? 67 : 60);
        if (layer === 'height' || layer === 'surface') continue;
        for (let shelf = 0; shelf < 4; shelf++) {
          for (let k = 0; k < 5; k++) {
            if (door || noise(i * 9 + shelf, k + x) < 0.25) continue;
            const tint = ['#8c4a38', '#3f6277', '#a5823f', '#5c7352', '#765c80', '#b8ad98'][Math.floor(noise(k + shelf * 5, i + x) * 6)];
            ctx.fillStyle = pick(tint, '#5a3f1e');
            ctx.fillRect(x + 1.5 + k * 5.1, 41 + shelf * 12, 4, 7);
          }
        }
        if (layer !== 'map') continue;
        const shine = ctx.createLinearGradient(x, 26, x + w, 90);
        shine.addColorStop(0, 'rgba(206,220,234,.4)');
        shine.addColorStop(0.5, 'rgba(180,196,214,.06)');
        shine.addColorStop(1, 'rgba(0,0,0,.3)');
        ctx.fillStyle = shine;
        ctx.fillRect(x, 26, w, door ? 67 : 60);
      }
      ctx.fillStyle = pick('#6b655b', '#000', '#808080', ROUGH);
      ctx.fillRect(0, 95, 100, 5);
      ctx.restore();
    }
  }, 2.2);
}

// Blue curtain wall: panes that differ slightly, as real glass does.
export function createGlassTexture(THREE, columns, rows) {
  return createTileSet(THREE, columns, rows, 48, (ctx, pick) => {
    ctx.fillStyle = pick('#20344e', '#000', '#c0c0c0', PAINTED);
    ctx.fillRect(0, 0, columns * 100, rows * 100);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const tone = noise(column, row);
        const lit = tone > 0.93;
        ctx.fillStyle = pick(`hsl(${210 + tone * 8},${58 - tone * 12}%,${34 + tone * 13}%)`, lit ? '#a87a3c' : '#000', `hsl(0,0%,${28 + tone * 6}%)`, `rgb(255,${16 + tone * 22},215)`);
        ctx.fillRect(column * 100 + 4, row * 100 + 4, 92, 92);
      }
    }
  }, 0.9);
}

// One side of the shopping centre: turquoise and white panels at the ends, blue glass between.
export function createMallTexture(THREE) {
  return createTileSet(THREE, 16, 6, 128, (ctx, pick) => {
    ctx.fillStyle = pick('#173a78', '#000', '#b0b0b0', PAINTED);
    ctx.fillRect(0, 0, 1600, 600);
    for (let y = 0; y < 18; y++) {
      for (let x = 0; x < 33; x++) {
        const tone = noise(x, y);
        ctx.fillStyle = pick(`hsl(${214 + tone * 8},72%,${31 + tone * 10}%)`, tone > 0.95 ? '#6f5630' : '#000', `hsl(0,0%,${28 + tone * 5}%)`, `rgb(255,${18 + tone * 20},200)`);
        ctx.fillRect(250 + x * 33.4 + 1.5, y * 33.4 + 1.5, 30.4, 30.4);
      }
    }
    for (const left of [0, 1350]) {
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 3; x++) {
          ctx.fillStyle = pick(noise(x + left, y) > 0.5 ? '#e3e6e5' : '#d9dedd', '#000', '#d0d0d0', PAINTED);
          ctx.fillRect(left + x * 83.4 + 1, y * 75 + 1, 81.4, 73);
        }
      }
      for (let row = 0; row < 5; row++) {
        ctx.fillStyle = pick(row % 2 ? '#8ccbcd' : '#4fb3b9', '#000', '#909090', 'rgb(255,50,90)');
        ctx.fillRect(left + 55, 28 + row * 108, 140, 86);
      }
    }
    for (let x = 270; x < 1300; x += 72) {
      ctx.fillStyle = pick('#50483a', '#b98444', '#303030', SMOOTH);
      ctx.fillRect(x, 505, 62, 84);
    }
  }, 1);
}

// A clump of leaves with see-through gaps, painted light so every tree can tint it.
export function createLeafTexture(THREE) {
  return canvasTexture(THREE, 512, 512, (ctx) => {
    for (let i = 0; i < 620; i++) {
      const angle = noise(i, 1) * Math.PI * 2;
      const radius = Math.sqrt(noise(i, 2)) * 225;
      ctx.save();
      ctx.translate(256 + Math.cos(angle) * radius, 256 + Math.sin(angle) * radius);
      ctx.rotate(noise(i, 3) * Math.PI);
      const light = 52 + (i / 620) * 34 + noise(i, 4) * 12;
      ctx.fillStyle = `hsl(${52 + noise(i, 5) * 18},26%,${light}%)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13 + noise(i, 6) * 8, 6 + noise(i, 7) * 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
}

// Marks on the asphalt: cracks, patches, tyre marks and a manhole.
export function createRoadMark(THREE, kind) {
  return canvasTexture(THREE, 256, 512, (ctx, w, h) => {
    if (kind === 'crack') {
      ctx.lineCap = 'round';
      for (let line = 0; line < 5; line++) {
        let x = w * (0.2 + noise(line, 1) * 0.6);
        let y = line * 40;
        for (let i = 0; i < 70 && y < h; i++) {
          ctx.strokeStyle = `rgba(14,13,12,${0.35 + noise(i, line) * 0.45})`;
          ctx.lineWidth = 1 + noise(i, line + 5) * 2.4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          x += (noise(i, line + 9) - 0.5) * 34;
          y += noise(i, line + 13) * 17 * (line % 2 ? 0.5 : 1);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
    } else if (kind === 'patch') {
      ctx.fillStyle = 'rgba(20,20,22,.5)';
      ctx.fillRect(22, 40, w - 44, h - 80);
      ctx.strokeStyle = 'rgba(8,8,9,.75)';
      ctx.lineWidth = 7;
      ctx.strokeRect(22, 40, w - 44, h - 80);
    } else if (kind === 'skid') {
      for (const x of [52, 182]) {
        for (let y = 0; y < h; y += 4) {
          const edge = Math.min(1, y / 130, (h - y) / 60);
          ctx.fillStyle = `rgba(9,9,10,${0.62 * edge * (0.7 + noise(y, x) * 0.3)})`;
          ctx.fillRect(x + Math.sin(y * 0.006) * 10, y, 24, 4);
        }
      }
    } else {
      ctx.fillStyle = 'rgba(52,48,44,.95)';
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, 100, 200, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,18,16,.9)';
      ctx.lineWidth = 9;
      for (let k = 0.35; k <= 1; k += 0.3) {
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, 96 * k, 194 * k, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  });
}

export function createBillboardTexture(THREE, text, [from, to]) {
  return canvasTexture(THREE, 768, 320, (ctx, w, h) => {
    const back = ctx.createLinearGradient(0, 0, w, h);
    back.addColorStop(0, from);
    back.addColorStop(1, to);
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff22';
    star(ctx, w - 90, 80, 120);
    ctx.fill();
    star(ctx, 70, h - 30, 90);
    ctx.fill();
    ctx.fillStyle = '#fff4d6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const parts = text.split(/ (?:·|—) /);
    parts.forEach((part, i) => {
      ctx.font = `900 ${i ? 56 : 92}px Arial, sans-serif`;
      ctx.fillText(part, w / 2, parts.length > 1 ? (i ? 225 : 120) : h / 2, w - 70);
    });
  });
}
