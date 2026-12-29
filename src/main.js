import * as THREE from 'three';
import { VEHICLE_CONFIG } from './vehicle/VehicleConfig.js';
import { updateVehiclePhysics } from './vehicle/VehicleController.js';
import { createPlayerCar, updatePlayerCar } from './vehicle/VehicleFactory.js';
import { VEHICLE_CATALOG, getVehicleById } from './vehicle/VehicleCatalog.js';
import { createWorld } from './world/WorldBuilder.js';
import { createInputManager } from './input/InputManager.js';
import { createCameraController } from './camera/CameraController.js';
import { createRivalFleet, createFinishGate, updateRivalFleet, getRacePosition } from './race/RaceManager.js';
import { createUIManager } from './ui/UIManager.js';
import { createGarageScene } from './garage/GarageScene.js';
import { createEconomyManager } from './progression/EconomyManager.js';
const { scene, camera, renderer, segments } = createWorld(THREE);
const economy = createEconomyManager(VEHICLE_CATALOG);
let selectedVehicle = getVehicleById(economy.getState().selectedVehicleId);
let previewVehicleIndex = VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id);
let activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
const playerCar = createPlayerCar(THREE, scene, selectedVehicle);
const car = playerCar.car;
let wheels = playerCar.wheels;
const garage = createGarageScene(THREE, selectedVehicle);
const bots = createRivalFleet(THREE, scene);
const finishGate = createFinishGate(THREE, scene);
let cameraMode='chase';
let defaultCameraMode='chase';
const RACE_CONFIG={distanceKm:3,checkpointKm:.5,botCount:3};
let racePosition=1;
let lastCheckpoint=0;
let gameState='menu';
let countdownRemaining=0;
function updateCameraLabels(){
  ui.updateCameraLabels(cameraMode);
}

// Vehicle tuning: centralized values make future handling iterations easier.

let running=false,speed=0,offset=0,lateralVelocity=0,distance=0,elapsed=0,best=Number(localStorage.apexBest||0);
let steerAngle=0,boost=100,handbrake=false,last=performance.now();

const ui = createUIManager();
const setOverlayPanel = ui.setOverlayPanel;
function updateCameraSetting(){
  ui.updateCameraSetting(defaultCameraMode);
}
const cameraController = createCameraController({ THREE, camera, car });

function showMainMenu(){
  gameState='menu';running=false;setOverlayPanel('mainMenu');
  document.getElementById('start').textContent='START DRIVE';
  updateCameraLabels();updateCameraSetting();
}
function updateGaragePreview(){
  const vehicle = VEHICLE_CATALOG[previewVehicleIndex];
  garage.setVehicle(vehicle);
  document.getElementById('garageCategory').textContent = vehicle.category;
  document.getElementById('garageVehicleName').textContent = vehicle.name;
  document.getElementById('garageVehicleCount').textContent =
    String(previewVehicleIndex + 1).padStart(2, '0') + ' / ' + String(VEHICLE_CATALOG.length).padStart(2, '0');
  document.getElementById('statSpeed').style.width = vehicle.stats.speed + '%';
  document.getElementById('statAcceleration').style.width = vehicle.stats.acceleration + '%';
  document.getElementById('statHandling').style.width = vehicle.stats.handling + '%';
  document.getElementById('statBraking').style.width = vehicle.stats.braking + '%';
  const isOwned = economy.isOwned(vehicle.id);
  const isSelected = vehicle.id === selectedVehicle.id;
  const button = document.getElementById('garageSelect');
  button.disabled = isSelected;
  button.textContent = isSelected ? 'SELECTED' : (isOwned ? 'SELECT VEHICLE' : 'BUY 
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  const vehicle = VEHICLE_CATALOG[previewVehicleIndex];
  if (!economy.isOwned(vehicle.id)) {
    const purchase = economy.purchase(vehicle.id);
    if (!purchase.success) {
      document.getElementById('garageSelectedStatus').textContent = 'NOT ENOUGH CREDITS · NEED 
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  const reward = economy.awardRaceReward(racePosition);
  document.getElementById('resultReward').textContent = '+
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US'));
  document.getElementById('garageVehiclePrice').textContent = isOwned ? (isSelected ? 'IN YOUR GARAGE · ACTIVE CAR' : 'OWNED · READY TO SELECT') : 'PRICE · 
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US');
  document.getElementById('garageSelectedStatus').textContent = isSelected ? 'CURRENTLY SELECTED' : (isOwned ? 'OWNED VEHICLE' : 'LOCKED · PURCHASE TO UNLOCK');
  document.getElementById('garageCredits').textContent = '
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + economy.getState().credits.toLocaleString('en-US');
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US');
      return;
    }
  } else {
    economy.selectVehicle(vehicle.id);
  }
  selectedVehicle = vehicle;
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US'));
  document.getElementById('garageVehiclePrice').textContent = isOwned ? (isSelected ? 'IN YOUR GARAGE · ACTIVE CAR' : 'OWNED · READY TO SELECT') : 'PRICE · 
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US');
  document.getElementById('garageSelectedStatus').textContent = isSelected ? 'CURRENTLY SELECTED' : (isOwned ? 'OWNED VEHICLE' : 'LOCKED · PURCHASE TO UNLOCK');
  document.getElementById('garageCredits').textContent = '
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + economy.getState().credits.toLocaleString('en-US');
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + reward.amount.toLocaleString('en-US');
  document.getElementById('resultBalance').textContent = '
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US'));
  document.getElementById('garageVehiclePrice').textContent = isOwned ? (isSelected ? 'IN YOUR GARAGE · ACTIVE CAR' : 'OWNED · READY TO SELECT') : 'PRICE · 
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US');
  document.getElementById('garageSelectedStatus').textContent = isSelected ? 'CURRENTLY SELECTED' : (isOwned ? 'OWNED VEHICLE' : 'LOCKED · PURCHASE TO UNLOCK');
  document.getElementById('garageCredits').textContent = '
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + economy.getState().credits.toLocaleString('en-US');
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US');
      return;
    }
  } else {
    economy.selectVehicle(vehicle.id);
  }
  selectedVehicle = vehicle;
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US'));
  document.getElementById('garageVehiclePrice').textContent = isOwned ? (isSelected ? 'IN YOUR GARAGE · ACTIVE CAR' : 'OWNED · READY TO SELECT') : 'PRICE · 
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US');
  document.getElementById('garageSelectedStatus').textContent = isSelected ? 'CURRENTLY SELECTED' : (isOwned ? 'OWNED VEHICLE' : 'LOCKED · PURCHASE TO UNLOCK');
  document.getElementById('garageCredits').textContent = '
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + economy.getState().credits.toLocaleString('en-US');
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + reward.state.credits.toLocaleString('en-US');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US'));
  document.getElementById('garageVehiclePrice').textContent = isOwned ? (isSelected ? 'IN YOUR GARAGE · ACTIVE CAR' : 'OWNED · READY TO SELECT') : 'PRICE · 
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US');
  document.getElementById('garageSelectedStatus').textContent = isSelected ? 'CURRENTLY SELECTED' : (isOwned ? 'OWNED VEHICLE' : 'LOCKED · PURCHASE TO UNLOCK');
  document.getElementById('garageCredits').textContent = '
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + economy.getState().credits.toLocaleString('en-US');
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US');
      return;
    }
  } else {
    economy.selectVehicle(vehicle.id);
  }
  selectedVehicle = vehicle;
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US'));
  document.getElementById('garageVehiclePrice').textContent = isOwned ? (isSelected ? 'IN YOUR GARAGE · ACTIVE CAR' : 'OWNED · READY TO SELECT') : 'PRICE · 
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + vehicle.price.toLocaleString('en-US');
  document.getElementById('garageSelectedStatus').textContent = isSelected ? 'CURRENTLY SELECTED' : (isOwned ? 'OWNED VEHICLE' : 'LOCKED · PURCHASE TO UNLOCK');
  document.getElementById('garageCredits').textContent = '
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 + economy.getState().credits.toLocaleString('en-US');
}
function openGarage(){
  gameState='garage';
  running=false;
  previewVehicleIndex = Math.max(0, VEHICLE_CATALOG.findIndex((vehicle) => vehicle.id === selectedVehicle.id));
  updateGaragePreview();
  setOverlayPanel('garagePanel');
}
function selectGarageVehicle(){
  selectedVehicle = VEHICLE_CATALOG[previewVehicleIndex];
  localStorage.setItem('apexSelectedVehicle', selectedVehicle.id);
  wheels = updatePlayerCar(THREE, car, selectedVehicle);
  activeVehicleConfig = { ...VEHICLE_CONFIG, ...selectedVehicle.handling };
  updateGaragePreview();
}
function closeSettings(){
  if(gameState!=='settings')return;
  if(settingsReturnState==='paused'){gameState='paused';setOverlayPanel('pauseMenu');}
  else showMainMenu();
}
let settingsReturnState='menu';
function openSettings(){
  settingsReturnState=gameState==='paused'?'paused':'menu';
  gameState='settings';setOverlayPanel('settingsMenu');updateCameraSetting();
}
function startCountdown(restart=false){
  if(restart){
    speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
    racePosition=1;lastCheckpoint=0;
    bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
    document.getElementById('raceProgress').style.opacity='1';
    ui.setRaceProgress(0);
    document.getElementById('checkpointStatus').style.opacity='1';
    document.getElementById('checkpointStatus').textContent='CHECKPOINT 0 / 6';
    finishGate.visible=false;
    car.position.set(0,0,3.3);car.rotation.set(0,0,0);
  }
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
  gameState='countdown';running=false;countdownRemaining=3.0;
  document.getElementById('countdown').textContent='3';
  setOverlayPanel('countdownPanel');last=performance.now();
}
function pauseGame(){
  if(gameState!=='playing')return;
  gameState='paused';running=false;setOverlayPanel('pauseMenu');
}
function resumeGame(){
  if(gameState!=='paused')return;
  gameState='playing';running=true;document.getElementById('overlay').style.display='none';last=performance.now();
}
function reset(){
  showMainMenu();speed=0;offset=0;lateralVelocity=0;steerAngle=0;distance=0;elapsed=0;boost=100;
  racePosition=1;lastCheckpoint=0;bots.forEach((bot,i)=>{bot.progressKm=[-.012,-.026,-.04][i];bot.mesh.visible=true;});
  document.getElementById('raceProgress').style.opacity='0';document.getElementById('checkpointStatus').style.opacity='0';
  car.position.set(0,0,3.3);car.rotation.set(0,0,0);
}
function finishRace(){
  gameState='results';running=false;
  const placeSuffix=racePosition===1?'ST':racePosition===2?'ND':racePosition===3?'RD':'TH';
  document.getElementById('resultTitle').textContent=racePosition===1?'YOU WIN':racePosition===2?'2ND PLACE':racePosition===3?'3RD PLACE':'RACE COMPLETE';
  document.getElementById('resultMessage').textContent=racePosition===1?'Clean run. You own the night.':'The race is over. Tune your line and take another shot.';
  document.getElementById('resultPosition').textContent=racePosition+' / 4';
  document.getElementById('resultTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  setOverlayPanel('resultsMenu');
}
document.getElementById('raceAgain').onclick=()=>startCountdown(true);
document.getElementById('garageButton').onclick=openGarage;
document.getElementById('garageBack').onclick=showMainMenu;
document.getElementById('garagePrevious').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex-1+VEHICLE_CATALOG.length)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageNext').onclick=()=>{
  previewVehicleIndex=(previewVehicleIndex+1)%VEHICLE_CATALOG.length;
  updateGaragePreview();
};
document.getElementById('garageSelect').onclick=selectGarageVehicle;
document.getElementById('resultsMenuButton').onclick=reset;
document.getElementById('start').onclick=()=>startCountdown(true);
document.getElementById('resume').onclick=resumeGame;
document.getElementById('restart').onclick=()=>startCountdown(true);
document.getElementById('mainMenuButton').onclick=reset;
document.getElementById('openSettings').onclick=openSettings;
document.getElementById('pauseSettings').onclick=openSettings;
document.getElementById('settingsBack').onclick=closeSettings;
document.getElementById('cameraSetting').onclick=()=>{
  defaultCameraMode=defaultCameraMode==='chase'?'cockpit':'chase';
  cameraMode=defaultCameraMode;updateCameraLabels();updateCameraSetting();
};
function curveAt(d){return Math.sin(d*.0009)*4.8+Math.sin(d*.00033)*2.3}
const clamp=THREE.MathUtils.clamp;
const input = createInputManager({
  onPause: () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
    else if (gameState === 'settings') closeSettings();
    else if (gameState === 'garage') showMainMenu();
  },
  onRestart: () => {
    if (gameState === 'playing' || gameState === 'paused') startCountdown(true);
  },
  onCameraToggle: () => {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (gameState === 'menu') defaultCameraMode = cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  },
  leftButton: document.getElementById('left'),
  rightButton: document.getElementById('right')
});

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=input.getThrottle(), brake=input.getBrake();
  handbrake=input.getHandbrake();
  const boosting=input.getBoosting(boost,speed);
  if(gameState==='countdown'){
    countdownRemaining-=dt;
    const count=Math.ceil(countdownRemaining);
    document.getElementById('countdown').textContent=count>0?String(count):'GO!';
    if(countdownRemaining<=0){
      gameState='playing';running=true;document.getElementById('overlay').style.display='none';
      last=now;
    }
  }
  if(running && gameState==='playing'){
    elapsed+=dt;

    const steerInput=input.getSteerInput();
    const vehicleState=updateVehiclePhysics({
      dt,
      throttle,
      brake,
      boosting,
      handbrake,
      steerInput,
      speed,
      boost,
      steerAngle,
      lateralVelocity,
      offset,
      config:activeVehicleConfig,
      THREE
    });
    ({speed,boost,steerAngle,lateralVelocity,offset}=vehicleState);
    const direction=speed<0?-1:1;

    const bend=curveAt(distance*1000);
    const roadCenter=bend*.18;
    car.position.x=offset-roadCenter;
    car.position.z=3.3;
    const slip=clamp(lateralVelocity*.025,-.24,.24);
    car.rotation.z=THREE.MathUtils.damp(car.rotation.z,-slip-steerInput*.016*direction,4.8,dt);
    car.rotation.y=THREE.MathUtils.damp(car.rotation.y,-steerAngle*.34*direction,4.5,dt);
    car.rotation.x=THREE.MathUtils.damp(car.rotation.x,Math.abs(steerInput)*-.012,3,dt);

    distance+=Math.max(0,speed)*dt/3600;
    for(let i=0;i<segments.length;i++){
      const d=((i*5-(distance*1000)%500)+500)%500;
      segments[i].position.z=3.3-d;
      segments[i].position.x=curveAt(distance*1000+d)*.18;
    }
    const offRoad=Math.abs(offset)>4.05;
    if(offRoad){
      const slowdown=activeVehicleConfig.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival AI progression and live race position are handled by RaceManager.
    updateRivalFleet({ bots, elapsed, dt, distance, curveAt });
    racePosition = getRacePosition(distance, bots);
    ui.updateRaceHUD({
      position: racePosition,
      distance,
      totalDistance: RACE_CONFIG.distanceKm,
      progress: clamp(distance / RACE_CONFIG.distanceKm, 0, 1) * 100,
      elapsed
    });
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      ui.setCheckpoint(checkpoint);
    }
    const remaining=RACE_CONFIG.distanceKm-distance;
    finishGate.visible=remaining<=.45&&remaining>=-.01;
    if(finishGate.visible){
      finishGate.position.set(curveAt(RACE_CONFIG.distanceKm*1000)*.18,0,3.3-remaining*1000);
    }
    if(distance>=RACE_CONFIG.distanceKm)finishRace();
  }
  document.getElementById('speed').textContent=String(Math.round(Math.abs(speed))).padStart(3,'0');
  document.getElementById('meter').style.width=(Math.abs(speed)/270*100)+'%';
  document.getElementById('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
  

  // CameraController owns chase and cockpit camera behavior.
  cameraController.update({ dt, mode: cameraMode, speed, steerAngle });

  if(gameState==='garage'){
    garage.update(dt);
    renderer.render(garage.scene,garage.camera);
  }else{
    renderer.render(scene,camera);
  }
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();garage.camera.aspect=innerWidth/innerHeight;garage.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
