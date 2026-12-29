import { createPlayerCar, updatePlayerCar } from '../vehicle/VehicleFactory.js';

export function createGarageScene(THREE, initialVehicle, environment) {
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.background = new THREE.Color(0x080d14);
  scene.fog = new THREE.Fog(0x080d14, 18, 55);

  const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(7.5, 4.1, 9.5);
  camera.lookAt(0, 1.1, 0);

  const ambient = new THREE.HemisphereLight(0x9eb8d2, 0x2a3440, 2.4);
  scene.add(ambient);

  const keyLight = new THREE.SpotLight(0xffd6a0, 180, 30, Math.PI / 4, 0.55, 1.4);
  keyLight.position.set(-5, 9, 5);
  keyLight.target.position.set(0, 0, 0);
  scene.add(keyLight, keyLight.target);

  const rimLight = new THREE.SpotLight(0x5a9dce, 150, 28, Math.PI / 3, 0.6, 1.2);
  rimLight.position.set(5, 6, -5);
  rimLight.target.position.set(0, 0.5, 0);
  scene.add(rimLight, rimLight.target);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: 0x101820, metalness: 0.28, roughness: 0.62 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.08;
  floor.receiveShadow = true;
  scene.add(floor);

  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(4.4, 4.55, 0.24, 64),
    new THREE.MeshStandardMaterial({ color: 0x202b34, metalness: 0.72, roughness: 0.32 })
  );
  platform.position.y = 0.04;
  platform.receiveShadow = true;
  scene.add(platform);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(4.18, 0.035, 8, 96),
    new THREE.MeshBasicMaterial({ color: 0xeab66d })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.18;
  scene.add(ring);

  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 16),
    new THREE.MeshStandardMaterial({ color: 0x111c27, roughness: 0.95 })
  );
  backWall.position.set(0, 7, -11);
  scene.add(backWall);

  // Subtle vertical light strips give the showroom depth without distracting from the car.
  for (let i = -5; i <= 5; i++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 8, 0.045),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x34536a : 0x8a653b })
    );
    strip.position.set(i * 2.8, 4, -10.88);
    scene.add(strip);
  }

  const { car } = createPlayerCar(THREE, scene, initialVehicle, { headlights: false });
  car.position.set(0, 0.2, 0);
  car.rotation.y = Math.PI * 0.86;

  // The menu panel covers the left side, so the car is framed in the free space on the right.
  function resize(width, height) {
    camera.aspect = width / height;
    camera.setViewOffset(width, height, -width * 0.2, 0, width, height);
  }
  resize(innerWidth, innerHeight);

  return {
    scene,
    resize,
    camera,
    car,
    setVehicle(vehicle) {
      updatePlayerCar(THREE, car, vehicle, { headlights: false });
    },
    update(dt) {
      car.rotation.y += dt * 0.16;
    }
  };
}
