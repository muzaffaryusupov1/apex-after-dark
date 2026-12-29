// Best results per race mode, and the recorded lap behind the time trial ghost.
export function createRecords(trackId) {
  const key = (mode, vehicleId) => {
    // The one-lap race keeps the key it had before other modes existed.
    if (mode.id === 'sprint') return 'apexBestTime:v2:' + trackId;
    return 'apexBest:' + mode.id + ':' + trackId + (mode.perCar ? ':' + vehicleId : '');
  };
  const ghostKey = (vehicleId) => 'apexGhost:' + trackId + ':' + vehicleId;

  function get(mode, vehicleId) {
    return (mode.record && Number(localStorage.getItem(key(mode, vehicleId)))) || null;
  }

  // Returns true when the value is a new record.
  function submit(mode, vehicleId, value) {
    if (!mode.record || !value) return false;
    const previous = get(mode, vehicleId);
    if (previous && (mode.record === 'time' ? value >= previous : value <= previous)) return false;
    localStorage.setItem(key(mode, vehicleId), String(value));
    return true;
  }

  function getGhost(vehicleId) {
    try {
      return JSON.parse(localStorage.getItem(ghostKey(vehicleId)));
    } catch {
      return null;
    }
  }

  function saveGhost(vehicleId, data) {
    try {
      localStorage.setItem(ghostKey(vehicleId), JSON.stringify(data));
    } catch (error) {
      console.warn('Arvoh saqlanmadi', error);
    }
  }

  return { get, submit, getGhost, saveGhost };
}
