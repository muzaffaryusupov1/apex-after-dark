const OVERLAY_PANELS = ['mainMenu', 'pauseMenu', 'settingsMenu', 'countdownPanel', 'resultsMenu', 'garagePanel'];

export function createUIManager() {
  const get = (id) => document.getElementById(id);

  function setOverlayPanel(panelId) {
    get('overlay').style.display = 'grid';
    get('overlay').classList.toggle('garage-mode', panelId === 'garagePanel');
    for (const id of OVERLAY_PANELS) {
      get(id).classList.toggle('hidden', id !== panelId);
    }
  }

  function updateCameraLabels(mode) {
    const label = mode === 'chase' ? 'CHASE' : 'COCKPIT';
    get('cameraMode').textContent = label + ' CAMERA · C TO SWITCH';
    const menuLabel = get('menuCamera');
    if (menuLabel) menuLabel.textContent = 'START CAMERA: ' + label + ' · PRESS C TO SWITCH';
  }

  function updateCameraSetting(mode) {
    const button = get('cameraSetting');
    if (button) button.textContent = mode.toUpperCase();
  }

  function setRaceProgress(progress) {
    get('raceProgressFill').style.width = progress + '%';
  }

  function setCheckpoint(checkpoint) {
    const status = get('checkpointStatus');
    status.textContent = checkpoint >= 6 ? 'FINAL SECTOR' : 'CHECKPOINT ' + checkpoint + ' / 6';
  }

  function updateRaceHUD({ position, distance, totalDistance, progress, elapsed }) {
    get('position').textContent = position + ' / 4';
    get('raceDistance').innerHTML = distance.toFixed(2) + ' <small>/ ' + totalDistance.toFixed(1) + ' KM</small>';
    get('raceProgressFill').style.width = progress + '%';
    get('time').textContent = String(Math.floor(elapsed / 60)).padStart(2, '0') + ':' + String(Math.floor(elapsed % 60)).padStart(2, '0');
  }

  return {
    setOverlayPanel,
    updateCameraLabels,
    updateCameraSetting,
    setRaceProgress,
    setCheckpoint,
    updateRaceHUD
  };
}
