import { createInstances } from './Instances.js';
import { createSurface } from './SurfaceLibrary.js';

// Rows of points beside a path, at the given distance to its right (negative: left).
function offsetPath(points, distance) {
  return points.map(([x, z], i) => {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
    return [x - ((after[1] - before[1]) / length) * distance, z + ((after[0] - before[0]) / length) * distance];
  });
}

function pushStrip(positions, left, right, leftY, rightY) {
  for (let i = 0; i < left.length - 1; i++) {
    const [a, b, c, d] = [[left[i], leftY], [right[i], rightY], [left[i + 1], leftY], [right[i + 1], rightY]].map(([[x, z], y]) => [x, y, z]);
    positions.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
}

function toGeometry(THREE, positions) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Flat ground with an opening for the canal.
export function buildGround(THREE, scene, track) {
  const size = 1150;
  const corner = ([x, z]) => new THREE.Vector2(x, -z);
  const shape = new THREE.Shape([[-size, size], [size, size], [size, -size], [-size, -size]].map(corner));
  const { points, width } = track.canal;
  const inside = points.map(([x, z]) => [Math.max(-size + 1, Math.min(size - 1, x)), z]);
  shape.holes.push(new THREE.Path([...offsetPath(inside, -width / 2), ...offsetPath(inside, width / 2).reverse()].map(corner)));
  // The offsets keep the thin layers of road above it from flickering in the distance.
  const material = createSurface(THREE, 'dirt', { color: 0xb9ab97, variation: 0.7, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
  const geometry = new THREE.ShapeGeometry(shape);
  // Shape coordinates are metres; one photo covers five of them.
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5);
  const ground = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), material);
  ground.receiveShadow = true;
  ground.position.y = -0.06;
  scene.add(ground);
}

export function buildSideStreets(THREE, scene, map) {
  const positions = [];
  for (const { width, points } of map.roads) pushStrip(positions, offsetPath(points, -width / 2), offsetPath(points, width / 2), 0, 0);
  const geometry = toGeometry(THREE, positions);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: (positions.length / 3) * 2 }, (_, i) => positions[Math.floor(i / 2) * 3 + (i % 2) * 2] / 8), 2));
  const streets = new THREE.Mesh(geometry, createSurface(THREE, 'asphalt', {
    color: 0xcfc6ba, variation: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2
  }));
  streets.position.y = -0.03;
  streets.receiveShadow = true;
  scene.add(streets);
}

export function buildCanal(THREE, scene, track, map) {
  const { points, width } = track.canal;
  const water = [];
  const banks = [];
  pushStrip(water, offsetPath(points, -width / 2), offsetPath(points, width / 2), -1.3, -1.3);
  for (const side of [-1, 1]) pushStrip(banks, offsetPath(points, (side * width) / 2), offsetPath(points, side * (width / 2 - 1)), 0, -1.6);
  scene.add(new THREE.Mesh(toGeometry(THREE, water), new THREE.MeshStandardMaterial({ color: 0x2f5f66, metalness: 0.3, roughness: 0.42, side: THREE.DoubleSide })));
  scene.add(new THREE.Mesh(toGeometry(THREE, banks), new THREE.MeshStandardMaterial({ color: 0xb5a78e, roughness: 0.95, side: THREE.DoubleSide })));

  // Golden railings with ball-topped posts on both banks, open where a street crosses.
  const posts = [];
  const rails = [];
  for (const side of [-1, 1]) {
    const line = offsetPath(points, side * (width / 2 + 0.3));
    let last = null;
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i];
      const [bx, bz] = line[i + 1];
      const count = Math.round(Math.hypot(bx - ax, bz - az) / 3.2);
      for (let j = 0; j < count; j++) {
        const x = ax + ((bx - ax) * j) / count;
        const z = az + ((bz - az) * j) / count;
        const free = track.clearance(x, z) < 330 && track.clearance(x, z) > track.wallOffset + 0.7 && map.roads.every((road) => road.width < 6 || !crosses(road, x, z));
        if (free) {
          posts.push({ x, z });
          if (last) for (const y of [0.25, 0.95]) pushStrip(rails, [last, [x, z]], [last, [x, z]], y, y + 0.07);
        }
        last = free ? [x, z] : null;
      }
    }
  }
  const gold = new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide });
  createInstances(THREE, scene, new THREE.CylinderGeometry(0.06, 0.06, 1.15, 5).translate(0, 0.57, 0), gold, posts);
  createInstances(THREE, scene, new THREE.IcosahedronGeometry(0.14, 1).translate(0, 1.25, 0), gold, posts);
  scene.add(new THREE.Mesh(toGeometry(THREE, rails), gold));

  // Streets that run along the canal do not count, only the ones that go over it.
  function crosses({ points: road, width: roadWidth }, x, z) {
    for (let i = 1; i < road.length; i++) {
      const [ax, az] = road[i - 1];
      const [bx, bz] = road[i];
      if (map.canalDistance(ax, az) > -width / 4 && map.canalDistance(bx, bz) > -width / 4 && map.canalDistance((ax + bx) / 2, (az + bz) / 2) > -width / 4) continue;
      const length2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length2));
      if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < roadWidth / 2 + 0.4) return true;
    }
    return false;
  }
}
