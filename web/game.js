const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const stage3ScrollPreview = new URLSearchParams(location.search).get('preview') === 'stage3-scroll';
const assetVersion='aim-bomb-title-1';
const sfx=new NativeSfx(assetVersion);
const playerAnimation=new Stage1PlayerAnimation();
const stage1Bomb=new Stage1Bomb();
let bombNative=null;fetch(`assets/bomb-native.json?v=${assetVersion}`).then(r=>r.json()).then(d=>bombNative=d);
addEventListener('pointerdown',()=>sfx.unlock());
document.querySelector('#sfx-toggle').onclick=()=>{sfx.setEnabled(!sfx.enabled);document.querySelector('#sfx-toggle').textContent=`Sound effects: ${sfx.enabled?'on':'off'}`;};
const stage1Layer=document.createElement('canvas');stage1Layer.width=256;stage1Layer.height=224;
const stage1LayerCtx=stage1Layer.getContext('2d');stage1LayerCtx.imageSmoothingEnabled=false;
let stage1TurretMeta=null;
let stage1VehicleMeta=null;
let stage1MachineMeta=null;
const stage1HighLayer=document.createElement('canvas');stage1HighLayer.width=256;stage1HighLayer.height=224;
const stage1HighCtx=stage1HighLayer.getContext('2d');stage1HighCtx.imageSmoothingEnabled=false;
const machineLayer=document.createElement('canvas');machineLayer.width=512;machineLayer.height=256;
const machineCtx=machineLayer.getContext('2d');machineCtx.imageSmoothingEnabled=false;
const machineHighLayer=document.createElement('canvas');machineHighLayer.width=512;machineHighLayer.height=256;
const machineHighCtx=machineHighLayer.getContext('2d');machineHighCtx.imageSmoothingEnabled=false;
let backgroundCustom=false;

const imageNames = [
  'title', 'title-choice1','title-choice2','title-choice3','title-options','title-font', 'stage1-background', 'stage1-foreground', 'player-frames',
  'projectile-standard', 'stage2-mode7-map', 'stage2-start-marker', 'stage3-entry', 'stage1-actors', 'weapon-sprites', 'weapon-pickups', 'stage1-turrets', 'stage1-vehicle',
  'stage1-machine','stage1-machine-high','stage1-machine-background','stage1-machine-background-high','stage1-background-high','stage1-foreground-high','stage1-turrets-high',
  ...(stage3ScrollPreview ? ['stage3-background-0', 'stage3-foreground-0', 'stage3-background-1', 'stage3-foreground-1'] : [])
];
const images = Object.fromEntries(imageNames.map(name => {
  const image = new Image();
  image.src = `assets/${name}.png?v=${assetVersion}`;
  image.addEventListener('load',()=>{if(pendingStart)start();});
  return [name, image];
}));
let playerFrameMeta = {};
let stage2Data = null;
let stage1Terrain = null;
let stage1Physics = null;
let stage1ActorMeta = null;
let pendingStart = false;
let weaponNative = null;
let stage1Weapons = null;
let weaponDraws = [];
let stage1ObjectData = null;
let stage1Encounters = null;
let weaponSlots = [0, 0];
let selectedWeaponSlot = 0;
let bombs = 1;
fetch(`assets/stage1-turrets.json?v=${assetVersion}`).then(r=>r.json()).then(data=>stage1TurretMeta=data);
fetch(`assets/stage1-vehicle.json?v=${assetVersion}`).then(r=>r.json()).then(data=>{stage1VehicleMeta=data;if(pendingStart)start();});
fetch(`assets/stage1-machine.json?v=${assetVersion}`).then(r=>r.json()).then(data=>{stage1MachineMeta=data;if(pendingStart)start();});
fetch(`assets/stage1-object-data.json?v=${assetVersion}`).then(r => r.json()).then(data => {
  stage1ObjectData = data;
  if (pendingStart) start();
});
fetch(`assets/weapon-native.json?v=${assetVersion}`).then(r => r.json()).then(data => {
  weaponNative = data;
  if (pendingStart) start();
});
fetch(`assets/stage1-terrain.json?v=${assetVersion}`).then(r => r.json()).then(data => {
  stage1Terrain = data;
  if (pendingStart) start();
});
fetch(`assets/stage1-actors.json?v=${assetVersion}`).then(r => r.json()).then(data => stage1ActorMeta = data);
let stage3Data = null;
let stage3Sample = 0;
const researchPanel = document.querySelector('#stage3-research');
const researchStatus = document.querySelector('#stage3-status');
function selectStage3Sample(index) {
  if (!stage3Data) return;
  stage3Sample = Math.max(0, Math.min(stage3Data.checks.length - 1, index));
  const sample = stage3Data.checks[stage3Sample];
  researchStatus.textContent = `Capture ${stage3Sample + 1}/${stage3Data.checks.length}: foreground ${sample.foregroundX}, background ${sample.backgroundX}. Rendering research only; captured animation phase. Collision and gameplay remain unfinished.`;
  document.querySelector('#stage3-previous').disabled = stage3Sample === 0;
  document.querySelector('#stage3-next').disabled = stage3Sample === stage3Data.checks.length - 1;
}
if (stage3ScrollPreview) {
  researchPanel.hidden = false;
  document.querySelector('#controls').textContent = 'Left/Right: previous/next checked capture | Home/End: first/last | F: fullscreen';
  document.querySelector('#stage3-previous').onclick = () => selectStage3Sample(stage3Sample - 1);
  document.querySelector('#stage3-next').onclick = () => selectStage3Sample(stage3Sample + 1);
  fetch('assets/stage3-scroll.json').then(r => {
    if (!r.ok) throw new Error('Stage 3 metadata unavailable');
    return r.json();
  }).then(data => { stage3Data = data; selectStage3Sample(0); })
    .catch(() => researchStatus.textContent = 'Stage 3 preview could not load. Serve the web folder over HTTP and reload.');
}
fetch(`assets/player-frames.json?v=${assetVersion}`).then(r => r.json()).then(v => playerFrameMeta = v);
fetch('assets/stage2-mode7.json').then(r => r.json()).then(v => {
  stage2Data = v;
  // Local-only entry point for checking extracted Mode 7 rendering without a
  // four-thousand-frame Stage 1 clear. This route is disabled on the hosted page.
  if (location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('preview') === 'stage2-select') {
    mode = 'stage2-select';
    stage2Choice = stage2Data.selectedStart || 0;
  }
});

const mode7Canvas = document.createElement('canvas');
mode7Canvas.width = mode7Canvas.height = 1024;
const mode7Context = mode7Canvas.getContext('2d', { willReadFrequently: true });
let mode7Pixels = null;
function prepareMode7Pixels() {
  const image = images['stage2-mode7-map'];
  if (!mode7Pixels && image.complete && image.naturalWidth === 1024) {
    mode7Context.drawImage(image, 0, 0);
    mode7Pixels = mode7Context.getImageData(0, 0, 1024, 1024).data;
  }
}

const keys = new Set();
const keyboardKeys = new Set();
const gamepadInput = new GamepadInput();
let gamepadState = { connected: false, id: '' };
let gamepadLabel = '';
let previous = new Set();
onkeydown = event => {
  sfx.unlock();
  const key = event.key.toLowerCase();
  keyboardKeys.add(key);
  keys.add(key);
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (key === 'f') document.fullscreenElement ? document.exitFullscreen() : canvas.requestFullscreen?.();
};
onkeyup = event => { keyboardKeys.delete(event.key.toLowerCase()); keys.delete(event.key.toLowerCase()); };
addEventListener('blur', () => { keyboardKeys.clear(); keys.clear(); previous.clear(); gamepadInput.reset(); });
function pollGamepad() {
  let pads = [];
  try { pads = navigator.getGamepads?.() || []; } catch (_) { /* Browser may disable this API. */ }
  gamepadState = gamepadInput.sample(pads, mode);
  if(gamepadState.keys.size)sfx.unlock();
  document.querySelector('#sound-status').textContent=mode==='play'&&sfx.enabled&&sfx.context?.state!=='running'?'Sound is on. Click the game once to enable browser audio.':'';
  keys.clear();
  for (const key of keyboardKeys) keys.add(key);
  for (const key of gamepadState.keys) keys.add(key);
  const label = gamepadState.connected ? `Controller connected: ${gamepadState.id}` : 'Controller: press a button to connect';
  if (label !== gamepadLabel) {
    gamepadLabel = label;
    document.querySelector('#gamepad-status').textContent = label;
  }
}

let mode = stage3ScrollPreview ? 'stage3-scroll-preview' : new URLSearchParams(location.search).get('preview') === 'stage3-entry' ? 'stage3-preview' : 'title';
let pausedMode = 'play';
let tick = 0;
let scroll = 0;
let frame = 0;
let stage = 1;
let player = { x: 56, y: 200, vx: 0, vy: 0, ground: true, face: 1, invuln: 0, aim: 0 };
let shots = [];
let enemies = [];
let score = 0;
let lives = 3;
let weapon = 0;
let fireCooldown = 0;
let menuChoice = 0;
let difficulty = 1;
let titleOptions=false;let optionChoice=0;let initialLives=3;let stereo=true;let menuNotice='';
let stage2Choice = 1;
let stage2World = { x: 0, y: 0 };
let stage2Shots = [];

function start() {
  if (!stage1Terrain || !weaponNative || !stage1ObjectData || !stage1VehicleMeta || !stage1MachineMeta || !Object.values(images).every(i=>i.naturalWidth)) { pendingStart = true; return; }
  pendingStart = false;
  stage1Physics = new Stage1Physics(stage1Terrain);stage1Physics.lives=initialLives;
  stage1Weapons = new Stage1Weapons(weaponNative);
  stage1Encounters = new Stage1Encounters(stage1ObjectData, stage1Terrain, stage1Physics, difficulty);
  backgroundCustom=false;machineCtx.clearRect(0,0,512,256);machineHighCtx.clearRect(0,0,512,256);
  weaponSlots = [0, 0]; selectedWeaponSlot = 0; stage1Bomb.reset();playerAnimation.reset();bombs=stage1Bomb.stock;
  weaponDraws = [];
  mode = 'play';
  scroll = 0;
  score = 0;
  lives = initialLives;
  stage = 1;
  weapon = 0;
  tick = 0;
  player = { x: 56, y: 200, vx: 0, vy: 0, ground: true, face: 1, invuln: 0, aim: 0 };
  shots = [];
  enemies = [];
}
function startStage2() {
  const point = stage2Data?.startPoints?.[stage2Choice];
  stage2World = stage2Choice === 1 ? { x: 896, y: 160 } : point ? { x: point.world[0], y: point.world[1] } : { x: 896, y: 160 };
  stage = 2;
  mode = 'stage2';
  player = { x: 128, y: 160, vx: 0, vy: 0, ground: true, face: 1, invuln: 0, aim: 0 };
  stage2Shots = [];
  fireCooldown = 0;
  tick = 0;
}
function moveStage2Choice(dx, dy) {
  const points = stage2Data?.startPoints || [];
  const current = points[stage2Choice]?.screen;
  if (!current) return;
  let best = -1;
  let bestScore = Infinity;
  for (let i = 0; i < points.length; i++) {
    if (i === stage2Choice) continue;
    const x = points[i].screen[0] - current[0];
    const y = points[i].screen[1] - current[1];
    const primary = dx ? x * dx : y * dy;
    if (primary <= 0) continue;
    const secondary = dx ? Math.abs(y) : Math.abs(x);
    const distance = Math.hypot(x, y);
    const candidateScore = secondary * 4 + distance;
    if (candidateScore < bestScore) { bestScore = candidateScore; best = i; }
  }
  if (best >= 0) stage2Choice = best;
}
function mode7Clip(value) {
  value &= 0xffff;
  return value & 0x2000 ? value | ~0x3ff : value & 0x3ff;
}
function renderMode7(config, camera = null) {
  prepareMode7Pixels();
  if (!mode7Pixels) return;
  const image = ctx.createImageData(256, 224);
  const output = image.data;
  for (let i = 0; i < output.length; i += 4) output[i + 3] = 255;
  let A = config.mode7A, B = config.mode7B, C = config.mode7C, D = config.mode7D;
  let X = config.mode7X, Y = config.mode7Y, H = config.mode7Hoff, V = config.mode7Voff;
  let offset = config.screenYOffset || 0;
  if (camera) {
    A = camera.A; B = camera.B; C = camera.C; D = camera.D;
    X = camera.x - (A * 128 + B * 160) / 256;
    Y = camera.y - (C * 128 + D * 160) / 256;
    H = X; V = Y; offset = 0;
  }
  const clippedH = mode7Clip(H - X), clippedV = mode7Clip(V - Y);
  for (let y = 0; y < 224; y++) {
    const scanY = config.mode7FlipY ? 255 - (y - offset) : y - offset;
    const startX = ((A * clippedH) & ~63) + ((B * scanY) & ~63) + ((B * clippedV) & ~63) + (X << 8);
    const startY = ((C * clippedH) & ~63) + ((D * scanY) & ~63) + ((D * clippedV) & ~63) + (Y << 8);
    for (let x = 0; x < 256; x++) {
      const sampleX = config.mode7FlipX ? 255 - x : x;
      const mapX = (startX + A * sampleX) >> 8;
      const mapY = (startY + C * sampleX) >> 8;
      if (mapX < 0 || mapX >= 1024 || mapY < 0 || mapY >= 1024) continue;
      const source = (mapY * 1024 + mapX) * 4;
      const dest = (y * 256 + x) * 4;
      output[dest] = mode7Pixels[source];
      output[dest + 1] = mode7Pixels[source + 1];
      output[dest + 2] = mode7Pixels[source + 2];
    }
  }
  ctx.putImageData(image, 0, 0);
}
function drawPlayerAt(x, y) {
  if (!images['player-frames'].complete) return;
  const id = (playerFrameMeta[String(frame)] ? frame : 0)+(player.face<0?256:0);
  ctx.drawImage(images['player-frames'], (id % 16) * 128, Math.floor(id / 16) * 128, 128, 128, x - 64, y - 64, 128, 128);
}
function update() {
  pollGamepad();
  tick++;
  if (mode === 'stage3-preview') return;
  const pressed = key => keys.has(key) && !previous.has(key);
  if (mode === 'stage3-scroll-preview') {
    if (pressed('arrowright')) selectStage3Sample(stage3Sample + 1);
    if (pressed('arrowleft')) selectStage3Sample(stage3Sample - 1);
    if (pressed('home')) selectStage3Sample(0);
    if (pressed('end')) selectStage3Sample((stage3Data?.checks.length || 1) - 1);
    previous = new Set(keys);
    return;
  }

  if (mode === 'title') {
    if(titleOptions){
      if(pressed('arrowup')){optionChoice=(optionChoice+3)%4;sfx.play(1);}
      if(pressed('arrowdown')){optionChoice=(optionChoice+1)%4;sfx.play(1);}
      const change=pressed('arrowright')?1:pressed('arrowleft')?-1:0;
      if(change){
        if(optionChoice===0)initialLives=[3,5,7][([3,5,7].indexOf(initialLives)+change+3)%3];
        else if(optionChoice===1)difficulty=(difficulty+change+3)%3;
        else if(optionChoice===2){stereo=!stereo;sfx.setStereo(stereo);}
        sfx.play(1);
      }
      if(pressed('escape')||optionChoice===3&&pressed('enter'))titleOptions=false;
      document.querySelector('#menu-status').textContent='Options: Up/Down selects; Left/Right changes; select EXIT to return.';
    }else{
      if(pressed('arrowup')){menuChoice=(menuChoice+3)%4;sfx.play(1);}
      if(pressed('arrowdown')){menuChoice=(menuChoice+1)%4;sfx.play(1);}
      if(pressed('enter')||pressed('z')||pressed('b')){
        if(menuChoice===3){titleOptions=true;optionChoice=0;}
        else if(menuChoice===0){document.querySelector('#menu-status').textContent='';start();}
        else menuNotice='Two-player modes are not implemented yet. Select 1 PLAYER.';
      }
      document.querySelector('#menu-status').textContent=menuNotice;
    }
    previous=new Set(keys);return;
  }
  if (pressed('r')) { start(); previous = new Set(keys); return; }
  if (mode === 'game-over') {
    if (pressed('enter') || pressed('z') || pressed('b')) start();
    previous = new Set(keys);return;
  }
  if (pressed('escape')) {
    if (mode === 'pause') mode = pausedMode;
    else { pausedMode = mode; mode = 'pause'; }
    previous = new Set(keys);
    return;
  }
  if (mode === 'pause') {
    if (pressed('enter')) mode = pausedMode;
    previous = new Set(keys);
    return;
  }
  if (mode === 'stage-clear') {
    if (pressed('enter')) {
      if (stage === 1 && stage2Data) { mode = 'stage2-select'; stage2Choice = stage2Data.selectedStart || 0; }
      else if (stage >= 6) mode = 'ending';
      else { stage++; mode = 'play'; scroll = 0; enemies = []; }
    }
    previous = new Set(keys);
    return;
  }
  if (mode === 'stage2-select') {
    if (pressed('arrowleft')) moveStage2Choice(-1, 0);
    if (pressed('arrowright')) moveStage2Choice(1, 0);
    if (pressed('arrowup')) moveStage2Choice(0, -1);
    if (pressed('arrowdown')) moveStage2Choice(0, 1);
    if (pressed('enter') || pressed('z') || pressed('b')) startStage2();
    previous = new Set(keys);
    return;
  }
  if (mode === 'ending') { previous = new Set(keys); return; }

  const dx = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
  const dy = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
  if (mode === 'stage2') {
    const speed = 2; // Natural right/up runs move 24 world pixels per 12 frames.
    stage2World.x = Math.max(8, Math.min(1016, stage2World.x + dx * speed));
    stage2World.y = Math.max(8, Math.min(1016, stage2World.y + dy * speed));
    if (dx) player.face = dx;
    player.aim = dy;
    const aimX = dx || player.face;
    const aimY = dy;
    if (fireCooldown > 0) fireCooldown--;
    if ((keys.has('z') || keys.has('b')) && fireCooldown === 0) {
      stage2Shots.push({ x: stage2World.x + aimX * 9, y: stage2World.y + aimY * 9, dx: aimX * 7.5, dy: aimY * 7.5 });
      fireCooldown = 3;
    }
    for (const shot of stage2Shots) { shot.x += shot.dx; shot.y += shot.dy; }
    stage2Shots = stage2Shots.filter(s => s.x >= 0 && s.x <= 1024 && s.y >= 0 && s.y <= 1024);
    const pose = dx ? [2, 4, 6, 4][(tick >> 3) % 4] : 0;
    frame = pose;
    previous = new Set(keys);
    return;
  }

  const oldCamera=stage1Physics.camera,oldLifeMode=stage1Physics.lifeMode;
  if(pressed('c')&&stage1Bomb.use({x:player.x,y:player.y,canUse:stage1Physics.lifeMode<7&&!player.hidden})){sfx.play(0x5a);}
  const movement = stage1Physics.step({ horizontal: dx, jump: keys.has('x'), down: dy > 0,fire:keys.has('z')||keys.has('b'),
    cannonReady:stage1Weapons.slots.slice(0,10).every(p=>!p.type),phase:stage1Weapons.phase });
  scroll = movement.renderCamera;
  Object.assign(player, { x: movement.x, worldX: movement.worldX, y: movement.y,
    vx: movement.vx, vy: movement.vy, ground: movement.ground, face: movement.face, hidden:movement.hidden });
  if(oldLifeMode<7&&stage1Physics.lifeMode>=7)sfx.play(movement.y>=248?0x43:0x3f);
  lives=movement.lives;
  player.invuln=Math.max(Math.max(0,player.invuln-1),movement.invuln);
  player.aim = dy;
  if (movement.fallen) {
    stage1Physics.kill();player.invuln=0;weaponSlots[selectedWeaponSlot]=0;
  }
  if(!lives){mode='game-over';previous=new Set(keys);return;}

  if (pressed('shift')) selectedWeaponSlot ^= 1;
  weapon = weaponSlots[selectedWeaponSlot];
  weaponDraws = stage1Weapons.step({ id: weapon, fire: keys.has('z') || keys.has('b'), player,
    canFire:stage1Physics.lifeMode<7&&!stage1Physics.vehicleMode,cannonShot:stage1Physics.cannonShot,horizontal: dx, vertical: dy, targets: stage1Encounters.targets });
  if(stage1Weapons.justFired)sfx.play([4,9,7,8,10,5][weapon]);
  else if(weapon===4&&stage1Weapons.held&&!(stage1Weapons.phase&15))sfx.play(10);
  stage1Bomb.step({phase:stage1Weapons.phase-1,cameraDelta:movement.camera-oldCamera,actors:stage1Encounters.targets});bombs=stage1Bomb.stock;
  shots = stage1Weapons.slots.filter(p => p.type).map(p => ({x:p.x,y:p.y,dx:p.vx,dy:p.vy,type:p.type}));
  const encounter = stage1Encounters.step({camera:movement.camera,player:Object.assign(player,{pose:movement.pose??frame,bounds:stage1Physics.contact?.bounds,flags:movement.hidden?0:stage1Physics.lifeMode>=7?0x8000:player.invuln||stage1Physics.vehicleMode?3:1}),
    random:stage1Weapons.randomForActors,phase:stage1Weapons.phase-1});
  for(const id of new Set(stage1Encounters.sounds))sfx.play(id);
  enemies=encounter.actors;
  updateBackgroundLayers();
  for(const pickup of encounter.pickups) {
    if(pickup.id!==null)weaponSlots[selectedWeaponSlot]=pickup.id;
    else if(pickup.kind===6)player.invuln=512;
    else if(pickup.kind===7){stage1Bomb.stock=Math.min(9,stage1Bomb.stock+1);bombs=stage1Bomb.stock;}
  }
  if(encounter.damagePlayer&&!player.invuln&&!stage1Physics.vehicleMode&&stage1Physics.lifeMode<7) {
    stage1Physics.pendingDamage=true;weaponSlots[selectedWeaponSlot]=0;
  }
  score=stage1Encounters.score;
  // Stage clear must come from the end-boss defeat sequence. Distance alone
  // is not a completion condition; the old 2,600px shortcut was incorrect.
  frame=playerAnimation.step({ground:player.ground,horizontal:dx,vertical:dy,phase:stage1Weapons.phase-1,vy:player.vy,fired:stage1Weapons.justFired,
    override:stage1Physics.vehicleMode||stage1Physics.justEjected?stage1Physics.vehiclePose:movement.pose??null});
  previous = new Set(keys);
}

function drawTitle() {
  const image=images[titleOptions?'title-options':menuChoice?`title-choice${menuChoice}`:'title'];
  if(titleOptions){
    ctx.fillStyle='#000';ctx.fillRect(0,0,256,224);
    titleText('OPTION MODE',80,64,1);
    for(const[i,label]of ['PLAYER','LEVEL','SOUND','EXIT'].entries())titleText(label,80,96+i*16,+(i===optionChoice));
    titleText(`0${initialLives}`,144,96);titleText(['EASY','NORMAL','HARD'][difficulty],144,112);titleText(stereo?'STEREO':'MONAURAL',144,128);
  }else if(image.naturalWidth)ctx.drawImage(image,0,0,256,224);
}
function titleText(text,x,y,palette=0){
  for(const c of text){const number=c===' '?0:/[0-9]/.test(c)?1+Number(c):c==='P'?11:60+c.charCodeAt(0)-65-(c>'P'?1:0);
    ctx.drawImage(images['title-font'],number%16*8,Math.floor(number/16)*8+palette*64,8,8,x,y,8,8);x+=8;}
}
function drawBomb() {
  if(!stage1Bomb.radius||!bombNative)return;
  const picture=ctx.getImageData(0,0,256,224),data=picture.data;
  for(let y=0;y<224;y++){
    const span=stage1Bomb.span(y,bombNative.circle);if(!span)continue;
    for(let x=span[0];x<=span[1];x++)for(let c=0;c<3;c++){
      const at=(y*256+x)*4+c;data[at]=Math.min(255,data[at]+Math.floor(stage1Bomb.colors[c]*255/31));
    }
  }
  ctx.putImageData(picture,0,0);
}
function drawShots() {
  if (!images['weapon-sprites'].naturalWidth) return;
  for (const shot of weaponDraws) {
    const art = weaponNative?.sprites[String(shot.entry)];
    if (art) ctx.drawImage(images['weapon-sprites'], art.x, art.y, art.size, art.size, Math.floor(shot.x), Math.floor(shot.y), art.size, art.size);
  }
}
function machineKey(c){return `2-${c.pointer??c.direct}-${c.columns??1}-${c.count??8}`;}
function updateBackgroundLayers() {
  const e=stage1Encounters;
  if(e.backgroundReload&&!backgroundCustom) {
    const source=Math.floor(scroll/8/256)*256;
    for(const [context,name]of [[machineCtx,'stage1-background'],[machineHighCtx,'stage1-background-high']])for(let n=0;n<2;n++){
      const x=source+n*256,dest=x&511;context.clearRect(dest,0,256,256);context.drawImage(images[name],x,0,256,256,dest,0,256,256);
    }
    backgroundCustom=true;
  }
  if(e.machineActive&&!backgroundCustom) {
    machineCtx.drawImage(images['stage1-machine-background'],0,0);machineHighCtx.drawImage(images['stage1-machine-background-high'],0,0);backgroundCustom=true;
  }
  for(const {column,sourceX}of e.backgroundWrites)for(const [context,name]of [[machineCtx,'stage1-background'],[machineHighCtx,'stage1-background-high']]){
    context.clearRect(column*8,0,8,256);context.drawImage(images[name],sourceX,0,8,256,column*8,0,8,256);
  }
  for(const c of e.machineCommands.filter(c=>c.address>=0x4800)){
    const f=stage1MachineMeta.frames[machineKey(c)];if(!f)throw Error(`Missing original machine tiles ${machineKey(c)}`);
    const off=c.address-0x4800,x=((off&31)+(off&1024?32:0))*8,y=((off&1023)>>5)*8;
    for(const [context,name]of [[machineCtx,'stage1-machine'],[machineHighCtx,'stage1-machine-high']]){
      context.clearRect(x,y,f.width,f.height);context.drawImage(images[name],f.x,f.y,f.width,f.height,x,y,f.width,f.height);
    }
  }
}
function drawMachineLayer(layer) {
  const e=stage1Encounters,h=(e.machineActive?e.machineH:e.backgroundMode===1?Math.floor(scroll/8):0)&511,v=(e.machineActive?e.machineV:0)&255;
  for(const x of [-h,512-h])for(const y of [-v,256-v])ctx.drawImage(layer,x,y);
}
function drawDefaultBackground(name) {
  const source=images[name];if(!source.naturalWidth)return;
  const x=Math.floor(scroll/8)%(source.width-256);
  // $7E:3800 HDMA: 127+28 lines, then a separate vehicle offset.
  // The tank is drawn from its original layer separately when present.
  ctx.drawImage(source,x,0,256,155,0,0,256,155);
  ctx.drawImage(source,0,155,256,69,0,155,256,69);
}
function drawStage1() {
  ctx.fillStyle = '#060812'; ctx.fillRect(0, 0, 256, 224);
  if(backgroundCustom)drawMachineLayer(machineLayer);
  else drawDefaultBackground('stage1-background');
  if (images['stage1-foreground'].complete) {
    const width = images['stage1-foreground'].width, x = Math.min(scroll, width - 256);
    stage1LayerCtx.clearRect(0,0,256,224);
    stage1LayerCtx.drawImage(images['stage1-foreground'], x, 0, 256, 224, 0, 0, 256, 224);
    stage1HighCtx.clearRect(0,0,256,224);stage1HighCtx.drawImage(images['stage1-foreground-high'],x,0,256,224,0,0,256,224);
    for(const patch of stage1Encounters?.backgrounds.values()||[]) {
      const entry=patch.machineKey?stage1MachineMeta?.frames[patch.machineKey]:stage1TurretMeta?.frames[patch.pointer],left=patch.worldX-x;
      if(!entry||left>=256||left+entry.width<=0)continue;
      stage1LayerCtx.clearRect(left,patch.y,entry.width,entry.height);
      stage1LayerCtx.drawImage(images[patch.machineKey?'stage1-machine':'stage1-turrets'],entry.x,entry.y,entry.width,entry.height,left,patch.y,entry.width,entry.height);
      stage1HighCtx.clearRect(left,patch.y,entry.width,entry.height);
      stage1HighCtx.drawImage(images[patch.machineKey?'stage1-machine-high':'stage1-turrets-high'],entry.x,entry.y,entry.width,entry.height,left,patch.y,entry.width,entry.height);
    }
    ctx.drawImage(stage1Layer,0,0);
  }
  if(backgroundCustom)drawMachineLayer(machineHighLayer);
  else drawDefaultBackground('stage1-background-high');
  for(const a of enemies)if(a.type===9&&a.vehicleVisible&&a.state<4) {
    const entry=stage1VehicleMeta?.frames[a.vehicleImage];
    if(entry&&images['stage1-vehicle'].naturalWidth)ctx.drawImage(images['stage1-vehicle'],entry.x,entry.y,96,64,Math.floor(a.x)-8,Math.floor(a.y)-40,96,64);
  }
  ctx.drawImage(stage1HighLayer,0,0);
  if(!player.hidden)drawPlayerAt(player.x, player.y);
  drawShots();
  for (const enemy of enemies) drawNativeActor(enemy);
  drawBomb();
  ctx.fillStyle = '#dce4ff'; ctx.font = '8px monospace';
  ctx.fillText(`1P ${String(score).padStart(6, '0')} REST ${lives} BOMB ${bombs} ${selectedWeaponSlot+1}:${['M','S','C','H','F','L'][weaponSlots[selectedWeaponSlot]]}`, 7, 10);
}
function drawNativeActor(actor) {
  if(!actor.meta)return;
  if(actor.type===15&&actor.state>=2) {
    const entry=weaponNative?.pickups[actor.param];
    if(entry&&images['weapon-pickups'].naturalWidth)ctx.drawImage(images['weapon-pickups'],entry.x,entry.y,64,64,Math.floor(actor.x)-32,Math.floor(actor.y)-32,64,64);
    return;
  }
  const key=[actor.type,actor.meta,actor.attr].join('-');
  const entry=stage1ActorMeta?.frames[key];
  if(entry&&images['stage1-actors'].naturalWidth)ctx.drawImage(images['stage1-actors'],entry.x,entry.y,128,128,Math.floor(actor.x)-64,Math.floor(actor.y)-64,128,128);
}
function drawStage2Select() {
  if (stage2Data) renderMode7(stage2Data);
  else { ctx.fillStyle = '#030611'; ctx.fillRect(0, 0, 256, 224); }
  const points = stage2Data?.startPoints || [];
  ctx.fillStyle = '#ffc866'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
  ctx.fillText('CHOOSE YOUR STARTING POINT', 128, 22); ctx.textAlign = 'left';
  if (images['stage2-start-marker'].complete) {
    for (const point of points) ctx.drawImage(images['stage2-start-marker'], point.screen[0] - 4, point.screen[1] - 4, 8, 8);
  }
  const point = points[stage2Choice];
  if (point) {
    const x = point.screen[0] - 18, y = point.screen[1] - 12, w = 48, h = 40, k = 6;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    for (const sx of [x, x + w - k]) for (const sy of [y, y + h - k]) {
      ctx.beginPath(); ctx.moveTo(sx, sy + (sy === y ? k : 0)); ctx.lineTo(sx, sy); ctx.lineTo(sx + (sx === x ? k : -k), sy); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.font = '8px monospace'; ctx.fillText('1P', x + w - 3, y + 12);
  }
}
function drawStage2() {
  if (!stage2Data) return;
  renderMode7(stage2Data, { A: 256, B: 0, C: 0, D: 256, x: stage2World.x, y: stage2World.y });
  for (const shot of stage2Shots) {
    const x = 128 + shot.x - stage2World.x, y = 160 + shot.y - stage2World.y;
    if (images['projectile-standard'].complete) ctx.drawImage(images['projectile-standard'], x - 4, y - 4, 8, 8);
  }
  drawPlayerAt(128, 160);
  ctx.fillStyle = '#dce4ff'; ctx.font = '8px monospace';
  ctx.fillText(`1P SCORE ${String(score).padStart(6, '0')} REST ${lives} STAGE 2`, 7, 10);
}
function draw() {
  if(mode==='game-over') {
    drawStage1();ctx.fillStyle='#060812';ctx.fillRect(56,88,144,40);
    ctx.fillStyle='#fff';ctx.font='12px monospace';ctx.fillText('GAME OVER',96,104);
    ctx.font='8px monospace';ctx.fillText('START / ENTER TO RETRY',78,118);return;
  }
  if (mode === 'stage3-scroll-preview') {
    if (!stage3Data || ['background', 'foreground'].some(layer => [0, 1].some(priority => !images[`stage3-${layer}-${priority}`].naturalWidth))) {
      ctx.fillStyle = '#060812'; ctx.fillRect(0, 0, 256, 224);
      ctx.fillStyle = '#fff'; ctx.font = '8px monospace'; ctx.fillText('LOADING STAGE 3 RESEARCH', 28, 110);
      return;
    }
    const sample = stage3Data.checks[stage3Sample];
    ctx.fillStyle = `rgb(${stage3Data.backdrop.slice(0, 3).join(',')})`; ctx.fillRect(0, 0, 256, 224);
    for (const priority of [0, 1]) {
      const background = images[`stage3-background-${priority}`];
      const bx = sample.backgroundX % 256;
      ctx.drawImage(background, bx, sample.stripY, 256 - bx, 224, 0, 0, 256 - bx, 224);
      if (bx) ctx.drawImage(background, 0, sample.stripY, bx, 224, 256 - bx, 0, bx, 224);
      ctx.drawImage(images[`stage3-foreground-${priority}`], sample.foregroundX, sample.stripY, 256, 224, 0, 0, 256, 224);
    }
    return;
  }
  if (mode === 'stage3-preview') {
    if (images['stage3-entry'].naturalWidth) ctx.drawImage(images['stage3-entry'], 0, 0);
    return;
  }
  if (mode === 'title') { drawTitle(); return; }
  if (mode === 'pause') {
    ctx.fillStyle = '#060812'; ctx.fillRect(0, 0, 256, 224); ctx.fillStyle = '#fff'; ctx.font = '12px monospace'; ctx.fillText('PAUSED', 103, 105); ctx.font = '8px monospace'; ctx.fillText('ENTER RESUME  ESC CONTINUE', 67, 121); return;
  }
  if (mode === 'stage-clear') {
    ctx.fillStyle = '#060812'; ctx.fillRect(0, 0, 256, 224); ctx.fillStyle = 'white'; ctx.font = '12px monospace'; ctx.fillText('STAGE CLEAR', 80, 104); ctx.font = '8px monospace'; ctx.fillText('PRESS ENTER', 94, 120); return;
  }
  if (mode === 'stage2-select') { drawStage2Select(); return; }
  if (mode === 'stage2') { drawStage2(); return; }
  if (mode === 'ending') { ctx.fillStyle = '#060812'; ctx.fillRect(0, 0, 256, 224); ctx.fillStyle = 'white'; ctx.font = '12px monospace'; ctx.fillText('MISSION COMPLETE', 65, 110); return; }
  drawStage1();
}
function loop() { update(); draw(); requestAnimationFrame(loop); }
window.advanceTime = ms => { for (let n = Math.round(ms / 16.667); n-- > 0;) update(); draw(); };
window.render_game_to_text = () => JSON.stringify({
  mode, stage, player: { x: player.x, y: player.y, velocity: [player.vx, player.vy], grounded: player.ground, frame, frameData: playerFrameMeta[String(frame)]?.[player.face<0?'left':'right']?.metasprite || null },
  scroll, shots: mode === 'stage2' ? stage2Shots.length : shots.length,
  projectiles: mode === 'stage2' ? stage2Shots.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), velocity: [s.dx, s.dy] })) : shots.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), velocity: [s.dx, s.dy] })),
  enemies: enemies.map(e => ({ type:e.type,slot:e.slot,state:e.state,meta:e.meta,attr:e.attr,x:Math.round(e.x),y:Math.round(e.y),hp:e.hp })), score, lives, weapon, weaponSlots, selectedWeaponSlot, bombs, bombRadius:stage1Bomb.radius, sfx:{enabled:sfx.enabled,state:sfx.context?.state||'locked',loaded:sfx.buffers.size,played:sfx.played},playerFrame:frame, stage2Choice,
  pendingEncounterTypes:stage1Encounters?[...stage1Encounters.pendingTypes]:[],
  life:stage1Physics?{mode:stage1Physics.lifeMode,lives:stage1Physics.lives,grace:stage1Physics.grace}:null,
  vehicle:stage1Physics?{mode:stage1Physics.vehicleMode,armor:stage1Encounters?.actors.get(0x9c0)?.hp??null}:null,
  machine:stage1Encounters?{active:stage1Encounters.machineActive,complete:stage1Encounters.machineFinished,state:stage1Encounters.actors.get(0x900)?.state??null,background:[stage1Encounters.machineH,stage1Encounters.machineV]}:null,
  stage2World: mode === 'stage2' ? { x: Math.round(stage2World.x), y: Math.round(stage2World.y) } : null,
  stage3Preview: mode === 'stage3-scroll-preview' ? { sample: stage3Sample, capture: stage3Data?.checks[stage3Sample] || null } : null,
  gamepad: { connected: gamepadState.connected, id: gamepadState.id },
  coordinateSystem: 'origin top-left, x right, y down'
});
loop();
