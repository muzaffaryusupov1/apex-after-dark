import { updatePlayerCar } from '../vehicle/VehicleFactory.js';

// See-through copy of the player's car that drives the recorded best lap.
export function createGhostCar(THREE, scene) {
  const car = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: 0x43d3f0, emissive: 0x1b7f96, transparent: true, opacity: 0.32, roughness: 0.4
  });
  material.userData.shared = true;
  car.visible = false;
  scene.add(car);
  let vehicleId = null;

  return {
    setVehicle(vehicle) {
      if (vehicleId === vehicle.id) return;
      vehicleId = vehicle.id;
      updatePlayerCar(THREE, car, vehicle, { headlights: false });
      car.traverse((object) => {
        if (!object.isMesh) return;
        if (!object.material.userData.shared) object.material.dispose();
        object.material = material;
        object.castShadow = false;
        object.receiveShadow = false;
      });
    },
    // spot: position from Ghost.js, or null to hide the car.
    update(spot) {
      car.visible = Boolean(spot);
      if (!spot) return;
      car.position.set(spot.x, 0, spot.z);
      car.rotation.y = spot.heading;
    }
  };
}
