import { animateWheels, createPlayerCar } from '../vehicle/VehicleFactory.js';
import { getVehicleById } from '../vehicle/VehicleCatalog.js';

// Visual side of the rivals; their behaviour lives in RivalAI.js. Cars are built the first time
// a race mode needs them and hidden when another mode is played.
export function createRivalFleet(THREE, scene, race) {
  const fleets = new Map();
  let shown = null;

  function build(roster) {
    return roster.map((rival) => {
      const vehicle = { ...getVehicleById(rival.profile.vehicleId), paintColor: rival.profile.color };
      return { rival, ...createPlayerCar(THREE, scene, vehicle, { headlights: false }) };
    });
  }

  return {
    update(dt) {
      const roster = race.roster();
      if (!fleets.has(roster)) fleets.set(roster, build(roster));
      const fleet = fleets.get(roster);
      if (shown !== fleet) {
        shown?.forEach(({ car }) => { car.visible = false; });
        shown = fleet;
      }
      for (const { rival, car, wheels } of fleet) {
        car.visible = race.rivals.includes(rival);
        car.position.set(rival.x, 0, rival.z);
        car.rotation.y = rival.heading;
        car.rotation.z = -rival.lateralSpeed * 0.008;
        animateWheels(wheels, rival.speed, rival.lateralSpeed * 0.1, dt);
      }
    }
  };
}
