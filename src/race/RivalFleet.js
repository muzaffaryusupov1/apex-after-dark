import { animateWheels, createPlayerCar } from '../vehicle/VehicleFactory.js';
import { getVehicleById } from '../vehicle/VehicleCatalog.js';

// Visual side of the rivals; their behaviour lives in RivalAI.js.
export function createRivalFleet(THREE, scene, rivals) {
  const cars = rivals.map(({ profile }) =>
    createPlayerCar(THREE, scene, { ...getVehicleById(profile.vehicleId), paintColor: profile.color }, { headlights: false }));

  return {
    update(dt) {
      cars.forEach(({ car, wheels }, i) => {
        const rival = rivals[i];
        car.position.set(rival.x, 0, rival.z);
        car.rotation.y = rival.heading;
        car.rotation.z = -rival.lateralSpeed * 0.008;
        animateWheels(wheels, rival.speed, rival.lateralSpeed * 0.1, dt);
      });
    }
  };
}
