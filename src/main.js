import * as THREE from 'three';
import { VEHICLE_CONFIG } from './vehicle/VehicleConfig.js';
import { animateWheels, createPlayerCar, setBrakeLights, updatePlayerCar } from './vehicle/VehicleFactory.js';
import { VEHICLE_CATALOG, getVehicleById } from './vehicle/VehicleCatalog.js';
import { MAX_UPGRADE_LEVEL, PAINT_COLORS, PAINT_PRICE, UPGRADES, applyTuning, upgradePrice } from './vehicle/Tuning.js';
import { createTrack } from './world/Track.js';
import { URGENCH_TRACK } from './world/tracks/urgench.js';
import { createWorld } from './world/WorldBuilder.js';
import { createInputManager } from './input/InputManager.js';
import { createCameraController } from './camera/CameraController.js';
import { CHECKPOINTS, createRaceSimulation } from './race/RaceSimulation.js';
import { createLaunchTimer } from './race/LaunchStart.js';
import { MEDAL_NAMES, RACE_MODES, getRaceMode, resultRank } from './race/RaceModes.js';
import { createGhost, createGhostRecorder } from './race/Ghost.js';
import { createGhostCar } from './race/GhostCar.js';
import { createRivalFleet } from './race/RivalFleet.js';
import { createParticles } from './effects/Particles.js';
import { createUIManager, formatMoney, formatTime } from './ui/UIManager.js';
import { createMinimap } from './ui/Minimap.js';
import { createGarageScene } from './garage/GarageScene.js';
import { createEconomyManager } from './progression/EconomyManager.js';
import { createRecords } from './progression/Records.js';
import { createAudioManager } from './audio/AudioManager.js';
import { ENGINE_PROFILES } from './audio/EngineProfiles.js';
import { createGraphicsManager } from './graphics/GraphicsManager.js';
import { createMobileDisplay } from './mobile/MobileDisplay.js';

const track = createTrack(URGENCH_TRACK);
const world = createWorld(THREE, track);
const { scene, camera, renderer } = world;
const graphics = createGraphicsManager({ THREE, renderer, shadowLight: world.shadowLight, setDetail: world.setDetail });
const economy = createEconomyManager(VEHICLE_CATALOG);
const audio = createAudioManager();
const ui = createUIManager();
const { get, setText } = ui;

let selectedVehicle = getVehicleById(economy.getState().selectedVehicleId);
let previewVehicleIndex = 0;
const tunedConfig = (vehicle) => applyTuning({ ...VEHICLE_CONFIG, ...vehicle.handling }, economy.getTuning(vehicle.id).levels);
const paintedVehicle = (vehicle) => ({ ...vehicle, paintColor: economy.getTuning(vehicle.id).paint ?? vehicle.paintColor });
let vehicleConfig = tunedConfig(selectedVehicle);
audio.setEngine(ENGINE_PROFILES[selectedVehicle.id]);
const playerCar = createPlayerCar(THREE, scene, paintedVehicle(selectedVehicle));

const { car } = playerCar;
let { wheels } = playerCar;

const race = createRaceSimulation(track);
const rivalFleet = createRivalFleet(THREE, scene, race);
const ghostCar = createGhostCar(THREE, scene);
const garage = createGarageScene(THREE, paintedVehicle(selectedVehicle), world.environment);
const cameraController = createCameraController({ THREE, camera });
const particles = createParticles(THREE, scene);
const launchTimer = createLaunchTimer();
const minimap = createMinimap(get('minimap'), track);
const records = createRecords(track.id);

let raceMode = getRaceMode('sprint');
let ghost = null;
let ghostRecorder = null;
let lastKnockoutCue = 0;
let gameState = 'menu';
let cameraMode = 'chase';
let defaultCameraMode = 'chase';
let settingsReturnState = 'menu';
let pausedFromState = 'playing';
let countdownEndsAt = 0;
let countdownLeft = 0;
let lastCountdownCue = 3;
let last = performance.now();
let lastHudUpdate = 0;
let lastImpactAt = 0;
let mobileDisplay = null;

const updateCameraLabels = () => ui.updateCameraLabels(defaultCameraMode);

function resetRace(mode) {
  race.setMode(mode);
  ghost = null;
  ghostRecorder = null;
  if (mode.ghost) {
    ghost = createGhost(records.getGhost(selectedVehicle.id));
    ghostRecorder = createGhostRecorder();
    if (ghost) ghostCar.setVehicle(selectedVehicle);
  }
  ghostCar.update(null);
  particles.clear();
  cameraController.snap(race.player);
}

if (economy.refund > 0) {
  setText('menuNotice', 'Eski mashinalar garajdan olindi. Hisobingizga ' + formatMoney(economy.refund) + ' qaytdi.');
}

function showMainMenu() {
  gameState = 'menu';
  const best = records.get(getRaceMode('sprint'));
  setText('menuVehicle', selectedVehicle.name);
  setText('menuCredits', formatMoney(economy.getState().credits));
  setText('menuBest', best ? formatTime(best) : '—');
  ui.setOverlayPanel('mainMenu');
  updateCameraLabels();
}

// The menu shows the player's car in front of the start gate, with the rivals behind it.
const menuCamera = new THREE.PerspectiveCamera(34, 1, 0.1, 1200);
const menuSpot = track.pointAt(7, 0.5);

function resizeMenuCamera() {
  menuCamera.aspect = innerWidth / innerHeight;
  menuCamera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.17, 0, innerWidth, innerHeight);
}
resizeMenuCamera();

function renderMenuScene(now) {
  const angle = menuSpot.heading + Math.PI - 0.62 + Math.sin(now * 0.00022) * 0.28;
  car.position.set(menuSpot.x, 0, menuSpot.z);
  car.rotation.set(0, menuSpot.heading, 0);
  rivalFleet.update(0);
  world.follow(menuSpot.x, menuSpot.z, menuSpot.heading);
  menuCamera.position.set(menuSpot.x + Math.sin(angle) * 8.2, 1.55, menuSpot.z + Math.cos(angle) * 8.2);
  menuCamera.lookAt(menuSpot.x, 1.05, menuSpot.z);
  graphics.render(scene, menuCamera);
}

function returnToMenu() {
  // The menu always shows the ordinary rivals on the grid.
  resetRace(getRaceMode('sprint'));
  showMainMenu();
}

// --- Garage -----------------------------------------------------------------

function updateGaragePreview() {
  const vehicle = VEHICLE_CATALOG[previewVehicleIndex];
  const owned = economy.isOwned(vehicle.id);
  const selected = vehicle.id === selectedVehicle.id;
  garage.setVehicle(paintedVehicle(vehicle));
  setText('garageCategory', vehicle.category);
  setText('garageVehicleName', vehicle.name);
  setText('garageVehicleCount', (previewVehicleIndex + 1) + ' / ' + VEHICLE_CATALOG.length);
  const { levels } = economy.getTuning(vehicle.id);
  for (const { id, stat } of UPGRADES) {
    const bar = 'stat' + stat[0].toUpperCase() + stat.slice(1);
    get(bar).style.width = Math.min(100, vehicle.stats[stat] + (levels[id] || 0) * 4) + '%';
  }
  get('openTuning').disabled = !owned;
  get('garageSelect').disabled = selected;
  setText('garageSelect', selected ? 'TANLANGAN' : owned ? 'TANLASH' : 'SOTIB OLISH');
  setText('garageVehiclePrice', owned ? 'SIZNIKI' : 'NARXI: ' + formatMoney(vehicle.price));
  setText('garageSelectedStatus', '');
  setText('garageCredits', formatMoney(economy.getState().credits));
}

function openGarage() {
  gameState = 'garage';
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.indexOf(selectedVehicle));
  showTuning(false);
  updateGaragePreview();
  ui.setOverlayPanel('garagePanel');
}

function browseGarage(step) {
  previewVehicleIndex = (previewVehicleIndex + step + VEHICLE_CATALOG.length) % VEHICLE_CATALOG.length;
  updateGaragePreview();
}

function selectGarageVehicle() {
  const vehicle = VEHICLE_CATALOG[previewVehicleIndex];
  if (!economy.isOwned(vehicle.id)) {
    if (!economy.purchase(vehicle.id).success) {
      const missing = vehicle.price - economy.getState().credits;
      setText('garageSelectedStatus', 'PUL YETMAYDI · YANA ' + formatMoney(missing) + ' KERAK');
      return;
    }
  } else {
    economy.selectVehicle(vehicle.id);
  }
  selectedVehicle = vehicle;
  refreshPlayerVehicle();
  updateGaragePreview();
}

function refreshPlayerVehicle() {
  wheels = updatePlayerCar(THREE, car, paintedVehicle(selectedVehicle));
  vehicleConfig = tunedConfig(selectedVehicle);
  audio.setEngine(ENGINE_PROFILES[selectedVehicle.id]);
}

// --- Tuning -----------------------------------------------------------------

let previewPaint = null;

function currentPaint() {
  return paintedVehicle(VEHICLE_CATALOG[previewVehicleIndex]).paintColor;
}

// Trying a colour is free; only the buy button spends money.
function tryPaint(color) {
  previewPaint = color === currentPaint() ? null : color;
  garage.setVehicle({ ...VEHICLE_CATALOG[previewVehicleIndex], paintColor: color });
  setText('tuningStatus', '');
  updateTuning();
}

function buyPreviewPaint() {
  if (previewPaint === null) return;
  finishTuningPurchase(economy.buyPaint(VEHICLE_CATALOG[previewVehicleIndex].id, previewPaint), 'RANG SOTIB OLINDI', true);
}

function showTuning(open) {
  if (previewPaint !== null) {
    previewPaint = null;
    garage.setVehicle(paintedVehicle(VEHICLE_CATALOG[previewVehicleIndex]));
  }
  get('garageTuning').classList.toggle('hidden', !open);
  get('garageShop').classList.toggle('hidden', open);
  if (open) updateTuning();
  setText('tuningStatus', '');
}

function finishTuningPurchase(result, message, isPaint = false) {
  if (result.success) {
    if (isPaint) previewPaint = null;
    refreshPlayerVehicle();
    updateGaragePreview();
    // Buying an upgrade must not drop the colour that is being tried on.
    if (previewPaint !== null) garage.setVehicle({ ...VEHICLE_CATALOG[previewVehicleIndex], paintColor: previewPaint });
    updateTuning();
    setText('tuningStatus', message);
  } else if (result.reason === 'insufficient-funds') {
    setText('tuningStatus', 'PUL YETMAYDI · YANA ' + formatMoney(result.missing) + ' KERAK');
  }
}

const upgradeRows = UPGRADES.map((upgrade) => {
  const row = document.createElement('div');
  row.className = 'upgrade-row';
  row.innerHTML = `<div><strong>${upgrade.name}</strong><small>${upgrade.effect}</small></div>
    <div class="upgrade-pips">${'<i></i>'.repeat(MAX_UPGRADE_LEVEL)}</div><button type="button"></button>`;
  const button = row.querySelector('button');
  button.addEventListener('click', () => finishTuningPurchase(
    economy.buyUpgrade(VEHICLE_CATALOG[previewVehicleIndex].id, upgrade.id), upgrade.name + ' KUCHAYTIRILDI'));
  get('tuningUpgrades').append(row);
  return { upgrade, button, pips: [...row.querySelectorAll('i')] };
});

const paintButtons = PAINT_COLORS.map((color, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.style.setProperty('--paint', '#' + color.toString(16).padStart(6, '0'));
  button.setAttribute('aria-label', 'Rang ' + (index + 1));
  button.addEventListener('click', () => tryPaint(color));
  get('tuningPaints').append(button);
  return { color, button };
});

function updateTuning() {
  const vehicle = VEHICLE_CATALOG[previewVehicleIndex];
  const { levels } = economy.getTuning(vehicle.id);
  setText('tuningVehicle', vehicle.name);
  for (const { upgrade, button, pips } of upgradeRows) {
    const level = levels[upgrade.id] || 0;
    const price = upgradePrice(level);
    pips.forEach((pip, i) => pip.classList.toggle('on', i < level));
    button.disabled = price === null;
    button.textContent = price === null ? 'MAKS' : formatMoney(price);
    button.setAttribute('aria-label', upgrade.name + ', daraja ' + level + ' / ' + MAX_UPGRADE_LEVEL + ', ' + button.textContent);
  }
  for (const { color, button } of paintButtons) {
    button.setAttribute('aria-pressed', String(color === (previewPaint ?? currentPaint())));
    button.classList.toggle('owned', color === currentPaint());
  }
  get('buyPaint').disabled = previewPaint === null;
  setText('buyPaint', previewPaint === null ? 'RANG TANLANG' : 'RANGNI OLISH · ' + formatMoney(PAINT_PRICE));
}

// --- Race modes ---------------------------------------------------------------

const formatScore = (score) => score.toLocaleString('en-US').replaceAll(',', ' ');
const formatRecord = (mode, value) => (mode.record === 'score' ? formatScore(value) : formatTime(value));

const modeCards = RACE_MODES.map((mode) => {
  const card = document.createElement('button');
  card.className = 'mode-card';
  card.innerHTML = `<strong>${mode.name}</strong><span>${mode.text}</span><small><b>${formatMoney(mode.rewards[0])}</b><i></i></small>`;
  card.addEventListener('click', () => chooseMode(mode));
  get('modeList').append(card);
  return { mode, card, best: card.querySelector('i') };
});

function showModes() {
  returnToMenu();
  for (const { mode, card, best } of modeCards) {
    const locked = Boolean(mode.requires) && !economy.isOwned(mode.requires);
    const record = records.get(mode, selectedVehicle.id);
    card.classList.toggle('locked', locked);
    best.textContent = locked ? getVehicleById(mode.requires).name + ' kerak' : record ? 'Rekord ' + formatRecord(mode, record) : '';
  }
  setText('modeStatus', '');
  ui.setOverlayPanel('modePanel');
}

function chooseMode(mode) {
  if (mode.requires && selectedVehicle.id !== mode.requires) {
    const vehicle = getVehicleById(mode.requires);
    if (!economy.selectVehicle(vehicle.id)) {
      setText('modeStatus', 'Bu poyga uchun ' + vehicle.name + ' kerak. Uni garajdan ' + formatMoney(vehicle.price) + ' ga olasiz.');
      return;
    }
    selectedVehicle = vehicle;
    refreshPlayerVehicle();
  }
  raceMode = mode;
  startRace();
}

function countdownText(mode) {
  if (mode.knockoutEvery) return 'HAR ' + mode.knockoutEvery + ' SONIYADA OXIRGI MASHINA CHIQADI';
  if (mode.drift) return 'BURILISHDA QO‘L TORMOZINI BOSIB SIRPANING';
  if (mode.ghost) return ghost ? 'ARVOHINGIZNI QUVIB O‘TING' : 'BIRINCHI AYLANANGIZ ARVOHGA AYLANADI';
  return mode.laps + ' AYLANA · ' + mode.rivals.length + ' RAQIB';
}

// --- Race flow --------------------------------------------------------------

function startRace() {
  audio.unlock();
  mobileDisplay?.enterImmersiveMode();
  resetRace(raceMode);
  setText('countdownText', countdownText(raceMode));
  lastKnockoutCue = 0;
  launchTimer.reset();
  cameraMode = defaultCameraMode;
  updateCameraLabels();
  beginCountdown(3);
}

function beginCountdown(seconds) {
  gameState = 'countdown';
  countdownEndsAt = performance.now() + seconds * 1000;
  lastCountdownCue = Math.ceil(seconds);
  setText('countdown', String(lastCountdownCue));
  audio.playCountdown(lastCountdownCue);
  ui.setOverlayPanel('countdownPanel');
}

function updateCountdown(now) {
  const count = Math.ceil((countdownEndsAt - now) / 1000);
  if (count === lastCountdownCue) return;
  lastCountdownCue = count;
  if (count > 0) {
    audio.playCountdown(count);
    setText('countdown', String(count));
  } else {
    audio.playGo();
    gameState = 'playing';
    ui.showNotice('GO!', 700);
    ui.hideOverlay();
  }
}

function updateLaunch(now) {
  const launch = launchTimer.update(now, countdownEndsAt, input.getThrottle());
  if (!launch) return;
  race.launch(launch.strength, vehicleConfig);
  ui.showNotice(launch.text);
}

function pauseGame() {
  if (gameState !== 'playing' && gameState !== 'countdown') return;
  pausedFromState = gameState;
  countdownLeft = Math.max(0.05, (countdownEndsAt - performance.now()) / 1000);
  gameState = 'paused';
  ui.setOverlayPanel('pauseMenu');
}

function resumeGame() {
  if (gameState !== 'paused') return;
  if (pausedFromState === 'countdown') {
    beginCountdown(countdownLeft);
  } else {
    gameState = 'playing';
    ui.hideOverlay();
  }
}

function finishRace() {
  gameState = 'results';
  audio.playFinish();
  const { mode } = race;
  const rank = resultRank(mode, race, selectedVehicle.id);
  const value = mode.record === 'score' ? race.drift.score : race.elapsed;
  const previous = records.get(mode, selectedVehicle.id);
  const isRecord = records.submit(mode, selectedVehicle.id, value);
  if (ghostRecorder && isRecord) {
    ghostRecorder.record(race, true);
    records.saveGhost(selectedVehicle.id, ghostRecorder.save());
  }
  const reward = mode.rewards[rank];
  const state = economy.awardRaceReward(reward);

  if (mode.medals) {
    setText('resultTitle', rank < 3 ? MEDAL_NAMES[rank] + ' MEDAL' : 'MARRA');
    setText('resultMessage', isRecord && previous ? 'O‘z rekordingizni yangiladingiz!'
      : rank === 0 ? 'Zo‘r natija!' : 'Yana bir urinib ko‘ring, ' + MEDAL_NAMES[Math.max(0, rank - 1)].toLowerCase() + ' yaqin!');
    setText('resultPositionLabel', mode.drift ? 'OCHKO' : 'MEDAL');
    setText('resultPosition', mode.drift ? formatScore(race.drift.score) : MEDAL_NAMES[rank]);
  } else {
    setText('resultTitle', rank === 0 ? 'G‘ALABA!' : race.position + '-O‘RIN');
    setText('resultMessage', rank === 0 ? 'Zo‘r haydadingiz! Bu ko‘chalar sizniki.'
      : mode.knockoutEvery ? 'Siz oxirgi bo‘lib qoldingiz. Yana bir urinib ko‘ring!' : 'Yaxshi poyga bo‘ldi. Yana bir urinib ko‘ring!');
    setText('resultPositionLabel', 'O‘RIN');
    setText('resultPosition', race.position + ' / ' + (mode.rivals.length + 1));
  }
  setText('resultTime', formatTime(race.elapsed));
  setText('resultBestLabel', mode.record ? 'REKORD' : 'CHIQQAN RAQIBLAR');
  setText('resultBest', !mode.record ? String(mode.rivals.length - race.rivals.length)
    : isRecord ? 'YANGI!' : previous ? formatRecord(mode, previous) : '—');
  setText('resultReward', '+' + formatMoney(reward));
  setText('resultBalance', formatMoney(state.credits));
  ui.setOverlayPanel('resultsMenu');
}

// --- Settings ---------------------------------------------------------------

function openSettings() {
  settingsReturnState = gameState === 'paused' ? 'paused' : 'menu';
  gameState = 'settings';
  ui.setOverlayPanel('settingsMenu');
  updateCameraLabels();
}

function closeSettings() {
  if (gameState !== 'settings') return;
  if (settingsReturnState === 'paused') {
    gameState = 'paused';
    ui.setOverlayPanel('pauseMenu');
  } else showMainMenu();
}

const coarsePointer = matchMedia('(pointer: coarse)').matches;
const qualityInput = get('graphicsQuality');
qualityInput.value = graphics.setQuality(localStorage.getItem('apexGraphicsQuality') || (coarsePointer ? 'low' : 'medium'));
qualityInput.addEventListener('change', () => {
  localStorage.setItem('apexGraphicsQuality', graphics.setQuality(qualityInput.value));
});

const volumeInput = get('masterVolume');
const storedVolume = Number(localStorage.getItem('apexMasterVolume') ?? 55);
volumeInput.value = String(Number.isFinite(storedVolume) ? storedVolume : 55);
function applyVolume() {
  audio.setVolume(Number(volumeInput.value) / 100);
  setText('masterVolumeValue', volumeInput.value + '%');
}
applyVolume();
volumeInput.addEventListener('input', () => {
  applyVolume();
  localStorage.setItem('apexMasterVolume', volumeInput.value);
});

// --- Controls ---------------------------------------------------------------

const clickActions = {
  start: showModes,
  modeBack: showMainMenu,
  resultsModes: showModes,
  raceAgain: startRace,
  restart: startRace,
  resume: resumeGame,
  mainMenuButton: returnToMenu,
  resultsMenuButton: returnToMenu,
  garageButton: openGarage,
  garageBack: showMainMenu,
  garagePrevious: () => browseGarage(-1),
  garageNext: () => browseGarage(1),
  garageSelect: selectGarageVehicle,
  openTuning: () => showTuning(true),
  buyPaint: buyPreviewPaint,
  closeTuning: () => showTuning(false),
  openSettings,
  pauseSettings: openSettings,
  settingsBack: closeSettings,
  pauseButton: pauseGame,
  cameraSetting: () => {
    defaultCameraMode = defaultCameraMode === 'chase' ? 'cockpit' : 'chase';
    cameraMode = defaultCameraMode;
    updateCameraLabels();
  }
};
for (const [id, action] of Object.entries(clickActions)) {
  get(id).addEventListener('click', (event) => {
    // Without blur, Space (handbrake) would press the last clicked button again.
    event.currentTarget.blur();
    action();
  });
}
document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
document.addEventListener('click', (event) => {
  if (event.target.closest?.('button')) audio.playUI();
});

const input = createInputManager({
  onFocusLost: pauseGame,
  onPause: () => {
    if (gameState === 'playing' || gameState === 'countdown') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'menu') showMainMenu();
    else if (gameState === 'garage') {
      if (get('garageTuning').classList.contains('hidden')) showMainMenu();
      else showTuning(false);
    }
  },
  onRestart: () => {
    if (['playing', 'paused', 'countdown'].includes(gameState)) startRace();
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
  },
  leftButton: get('left'),
  rightButton: get('right'),
  throttleButton: get('throttle'),
  brakeButton: get('brake'),
  boostButton: get('boost'),
  handbrakeButton: get('handbrake')
});

// --- Frame ------------------------------------------------------------------

function handleRaceEvents(now) {
  const { player } = race;
  for (const event of race.events) {
    if (event.type === 'knockout') {
      ui.showNotice(getVehicleById(event.vehicleId).name + ' CHIQDI!');
      audio.playGo();
      continue;
    }
    if (event.type === 'drift-banked') {
      ui.showNotice('+' + formatScore(event.points) + ' OCHKO');
      audio.playUI();
      continue;
    }
    if (event.type === 'drift-lost') ui.showNotice('OCHKO KUYDI!');
    if (!event.impact) continue;
    if (now - lastImpactAt < 120) continue;
    lastImpactAt = now;
    const strength = Math.min(1, event.impact / 14);
    cameraController.addShake(0.25 + strength * 0.75);
    audio.playImpact(strength);
    const side = event.type === 'wall' ? event.side : 0;
    particles.sparks(player.x + Math.cos(player.heading) * side, player.z - Math.sin(player.heading) * side,
      player.vx, player.vz, 5 + Math.round(strength * 14));
  }
  race.events.length = 0;
}

function updatePlayerVisuals(dt, controls) {
  const { player } = race;
  car.position.set(player.x, 0, player.z);
  car.rotation.y = player.heading;
  // Body roll and pitch are visual only.
  const rollTarget = THREE.MathUtils.clamp(-player.yawRate * Math.abs(player.speed) * 0.0004, -0.06, 0.06);
  const pitchTarget = controls.brake && player.speed > 10 ? -0.022 : controls.throttle && player.speed < 150 ? 0.014 : 0;
  car.rotation.z = THREE.MathUtils.damp(car.rotation.z, rollTarget, 7, dt);
  car.rotation.x = THREE.MathUtils.damp(car.rotation.x, pitchTarget, 6, dt);
  animateWheels(wheels, controls.handbrake ? 0 : player.speed / 3.6, player.steer, dt);
  setBrakeLights(car, controls.brake || controls.handbrake);

  if (player.drifting) {
    const strength = Math.min(1, Math.abs(player.slipAngle) * 1.8);
    for (const side of [-0.85, 0.85]) {
      particles.smoke(
        player.x + Math.sin(player.heading) * 1.4 + Math.cos(player.heading) * side,
        player.z + Math.cos(player.heading) * 1.4 - Math.sin(player.heading) * side, strength);
    }
  }
}

const NO_CONTROLS = { throttle: false, brake: false, handbrake: false, boosting: false, steerInput: 0 };

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(Math.max(0, now - last) / 1000, 0.1);
  last = now;

  if (gameState === 'garage') {
    audio.update({ dt });
    garage.update(dt);
    renderer.render(garage.scene, garage.camera);
    return;
  }

  if (gameState === 'menu' || (gameState === 'settings' && settingsReturnState === 'menu')) {
    audio.update({ dt });
    renderMenuScene(now);
    return;
  }

  if (gameState === 'countdown') updateCountdown(now);
  const playing = gameState === 'playing';
  if (playing || gameState === 'countdown') updateLaunch(now);
  const { player } = race;
  const controls = playing ? {
    throttle: input.getThrottle(),
    brake: input.getBrake(),
    handbrake: input.getHandbrake(),
    boosting: input.getBoosting(player.boost, player.speed),
    steerInput: input.getSteerInput()
  } : NO_CONTROLS;

  if (playing) {
    race.update(dt, controls, vehicleConfig);
    handleRaceEvents(now);
    ghostRecorder?.record(race);
    const cue = Math.ceil(race.knockoutAt - race.elapsed);
    if (cue <= 3 && cue > 0 && cue !== lastKnockoutCue) audio.playCountdown(cue);
    lastKnockoutCue = cue;
  }
  if (gameState !== 'paused' && gameState !== 'settings') {
    const motion = playing ? dt : 0;
    updatePlayerVisuals(motion, controls);
    rivalFleet.update(motion);
    ghostCar.update(playing ? ghost?.at(race.elapsed) : null);
    particles.update(motion, renderer.domElement.height);
    world.follow(player.x, player.z, player.heading);
    cameraController.update({ dt, mode: cameraMode, state: player, hood: selectedVehicle.hoodCamera });
  }

  if (now - lastHudUpdate >= 66) {
    lastHudUpdate = now;
    ui.updateRaceHUD(race, CHECKPOINTS, ghost && race.elapsed > 1 ? ghost.delta(race.elapsed, race.progress) : null);
    minimap.draw(player, race.rivals);
  }
  audio.update({
    dt, speed: player.speed, boosting: playing && player.boosting, lateralVelocity: player.lateralVelocity,
    // On the grid the throttle already revs the engine, which helps to time the start.
    throttle: playing ? controls.throttle : input.getThrottle(),
    freeRev: gameState === 'countdown', active: playing || gameState === 'countdown'
  });
  if (playing && race.finished) finishRace();
  graphics.render(scene, camera);
}

mobileDisplay = createMobileDisplay({
  promptElement: get('rotatePrompt'),
  enableButton: get('enableLandscape'),
  onPortrait: pauseGame
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  resizeMenuCamera();
  garage.resize(innerWidth, innerHeight);
  graphics.resize();
});

returnToMenu();
requestAnimationFrame(animate);
