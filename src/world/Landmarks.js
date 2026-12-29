import { createLatticeTexture, createSignTexture } from './Textures.js';

// Stylised Tashkent landmarks. Each is built facing +z, towards the road.
function createTower(THREE) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3c9d2, metalness: 0.4, roughness: 0.5, emissive: 0x27406b, emissiveIntensity: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x3f8fd0, emissive: 0x2a86d8, emissiveIntensity: 1.6, roughness: 0.25 });
  const red = new THREE.MeshBasicMaterial({ color: 0xff4438 });
  const add = (geometry, material, y) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    group.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(3.2, 6, 105, 12), steel, 52);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const from = new THREE.Vector3(Math.cos(angle) * 30, 0, Math.sin(angle) * 30);
    const to = new THREE.Vector3(Math.cos(angle) * 3, 88, Math.sin(angle) * 3);
    const leg = add(new THREE.CylinderGeometry(1.3, 2.2, from.distanceTo(to), 8), steel, 0);
    leg.position.copy(from).lerp(to, 0.5);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  }
  add(new THREE.CylinderGeometry(9, 5, 7, 20), glass, 92);
  add(new THREE.CylinderGeometry(7, 9, 5, 20), steel, 98);
  add(new THREE.CylinderGeometry(6, 4, 5, 20), glass, 110);
  add(new THREE.CylinderGeometry(0.7, 2.4, 62, 10), steel, 140);
  add(new THREE.CylinderGeometry(0.75, 0.75, 6, 8), red, 158);
  add(new THREE.SphereGeometry(1.4, 10, 8), red, 172);
  return group;
}

function createHotel(THREE) {
  const group = new THREE.Group();
  const lattice = createLatticeTexture(THREE);
  lattice.repeat.set(5, 3);
  // The hotel's facade is an open book: a gentle curve facing the square.
  const facade = new THREE.Mesh(
    new THREE.CylinderGeometry(95, 95, 52, 32, 1, true, -0.38, 0.76),
    new THREE.MeshStandardMaterial({ map: lattice, emissiveMap: lattice, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.8, side: THREE.DoubleSide })
  );
  facade.position.set(0, 32, -95);
  group.add(facade);
  const concrete = new THREE.MeshStandardMaterial({ color: 0xa9a598, roughness: 0.9 });
  const add = (w, h, d, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), concrete);
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  add(64, 52, 5, 0, 32, -10);
  add(74, 6, 20, 0, 3, -4);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 5),
    new THREE.MeshBasicMaterial({ map: createSignTexture(THREE, 'O‘ZBEKISTON', '#101a2c', '#ffe2a0') })
  );
  sign.position.set(0, 61.5, 0);
  group.add(sign);
  return group;
}

function createDome(THREE) {
  const group = new THREE.Group();
  const tile = new THREE.MeshStandardMaterial({ color: 0x1fa0b5, emissive: 0x0b4d63, emissiveIntensity: 0.9, metalness: 0.25, roughness: 0.35 });
  const wall = new THREE.MeshStandardMaterial({ color: 0xd9c8a0, emissive: 0x5a4420, emissiveIntensity: 0.5, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24324a, emissive: 0xffb65c, emissiveIntensity: 0.5 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(27, 27, 9, 40), wall);
  drum.position.y = 4.5;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(27, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), tile);
  dome.scale.y = 0.62;
  dome.position.y = 9;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5, 4, 20), dark);
  crown.position.y = 26.5;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(4.8, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), tile);
  cap.position.y = 28.4;
  group.add(drum, dome, crown, cap);
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    const arch = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 0.5), dark);
    arch.position.set(Math.sin(angle) * 27, 3.6, Math.cos(angle) * 27);
    arch.rotation.y = angle;
    group.add(arch);
  }
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 3.75),
    new THREE.MeshBasicMaterial({ map: createSignTexture(THREE, 'CHORSU') })
  );
  sign.position.set(0, 11, 27.6);
  group.add(sign);
  return group;
}

const BUILDERS = { tower: [createTower, 34], hotel: [createHotel, 42], dome: [createDome, 32] };

export function placeLandmarks(THREE, scene, track) {
  return track.landmarks.map(({ type, at, side, distance }) => {
    const [build, radius] = BUILDERS[type];
    const point = track.pointAt(at * track.length, side * distance);
    const group = build(THREE);
    group.position.set(point.x, 0, point.z);
    group.rotation.y = point.heading - (side * Math.PI) / 2;
    scene.add(group);
    return { x: point.x, z: point.z, radius };
  });
}
