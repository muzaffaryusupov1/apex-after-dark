import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createGlassTexture, createMallTexture, createSignTexture } from './Textures.js';

// Well-known buildings of Urgench, recognisable but stylised, with invented names.
// Each is built around its centre with the main front facing +z.
function kit(THREE) {
  const group = new THREE.Group();
  const add = (geometry, material, x = 0, y = 0, z = 0, turn = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = !material.isMeshBasicMaterial;
    group.add(mesh);
    return mesh;
  };
  return {
    group, add,
    box: (w, h, d, material, x, y, z) => add(new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z),
    sign: (text, width, background, foreground, x, y, z, turn) => add(new THREE.PlaneGeometry(width, width * 0.1875),
      new THREE.MeshBasicMaterial({ map: createSignTexture(THREE, text, background, foreground, false) }), x, y, z, turn),
    white: new THREE.MeshStandardMaterial({ color: 0xcfd0cd, roughness: 0.55, side: THREE.DoubleSide }),
    lit: new THREE.MeshBasicMaterial({ color: 0xffdfa8 })
  };
}

// The bank on the corner: blue glass, white bands, a rounded end and a ring over the roof terrace.
function createBank(THREE) {
  const { group, add, box, sign, white, lit } = kit(THREE);
  const glass = (columns, rows) => new THREE.MeshStandardMaterial({ ...createGlassTexture(THREE, columns, rows), metalness: 1, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.8 });
  const [w, d] = [31, 25.5];
  box(w, 4.2, d, glass(16, 2), 0, 0, 0);
  box(w + 0.6, 1.5, d + 0.6, white, 0, 3.6, 0);
  box(w, 16, d, glass(18, 8), 0, 5, 0);
  box(w + 0.6, 2.6, d + 0.6, white, 0, 20.4, 0);
  for (const x of [-7.5, -3.6]) box(1.6, 17, 1, white, x, 4, d / 2);
  for (const y of [9.2, 10.1, 15.4, 16.3]) box(w + 0.25, 0.22, d + 0.25, white, 0, y, 0);
  // Rounded end.
  const corner = [w / 2, d / 2 - 7];
  add(new THREE.CylinderGeometry(6.8, 6.8, 25, 28), glass(10, 11), corner[0], 12.5, corner[1]);
  // Terrace: columns, slab and the ring with its blades.
  for (let i = 0; i < 6; i++) for (const z of [d / 2 - 0.6, -d / 2 + 0.6]) box(0.4, 3.4, 0.4, white, -w / 2 + 1 + i * 5.4, 23, z);
  for (const z of [d / 2 - 0.5, -d / 2 + 0.5]) box(w, 0.8, 2.4, white, 0, 26.2, z);
  for (let i = 0; i < 7; i++) box(0.5, 0.5, d, white, -w / 2 + 0.6 + i * 4.8, 26.3, 0);
  const ring = add(new THREE.TorusGeometry(10.6, 0.5, 8, 44), white, corner[0], 26.6, corner[1]);
  ring.rotation.x = Math.PI / 2;
  const blades = Array.from({ length: 26 }, (_, i) => new THREE.BoxGeometry(3.6, 0.3, 0.7).translate(8.7, 26.6, 0).rotateY((i / 26) * Math.PI * 2));
  add(mergeGeometries(blades), white, corner[0], 0, corner[1]);
  sign('HAMROH BANK', 17, '#f0f1f0', '#1c9a4b', 3.6, 21.7, d / 2 + 0.34);
  sign('RESTORAN', 7, '#1b2430', '#ff6b7c', -9, 28.2, d / 2 + 0.3);
  box(9, 0.5, 4, white, -5.5, 4, d / 2 + 2);
  add(new THREE.PlaneGeometry(6, 3), lit, -5.5, 1.6, d / 2 + 0.06);
  return group;
}

// The shopping centre: blue glass behind sweeping white sails, turquoise panels at the corners.
function createMall(THREE) {
  const { group, add, box, sign, white, lit } = kit(THREE);
  const size = 60;
  const height = 23;
  const front = new THREE.MeshStandardMaterial({ ...createMallTexture(THREE), roughness: 1, metalness: 1, emissive: 0xffffff, emissiveIntensity: 0.9 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x6a7076, roughness: 1 });
  add(new THREE.BoxGeometry(size, height, size), [front, front, roof, roof, front, front], 0, height / 2, 0);
  box(size + 1, 1, size + 1, white, 0, height - 0.6, 0);
  // A sail: a white blade that curves up from the entrance to the corner.
  const sail = new THREE.Shape();
  sail.moveTo(5, 5);
  sail.quadraticCurveTo(17, 6, 21.5, height + 2);
  sail.lineTo(18, height + 2);
  sail.quadraticCurveTo(14.5, 9, 5, 7.2);
  const blade = new THREE.ExtrudeGeometry(sail, { depth: 1.2, bevelEnabled: false, curveSegments: 14 });
  const bulge = new THREE.SphereGeometry(1, 20, 14);
  for (let i = 0; i < 4; i++) {
    const side = new THREE.Group();
    side.rotation.y = (i * Math.PI) / 2;
    for (const mirror of [-1, 1]) {
      const mesh = new THREE.Mesh(blade, white);
      mesh.scale.x = mirror;
      mesh.position.z = size / 2;
      side.add(mesh);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(22, 0.6, 5), white);
    canopy.position.set(0, 5, size / 2 + 2.2);
    const doors = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.2), lit);
    doors.position.set(0, 2.2, size / 2 + 0.08);
    // White shell on every corner, like the original's swelling towers.
    const shell = new THREE.Mesh(bulge, white);
    shell.scale.set(4.6, 13.5, 4.6);
    shell.position.set(size / 2 - 1.5, height / 2 + 1.5, size / 2 - 1.5);
    side.add(canopy, doors, shell);
    side.traverse((object) => { object.castShadow = object.receiveShadow = object.isMesh && object !== doors; });
    group.add(side);
    const angle = (i * Math.PI) / 2;
    sign('TUMOR NUR', 17, '#0e3f8e', '#ffffff', Math.sin(angle) * (size / 2 + 0.25), 16.5, Math.cos(angle) * (size / 2 + 0.25), angle);
  }
  return group;
}

// The old department store: a long sand-coloured front over a row of shops.
function createStore(THREE) {
  const { group, box, sign, lit } = kit(THREE);
  const sand = new THREE.MeshStandardMaterial({ color: 0xdcbf8a, roughness: 0.85 });
  const brown = new THREE.MeshStandardMaterial({ color: 0x9a7a55, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.5 });
  const [w, d] = [52, 74.6];
  box(w, 4.4, d, dark, 0, 0, 0);
  box(w + 1, 5.4, d + 1, brown, 0, 4.4, 0);
  box(w + 1.6, 2.2, d + 1.6, sand, 0, 8.6, 0);
  box(w - 8, 2, d - 10, brown, 0, 10.6, 0);
  for (const [length, across, turn] of [[w, d, 0], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]]) {
    const at = (along, out, y) => [Math.cos(turn) * along + Math.sin(turn) * (across / 2 + out), y, -Math.sin(turn) * along + Math.cos(turn) * (across / 2 + out)];
    const names = ['TELEFONLAR', 'TILLA UZUK', 'KIYIM', 'ATIRLAR', 'POYABZAL', 'SOATLAR'].slice(0, Math.floor(length / 11));
    names.forEach((name, i) => {
      const along = (i - (names.length - 1) / 2) * (length / names.length);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(length / names.length - 1.2, 2.9), lit);
      panel.position.set(...at(along, 0.06, 1.6));
      panel.rotation.y = turn;
      group.add(panel);
      sign(name, 8, ['#11604f', '#1f2126', '#214b8f'][i % 3], '#ffffff', ...at(along, 0.6, 4.9), turn);
    });
    sign('URGANCH SAVDO UYI', 24, '#dcbf8a', '#2b4ea2', ...at(0, 0.9, 9.6).map((v, i) => (i === 1 ? 7.9 : v)), turn);
  }
  box(11, 5, 0.6, dark, 2, 11.5, d / 2 - 2);
  return group;
}

// White office block with tall pilasters on its long fronts.
function createOffice(THREE) {
  const { group, box, white } = kit(THREE);
  const glass = new THREE.MeshStandardMaterial({ ...createGlassTexture(THREE, 40, 5), roughness: 1, metalness: 1, emissive: 0xffffff, emissiveIntensity: 0.6 });
  const [w, d, h] = [81, 16.4, 13.5];
  box(w, h, d, glass, 0, 0, 0);
  box(w + 2.4, 3, d + 2.4, white, 0, h, 0);
  box(w + 1.4, 1.2, d + 1.4, white, 0, 0, 0);
  for (let i = 0; i <= 22; i++) for (const side of [-1, 1]) box(1, h, 1, white, -w / 2 + (i * w) / 22, 0, side * (d / 2 + 0.4));
  for (let i = 0; i <= 4; i++) for (const side of [-1, 1]) box(1, h, 1, white, side * (w / 2 + 0.4), 0, -d / 2 + (i * d) / 4);
  return group;
}

const BUILDERS = { bank: createBank, mall: createMall, store: createStore, office: createOffice };

export function placeLandmarks(THREE, scene, track) {
  for (const { type, position: [x, z], rotation } of track.landmarks) {
    const group = BUILDERS[type](THREE);
    group.position.set(x, 0, z);
    group.rotation.y = rotation;
    scene.add(group);
  }
}
