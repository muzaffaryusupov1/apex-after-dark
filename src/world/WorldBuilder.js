import { createSignTexture, createSkyTexture } from './Textures.js';
import { createSurface } from './SurfaceLibrary.js';
import { buildCanal, buildGround, buildSideStreets } from './Terrain.js';
import { buildCity } from './City.js';
import { buildStreet } from './Street.js';
import { createCityMap } from './CityMap.js';
import { placeLandmarks } from './UrgenchLandmarks.js';
import mapData from './tracks/urgench-map.json';

// A strip that follows the road between two (lateral, height) edges; lateral may be a function of
// the lap position.
function createRibbon(THREE, track, left, right, textureLength = 8, range = null) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const lateral = (edge, s) => (typeof edge[0] === 'function' ? edge[0](s) : edge[0]);
  const width = Math.hypot(lateral(right, 0) - lateral(left, 0), right[1] - left[1]);
  const steps = range ? Math.max(1, Math.round(range[1] / track.spacing)) : track.samples.length;
  for (let i = 0; i <= steps; i++) {
    const s = range ? range[0] + (i / steps) * range[1] : (i / steps) * track.length;
    for (const [edge, u] of [[left, 0], [right, width / textureLength]]) {
      const point = track.pointAt(s, lateral(edge, s));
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

function buildRoad(THREE, scene, track, map) {
  const add = (geometry, material, receiveShadow = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = receiveShadow;
    scene.add(mesh);
    return mesh;
  };
  const { halfWidth, wallOffset } = track;
  const roadMaterial = createSurface(THREE, 'asphalt', { color: 0xf2ebe2, roughness: 0.92, variation: 0.5, wear: { halfWidth, textureLength: 5 } });
  const kerbMaterial = createSurface(THREE, 'pavers', { color: 0xd2c6b4, variation: 0.5, side: THREE.DoubleSide });
  const lineMaterial = new THREE.MeshStandardMaterial({ color: 0xd8d3c4, roughness: 0.75 });
  const wallMaterial = createSurface(THREE, 'concrete', { color: 0xf4ece0, variation: 0.6, side: THREE.DoubleSide });
  const stripeMaterial = new THREE.MeshStandardMaterial({ color: 0x2f8499, roughness: 0.7, side: THREE.DoubleSide });

  add(createRibbon(THREE, track, [-halfWidth, 0], [halfWidth, 0], 5), roadMaterial);
  for (const side of [-1, 1]) {
    const strip = (a, b) => (side < 0 ? [[-b[0], b[1]], [-a[0], a[1]]] : [a, b]);
    // The pavement narrows where the canal runs beside the road.
    const pavement = (s) => {
      let edge = wallOffset + 6.5;
      while (edge > wallOffset + 0.5) {
        const point = track.pointAt(s, side * edge);
        if (map.canalDistance(point.x, point.z) > 0) break;
        edge -= 0.5;
      }
      return side * edge;
    };
    add(createRibbon(THREE, track, ...(side < 0 ? [[pavement, 0.05], [-halfWidth, 0.05]] : [[halfWidth, 0.05], [pavement, 0.05]]), 2.2), kerbMaterial);
    add(createRibbon(THREE, track, ...strip([halfWidth - 0.45, 0.015], [halfWidth - 0.27, 0.015])), lineMaterial);
    add(createRibbon(THREE, track, [side * wallOffset, 0], [side * wallOffset, 0.95], 2.4), wallMaterial).castShadow = true;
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
  dashes.receiveShadow = true;
  scene.add(dashes);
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

const HAZE = '#cda28c';
// The low sun stands in the west-south-west, where it is painted on the sky.
const SUN_AZIMUTH = (150 / 180) * Math.PI;
const SUN_ELEVATION = 0.235;

export function createWorld(THREE, track) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HAZE, 0.00175);

  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.15, 1600);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  document.body.appendChild(renderer.domElement);

  const sky = createSkyTexture(THREE, HAZE);
  scene.background = sky;
  scene.backgroundIntensity = 1.15;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(sky).texture;
  pmrem.dispose();
  scene.environment = environment;

  scene.add(new THREE.HemisphereLight(0xa9c0ea, 0x8a6a50, 0.55));
  const sun = new THREE.DirectionalLight(0xffb06a, 4.7);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);

  const map = createCityMap(mapData, track);
  // Trial stretch of the golden-hour style: the start and the shopping centre corner.
  const detail = { x: 255, z: 130, radius: 300 };
  const phone = matchMedia('(pointer: coarse)').matches;
  const qualitySwitches = [];
  buildGround(THREE, scene, track);
  buildSideStreets(THREE, scene, map);
  buildCanal(THREE, scene, track, map);
  buildRoad(THREE, scene, track, map);
  buildCity(THREE, scene, track, map, { cell: phone ? 64 : 128, detail });
  placeLandmarks(THREE, scene, track);
  buildStreet(THREE, scene, track, map, { detail, qualitySwitches });
  buildStartGate(THREE, scene, track);

  // The shadow area travels with the player, reaching further ahead than behind. It moves in
  // whole shadow pixels, so edges do not crawl.
  const toSun = new THREE.Vector3(Math.cos(SUN_AZIMUTH) * Math.cos(SUN_ELEVATION), Math.sin(SUN_ELEVATION), Math.sin(SUN_AZIMUTH) * Math.cos(SUN_ELEVATION));
  const right = new THREE.Vector3(0, 1, 0).cross(toSun).normalize();
  const up = toSun.clone().cross(right);
  const target = new THREE.Vector3();
  function follow(x, z, heading = 0) {
    const { left, right: edge } = sun.shadow.camera;
    const reach = (edge - left) / 2;
    target.set(x - Math.sin(heading) * reach * 0.6, 0, z - Math.cos(heading) * reach * 0.6);
    const pixel = (reach * 2) / sun.shadow.mapSize.x;
    for (const axis of [right, up]) {
      const offset = target.dot(axis);
      target.addScaledVector(axis, Math.round(offset / pixel) * pixel - offset);
    }
    sun.target.position.copy(target);
    sun.position.copy(target).addScaledVector(toSun, 260);
  }

  const setDetail = (detailed) => qualitySwitches.forEach((change) => change(detailed));

  return { scene, camera, renderer, environment, shadowLight: sun, follow, setDetail };
}
