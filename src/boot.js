import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import './styles/style.css';
import { VEHICLE_CATALOG } from './vehicle/VehicleCatalog.js';
import { loadVehicleModels } from './vehicle/ModelLibrary.js';

const loading = document.getElementById('loading');
const bar = document.getElementById('loadingBar');

async function boot() {
  await loadVehicleModels(
    VEHICLE_CATALOG.map((vehicle) => vehicle.model).filter(Boolean),
    (progress) => { bar.style.width = progress * 100 + '%'; }
  );
  await import('./main.js');
  loading.remove();
}

boot().catch((error) => {
  console.error(error);
  document.getElementById('loadingText').textContent = 'O‘yin ochilmadi. Sahifani yangilang yoki boshqa brauzerda oching.';
});
