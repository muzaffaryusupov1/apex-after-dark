import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cloneVehicleModel } from './ModelLibrary.js';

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
    wheels.push({ pivot, spin, front: pivot.position.z < 0 });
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

  const paint = new THREE.MeshStandardMaterial({
    color: vehicle.paintColor ?? 0xb52e27,
    metalness: 0.68,
    roughness: 0.27
  });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x101e2a, metalness: 0.6, roughness: 0.08
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x080a0c, roughness: 0.94 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xaab5bd, metalness: 0.88, roughness: 0.22 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x101419, metalness: 0.45, roughness: 0.42 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x87939a, metalness: 0.9, roughness: 0.2 });
  const headlamp = new THREE.MeshBasicMaterial({ color: 0xe8f5ff });
  const taillamp = new THREE.MeshBasicMaterial({ color: 0xff2424 });

  const dimensions = vehicle.dimensions || { width: 2.02, length: 4.35, cabinWidth: 1.66 };
  const width = dimensions.width;
  const length = dimensions.length;
  const cabinWidth = dimensions.cabinWidth;
  const style = vehicle.modelKey || 'coupe';

  function addBox(w, h, d, material, x, y, z, rotation = null) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    if (rotation) mesh.rotation.set(rotation.x || 0, rotation.y || 0, rotation.z || 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    car.add(mesh);
    return mesh;
  }

  function addProfile(points, extrusionWidth, material, xOffset = 0) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], index) => {
      if (index === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: extrusionWidth,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.045,
      bevelThickness: 0.045,
      curveSegments: 8
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.y = Math.PI / 2;
    mesh.position.x = xOffset - extrusionWidth / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    car.add(mesh);
    return mesh;
  }

  // Sculpted side profile: the hood, cabin line and rear deck define each car's silhouette.
  const bodyProfile = style === 'muscle'
    ? [[-length/2,.43],[-length/2,.7],[-length/2+.25,.82],[-.95,.88],[.95,.9],[length/2-.25,.78],[length/2,.66],[length/2,.43]]
    : style === 'sedan'
      ? [[-length/2,.43],[-length/2,.68],[-length/2+.28,.82],[-1.25,.84],[1.35,.84],[length/2-.22,.76],[length/2,.64],[length/2,.43]]
      : style === 'track'
        ? [[-length/2,.42],[-length/2,.68],[-length/2+.22,.78],[-.95,.82],[1.15,.78],[length/2-.18,.7],[length/2,.6],[length/2,.42]]
        : [[-length/2,.42],[-length/2,.68],[-length/2+.24,.8],[-.95,.84],[.95,.82],[length/2-.22,.72],[length/2,.62],[length/2,.42]];
  addProfile(bodyProfile, width, paint);

  const cabinProfile = style === 'sedan'
    ? [[-.98,.78],[-.78,1.28],[-.43,1.52],[.38,1.52],[.98,.8]]
    : style === 'muscle'
      ? [[-.82,.8],[-.55,1.27],[-.2,1.48],[.42,1.48],[.92,.82]]
      : style === 'track'
        ? [[-.78,.77],[-.48,1.24],[-.16,1.43],[.48,1.4],[.9,.78]]
        : [[-.82,.78],[-.55,1.27],[-.2,1.5],[.42,1.48],[.9,.8]];
  addProfile(cabinProfile, cabinWidth, paint);

  // Side windows are separate dark glass panels, not painted-on details.
  const windowShape = new THREE.Shape();
  windowShape.moveTo(-.72, 1.02);
  windowShape.lineTo(-.48, 1.36);
  windowShape.lineTo(.3, 1.36);
  windowShape.lineTo(.72, 1.02);
  windowShape.closePath();
  const sideWindowGeometry = new THREE.ShapeGeometry(windowShape);
  for (const side of [-1, 1]) {
    const windowMesh = new THREE.Mesh(sideWindowGeometry, glass);
    windowMesh.rotation.y = side * Math.PI / 2;
    windowMesh.position.x = side * (cabinWidth / 2 + 0.012);
    windowMesh.castShadow = true;
    car.add(windowMesh);
  }

  // Windshield and rear glass follow the sloped roofline.
  addBox(cabinWidth * .9, .055, .76, glass, 0, 1.16, -.83, { x: -.58 });
  addBox(cabinWidth * .88, .05, .62, glass, 0, 1.15, .72, { x: .58 });

  // Front fascia: grille, lower intake and paired headlights.
  const frontZ = -length / 2 - .035;
  addBox(width * .72, .22, .055, dark, 0, .61, frontZ);
  addBox(width * .84, .1, .09, paint, 0, .48, frontZ - .025);
  addBox(width * .66, .045, .06, dark, 0, .39, frontZ - .02);

  if (style === 'sedan') {
    // Signature twin kidney grille treatment for the BMW M5.
    for (const x of [-.22, .22]) {
      addBox(.34, .38, .075, dark, x, .69, frontZ - .045);
      for (let bar = 0; bar < 5; bar++) {
        addBox(.018, .31, .018, chrome, x - .12 + bar * .06, .69, frontZ - .09);
      }
    }
    addBox(.12, .055, .025, chrome, 0, .93, frontZ - .035);
  } else if (style === 'track') {
    addBox(width * .78, .075, .08, dark, 0, .57, frontZ - .055);
    addBox(.08, .28, .06, paint, 0, .5, frontZ - .08);
  } else if (style === 'muscle') {
    addBox(width * .62, .28, .075, dark, 0, .68, frontZ - .05);
    addBox(width * .7, .045, .08, chrome, 0, .82, frontZ - .045);
  }

  for (const x of [-width * .36, width * .36]) {
    addBox(.42, .12, .055, headlamp, x, .6, frontZ - .055);
    addBox(.46, .13, .055, taillamp, x, .78, length / 2 + .035);
    if (headlights) addHeadlight(THREE, car, x, .62, frontZ);
  }

  // Side skirts, mirrors and door details add depth to the body.
  for (const side of [-1, 1]) {
    addBox(.09, .16, length * .55, dark, side * (width / 2 + .015), .43, 0);
    addBox(.2, .1, .28, paint, side * (cabinWidth / 2 + .12), 1.03, -.52, { z: side * -.12 });
    addBox(.045, .035, .18, chrome, side * (width / 2 + .025), .91, -.05);
    if (style === 'sedan') {
      addBox(.018, .28, .035, dark, side * (width / 2 + .012), .73, -.2);
      addBox(.018, .25, .035, dark, side * (width / 2 + .012), .73, .48);
    }
  }

  // Rear diffuser and exhausts.
  addBox(width * .78, .16, .12, dark, 0, .48, length / 2 + .025);
  const exhaustCount = style === 'sedan' || style === 'muscle' ? 4 : 2;
  for (let i = 0; i < exhaustCount; i++) {
    const x = (i - (exhaustCount - 1) / 2) * .34;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .09, 12), chrome);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, .43, length / 2 + .105);
    car.add(pipe);
  }

  if (style === 'track') {
    addBox(width * .82, .07, .16, dark, 0, 1.15, length * .37);
    for (const x of [-.68, .68]) addBox(.07, .34, .07, dark, x, 1.0, length * .37);
  } else if (style === 'muscle') {
    addBox(width * .86, .08, .18, paint, 0, .78, -length * .28);
  }

  mergeByMaterial(THREE, car);

  // pivot steers, spin rolls. Spokes make the rotation visible.
  const wheels = [];
  const wheelX = width / 2 - .1;
  const wheelZ = length * .32;
  for (const x of [-wheelX, wheelX]) {
    for (const z of [-wheelZ, wheelZ]) {
      const pivot = new THREE.Group();
      const spin = new THREE.Group();
      pivot.position.set(x, .43, z);
      pivot.add(spin);
      car.add(pivot);

      const addPart = (geometry, material) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = material === rubber;
        spin.add(mesh);
        return mesh;
      };
      addPart(new THREE.CylinderGeometry(.43, .43, .3, 24).rotateZ(Math.PI / 2), rubber);
      addPart(new THREE.CylinderGeometry(.3, .3, .306, 20).rotateZ(Math.PI / 2), dark);
      for (let spoke = 0; spoke < 5; spoke++) {
        addPart(new THREE.BoxGeometry(.32, .27, .06).translate(0, .14, 0).rotateX((spoke / 5) * Math.PI * 2), rim);
      }
      addPart(new THREE.CylinderGeometry(.07, .07, .33, 12).rotateZ(Math.PI / 2), chrome);
      mergeByMaterial(THREE, spin);
      wheels.push({ pivot, spin, front: z < 0 });
    }
  }

  car.userData.taillamp = taillamp;
  return wheels;
}

// Joins a group's direct child meshes into one mesh per material to cut draw calls.
function mergeByMaterial(THREE, group) {
  const byMaterial = new Map();
  for (const mesh of group.children.filter((child) => child.isMesh)) {
    mesh.updateMatrix();
    const geometry = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrix);
    if (!byMaterial.has(mesh.material)) byMaterial.set(mesh.material, []);
    byMaterial.get(mesh.material).push(geometry);
    mesh.geometry.dispose();
    group.remove(mesh);
  }
  for (const [material, geometries] of byMaterial) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    geometries.forEach((geometry) => geometry.dispose());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

export function animateWheels(wheels, speedMs, steer, dt) {
  for (const { pivot, spin, front } of wheels) {
    spin.rotation.x -= (speedMs / 0.43) * dt;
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
