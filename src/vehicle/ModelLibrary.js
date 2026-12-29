import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Loaded once at start; every car on screen shares the same geometry.
const models = new Map();

export async function loadVehicleModels(names, onProgress = () => {}) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let done = 0;
  await Promise.all(names.map(async (name) => {
    try {
      const { scene } = await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + name + '.glb');
      scene.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry.userData.shared = true;
        object.material.userData.shared = true;
        object.castShadow = !object.material.transparent;
        object.receiveShadow = !object.material.transparent;
      });
      models.set(name, scene);
    } catch (error) {
      // The factory falls back to a procedural body, so the game stays playable.
      console.warn('Model yuklanmadi: ' + name, error);
    }
    onProgress(++done / names.length);
  }));
}

export function cloneVehicleModel(name) {
  return models.get(name)?.clone(true) ?? null;
}
