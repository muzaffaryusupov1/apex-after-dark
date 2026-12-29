export function updatePlayerCar(THREE, car, vehicle = {}) {
  car.traverse((object) => {
    if (!object.isMesh && !object.isLight) return;
    object.geometry?.dispose();
    if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
    else object.material?.dispose();
  });
  car.clear();

  const paint = new THREE.MeshStandardMaterial({
    color: vehicle.paintColor ?? 0xb52e27,
    metalness: 0.72,
    roughness: 0.28
  });
  const glass = new THREE.MeshStandardMaterial({ color: 0x172c39, metalness: 0.45, roughness: 0.16 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x080b0d, roughness: 0.95 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x9aa5aa, metalness: 0.85, roughness: 0.25 });

  function addBox(width, height, depth, material, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    car.add(mesh);
    return mesh;
  }

  const body = vehicle.bodyScale || [2.05, 0.55, 4.2];
  const cabin = vehicle.cabinScale || [1.65, 0.68, 1.95];
  addBox(...body, paint, 0, 0.72, 0);
  addBox(...cabin, paint, 0, 1.22, -0.35);
  const windshield = addBox(cabin[0] * 0.94, cabin[1] * 0.78, cabin[2] * 0.74, glass, 0, 1.28, -0.43);
  windshield.rotation.x = -0.12;
  addBox(body[0] * 0.88, 0.12, 0.5, paint, 0, 0.98, -body[2] * 0.42);
  addBox(body[0] * 0.88, 0.12, 0.45, paint, 0, 0.98, body[2] * 0.43);

  for (const x of [-0.76, 0.76]) {
    const headlight = new THREE.SpotLight(0xe6f2ff, 95, 48, 0.34, 0.55, 1.2);
    headlight.position.set(x, 0.8, -body[2] / 2);
    headlight.target.position.set(x * 0.8, 0.2, -28);
    car.add(headlight, headlight.target);

    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.13, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xeaf5ff })
    );
    lamp.position.set(x, 0.83, -body[2] / 2 - 0.07);
    car.add(lamp);

    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.13, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xff2c22 })
    );
    tail.position.set(x, 0.82, body[2] / 2 + 0.02);
    car.add(tail);
  }

  const wheels = [];
  for (const x of [-1.03, 1.03]) {
    for (const z of [-body[2] * 0.32, body[2] * 0.32]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.28, 18), rubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.43, z);
      wheel.castShadow = true;
      car.add(wheel);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.29, 12), rim);
      hub.rotation.z = Math.PI / 2;
      hub.position.copy(wheel.position);
      car.add(hub);
      wheels.push(wheel);
    }
  }

  car.userData.vehicleId = vehicle.id || 'apex-gt';
  return wheels;
}

export function createPlayerCar(THREE, scene, vehicle) {
  const car = new THREE.Group();
  scene.add(car);
  car.position.set(0, 0, 3.3);
  const wheels = updatePlayerCar(THREE, car, vehicle);
  return { car, wheels };
}
