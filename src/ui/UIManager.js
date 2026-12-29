const OVERLAY_PANELS = ['mainMenu', 'pauseMenu', 'settingsMenu', 'countdownPanel', 'resultsMenu', 'garagePanel'];
const CAMERA_NAMES = { chase: 'ORQADAN', cockpit: 'ICHKARIDAN' };

export const formatTime = (seconds) => {
  const hundredths = Math.floor(seconds * 100);
  const pad = (value) => String(value).padStart(2, '0');
  return pad(Math.floor(hundredths / 6000)) + ':' + pad(Math.floor(hundredths / 100) % 60) + '.' + pad(hundredths % 100);
};

export const formatMoney = (amount) => '$' + amount.toLocaleString('en-US').replaceAll(',', ' ');

export function createUIManager() {
  const get = (id) => document.getElementById(id);
  const setText = (id, text) => {
    const element = get(id);
    if (element.textContent !== text) element.textContent = text;
  };

  function setOverlayPanel(panelId) {
    get('overlay').style.display = '';
    get('overlay').dataset.panel = panelId;
    document.body.classList.toggle('in-race', panelId === 'countdownPanel');
    for (const id of OVERLAY_PANELS) get(id).classList.toggle('hidden', id !== panelId);
  }

  function hideOverlay() {
    get('overlay').style.display = 'none';
    document.body.classList.add('in-race');
  }

  function updateCameraLabels(defaultMode) {
    setText('cameraSetting', CAMERA_NAMES[defaultMode]);
  }

  let notice = null;
  function showNotice(text, duration = 1500) {
    notice = { text, until: performance.now() + duration };
  }

  function getDriveState(race) {
    if (race.wrongWay) return 'TESKARI YO‘NALISH!';
    if (notice && performance.now() < notice.until) return notice.text;
    if (race.player.drifting) return 'DRIFT · NITRO TO‘LYAPTI';
    if (race.player.boosting) return 'NITRO!';
    if (race.player.slipstream > 0.35) return 'HAVO YO‘LAGI · TEZLIK +';
    if (race.offRoad) return 'YO‘LDAN CHIQDINGIZ';
    if (race.player.speed < -1) return 'ORQAGA';
    return '';
  }

  function updateRaceHUD(race, checkpoints) {
    const progress = Math.min(1, Math.max(0, race.progress / race.totalDistance));
    const speed = Math.abs(race.player.speed);
    setText('position', race.position + ' / ' + (race.rivals.length + 1));
    setText('raceDistance', (Math.max(0, race.totalDistance - race.progress) / 1000).toFixed(2) + ' KM');
    setText('time', formatTime(race.elapsed));
    setText('checkpointStatus', race.checkpoint >= checkpoints - 1 ? 'SO‘NGGI QISM' : 'NAZORAT NUQTASI ' + race.checkpoint + ' / ' + checkpoints);
    setText('speed', String(Math.round(speed)).padStart(3, '0'));
    setText('driveState', getDriveState(race));
    get('driveState').classList.toggle('warning', race.wrongWay);
    get('raceProgressFill').style.width = progress * 100 + '%';
    get('meter').style.width = Math.min(100, (speed / 320) * 100) + '%';
    get('boostMeter').style.width = race.player.boost + '%';
  }

  return { get, setText, setOverlayPanel, hideOverlay, showNotice, updateCameraLabels, updateRaceHUD };
}
