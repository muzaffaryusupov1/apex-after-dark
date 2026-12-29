import { cloneVehicleModel } from './ModelLibrary.js';
import { SPORT_WHEELS, createSportBody } from './SportBody.js';

const MODEL_SCALE = 1.06;

function disposeCar(car) {
  car.traverse((object) => {
    if (!object.isMesh && !object.isLight) return;
    if (object.isLight) object.dispose();
    if (!object.geometry?.userData.shared) object.geometry?.dispose();
    if (!object.material?.userData.shared) object.material?.dispose();
  });
  car.clear();
}

function addHeadlight(THREE, car, x, y, z) {
  const light = new THREE.SpotLight(0xe6f2ff, 110, 60, 0.34, 0.6, 1.2);
  light.position.set(x, y, z);
  light.target.position.set(x * .8, .2, -28);
  car.add(light, light.target);
}

// Prepares a loaded model: own paint and tail lamps, shared everything else.
function assembleModel(THREE, car, model, vehicle, headlights) {
  const own = new Map();
  model.traverse((object) => {
    if (!object.isMesh || !['paint', 'tail'].includes(object.material.name)) return;
    if (!own.has(object.material.name)) {
      const material = object.material.clone();
      material.userData = {};
      own.set(object.material.name, material);
    }
    object.material = own.get(object.material.name);
  });
  own.get('paint')?.color.setHex(vehicle.paintColor);
  const body = new THREE.Group();
  body.scale.setScalar(MODEL_SCALE);
  body.add(model);
  car.add(body);

  const wheels = [];
  for (const wheel of model.children.filter((child) => child.name.startsWith('wheel_'))) {
    const pivot = new THREE.Group();
    const spin = new THREE.Group();
    pivot.position.copy(wheel.position);
    wheel.position.set(0, 0, 0);
    spin.add(wheel);
    pivot.add(spin);
    model.add(pivot);
    wheels.push({ pivot, spin, front: pivot.position.z < 0, radius: pivot.position.y * MODEL_SCALE });
  }
  if (headlights) {
    for (const side of [-1, 1]) addHeadlight(THREE, car, side * vehicle.dimensions.width * .36, .62, -vehicle.dimensions.length / 2);
  }
  car.userData.taillamp = own.get('tail');
  setBrakeLights(car, false);
  return wheels;
}

export function updatePlayerCar(THREE, car, vehicle = {}, { headlights = true } = {}) {
  disposeCar(car);
  const model = vehicle.model && cloneVehicleModel(vehicle.model);
  if (model) return assembleModel(THREE, car, model, vehicle, headlights);

  // The sports car is built in code. It also stands in for a model that failed to load.
  const { body, wheel, taillamp } = createSportBody(THREE, vehicle.paintColor);
  car.add(body);
  const wheels = [];
  for (const z of [SPORT_WHEELS.front, SPORT_WHEELS.rear]) {
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      const spin = new THREE.Group();
      pivot.position.set(side * SPORT_WHEELS.x, SPORT_WHEELS.radius, z);
      spin.add(...wheel());
      pivot.add(spin);
      car.add(pivot);
      wheels.push({ pivot, spin, front: z < 0, radius: SPORT_WHEELS.radius });
    }
  }
  if (headlights) for (const side of [-1, 1]) addHeadlight(THREE, car, side * 0.7, 0.6, -2.2);
  car.userData.taillamp = taillamp;
  setBrakeLights(car, false);
  return wheels;
}

export function animateWheels(wheels, speedMs, steer, dt) {
  for (const { pivot, spin, front, radius } of wheels) {
    spin.rotation.x -= (speedMs / radius) * dt;
    if (front) pivot.rotation.y = -steer * 0.42;
  }
}

export function setBrakeLights(car, on) {
  const lamp = car.userData.taillamp;
  if (!lamp) return;
  if (lamp.emissive) lamp.emissiveIntensity = on ? 1.6 : 0.22;
  else lamp.color.setHex(on ? 0xff3a30 : 0x8a1010);
}

export function createPlayerCar(THREE, scene, vehicle, options) {
  const car = new THREE.Group();
  scene.add(car);
  const wheels = updatePlayerCar(THREE, car, vehicle, options);
  return { car, wheels };
}
