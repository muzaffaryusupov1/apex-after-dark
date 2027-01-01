import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createBillboardTexture, createChevronTexture, createGlowTexture, createLeafTexture, createRoadMark } from './Textures.js';
import { createSurface } from './SurfaceLibrary.js';
import { cloneVehicleModel } from '../vehicle/ModelLibrary.js';
import { createInstances } from './Instances.js';

function painted(THREE, geometry, color) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { r, g, b } = new THREE.Color(color);
  const count = flat.getAttribute('position').count;
  flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  flat.deleteAttribute('uv');
  return flat;
}

// Simple parked vehicles, nose towards -z. White parts take the colour of the instance.
function createParkedVehicles(THREE) {
  const box = (w, h, d, y, z, color, taper = 1) => {
    const geometry = new THREE.BoxGeometry(w, h, d);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) if (position.getY(i) > 0) position.setXYZ(i, position.getX(i) * (0.5 + taper / 2), position.getY(i), position.getZ(i) * taper);
    geometry.computeVertexNormals();
    return painted(THREE, geometry.translate(0, y + h / 2, z), color);
  };
  const wheels = (track, base, radius) => [-1, 1].flatMap((side) => [-1, 1].map((end) =>
    painted(THREE, new THREE.CylinderGeometry(radius, radius, 0.2, 10).rotateZ(Math.PI / 2).translate((side * track) / 2, radius, (end * base) / 2), '#15171a')));
  const lamps = (w, y, front, back) => [-1, 1].flatMap((side) => [
    painted(THREE, new THREE.BoxGeometry(0.28, 0.16, 0.06).translate(side * w, y, -front), '#f3f0e2'),
    painted(THREE, new THREE.BoxGeometry(0.2, 0.26, 0.06).translate(side * w, y, back), '#b3221c')
  ]);
  const glass = '#2b3a49';
  return {
    van: mergeGeometries([box(1.5, 0.85, 3.5, 0.3, 0, '#fff'), box(1.52, 0.55, 3.35, 1.12, 0.05, glass, 0.93), box(1.4, 0.12, 3.05, 1.66, 0.05, '#fff', 0.94),
      ...[-0.65, 0.35, 1.25].map((z) => box(1.5, 0.56, 0.12, 1.12, z, '#fff', 0.98)), ...wheels(1.4, 2.1, 0.29), ...lamps(0.58, 0.8, 1.76, 1.76)]),
    hatch: mergeGeometries([box(1.5, 0.62, 3.45, 0.3, 0, '#fff', 0.96), box(1.42, 0.5, 2.3, 0.9, 0.35, glass, 0.78), box(1.12, 0.08, 1.7, 1.38, 0.35, '#fff', 0.96),
      ...wheels(1.4, 2.3, 0.28), ...lamps(0.56, 0.72, 1.72, 1.72)]),
    sedan: mergeGeometries([box(1.7, 0.6, 4.4, 0.3, 0, '#fff', 0.96), box(1.56, 0.5, 2.5, 0.88, 0.2, glass, 0.72), box(1.18, 0.07, 1.65, 1.36, 0.2, '#fff', 0.96),
      ...wheels(1.6, 2.6, 0.31), ...lamps(0.62, 0.7, 2.18, 2.18)]),
    bus: mergeGeometries([box(2.3, 1.1, 7.4, 0.4, 0, '#fff'), box(2.32, 0.95, 7.2, 1.5, 0, glass, 0.98), box(2.3, 0.35, 7.3, 2.42, 0, '#fff', 0.97),
      box(2.34, 0.14, 7.42, 1.05, 0, '#2a9d6a'), ...[-2.2, -0.6, 1, 2.6].map((z) => box(2.33, 0.95, 0.14, 1.5, z, '#fff', 0.98)),
      ...wheels(2.1, 4.2, 0.44), ...lamps(0.9, 0.85, 3.71, 3.71)])
  };
}

const LENGTH = { van: 3.5, hatch: 3.45, sedan: 4.4, bus: 7.4 };
const PAINT = {
  van: ['#f4f4f2', '#f4f4f2', '#e9ebec', '#cfd6da'], hatch: ['#f2b90c', '#f2b90c', '#f3f3f1', '#aeb7bd'],
  sedan: ['#f4f4f2', '#f4f4f2', '#d5dadd', '#30343a'], bus: ['#f6f6f4']
};

function buildParkedCars(THREE, scene, track, map) {
  const parked = { van: [], hatch: [], sedan: [], bus: [] };
  const pattern = ['van', 'sedan', 'van', 'hatch', 'sedan', 'hatch', 'van', 'bus', 'sedan', 'hatch', 'van'];
  for (const side of [-1, 1]) {
    let index = side > 0 ? 0 : 4;
    for (let s = 12; s < track.length - 6;) {
      const type = pattern[index++ % pattern.length];
      const length = LENGTH[type];
      const lateral = track.wallOffset + (type === 'bus' ? 3.4 : 2.9);
      const { x, z, heading } = track.pointAt(s + length / 2, side * lateral);
      // Clear stretches leave gaps, so rows look parked rather than printed.
      const gap = Math.sin(s * 0.021 + side) > 0.55 || Math.random() < 0.22;
      const open = !gap && track.clearance(x, z) > lateral - 0.4 && map.buildingDistance(x, z) > length / 2 + 0.6 && map.canalDistance(x, z) > 2.2;
      if (open) {
        const paint = PAINT[type];
        parked[type].push({ x, z, rotation: heading + (side < 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.06, tint: new THREE.Color(paint[Math.floor(Math.random() * paint.length)]) });
      }
      s += length + 1.1 + Math.random();
    }
  }
  const shapes = createParkedVehicles(THREE);
  const simple = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.2 });
  const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const rows = [];
  for (const type of Object.keys(parked)) {
    if (!MODELS[type]) {
      if (parked[type].length) createInstances(THREE, scene, shapes[type], simple, parked[type], { castShadow: true, receiveShadow: true, cluster: 110 });
      continue;
    }
    for (const spots of splitIntoRows(parked[type])) {
      const cheap = createInstances(THREE, scene, shapes[type], simple, spots, { castShadow: true, receiveShadow: true });
      cheap.computeBoundingSphere();
      cheap.frustumCulled = true;
      const models = createModelInstances(THREE, MODELS[type], spots);
      if (!models) continue;
      models.visible = false;
      scene.add(models);
      rows.push({ x: spots[0].x, z: spots[0].z, cheap, models });
    }
  }

  // Around the player the real models stand in; the simple shape then only casts their shadow.
  // Further away, and at low quality, the simple shape is enough.
  let detailed = false;
  const player = { x: 0, z: 0 };
  const update = (x, z) => {
    Object.assign(player, { x, z });
    for (const row of rows) {
      const real = detailed && Math.hypot(row.x - x, row.z - z) < MODEL_REACH;
      if (real === row.models.visible) continue;
      row.models.visible = real;
      row.cheap.material = real ? shadowOnly : simple;
    }
  };
  const setDetail = (value) => {
    detailed = value;
    update(player.x, player.z);
  };
  return { update, setDetail };
}

// Small groups of neighbours, so each can be switched and skipped on its own.
function splitIntoRows(spots) {
  const rows = [];
  for (const spot of spots) {
    const row = rows.at(-1);
    if (row && row.length < 4 && Math.hypot(row[0].x - spot.x, row[0].z - spot.z) < 45) row.push(spot);
    else rows.push([spot]);
  }
  return rows;
}

const MODEL_REACH = 95;
const MODELS = { van: 'damas', sedan: 'lacetti', hatch: null, bus: null };

// All copies of a loaded car as one instanced mesh per part.
function createModelInstances(THREE, name, transforms) {
  const model = cloneVehicleModel(name);
  if (!model) return null;
  const group = new THREE.Group();
  const place = new THREE.Object3D();
  place.scale.setScalar(1.06);
  const matrix = new THREE.Matrix4();
  model.updateMatrixWorld(true);
  model.traverse((part) => {
    if (!part.isMesh) return;
    const isPaint = part.material.name === 'paint';
    const material = isPaint ? part.material.clone() : part.material;
    if (isPaint) material.color.set(0xffffff);
    const mesh = new THREE.InstancedMesh(part.geometry, material, transforms.length);
    transforms.forEach(({ x, z, rotation, tint }, i) => {
      place.position.set(x, 0, z);
      place.rotation.y = rotation;
      place.updateMatrix();
      mesh.setMatrixAt(i, matrix.multiplyMatrices(place.matrix, part.matrixWorld));
      if (isPaint) mesh.setColorAt(i, tint);
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  });
  return group;
}

function buildTrees(THREE, scene, track, map) {
  const trees = [];
  for (const side of [-1, 1]) {
    for (let s = side > 0 ? 6 : 12; s < track.length; s += 9 + Math.random() * 6) {
      const lateral = track.wallOffset + 5.4 + Math.random();
      const { x, z } = track.pointAt(s, side * lateral);
      if (track.clearance(x, z) < track.wallOffset + 4.5 || map.canalDistance(x, z) < 1 || map.buildingDistance(x, z) < 2.6 || map.roadDistance(x, z) < 0.7) continue;
      trees.push({
        x, z, scale: 0.75 + Math.random() * 0.45, rotation: Math.random() * 6,
        tint: new THREE.Color(['#5d7a3a', '#6d7f38', '#8a8436', '#a8893a', '#8c6238', '#54703a'][Math.floor(Math.random() * 6)])
      });
    }
  }
  // Low shrubs fill the strip between the trees.
  const shrubs = [];
  for (const { x, z } of trees) {
    for (let i = 0; i < 3; i++) {
      const spot = { x: x + (Math.random() - 0.5) * 7, z: z + (Math.random() - 0.5) * 7 };
      if (track.clearance(spot.x, spot.z) < track.wallOffset + 5 || map.roadDistance(spot.x, spot.z) < 1 || map.buildingDistance(spot.x, spot.z) < 1.2) continue;
      shrubs.push({ ...spot, y: -0.75, scale: 0.26 + Math.random() * 0.16, rotation: Math.random() * 6, tint: new THREE.Color(['#5f6f3a', '#74763c', '#8d7b42'][i]) });
    }
  }

  // Trunks are whitewashed up to a metre and a half, as everywhere in Khorezm.
  const shadows = { castShadow: true, receiveShadow: true, cluster: 110 };
  const plain = trees.map(({ tint, ...tree }) => tree);
  createInstances(THREE, scene, new THREE.CylinderGeometry(0.14, 0.2, 1.5, 9).translate(0, 0.75, 0), createSurface(THREE, 'bark', { color: 0xffffff, emissive: 0x4a463e }), plain, shadows);
  const branches = [new THREE.CylinderGeometry(0.09, 0.14, 1.7, 8).translate(0, 2.3, 0)];
  for (let i = 0; i < 6; i++) {
    branches.push(new THREE.CylinderGeometry(0.025, 0.075, 2.5, 5).translate(0, 1.2, 0).rotateZ(0.45 + (i % 3) * 0.16).rotateY(i * 1.07).translate(0, 2.5 + i * 0.16, 0));
  }
  createInstances(THREE, scene, mergeGeometries(branches), createSurface(THREE, 'bark', { color: 0x9a8872 }), plain, shadows);
  // Crowns are clumps of leaves on crossed cards, lit as if they were one round volume.
  const leaves = new THREE.MeshStandardMaterial({ map: createLeafTexture(THREE), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
  for (const kind of [0, 1]) {
    createInstances(THREE, scene, createCrown(THREE, kind), leaves, trees.filter((_, i) => i % 2 === kind), shadows);
  }
  createInstances(THREE, scene, createCrown(THREE, 2), leaves, shrubs, { receiveShadow: true, cluster: 110 });
}

function createCrown(THREE, seed) {
  const random = (i, k) => {
    const value = Math.sin((i + 1) * 12.9898 + k * 78.233 + seed * 37.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const cards = [];
  const centre = new THREE.Vector3(0, 4.5, 0);
  const at = new THREE.Vector3();
  for (let i = 0; i < 44; i++) {
    const angle = random(i, 1) * Math.PI * 2;
    const up = random(i, 2) * 2 - 0.85;
    const out = Math.sqrt(Math.max(0, 1 - Math.min(1, up * up))) * (0.55 + random(i, 3) * 0.45);
    at.set(Math.cos(angle) * out * 1.75, 4.5 + up * 1.65, Math.sin(angle) * out * 1.75);
    const size = 1.5 + random(i, 4) * 0.8;
    const card = new THREE.PlaneGeometry(size, size).rotateX((random(i, 5) - 0.5) * 1.6).rotateY(random(i, 6) * Math.PI * 2).translate(at.x, at.y, at.z);
    const position = card.getAttribute('position');
    const normal = card.getAttribute('normal');
    const direction = new THREE.Vector3();
    for (let k = 0; k < position.count; k++) {
      direction.fromBufferAttribute(position, k).sub(centre).normalize().setY(direction.y + 0.25).normalize();
      normal.setXYZ(k, direction.x, direction.y, direction.z);
    }
    cards.push(card);
  }
  return mergeGeometries(cards);
}

// Wear on the road: cracks, patched asphalt and manholes, and tyre marks before the corners.
function buildRoadMarks(THREE, scene, track) {
  const marks = { crack: [], patch: [], manhole: [], skid: [] };
  const put = (kind, s, lateral, scale) => {
    const { x, z, heading } = track.pointAt(s, lateral);
    marks[kind].push({ x, y: 0.008, z, rotation: heading, scale });
  };
  for (let s = 5; s < track.length; s += 7 + Math.random() * 9) {
    const kind = ['crack', 'crack', 'crack', 'patch', 'manhole'][Math.floor(Math.random() * 5)];
    const scale = kind === 'manhole' ? 0.42 : 0.8 + Math.random() * 0.9;
    put(kind, s, (Math.random() - 0.5) * (track.halfWidth * 2 - 3), scale);
  }
  for (let s = 0; s < track.length; s += 9) {
    const ahead = Math.abs(track.sampleAt(s + 26).curvature);
    if (ahead > 1 / 80 && Math.random() < 0.75) put('skid', s, (Math.random() - 0.5) * 8, 1);
  }
  const size = { crack: [2.6, 5.2], patch: [2.2, 4.4], manhole: [2, 2], skid: [1.9, 13] };
  for (const [kind, transforms] of Object.entries(marks)) {
    if (!transforms.length) continue;
    const mesh = createInstances(THREE, scene, new THREE.PlaneGeometry(...size[kind]).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
      map: createRoadMark(THREE, kind), transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }), transforms, { receiveShadow: true });
    mesh.renderOrder = -1;
  }
}

function buildLamps(THREE, scene, track) {
  const lamps = [];
  const pools = [];
  for (const side of [-1, 1]) {
    for (let s = side > 0 ? 0 : 17; s < track.length - 10; s += 34) {
      const point = track.pointAt(s, side * (track.wallOffset + 0.9));
      lamps.push({ ...point, rotation: point.heading + (side > 0 ? 0 : Math.PI) });
      pools.push({ ...track.pointAt(s, side * (track.halfWidth - 2.5)), y: 0.025 });
    }
  }
  // Pale concrete poles with an arm to each side.
  const concrete = new THREE.MeshStandardMaterial({ color: 0xcfccc2, roughness: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b959c, metalness: 0.5, roughness: 0.5 });
  createInstances(THREE, scene, new THREE.CylinderGeometry(0.1, 0.17, 7.6, 7).translate(0, 3.8, 0), concrete, lamps, { castShadow: true });
  createInstances(THREE, scene, mergeGeometries([-1, 1].map((side) =>
    new THREE.CylinderGeometry(0.045, 0.045, 2.5, 5).rotateZ(side * -1.2).translate(side * 1.15, 7.95, 0))), steel, lamps, { castShadow: true });
  createInstances(THREE, scene, mergeGeometries([-1, 1].map((side) => new THREE.BoxGeometry(0.8, 0.1, 0.3).translate(side * 2.6, 8.4, 0))),
    new THREE.MeshBasicMaterial({ color: 0xffe0ad }), lamps);
  createInstances(THREE, scene, new THREE.PlaneGeometry(17, 21).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: createGlowTexture(THREE), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.12,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    }), pools);
}

// Trolleybus wires with a span across the road at every other pole.
function buildTrolleyWires(THREE, scene, track) {
  const from = track.project(...track.trolley.from).s;
  const to = track.project(...track.trolley.to).s;
  const points = [];
  const line = (a, b) => points.push(a.x, a.y, a.z, b.x, b.y, b.z);
  const at = (s, lateral, y) => ({ ...track.pointAt(s, lateral), y });
  for (let s = from; s < to; s += 6) {
    for (const lateral of [-4.6, -4, 4, 4.6]) line(at(s, lateral, 6.1), at(Math.min(to, s + 6), lateral, 6.1));
  }
  for (let s = Math.ceil(from / 34) * 34; s < to; s += 34) line(at(s, -track.wallOffset - 0.9, 7), at(s, track.wallOffset + 0.9, 7));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  scene.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x23262b })));
}

function buildBillboards(THREE, scene, track, map) {
  const steel = new THREE.MeshStandardMaterial({ color: 0x3d444b, metalness: 0.5, roughness: 0.6 });
  const colors = [['#0c4a6e', '#0ea5b7'], ['#3b1d60', '#b4316a'], ['#7a1f1f', '#e08a2c'], ['#14532d', '#65a30d'], ['#1e2f6b', '#d97706']];
  track.billboards.forEach(({ at, side, text }, i) => {
    // The nearest free spot along the road.
    for (let step = 0; step < 24; step++) {
      const s = at * track.length + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 7;
      const { x, z, heading } = track.pointAt(s, side * (track.wallOffset + 6.8));
      if (track.clearance(x, z) < track.wallOffset + 6 || map.buildingDistance(x, z) < 5.6 || map.canalDistance(x, z) < 1 || map.roadDistance(x, z) < 0.6) continue;
      const group = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 6, 10), steel);
      pole.position.y = 3;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(9.9, 4.3, 0.35), steel);
      frame.position.y = 7.8;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 4), new THREE.MeshBasicMaterial({ map: createBillboardTexture(THREE, text, colors[i % colors.length]) }));
      board.position.set(0, 7.8, 0.19);
      group.add(pole, frame, board);
      group.position.set(x, 0, z);
      group.rotation.y = heading - side * 0.3;
      frame.castShadow = pole.castShadow = true;
      scene.add(group);
      return;
    }
  });
}

// Arrow boards on the outside of real corners tell the driver when to brake.
function buildChevrons(THREE, scene, track) {
  for (const direction of [-1, 1]) {
    const boards = [];
    for (let s = 0; s < track.length; s += 11) {
      const { curvature } = track.sampleAt(s);
      if (Math.abs(curvature) < 1 / 110 || (curvature > 0 ? -1 : 1) !== direction) continue;
      boards.push({ ...track.pointAt(s, -direction * (track.wallOffset + 0.25)), y: 1.75, rotation: track.sampleAt(s).heading + direction * 0.5 });
    }
    if (!boards.length) continue;
    createInstances(THREE, scene, new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({ map: createChevronTexture(THREE, direction), side: THREE.DoubleSide }), boards);
  }
}

// Returns { update(x, z), setDetail(detailed) } for the parked cars around the player.
export function buildStreet(THREE, scene, track, map) {
  for (const build of [buildRoadMarks, buildTrees, buildLamps, buildTrolleyWires, buildBillboards, buildChevrons]) build(THREE, scene, track, map);
  return buildParkedCars(THREE, scene, track, map);
}
