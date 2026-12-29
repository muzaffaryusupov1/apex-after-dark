import { decorateRoadsideEnvironment } from './RoadsideEnvironment.js';

export function createWorld(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08131d);
  scene.fog = new THREE.FogExp2(0x08131d, 0.012);

  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 500);
  camera.position.set(0, 5.3, 11);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0x9bb8d0, 0x17202a, 1.2));
  const moon = new THREE.DirectionalLight(0x9eb9d4, 1.7);
  moon.position.set(-8, 18, 5);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  scene.add(moon);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x20282e, roughness: 0.92 });
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x101c20, roughness: 1 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xd4d0bd, roughness: 0.8 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x58636a, metalness: 0.65, roughness: 0.42 });
  const amberReflectorMat = new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0x9b4b12, emissiveIntensity: 1.1, roughness: 0.35 });
  const blueReflectorMat = new THREE.MeshStandardMaterial({ color: 0x8bdcff, emissive: 0x14517a, emissiveIntensity: 1.0, roughness: 0.35 });
  const roadWidth = 12;
  const slabGeometry = new THREE.BoxGeometry(roadWidth, 0.18, 5.15);
  const edgeGeometry = new THREE.BoxGeometry(0.12, 0.012, 4.8);
  const railGeometry = new THREE.BoxGeometry(0.18, 0.55, 5);
  const reflectorGeometry = new THREE.BoxGeometry(0.07, 0.09, 0.14);
  const dashGeometry = new THREE.BoxGeometry(0.16, 0.015, 2.1);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 500), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.13, -180);
  ground.receiveShadow = true;
  scene.add(ground);

  const segments = [];
  for (let i = 0; i < 100; i++) {
    const z = -i * 5;
    const x = Math.sin(i * 0.055) * 5;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    scene.add(group);

    const slab = new THREE.Mesh(slabGeometry, roadMat);
    slab.position.y = -0.04;
    slab.receiveShadow = true;
    group.add(slab);

    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(edgeGeometry, lineMat);
      edge.position.set(side * 5.55, 0.06, 0);
      group.add(edge);

      const rail = new THREE.Mesh(railGeometry, railMat);
      rail.position.set(side * 6.5, 0.34, 0);
      group.add(rail);

      if (i % 2 === 0) {
        const reflector = new THREE.Mesh(
          reflectorGeometry,
          side < 0 ? amberReflectorMat : blueReflectorMat
        );
        reflector.position.set(side * 5.72, 0.09, 1.92);
        group.add(reflector);
      }
    }

    if (i % 2 === 0) {
      const dash = new THREE.Mesh(dashGeometry, lineMat);
      dash.position.set(0, 0.065, 0);
      group.add(dash);
    }
    segments.push(group);
  }

  decorateRoadsideEnvironment(THREE, segments);

  // Distant mountain silhouettes share geometry and materials.
  const mountainGeometry = new THREE.ConeGeometry(1, 1, 5);
  const mountainMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x15232d, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x1a2932, roughness: 1 })
  ];
  for (let i = 0; i < 28; i++) {
    const width = 8 + Math.random() * 8;
    const height = 8 + Math.random() * 18;
    const mountain = new THREE.Mesh(mountainGeometry, mountainMaterials[i % 2]);
    mountain.scale.set(width, height, width);
    mountain.position.set((i % 2 ? 1 : -1) * (24 + Math.random() * 30), height / 2 - 1, -25 - i * 13);
    scene.add(mountain);
  }

  // Shared lamp resources reduce repeated geometry/material allocation.
  const lampPoleGeometry = new THREE.CylinderGeometry(0.07, 0.11, 5, 8);
  const lampPoleMaterial = new THREE.MeshStandardMaterial({ color: 0x26343b, metalness: 0.6, roughness: 0.5 });
  const lampGlowGeometry = new THREE.SphereGeometry(0.13, 8, 8);
  const lampGlowMaterial = new THREE.MeshBasicMaterial({ color: 0xffd49a });

  // Roadside lamps. Only every fourth lamp uses dynamic point lights.
  for (let i = 0; i < 45; i++) {
    const z = -i * 11 - 8;
    const x = Math.sin((i * 2 + 1) * 0.055) * 5;
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(lampPoleGeometry, lampPoleMaterial);
      pole.position.set(x + side * 8, 2.5, z);
      scene.add(pole);

      const bulbPosition = new THREE.Vector3(x + side * 8, 4.7, z);
      if (i % 4 === 0) {
        const bulb = new THREE.PointLight(0xffc47b, side === -1 ? 18 : 10, 17, 2);
        bulb.position.copy(bulbPosition);
        scene.add(bulb);
      }

      const glow = new THREE.Mesh(lampGlowGeometry, lampGlowMaterial);
      glow.position.copy(bulbPosition);
      scene.add(glow);
    }
  }

  // Reflective roadside posts share one geometry and material.
  const roadsidePostGeometry = new THREE.BoxGeometry(0.12, 0.75, 0.12);
  const roadsidePostMaterial = new THREE.MeshStandardMaterial({ color: 0xb9c4c8, emissive: 0x18242a });
  for (let i = 0; i < 70; i++) {
    const z = -i * 7 - 5;
    const centerX = Math.sin(i * 0.7 * 0.055) * 5;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(roadsidePostGeometry, roadsidePostMaterial);
      post.position.set(centerX + side * 6.05, 0.38, z);
      scene.add(post);
    }
  }

  return { scene, camera, renderer, segments, shadowLight: moon };
}
