export const VEHICLE_CATALOG = [
  {
    id: 'apex-gt',
    name: 'APEX GT',
    category: 'STREET COUPE',
    price: 0,
    paintColor: 0xb52e27,
    bodyScale: [2.05, 0.55, 4.2],
    cabinScale: [1.65, 0.68, 1.95],
    stats: { speed: 88, acceleration: 78, handling: 76, braking: 74 },
    handling: {
      maxForwardSpeed: 225,
      acceleration: 36,
      steeringAngle: 0.72,
      grip: 5.6,
      braking: 112
    }
  },
  {
    id: 'nightfall-r',
    name: 'NIGHTFALL R',
    category: 'TRACK SPORT',
    price: 2500,
    paintColor: 0x176f9d,
    bodyScale: [1.98, 0.48, 4.35],
    cabinScale: [1.55, 0.58, 1.8],
    stats: { speed: 95, acceleration: 84, handling: 88, braking: 86 },
    handling: {
      maxForwardSpeed: 238,
      acceleration: 39,
      steeringAngle: 0.78,
      grip: 6.2,
      braking: 120
    }
  },
  {
    id: 'vortex-m',
    name: 'VORTEX M',
    category: 'STREET MUSCLE',
    price: 3200,
    paintColor: 0xc28a32,
    bodyScale: [2.14, 0.62, 4.55],
    cabinScale: [1.72, 0.7, 2.0],
    stats: { speed: 84, acceleration: 92, handling: 68, braking: 78 },
    handling: {
      maxForwardSpeed: 218,
      acceleration: 43,
      steeringAngle: 0.68,
      grip: 5.0,
      braking: 116
    }
  }
];

export function getVehicleById(id) {
  return VEHICLE_CATALOG.find((vehicle) => vehicle.id === id) || VEHICLE_CATALOG[0];
}
