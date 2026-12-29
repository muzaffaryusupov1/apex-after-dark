// Procedural canvas textures, so the city needs no downloads.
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

export function createAsphaltTexture(THREE) {
  return canvasTexture(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4a4e54';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const shade = 50 + Math.random() * 60;
      ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 6},.35)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  }, { repeat: true });
}

export function createSkyTexture(THREE) {
  const texture = canvasTexture(THREE, 2048, 1024, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h / 2);
    sky.addColorStop(0, '#0b1530');
    sky.addColorStop(0.55, '#26345f');
    sky.addColorStop(0.8, '#77506f');
    sky.addColorStop(0.93, '#d27a55');
    sky.addColorStop(1, '#f0a868');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = '#2b2c3c';
    ctx.fillRect(0, h / 2, w, h / 2);
    for (let i = 0; i < 350; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.6})`;
      ctx.fillRect(Math.random() * w, Math.random() * h * 0.28, 1.4, 1.4);
    }
    // Chimgan mountains on the horizon; whole periods keep the panorama seamless.
    for (const [color, height, base] of [['#4b4566', 34, 12], ['#35344f', 20, 4]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, h / 2 + 2);
      for (let x = 0; x <= w; x += 4) {
        const a = (x / w) * Math.PI * 2;
        const ridge = Math.abs(Math.sin(a * 5 + height)) * 0.5 + Math.abs(Math.sin(a * 13)) * 0.3 + Math.abs(Math.sin(a * 31)) * 0.2;
        ctx.lineTo(x, h / 2 - base - ridge * height);
      }
      ctx.lineTo(w, h / 2 + 2);
      ctx.fill();
    }
  });
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

function star(ctx, x, y, radius) {
  // Eight-pointed star (girih), the ornament seen on Tashkent panel houses.
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? radius * 0.62 : radius;
    ctx.lineTo(x + Math.cos((i * Math.PI) / 8) * r, y + Math.sin((i * Math.PI) / 8) * r);
  }
  ctx.closePath();
}

// Returns matching colour and glow maps for one facade style.
export function createFacade(THREE, { columns, floors, wall, trim, ornament, litRatio = 0.45 }) {
  const cellWidth = 44;
  const cellHeight = 44;
  const width = columns * cellWidth;
  const height = floors * cellHeight;
  const middle = Math.floor(columns / 2);
  const lit = Array.from({ length: columns * floors }, () => Math.random() < litRatio);
  const tones = ['#ffd58a', '#ffe7bd', '#ffc56b', '#cfe6ff'];
  const eachWindow = (paint) => {
    for (let row = 0; row < floors; row++) {
      for (let column = 0; column < columns; column++) {
        if (!ornament || column !== middle) paint(column * cellWidth, row * cellHeight, lit[row * columns + column], tones[(row * 7 + column * 3) % 4]);
      }
    }
  };
  const map = canvasTexture(THREE, width, height, (ctx) => {
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = trim;
    for (let row = 0; row <= floors; row++) ctx.fillRect(0, row * cellHeight - 2, width, 4);
    if (ornament) {
      ctx.fillStyle = '#e8dfc8';
      ctx.fillRect(middle * cellWidth, 0, cellWidth, height);
      for (let row = 0; row < floors; row++) {
        ctx.fillStyle = row % 2 ? '#1f86a8' : '#2f5fa8';
        star(ctx, (middle + 0.5) * cellWidth, (row + 0.5) * cellHeight, 19);
        ctx.fill();
        ctx.fillStyle = '#f0c667';
        star(ctx, (middle + 0.5) * cellWidth, (row + 0.5) * cellHeight, 8);
        ctx.fill();
      }
    }
    eachWindow((x, y, on, tone) => {
      ctx.fillStyle = '#d9d6cc';
      ctx.fillRect(x + 9, y + 9, 26, 26);
      ctx.fillStyle = on ? tone : '#26313f';
      ctx.fillRect(x + 11, y + 11, 22, 22);
      ctx.fillStyle = '#d9d6cc';
      ctx.fillRect(x + 21, y + 11, 2, 22);
    });
  });
  const glow = canvasTexture(THREE, width, height, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    eachWindow((x, y, on, tone) => {
      if (!on) return;
      ctx.fillStyle = tone;
      ctx.fillRect(x + 11, y + 11, 10, 22);
      ctx.fillRect(x + 23, y + 11, 10, 22);
    });
  });
  return { map, glow };
}

export function createSignTexture(THREE, text, background = '#0d5c75', foreground = '#fff4d6') {
  return canvasTexture(THREE, 512, 96, (ctx, w, h) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f0c667';
    ctx.lineWidth = 5;
    ctx.strokeRect(5, 5, w - 10, h - 10);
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

export function createLatticeTexture(THREE) {
  return canvasTexture(THREE, 256, 256, (ctx) => {
    ctx.fillStyle = '#273549';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = ['#ffd58a', '#ffe7bd'][i % 2];
      ctx.fillRect(Math.floor(Math.random() * 8) * 32 + 6, Math.floor(Math.random() * 8) * 32 + 6, 20, 20);
    }
    ctx.strokeStyle = '#d8d3c4';
    ctx.lineWidth = 5;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        star(ctx, x * 32 + 16, y * 32 + 16, 17);
        ctx.stroke();
      }
    }
  }, { repeat: true });
}
