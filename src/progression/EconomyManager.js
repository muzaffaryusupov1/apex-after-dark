import { RETIRED_VEHICLES } from '../vehicle/VehicleCatalog.js';
import { MAX_UPGRADE_LEVEL, PAINT_COLORS, PAINT_PRICE, UPGRADES, upgradePrice } from '../vehicle/Tuning.js';

const STORAGE_KEY = 'apexSaveV1';
const STARTING_CREDITS = 1000;
const RACE_REWARDS = { 1: 1200, 2: 800, 3: 550, 4: 350 };

export function createEconomyManager(catalog) {
  const validIds = new Set(catalog.map((vehicle) => vehicle.id));
  const legacySelectedId = localStorage.getItem('apexSelectedVehicle');
  let save = null;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) save = JSON.parse(raw);
  } catch {
    save = null;
  }

  if (!save || typeof save !== 'object') {
    const selectedId = validIds.has(legacySelectedId) ? legacySelectedId : catalog[0].id;
    save = {
      credits: STARTING_CREDITS,
      ownedVehicleIds: [...new Set([catalog[0].id, selectedId])],
      selectedVehicleId: selectedId,
      racesCompleted: 0
    };
  }

  save.credits = Number.isFinite(save.credits) ? Math.max(0, Math.floor(save.credits)) : STARTING_CREDITS;

  // Removed cars are paid back together with everything spent on them.
  let refund = 0;
  for (const id of Array.isArray(save.ownedVehicleIds) ? new Set(save.ownedVehicleIds) : []) {
    if (!Object.hasOwn(RETIRED_VEHICLES, id)) continue;
    refund += RETIRED_VEHICLES[id];
    const { levels, paint } = save.tuning?.[id] || {};
    for (const upgrade of UPGRADES) {
      for (let level = 0; level < Math.min(MAX_UPGRADE_LEVEL, Number(levels?.[upgrade.id]) || 0); level++) refund += upgradePrice(level);
    }
    if (PAINT_COLORS.includes(paint)) refund += PAINT_PRICE;
  }
  save.credits += refund;

  save.ownedVehicleIds = Array.isArray(save.ownedVehicleIds)
    ? [...new Set(save.ownedVehicleIds.filter((id) => validIds.has(id)))]
    : [catalog[0].id];
  if (!save.ownedVehicleIds.includes(catalog[0].id)) save.ownedVehicleIds.unshift(catalog[0].id);
  if (!validIds.has(save.selectedVehicleId) || !save.ownedVehicleIds.includes(save.selectedVehicleId)) {
    save.selectedVehicleId = save.ownedVehicleIds.at(-1);
  }
  save.racesCompleted = Number.isFinite(save.racesCompleted) ? Math.max(0, Math.floor(save.racesCompleted)) : 0;

  // Saves from before tuning existed, or edited by hand, are cleaned up here.
  const storedTuning = save.tuning && typeof save.tuning === 'object' ? save.tuning : {};
  save.tuning = {};
  for (const id of save.ownedVehicleIds) {
    const stored = storedTuning[id] || {};
    const levels = {};
    for (const upgrade of UPGRADES) {
      const level = Math.floor(Number(stored.levels?.[upgrade.id]) || 0);
      levels[upgrade.id] = Math.min(MAX_UPGRADE_LEVEL, Math.max(0, level));
    }
    save.tuning[id] = { levels, paint: PAINT_COLORS.includes(stored.paint) ? stored.paint : null };
  }

  function getTuning(vehicleId) {
    const tuning = save.tuning[vehicleId];
    return { levels: { ...tuning?.levels }, paint: tuning?.paint ?? null };
  }

  function editTuning(vehicleId) {
    save.tuning[vehicleId] ||= { levels: {}, paint: null };
    return save.tuning[vehicleId];
  }

  function spend(price) {
    if (save.credits < price) return false;
    save.credits -= price;
    return true;
  }

  function buyUpgrade(vehicleId, upgradeId) {
    if (!isOwned(vehicleId) || !UPGRADES.some((upgrade) => upgrade.id === upgradeId)) return { success: false, reason: 'invalid' };
    const { levels } = editTuning(vehicleId);
    const price = upgradePrice(levels[upgradeId] || 0);
    if (price === null) return { success: false, reason: 'max-level' };
    if (!spend(price)) return { success: false, reason: 'insufficient-funds', missing: price - save.credits };
    levels[upgradeId] = (levels[upgradeId] || 0) + 1;
    persist();
    return { success: true };
  }

  function buyPaint(vehicleId, paint) {
    if (!isOwned(vehicleId) || !PAINT_COLORS.includes(paint)) return { success: false, reason: 'invalid' };
    const tuning = editTuning(vehicleId);
    if (tuning.paint === paint) return { success: false, reason: 'same-paint' };
    if (!spend(PAINT_PRICE)) return { success: false, reason: 'insufficient-funds', missing: PAINT_PRICE - save.credits };
    tuning.paint = paint;
    persist();
    return { success: true };
  }

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    localStorage.setItem('apexSelectedVehicle', save.selectedVehicleId);
  }

  function getState() {
    return { ...save, ownedVehicleIds: [...save.ownedVehicleIds] };
  }

  function isOwned(vehicleId) {
    return save.ownedVehicleIds.includes(vehicleId);
  }

  function purchase(vehicleId) {
    const vehicle = catalog.find((item) => item.id === vehicleId);
    if (!vehicle) return { success: false, reason: 'unknown-vehicle', state: getState() };
    if (isOwned(vehicleId)) return { success: false, reason: 'already-owned', state: getState() };
    const price = Math.max(0, Math.floor(vehicle.price || 0));
    if (save.credits < price) return { success: false, reason: 'insufficient-funds', state: getState() };

    save.credits -= price;
    save.ownedVehicleIds.push(vehicleId);
    save.selectedVehicleId = vehicleId;
    persist();
    return { success: true, vehicle, state: getState() };
  }

  function selectVehicle(vehicleId) {
    if (!isOwned(vehicleId)) return false;
    save.selectedVehicleId = vehicleId;
    persist();
    return true;
  }

  function awardRaceReward(position) {
    const amount = RACE_REWARDS[position] || RACE_REWARDS[4];
    save.credits += amount;
    save.racesCompleted += 1;
    persist();
    return { amount, state: getState() };
  }

  persist();

  return { refund, getState, isOwned, purchase, selectVehicle, awardRaceReward, getTuning, buyUpgrade, buyPaint };
}
