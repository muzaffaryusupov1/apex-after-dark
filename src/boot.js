import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import './styles/style.css';
import { VEHICLE_CATALOG } from './vehicle/VehicleCatalog.js';
import { loadVehicleModels } from './vehicle/ModelLibrary.js';
import { loadSurfaces } from './world/SurfaceLibrary.js';

const loading = document.getElementById('loading');
const bar = document.getElementById('loadingBar');

async function boot() {
  const progress = [0, 0];
  const report = (part) => (value) => {
    progress[part] = value;
    bar.style.width = (progress[0] + progress[1]) * 50 + '%';
  };
  await Promise.all([
    loadVehicleModels(VEHICLE_CATALOG.map((vehicle) => vehicle.model).filter(Boolean), report(0)),
    loadSurfaces(report(1))
  ]);
  await import('./main.js');
  loading.remove();
}

boot().catch((error) => {
  console.error(error);
  document.getElementById('loadingText').textContent = 'O‘yin ochilmadi. Sahifani yangilang yoki boshqa brauzerda oching.';
});
