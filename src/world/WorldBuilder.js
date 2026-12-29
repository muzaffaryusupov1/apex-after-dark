import {
  createAsphaltTexture, createChevronTexture, createFacade, createGlowTexture, createSignTexture, createSkyTexture
} from './Textures.js';
import { placeLandmarks } from './Landmarks.js';

// A strip that follows the road between two (lateral, height) edges.
function createRibbon(THREE, track, left, right, textureLength = 8, range = null) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const width = Math.hypot(right[0] - left[0], right[1] - left[1]);
  const steps = range ? Math.max(1, Math.round(range[1] / track.spacing)) : track.samples.length;
  for (let i = 0; i <= steps; i++) {
    const s = range ? range[0] + (i / steps) * range[1] : (i / steps) * track.length;
    for (const [edge, u] of [[left, 0], [right, width / textureLength]]) {
      const point = track.pointAt(s, edge[0]);
      positions.push(point.x, edge[1], point.z);
      uvs.push(u, s / textureLength);
    }
    if (i < steps) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildRoad(THREE, scene, track) {
  const asphalt = createAsphaltTexture(THREE);
  const add = (geometry, material, receiveShadow = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = receiveShadow;
    scene.add(mesh);
    return mesh;
  };
  const { halfWidth, wallOffset } = track;
  const roadMaterial = new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.62, metalness: 0.1, envMapIntensity: 0.5 });
  const kerbMaterial = new THREE.MeshStandardMaterial({ map: asphalt, color: 0xd6c9b4, roughness: 0.95, side: THREE.DoubleSide });
  const lineMaterial = new THREE.MeshStandardMaterial({ color: 0xe9e6d8, emissive: 0x55534a, roughness: 0.7 });
  const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.85, side: THREE.DoubleSide });
  const stripeMaterial = new THREE.MeshStandardMaterial({ color: 0x1c97b8, emissive: 0x0d5b74, side: THREE.DoubleSide });

  add(createRibbon(THREE, track, [-halfWidth, 0], [halfWidth, 0]), roadMaterial);
  for (const side of [-1, 1]) {
    const strip = (a, b) => (side < 0 ? [[-b[0], b[1]], [-a[0], a[1]]] : [a, b]);
    add(createRibbon(THREE, track, ...strip([halfWidth, 0.05], [wallOffset + 6, 0.05])), kerbMaterial);
    add(createRibbon(THREE, track, ...strip([halfWidth - 0.45, 0.015], [halfWidth - 0.27, 0.015])), lineMaterial);
    add(createRibbon(THREE, track, [side * wallOffset, 0], [side * wallOffset, 0.95]), wallMaterial);
    add(createRibbon(THREE, track, [side * wallOffset, 0.95], [side * (wallOffset + 0.35), 0.95]), wallMaterial);
    add(createRibbon(THREE, track, [side * (wallOffset - 0.02), 0.55], [side * (wallOffset - 0.02), 0.72]), stripeMaterial);
  }

  const dashCount = Math.floor(track.length / 10);
  const dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.18, 4).rotateX(-Math.PI / 2), lineMaterial, dashCount * 2);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < dashCount; i++) {
    [-halfWidth / 3, halfWidth / 3].forEach((lateral, lane) => {
      const point = track.pointAt((i / dashCount) * track.length, lateral);
      dummy.position.set(point.x, 0.015, point.z);
      dummy.rotation.y = point.heading;
      dummy.updateMatrix();
      dashes.setMatrixAt(i * 2 + lane, dummy.matrix);
    });
  }
  dashes.frustumCulled = false;
  scene.add(dashes);
}

function createInstances(THREE, scene, geometry, material, transforms, { castShadow = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach(({ x, y = 0, z, rotation = 0, scale = 1, tint }, i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotation, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (tint) mesh.setColorAt(i, tint);
  });
  mesh.castShadow = castShadow;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

function buildCity(THREE, scene, track, occupied) {
  const roof = new THREE.MeshStandardMaterial({ color: 0x4d4a48, roughness: 1 });
  // length runs along the road, depth away from it.
  const types = [
    { length: 30, depth: 14, height: 27, row: 24, facade: { columns: 11, floors: 9, wall: '#c9b89a', trim: '#a8977a', ornament: true } },
    { length: 38, depth: 13, height: 15, row: 24, facade: { columns: 14, floors: 5, wall: '#b9a88f', trim: '#8f8069', ornament: false } },
    { length: 22, depth: 18, height: 46, row: 28, facade: { columns: 7, floors: 15, wall: '#9fb0ba', trim: '#7b8d99', ornament: true, litRatio: 0.6 } }
  ];
  const placed = types.map(() => []);
  const shops = [];
  const isFree = (x, z, radius) =>
    track.clearance(x, z) > track.wallOffset + radius &&
    occupied.every((item) => Math.hypot(item.x - x, item.z - z) > item.radius + radius);

  for (const side of [-1, 1]) {
    let s = side > 0 ? 10 : 24;
    let index = side > 0 ? 0 : 1;
    while (s < track.length - 20) {
      const kind = index % 7 === 3 ? 2 : index % 2;
      const type = types[kind];
      const center = s + type.length / 2;
      const spot = track.pointAt(center, side * (track.wallOffset + type.row));
      if (isFree(spot.x, spot.z, type.length / 2 + 1)) {
        placed[kind].push({
          x: spot.x, y: type.height / 2, z: spot.z, rotation: spot.heading,
          tint: new THREE.Color().setHSL(0.09 + Math.random() * 0.04, 0.25, 0.68 + Math.random() * 0.2)
        });
        occupied.push({ x: spot.x, z: spot.z, radius: type.length / 2 });
      }
      const shop = track.pointAt(center, side * (track.wallOffset + 9));
      if (index % 2 === 0 && track.clearance(shop.x, shop.z) > track.wallOffset + 7.5 &&
          occupied.every((item) => item.radius < 25 || Math.hypot(item.x - shop.x, item.z - shop.z) > item.radius + 6)) {
        shops.push({ ...shop, side });
      }
      s += type.length + 10;
      index++;
    }
  }

  types.forEach((type, kind) => {
    const { map, glow } = createFacade(THREE, type.facade);
    const wall = new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.9 });
    createInstances(THREE, scene, new THREE.BoxGeometry(type.depth, type.height, type.length), [wall, wall, roof, roof, wall, wall], placed[kind]);
  });

  createInstances(THREE, scene, new THREE.BoxGeometry(6, 4.4, 13),
    new THREE.MeshStandardMaterial({ color: 0xc7b48e, roughness: 0.9 }), shops.map((shop) => ({ x: shop.x, y: 2.2, z: shop.z, rotation: shop.heading })));
  const facing = (shop, inset, y) => ({
    x: shop.x - Math.cos(shop.heading) * shop.side * inset, y,
    z: shop.z + Math.sin(shop.heading) * shop.side * inset,
    rotation: shop.heading - (shop.side * Math.PI) / 2
  });
  createInstances(THREE, scene, new THREE.PlaneGeometry(11, 2),
    new THREE.MeshBasicMaterial({ color: 0xffd59a }), shops.map((shop) => facing(shop, 3.03, 1.4)));
  const palette = ['#0d5c75', '#8d2430', '#1d6b43', '#6b3f12'];
  track.signs.forEach((text, i) => {
    const mine = shops.filter((_, index) => index % track.signs.length === i);
    if (mine.length) {
      createInstances(THREE, scene, new THREE.PlaneGeometry(10.5, 1.95),
        new THREE.MeshBasicMaterial({ map: createSignTexture(THREE, text, palette[i % palette.length]) }), mine.map((shop) => facing(shop, 3.05, 3.5)));
    }
  });
}

function buildStreetFurniture(THREE, scene, track) {
  const trunks = [];
  const lamps = [];
  const pools = [];
  for (const side of [-1, 1]) {
    for (let s = side > 0 ? 6 : 12; s < track.length; s += 13) {
      const point = track.pointAt(s, side * (track.wallOffset + 3.2));
      if (track.clearance(point.x, point.z) > track.wallOffset + 2.4) {
        trunks.push({ ...point, scale: 0.8 + Math.random() * 0.5, rotation: Math.random() * 6 });
      }
    }
    for (let s = side > 0 ? 0 : 17; s < track.length - 10; s += 34) {
      const point = track.pointAt(s, side * (track.wallOffset + 0.9));
      lamps.push({ ...point, rotation: point.heading + (side > 0 ? 0 : Math.PI) });
      const pool = track.pointAt(s, side * (track.halfWidth - 2.5));
      pools.push({ ...pool, y: 0.025 });
    }
  }
  createInstances(THREE, scene, new THREE.CylinderGeometry(0.16, 0.26, 3.4, 6).translate(0, 1.7, 0),
    new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 1 }), trunks);
  const leaves = new THREE.MeshStandardMaterial({ color: 0x41643a, roughness: 1, flatShading: true });
  createInstances(THREE, scene, new THREE.IcosahedronGeometry(2.1, 1).scale(1, 1.25, 1).translate(0, 5.2, 0), leaves, trunks);

  const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x4a545c, metalness: 0.6, roughness: 0.5 });
  createInstances(THREE, scene, new THREE.CylinderGeometry(0.07, 0.12, 8, 6).translate(0, 4, 0), poleMaterial, lamps);
  createInstances(THREE, scene, new THREE.BoxGeometry(3, 0.09, 0.09).translate(-1.5, 8, 0), poleMaterial, lamps);
  createInstances(THREE, scene, new THREE.BoxGeometry(0.9, 0.12, 0.32).translate(-2.8, 7.9, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe0ad }), lamps);
  createInstances(THREE, scene, new THREE.PlaneGeometry(17, 21).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: createGlowTexture(THREE), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    }), pools);

  // Arrow boards on the outside of real corners tell the driver when to brake.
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

function buildStartGate(THREE, scene, track) {
  const start = track.pointAt(0);
  const gate = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x24516b, metalness: 0.5, roughness: 0.4 });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.6), metal);
    post.position.set(side * (track.wallOffset + 0.6), 4, 0);
    post.castShadow = true;
    gate.add(post);
  }
  const width = track.wallOffset * 2 + 1.8;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(width, 2.6, 0.5), metal);
  beam.position.y = 7.4;
  gate.add(beam);
  for (const [text, facing] of [[track.name + ' · MARRA', 1], [track.name, -1]]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 2.35), new THREE.MeshBasicMaterial({ map: createSignTexture(THREE, text) }));
    sign.position.set(0, 7.4, facing * 0.27);
    sign.rotation.y = facing > 0 ? 0 : Math.PI;
    gate.add(sign);
  }
  const squares = 28;
  const size = (track.halfWidth * 2) / squares;
  const checker = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.7 }), squares * 2
  );
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < squares * 2; i++) {
    const row = i % 4;
    const column = Math.floor(i / 4) * 2 + (row % 2);
    checker.setMatrixAt(i, matrix.makeTranslation((column + 0.5) * size - track.halfWidth, 0.02, (row - 1.5) * size));
  }
  gate.add(checker);
  gate.position.set(start.x, 0, start.z);
  gate.rotation.y = start.heading;
  scene.add(gate);
}

export function createWorld(THREE, track) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x59485c, 90, 900);

  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 1200);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  document.body.appendChild(renderer.domElement);

  const sky = createSkyTexture(THREE);
  scene.background = sky;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(sky).texture;
  pmrem.dispose();
  scene.environment = environment;

  scene.add(new THREE.HemisphereLight(0x9fb2e0, 0x5a4a44, 1.1));
  const sun = new THREE.DirectionalLight(0xffb27a, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 120 });
  scene.add(sun, sun.target);

  const xs = track.samples.map((sample) => sample.x);
  const zs = track.samples.map((sample) => sample.z);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x6b6152, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((Math.min(...xs) + Math.max(...xs)) / 2, -0.06, (Math.min(...zs) + Math.max(...zs)) / 2);
  scene.add(ground);

  buildRoad(THREE, scene, track);
  buildCity(THREE, scene, track, placeLandmarks(THREE, scene, track));
  buildStreetFurniture(THREE, scene, track);
  buildStartGate(THREE, scene, track);

  // The shadow area is small and sharp, so it travels with the player.
  function follow(x, z) {
    sun.target.position.set(x, 0, z);
    sun.position.set(x - 26, 34, z + 22);
  }

  return { scene, camera, renderer, environment, shadowLight: sun, follow };
}
