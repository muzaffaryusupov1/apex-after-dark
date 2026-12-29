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
  save.ownedVehicleIds = Array.isArray(save.ownedVehicleIds)
    ? [...new Set(save.ownedVehicleIds.filter((id) => validIds.has(id)))]
    : [catalog[0].id];
  if (!save.ownedVehicleIds.includes(catalog[0].id)) save.ownedVehicleIds.unshift(catalog[0].id);
  if (!validIds.has(save.selectedVehicleId) || !save.ownedVehicleIds.includes(save.selectedVehicleId)) {
    save.selectedVehicleId = save.ownedVehicleIds[0];
  }
  save.racesCompleted = Number.isFinite(save.racesCompleted) ? Math.max(0, Math.floor(save.racesCompleted)) : 0;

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

  return { getState, isOwned, purchase, selectVehicle, awardRaceReward };
}
