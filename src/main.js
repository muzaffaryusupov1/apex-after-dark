import * as THREE from 'three';
const scene=new THREE.Scene();scene.background=new THREE.Color(0x08131d);scene.fog=new THREE.FogExp2(0x08131d,.012);
const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,500);camera.position.set(0,5.3,11);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x9bb8d0,0x17202a,1.2));const moon=new THREE.DirectionalLight(0x9eb9d4,1.7);moon.position.set(-8,18,5);moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);scene.add(moon);
const roadMat=new THREE.MeshStandardMaterial({color:0x20282e,roughness:.92}),groundMat=new THREE.MeshStandardMaterial({color:0x101c20,roughness:1}),lineMat=new THREE.MeshStandardMaterial({color:0xd4d0bd,roughness:.8}),railMat=new THREE.MeshStandardMaterial({color:0x58636a,metalness:.65,roughness:.42});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(300,500),groundMat);ground.rotation.x=-Math.PI/2;ground.position.set(0,-.13,-180);ground.receiveShadow=true;scene.add(ground);
// Long road with a gentle S curve, assembled from segments.
const segments=[],roadWidth=12;for(let i=0;i<100;i++){let z=-i*5;let x=Math.sin(i*.055)*5;let g=new THREE.Group();g.position.set(x,0,z);scene.add(g);let slab=new THREE.Mesh(new THREE.BoxGeometry(roadWidth,.18,5.15),roadMat);slab.position.y=-.04;slab.receiveShadow=true;g.add(slab);for(let side of [-1,1]){let edge=new THREE.Mesh(new THREE.BoxGeometry(.12,.012,4.8),lineMat);edge.position.set(side*5.55,.06,0);g.add(edge);let rail=new THREE.Mesh(new THREE.BoxGeometry(.18,.55,5),railMat);rail.position.set(side*6.5,.34,0);g.add(rail)}if(i%2===0){let dash=new THREE.Mesh(new THREE.BoxGeometry(.16,.015,2.1),lineMat);dash.position.set(0,.065,0);g.add(dash)}segments.push(g)}
// Distant dark mountain silhouettes.
for(let i=0;i<28;i++){let h=8+Math.random()*18;let m=new THREE.Mesh(new THREE.ConeGeometry(8+Math.random()*8,h,5),new THREE.MeshStandardMaterial({color:i%2?0x15232d:0x1a2932,roughness:1}));m.position.set((i%2?1:-1)*(24+Math.random()*30),h/2-1,-25-i*13);scene.add(m)}
// Roadside lamps and reflective markers.
const lamps=[];for(let i=0;i<45;i++){let z=-i*11-8;let x=Math.sin((i*2+1)*.055)*5;for(let side of [-1,1]){let pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.11,5,.0+8),new THREE.MeshStandardMaterial({color:0x26343b,metalness:.6,roughness:.5}));pole.position.set(x+side*8,2.5,z);scene.add(pole);let bulb=new THREE.PointLight(0xffc47b,side===-1?18:10,17,2);bulb.position.set(x+side*8,4.7,z);scene.add(bulb);let glow=new THREE.Mesh(new THREE.SphereGeometry(.13,8,8),new THREE.MeshBasicMaterial({color:0xffd49a}));glow.position.copy(bulb.position);scene.add(glow)}}
// Player car: custom low-poly sports coupe.
const car=new THREE.Group();scene.add(car);car.position.set(0,0,3.3);
const paint=new THREE.MeshStandardMaterial({color:0xb52e27,metalness:.72,roughness:.28}),glass=new THREE.MeshStandardMaterial({color:0x172c39,metalness:.45,roughness:.16}),rubber=new THREE.MeshStandardMaterial({color:0x080b0d,roughness:.95}),rim=new THREE.MeshStandardMaterial({color:0x9aa5aa,metalness:.85,roughness:.25});
function box(parent,w,h,d,mat,x,y,z){let o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
box(car,2.05,.55,4.2,paint,0,.72,0);box(car,1.65,.68,1.95,paint,0,1.22,-.35);let wind=box(car,1.55,.53,1.45,glass,0,1.28,-.43);wind.rotation.x=-.12;box(car,1.8,.12,.5,paint,0,.98,-1.78);box(car,1.8,.12,.45,paint,0,.98,1.82);
for(let x of [-.76,.76]){let head=new THREE.SpotLight(0xe6f2ff,95,48,.34,0.55,1.2);head.position.set(x,.8,-2.05);head.target.position.set(x*.8,.2,-28);car.add(head);car.add(head.target);let lamp=new THREE.Mesh(new THREE.BoxGeometry(.42,.13,.04),new THREE.MeshBasicMaterial({color:0xeaf5ff}));lamp.position.set(x,.83,-2.12);car.add(lamp);let tail=new THREE.Mesh(new THREE.BoxGeometry(.48,.13,.04),new THREE.MeshBasicMaterial({color:0xff2c22}));tail.position.set(x,.82,2.12);car.add(tail)}
const wheels=[];for(let x of [-1.03,1.03])for(let z of [-1.35,1.35]){let w=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.28,18),rubber);w.rotation.z=Math.PI/2;w.position.set(x,.43,z);w.castShadow=true;car.add(w);let r=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.29,12),rim);r.rotation.z=Math.PI/2;r.position.copy(w.position);car.add(r)}
function createRivalCar(color){
  const rival=new THREE.Group();
  const bodyMat=new THREE.MeshStandardMaterial({color,metalness:.68,roughness:.3});
  const glassMat=new THREE.MeshStandardMaterial({color:0x152630,metalness:.45,roughness:.2});
  const tireMat=new THREE.MeshStandardMaterial({color:0x080b0d,roughness:.95});
  const wheelMat=new THREE.MeshStandardMaterial({color:0x9aa5aa,metalness:.8,roughness:.28});
  box(rival,2.02,.55,4.1,bodyMat,0,.72,0);
  box(rival,1.62,.65,1.9,bodyMat,0,1.2,-.32);
  box(rival,1.52,.48,1.4,glassMat,0,1.27,-.38);
  for(const x of [-1.02,1.02])for(const z of [-1.32,1.32]){
    const tire=new THREE.Mesh(new THREE.CylinderGeometry(.41,.41,.27,14),tireMat);
    tire.rotation.z=Math.PI/2;tire.position.set(x,.42,z);rival.add(tire);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.28,12),wheelMat);
    hub.rotation.z=Math.PI/2;hub.position.copy(tire.position);rival.add(hub);
  }
  const tail=new THREE.Mesh(new THREE.BoxGeometry(1.25,.12,.05),new THREE.MeshBasicMaterial({color:0xff3328}));
  tail.position.set(0,.83,2.08);rival.add(tail);
  scene.add(rival);return rival;
}
let bots=[];
const rivalColors=[0x176f9d,0xd5a12c,0x555b68];
const rivalLanes=[-2.25,2.25,-2.25];
bots=rivalColors.map((color,i)=>({
  mesh:createRivalCar(color),
  progressKm:[-.012,-.026,-.04][i],
  baseSpeed:[178,188,198][i],
  lane:rivalLanes[i],
  phase:i*1.7
}));
const finishGate=new THREE.Group();
const gateMat=new THREE.MeshStandardMaterial({color:0xd6a04f,metalness:.55,roughness:.38,emissive:0x2b1605});
for(const x of [-7,7]){
  const post=new THREE.Mesh(new THREE.BoxGeometry(.28,5.8,.28),gateMat);
  post.position.set(x,2.9,0);finishGate.add(post);
}
const gateBeam=new THREE.Mesh(new THREE.BoxGeometry(14.3,.38,.42),gateMat);
gateBeam.position.y=5.65;finishGate.add(gateBeam);
const finishText=new THREE.Mesh(new THREE.BoxGeometry(5.4,.62,.12),new THREE.MeshBasicMaterial({color:0xf5e5c6}));
finishText.position.set(0,5.1,-.24);finishGate.add(finishText);
finishGate.visible=false;scene.add(finishGate);
// Small reflective roadside posts.
for(let i=0;i<70;i++){let z=-i*7-5;let cx=Math.sin((i*.7)*.055)*5;for(let side of [-1,1]){let p=new THREE.Mesh(new THREE.BoxGeometry(.12,.75,.12),new THREE.MeshStandardMaterial({color:0xb9c4c8,emissive:0x18242a}));p.position.set(cx+side*6.05,.38,z);scene.add(p)}}
let cameraMode='chase';
let defaultCameraMode='chase';
const RACE_CONFIG={distanceKm:3,checkpointKm:.5,botCount:3};
let racePosition=1;
let lastCheckpoint=0;
let gameState='menu';
let countdownRemaining=0;
function getGameKey(e){
  // Use physical key codes for letter controls so the game works with non-English keyboard layouts too.
  if(e.code && e.code.startsWith('Key')) return e.code.slice(3).toLowerCase();
  return e.key.toLowerCase();
}
function updateCameraLabels(){
  const label=cameraMode==='chase'?'CHASE':'COCKPIT';
  document.getElementById('cameraMode').textContent=label+' CAMERA · C TO SWITCH';
  const menuLabel=document.getElementById('menuCamera');
  if(menuLabel) menuLabel.textContent='START CAMERA: '+label+' · PRESS C TO SWITCH';
}
const keys={};addEventListener('keydown',e=>{
  const key=getGameKey(e);
  keys[key]=true;
  if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(key))e.preventDefault();
  if(key==='escape' && !e.repeat){
    if(gameState==='playing') pauseGame();
    else if(gameState==='paused') resumeGame();
    else if(gameState==='settings') closeSettings();
  }
  if(key==='r' && !e.repeat && (gameState==='playing'||gameState==='paused')) startCountdown(true);
  if(e.code==='KeyC' && !e.repeat){
    cameraMode=cameraMode==='chase'?'cockpit':'chase';
    if(gameState==='menu')defaultCameraMode=cameraMode;
    updateCameraLabels();
    updateCameraSetting();
  }
});addEventListener('keyup',e=>keys[getGameKey(e)]=false);
let steerTouch=0;document.getElementById('left').onpointerdown=()=>steerTouch=-1;document.getElementById('right').onpointerdown=()=>steerTouch=1;for(let id of ['left','right'])document.getElementById(id).onpointerup=()=>steerTouch=0;

// Vehicle tuning: centralized values make future handling iterations easier.
const VEHICLE_CONFIG={
  maxForwardSpeed:225,
  maxReverseSpeed:38,
  acceleration:36,
  boostAcceleration:58,
  braking:112,
  reverseAcceleration:18,
  coastDrag:5.5,
  rollingDrag:0.035,
  steeringAngle:0.72,
  steeringResponse:10.5,
  grip:5.6,
  handbrakeGrip:1.25,
  offRoadDrag:48
};
let running=false,speed=0,offset=0,lateralVelocity=0,distance=0,elapsed=0,best=Number(localStorage.apexBest||0);
let steerAngle=0,boost=100,handbrake=false,last=performance.now();

function setOverlayPanel(panelId){
  document.getElementById('overlay').style.display='grid';
  for(const id of ['mainMenu','pauseMenu','settingsMenu','countdownPanel','resultsMenu'])document.getElementById(id).classList.toggle('hidden',id!==panelId);
}
function updateCameraSetting(){
  const button=document.getElementById('cameraSetting');
  if(button)button.textContent=defaultCameraMode.toUpperCase();
}
function showMainMenu(){
  gameState='menu';running=false;setOverlayPanel('mainMenu');
  document.getElementById('start').textContent='START DRIVE';
  updateCameraLabels();updateCameraSetting();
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
    document.getElementById('raceProgressFill').style.width='0%';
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
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.035);last=now;
  const throttle=!!(keys.w||keys.arrowup), brake=!!(keys.s||keys.arrowdown);
  handbrake=!!keys[' '];
  const boosting=!!keys.shift && boost>0 && throttle && speed>=0;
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

    // Pedals: S brakes while moving forward, then selects reverse after stopping.
    if(throttle){
      if(speed<0) speed=Math.min(0,speed+VEHICLE_CONFIG.braking*dt);
      else speed+= (boosting?VEHICLE_CONFIG.boostAcceleration:VEHICLE_CONFIG.acceleration)*dt;
    } else if(brake){
      if(speed>0) speed=Math.max(0,speed-VEHICLE_CONFIG.braking*dt);
      else speed-=VEHICLE_CONFIG.reverseAcceleration*dt;
    } else {
      const drag=VEHICLE_CONFIG.coastDrag+Math.abs(speed)*VEHICLE_CONFIG.rollingDrag;
      if(speed>0) speed=Math.max(0,speed-drag*dt);
      else speed=Math.min(0,speed+drag*dt);
    }
    speed=clamp(speed,-VEHICLE_CONFIG.maxReverseSpeed,boosting?270:VEHICLE_CONFIG.maxForwardSpeed);
    if(boosting)boost=Math.max(0,boost-27*dt); else boost=Math.min(100,boost+10*dt);

    const steerInput=((keys.a||keys.arrowleft)?-1:0)+((keys.d||keys.arrowright)?1:0) || steerTouch;
    const direction=speed<0?-1:1;
    const speedFactor=clamp(Math.abs(speed)/75,.16,1);
    const targetSteer=steerInput*VEHICLE_CONFIG.steeringAngle*speedFactor;
    steerAngle=THREE.MathUtils.damp(steerAngle,targetSteer,handbrake?6.5:VEHICLE_CONFIG.steeringResponse,dt);

    // Lateral grip controls how quickly the car settles after steering or drifting.
    const grip=handbrake?VEHICLE_CONFIG.handbrakeGrip:VEHICLE_CONFIG.grip;
    const lateralForce=Math.sin(steerAngle)*speed*.064*direction;
    lateralVelocity+=lateralForce*dt*5.0;
    lateralVelocity*=Math.exp(-grip*dt);
    if(handbrake && Math.abs(steerInput)>0) lateralVelocity+=steerInput*Math.abs(speed)*.022*dt*direction;
    offset+=lateralVelocity*dt;
    offset=clamp(offset,-4.45,4.45);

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
      const slowdown=VEHICLE_CONFIG.offRoadDrag*dt;
      speed=speed>0?Math.max(0,speed-slowdown):Math.min(0,speed+slowdown);
    }
    scene.fog.density=.011+speed*.000007;
    for(let w=0;w<wheels.length;w+=2){
      wheels[w].rotation.x-=speed*dt*.042;
      wheels[w+1].rotation.x-=speed*dt*.042;
    }
    document.getElementById('driveState').textContent=offRoad?'OFF ROAD':(handbrake?'HANDBRAKE':(speed<0?'REVERSE':(boosting?'BOOST ACTIVE':(Math.abs(lateralVelocity)>2.4?'SLIDING':'ROAD GRIP'))));
    if(distance>best){best=distance;localStorage.apexBest=best;}
    // Rival drivers advance along the same rolling road; progress is measured in kilometres.
    for(const bot of bots){
      const pace=bot.baseSpeed+Math.sin(elapsed*.42+bot.phase)*5;
      bot.progressKm=Math.min(RACE_CONFIG.distanceKm,bot.progressKm+pace*dt/3600);
      const relativeMeters=(bot.progressKm-distance)*1000;
      bot.mesh.position.set(curveAt(bot.progressKm*1000)*.18+bot.lane,.02,3.3-relativeMeters);
      bot.mesh.rotation.y=-Math.cos(bot.progressKm*1000*.0009)*.012;
      bot.mesh.visible=relativeMeters>-420&&relativeMeters<420;
    }
    const standings=[{progress:distance},...bots.map(bot=>({progress:bot.progressKm}))].sort((a,b)=>b.progress-a.progress);
    racePosition=standings.findIndex(entry=>entry.progress===distance)+1;
    document.getElementById('position').textContent=racePosition+' / 4';
    document.getElementById('raceDistance').innerHTML=distance.toFixed(2)+' <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
    document.getElementById('raceProgressFill').style.width=(clamp(distance/RACE_CONFIG.distanceKm,0,1)*100)+'%';
    const checkpoint=Math.min(6,Math.floor(distance/RACE_CONFIG.checkpointKm));
    if(checkpoint>lastCheckpoint){
      lastCheckpoint=checkpoint;
      const status=document.getElementById('checkpointStatus');
      status.textContent=checkpoint>=6?'FINAL SECTOR':'CHECKPOINT '+checkpoint+' / 6';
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
  

  // Dual camera system: smooth chase view and car-relative cockpit view.
  const speedAbs=Math.abs(speed);
  const targetFov=cameraMode==='cockpit'?68:65+Math.min(speedAbs/270,1)*5;
  camera.fov=THREE.MathUtils.damp(camera.fov,targetFov,4,dt);
  camera.updateProjectionMatrix();

  if(cameraMode==='cockpit'){
    const cockpitPosition=car.localToWorld(new THREE.Vector3(0,1.52,-1.18));
    const cockpitLookAt=car.localToWorld(new THREE.Vector3(0,1.48,-32));
    camera.position.x=THREE.MathUtils.damp(camera.position.x,cockpitPosition.x,12,dt);
    camera.position.y=THREE.MathUtils.damp(camera.position.y,cockpitPosition.y,12,dt);
    camera.position.z=THREE.MathUtils.damp(camera.position.z,cockpitPosition.z,12,dt);
    camera.lookAt(cockpitLookAt);
  }else{
    const chasePosition=new THREE.Vector3(
      car.position.x*.42+steerAngle*.9,
      5.15+speedAbs*.0025,
      11+speedAbs*.006
    );
    const chaseLookAt=new THREE.Vector3(car.position.x*.55,.8,-8);
    camera.position.x=THREE.MathUtils.damp(camera.position.x,chasePosition.x,2.4,dt);
    camera.position.y=THREE.MathUtils.damp(camera.position.y,chasePosition.y,2,dt);
    camera.position.z=THREE.MathUtils.damp(camera.position.z,chasePosition.z,2,dt);
    camera.lookAt(chaseLookAt);
  }

  const cameraLabel=cameraMode==='chase'?'CHASE CAMERA':'COCKPIT CAMERA';
  document.getElementById('cameraMode').textContent=cameraLabel+' · C TO SWITCH';
  renderer.render(scene,camera);
}
document.getElementById('cameraMode').textContent='CHASE CAMERA · C TO SWITCH';
showMainMenu();
document.getElementById('raceDistance').innerHTML='0.00 <small>/ '+RACE_CONFIG.distanceKm.toFixed(1)+' KM</small>';
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
