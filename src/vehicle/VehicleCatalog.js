// Ordered from slowest to fastest; the first car is free. "model" is a file in public/models.
// The sports car has none: SportBody.js builds it. Speeds stay close to the real cars.
export const VEHICLE_CATALOG = [
  {
    id: 'damaska', // Kept from its first name, so existing saves still work.
    name: 'CHUMOLI',
    category: 'KICHKINA, LEKIN CHAQQON',
    model: 'damas',
    price: 0,
    paintColor: 0xf2f3f5,
    hoodCamera: { y: 1.35, z: -1.8 },
    dimensions: { width: 1.62, length: 3.77 },
    stats: { speed: 44, acceleration: 38, handling: 52, braking: 55 },
    handling: {
      maxForwardSpeed: 140,
      maxBoostSpeed: 165,
      acceleration: 18,
      boostAcceleration: 32,
      steeringAngle: 0.8,
      grip: 5,
      braking: 90
    }
  },
  {
    id: 'neksa',
    name: 'NEKSA',
    category: 'XALQ SEDANI',
    model: 'nexia',
    price: 1200,
    paintColor: 0xf2f3f5,
    hoodCamera: { y: 1.2, z: -0.95 },
    dimensions: { width: 1.96, length: 4.39 },
    stats: { speed: 55, acceleration: 50, handling: 62, braking: 60 },
    handling: {
      maxForwardSpeed: 175,
      maxBoostSpeed: 200,
      acceleration: 23,
      boostAcceleration: 38,
      steeringAngle: 0.72,
      grip: 5.7,
      braking: 95
    }
  },
  {
    id: 'laseta',
    name: 'LASETA',
    category: 'KO‘CHA SPORTI',
    model: 'lacetti',
    price: 2800,
    paintColor: 0x176f9d,
    hoodCamera: { y: 1.25, z: -0.95 },
    dimensions: { width: 1.9, length: 4.75 },
    stats: { speed: 60, acceleration: 58, handling: 72, braking: 72 },
    handling: {
      maxForwardSpeed: 190,
      maxBoostSpeed: 215,
      acceleration: 27,
      boostAcceleration: 43,
      steeringAngle: 0.76,
      grip: 6.1,
      braking: 112
    }
  },
  {
    id: 'boron',
    name: 'BO‘RON',
    category: 'SUPERKAR',
    price: 25000,
    paintColor: 0xd5a12c,
    hoodCamera: { y: 1.12, z: -0.7 },
    dimensions: { width: 2.08, length: 4.45 },
    stats: { speed: 95, acceleration: 96, handling: 94, braking: 95 },
    handling: {
      maxForwardSpeed: 290,
      maxBoostSpeed: 320,
      acceleration: 40,
      boostAcceleration: 62,
      steeringAngle: 0.76,
      grip: 7.4,
      braking: 145
    }
  }
];

// Cars that were removed from the game; their owners get the money back.
export const RETIRED_VEHICLES = { 'apex-gt': 1500, 'nightfall-r': 2500, 'vortex-m': 3200, 'bmw-m5': 4800 };

export function getVehicleById(id) {
  return VEHICLE_CATALOG.find((vehicle) => vehicle.id === id) || VEHICLE_CATALOG[0];
}
