export const VEHICLE_CATALOG = [
  {
    id: 'apex-gt',
    name: 'APEX GT',
    category: 'STREET COUPE',
    modelKey: 'coupe',
    price: 0,
    paintColor: 0xb52e27,
    dimensions: { width: 2.02, length: 4.35, cabinWidth: 1.62 },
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
    modelKey: 'track',
    price: 2500,
    paintColor: 0x176f9d,
    dimensions: { width: 1.98, length: 4.42, cabinWidth: 1.56 },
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
    modelKey: 'muscle',
    price: 3200,
    paintColor: 0xc28a32,
    dimensions: { width: 2.12, length: 4.62, cabinWidth: 1.68 },
    stats: { speed: 84, acceleration: 92, handling: 68, braking: 78 },
    handling: {
      maxForwardSpeed: 218,
      acceleration: 43,
      steeringAngle: 0.68,
      grip: 5.0,
      braking: 116
    }
  },
  {
    id: 'bmw-m5',
    name: 'BMW M5',
    category: 'PERFORMANCE SEDAN',
    modelKey: 'sedan',
    price: 4800,
    paintColor: 0x20252b,
    dimensions: { width: 2.08, length: 4.95, cabinWidth: 1.72 },
    stats: { speed: 92, acceleration: 90, handling: 83, braking: 88 },
    handling: {
      maxForwardSpeed: 245,
      acceleration: 42,
      steeringAngle: 0.75,
      grip: 6.0,
      braking: 124
    }
  }
];

export function getVehicleById(id) {
  return VEHICLE_CATALOG.find((vehicle) => vehicle.id === id) || VEHICLE_CATALOG[0];
}
