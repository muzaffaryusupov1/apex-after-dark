import * as THREE from 'three';
import { VEHICLE_CONFIG } from './vehicle/VehicleConfig.js';
import { animateWheels, createPlayerCar, setBrakeLights, updatePlayerCar } from './vehicle/VehicleFactory.js';
import { VEHICLE_CATALOG, getVehicleById } from './vehicle/VehicleCatalog.js';
import { createTrack } from './world/Track.js';
import { TASHKENT_TRACK } from './world/tracks/tashkent.js';
import { createWorld } from './world/WorldBuilder.js';
import { createInputManager } from './input/InputManager.js';
import { createCameraController } from './camera/CameraController.js';
import { RACE_CONFIG, createRaceSimulation } from './race/RaceSimulation.js';
import { createRivalFleet } from './race/RivalFleet.js';
import { createParticles } from './effects/Particles.js';
import { createUIManager, formatMoney, formatTime } from './ui/UIManager.js';
import { createMinimap } from './ui/Minimap.js';
import { createGarageScene } from './garage/GarageScene.js';
import { createEconomyManager } from './progression/EconomyManager.js';
import { createAudioManager } from './audio/AudioManager.js';
import { createGraphicsManager } from './graphics/GraphicsManager.js';
import { createMobileDisplay } from './mobile/MobileDisplay.js';

const track = createTrack(TASHKENT_TRACK);
const world = createWorld(THREE, track);
const { scene, camera, renderer } = world;
const graphics = createGraphicsManager({ renderer, shadowLight: world.shadowLight });
const economy = createEconomyManager(VEHICLE_CATALOG);
const audio = createAudioManager();
const ui = createUIManager();
const { get, setText } = ui;

let selectedVehicle = getVehicleById(economy.getState().selectedVehicleId);
let previewVehicleIndex = 0;
let vehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
const playerCar = createPlayerCar(THREE, scene, selectedVehicle);

const { car } = playerCar;
let { wheels } = playerCar;

const race = createRaceSimulation(track);
const rivalFleet = createRivalFleet(THREE, scene, race.rivals);
const garage = createGarageScene(THREE, selectedVehicle, world.environment);
const cameraController = createCameraController({ THREE, camera });
const particles = createParticles(THREE, scene);
const minimap = createMinimap(get('minimap'), track);

const BEST_TIME_KEY = 'apexBestTime:' + track.id;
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

const updateCameraLabels = () => ui.updateCameraLabels(cameraMode, defaultCameraMode);

function resetRace() {
  race.reset();
  particles.clear();
  cameraController.snap(race.player);
}

function showMainMenu() {
  gameState = 'menu';
  ui.setOverlayPanel('mainMenu');
  updateCameraLabels();
}

function returnToMenu() {
  resetRace();
  showMainMenu();
}

// --- Garage -----------------------------------------------------------------

function updateGaragePreview() {
  const vehicle = VEHICLE_CATALOG[previewVehicleIndex];
  const owned = economy.isOwned(vehicle.id);
  const selected = vehicle.id === selectedVehicle.id;
  garage.setVehicle(vehicle);
  setText('garageCategory', vehicle.category);
  setText('garageVehicleName', vehicle.name);
  setText('garageVehicleCount', (previewVehicleIndex + 1) + ' / ' + VEHICLE_CATALOG.length);
  get('statSpeed').style.width = vehicle.stats.speed + '%';
  get('statAcceleration').style.width = vehicle.stats.acceleration + '%';
  get('statHandling').style.width = vehicle.stats.handling + '%';
  get('statBraking').style.width = vehicle.stats.braking + '%';
  get('garageSelect').disabled = selected;
  setText('garageSelect', selected ? 'TANLANGAN' : owned ? 'TANLASH' : 'SOTIB OLISH');
  setText('garageVehiclePrice', owned ? 'SIZNIKI' : 'NARXI: ' + formatMoney(vehicle.price));
  setText('garageSelectedStatus', '');
  setText('garageCredits', formatMoney(economy.getState().credits));
}

function openGarage() {
  gameState = 'garage';
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.indexOf(selectedVehicle));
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
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  vehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}

// --- Race flow --------------------------------------------------------------

function startRace() {
  audio.unlock();
  mobileDisplay?.enterImmersiveMode();
  resetRace();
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
    ui.hideOverlay();
  }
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
  const won = race.position === 1;
  const storedBest = Number(localStorage.getItem(BEST_TIME_KEY)) || Infinity;
  const isRecord = race.elapsed < storedBest;
  if (isRecord) localStorage.setItem(BEST_TIME_KEY, String(race.elapsed));
  const reward = economy.awardRaceReward(race.position);
  setText('resultTitle', won ? 'G‘ALABA!' : race.position + '-O‘RIN');
  setText('resultMessage', won ? 'Zo‘r haydadingiz! Bu ko‘chalar sizniki.' : 'Yaxshi poyga bo‘ldi. Yana bir urinib ko‘ring!');
  setText('resultPosition', race.position + ' / ' + (race.rivals.length + 1));
  setText('resultTime', formatTime(race.elapsed));
  setText('resultBest', isRecord ? 'YANGI REKORD!' : formatTime(storedBest));
  setText('resultReward', '+' + formatMoney(reward.amount));
  setText('resultBalance', formatMoney(reward.state.credits));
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
  start: startRace,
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
    else if (gameState === 'garage') showMainMenu();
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

function handleImpacts(now) {
  const { player } = race;
  for (const event of race.events) {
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
    garage.update(dt);
    renderer.render(garage.scene, garage.camera);
    return;
  }

  if (gameState === 'countdown') updateCountdown(now);
  const playing = gameState === 'playing';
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
    handleImpacts(now);
  }
  if (gameState !== 'paused' && gameState !== 'settings') {
    const motion = playing ? dt : 0;
    updatePlayerVisuals(motion, controls);
    rivalFleet.update(motion);
    particles.update(motion, renderer.domElement.height);
    world.follow(player.x, player.z);
    cameraController.update({ dt, mode: cameraMode, state: player });
  }

  if (now - lastHudUpdate >= 66) {
    lastHudUpdate = now;
    ui.updateRaceHUD(race, RACE_CONFIG.checkpoints);
    minimap.draw(player, race.rivals);
  }
  audio.update({
    dt, speed: player.speed, throttle: controls.throttle, boosting: playing && player.boosting,
    lateralVelocity: player.lateralVelocity, active: playing
  });
  if (playing && race.finished) finishRace();
  renderer.render(scene, camera);
}

mobileDisplay = createMobileDisplay({
  promptElement: get('rotatePrompt'),
  enableButton: get('enableLandscape'),
  onPortrait: pauseGame
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  garage.resize(innerWidth, innerHeight);
  renderer.setSize(innerWidth, innerHeight);
});

returnToMenu();
requestAnimationFrame(animate);
