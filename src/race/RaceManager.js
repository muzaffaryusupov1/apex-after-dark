function addBox(THREE, parent, width, height, depth, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createRivalCar(THREE, scene, color) {
  const rival = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, metalness: 0.68, roughness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x152630, metalness: 0.45, roughness: 0.2 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x080b0d, roughness: 0.95 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x9aa5aa, metalness: 0.8, roughness: 0.28 });

  addBox(THREE, rival, 2.02, 0.55, 4.1, bodyMat, 0, 0.72, 0);
  addBox(THREE, rival, 1.62, 0.65, 1.9, bodyMat, 0, 1.2, -0.32);
  addBox(THREE, rival, 1.52, 0.48, 1.4, glassMat, 0, 1.27, -0.38);

  for (const x of [-1.02, 1.02]) {
    for (const z of [-1.32, 1.32]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.27, 14), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(x, 0.42, z);
      rival.add(tire);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12), wheelMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.copy(tire.position);
      rival.add(hub);
    }
  }

  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.12, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xff3328 })
  );
  tail.position.set(0, 0.83, 2.08);
  rival.add(tail);
  scene.add(rival);
  return rival;
}

export function createRivalFleet(THREE, scene) {
  const colors = [0x176f9d, 0xd5a12c, 0x555b68];
  const lanes = [-2.25, 2.25, -2.25];
  const starts = [-0.012, -0.026, -0.04];
  const speeds = [178, 188, 198];

  return colors.map((color, index) => ({
    mesh: createRivalCar(THREE, scene, color),
    progressKm: starts[index],
    baseSpeed: speeds[index],
    lane: lanes[index],
    phase: index * 1.7
  }));
}

export function createFinishGate(THREE, scene) {
  const gate = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: 0xd6a04f,
    metalness: 0.55,
    roughness: 0.38,
    emissive: 0x2b1605
  });

  for (const x of [-7, 7]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.8, 0.28), material);
    post.position.set(x, 2.9, 0);
    gate.add(post);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.38, 0.42), material);
  beam.position.y = 5.65;
  gate.add(beam);

  const finishText = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 0.62, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xf5e5c6 })
  );
  finishText.position.set(0, 5.1, -0.24);
  gate.add(finishText);

  gate.visible = false;
  scene.add(gate);
  return gate;
}

export function updateRivalFleet({ bots, elapsed, dt, distance, curveAt }) {
  for (const bot of bots) {
    const pace = bot.baseSpeed + Math.sin(elapsed * 0.42 + bot.phase) * 5;
    bot.progressKm = Math.min(3, bot.progressKm + pace * dt / 3600);
    const relativeMeters = (bot.progressKm - distance) * 1000;
    bot.mesh.position.set(curveAt(bot.progressKm * 1000) * 0.18 + bot.lane, 0.02, 3.3 - relativeMeters);
    bot.mesh.rotation.y = -Math.cos(bot.progressKm * 1000 * 0.0009) * 0.012;
    bot.mesh.visible = relativeMeters > -420 && relativeMeters < 420;
  }
}

export function getRacePosition(distance, bots) {
  const standings = [{ progress: distance }, ...bots.map((bot) => ({ progress: bot.progressKm }))]
    .sort((a, b) => b.progress - a.progress);
  return standings.findIndex((entry) => entry.progress === distance) + 1;
}
