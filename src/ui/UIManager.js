const OVERLAY_PANELS = ['mainMenu', 'pauseMenu', 'settingsMenu', 'countdownPanel', 'resultsMenu', 'garagePanel', 'modePanel'];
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

  const isLastBeforeKnockout = (race) => race.position === race.rivals.length + 1 && race.knockoutAt - race.elapsed < 8;

  function getDriveState(race) {
    if (race.wrongWay) return 'TESKARI YO‘NALISH!';
    if (race.drift?.chain > 0 && race.player.drifting) return Math.round(race.drift.chain) + ' × ' + race.drift.multiplier;
    if (isLastBeforeKnockout(race)) return 'SIZ OXIRGISIZ! ' + Math.ceil(race.knockoutAt - race.elapsed);
    if (notice && performance.now() < notice.until) return notice.text;
    if (race.player.drifting) return 'DRIFT · NITRO TO‘LYAPTI';
    if (race.player.boosting) return 'NITRO!';
    if (race.player.slipstream > 0.35) return 'HAVO YO‘LAGI · TEZLIK +';
    if (race.offRoad) return 'YO‘LDAN CHIQDINGIZ';
    if (race.player.speed < -1) return 'ORQAGA';
    return '';
  }

  // The first two values and the bar on top depend on the race mode.
  function updateModeHUD(race, checkpoints, ghostDelta) {
    const { mode } = race;
    const left = Math.max(0, race.knockoutAt - race.elapsed);
    if (mode.drift) {
      setText('positionLabel', 'OCHKO');
      setText('position', race.drift.score.toLocaleString('en-US').replaceAll(',', ' '));
    } else if (mode.ghost) {
      setText('positionLabel', 'ARVOH');
      setText('position', ghostDelta === null ? '—' : (ghostDelta > 0 ? '+' : '−') + Math.abs(ghostDelta).toFixed(2));
    } else {
      setText('positionLabel', 'O‘RIN');
      setText('position', race.position + ' / ' + (race.rivals.length + 1));
    }
    get('position').classList.toggle('ahead', mode.ghost === true && ghostDelta !== null && ghostDelta <= 0);

    if (mode.knockoutEvery) {
      setText('distanceLabel', 'CHIQISHGA');
      setText('raceDistance', left.toFixed(1) + ' S');
      setText('checkpointStatus', 'OXIRGI MASHINA CHIQADI');
      return 1 - left / mode.knockoutEvery;
    }
    const lap = Math.min(mode.laps, Math.max(1, Math.floor(race.progress / race.track.length) + 1));
    setText('distanceLabel', 'QOLDI');
    setText('raceDistance', (Math.max(0, race.totalDistance - race.progress) / 1000).toFixed(2) + ' KM');
    setText('checkpointStatus', mode.laps > 1 ? 'AYLANA ' + lap + ' / ' + mode.laps
      : race.checkpoint >= checkpoints - 1 ? 'SO‘NGGI QISM' : 'NAZORAT NUQTASI ' + race.checkpoint + ' / ' + checkpoints);
    return Math.min(1, Math.max(0, race.progress / race.totalDistance));
  }

  function updateRaceHUD(race, checkpoints, ghostDelta = null) {
    const progress = updateModeHUD(race, checkpoints, ghostDelta);
    const speed = Math.abs(race.player.speed);
    setText('time', formatTime(race.elapsed));
    setText('speed', String(Math.round(speed)).padStart(3, '0'));
    setText('driveState', getDriveState(race));
    get('driveState').classList.toggle('warning', race.wrongWay || isLastBeforeKnockout(race));
    get('raceProgressFill').style.width = progress * 100 + '%';
    get('meter').style.width = Math.min(100, (speed / 320) * 100) + '%';
    get('boostMeter').style.width = race.player.boost + '%';
  }

  return { get, setText, setOverlayPanel, hideOverlay, showNotice, updateCameraLabels, updateRaceHUD };
}
