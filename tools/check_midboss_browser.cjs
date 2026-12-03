const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createRequire}=require('node:module'),{parseArgs}=require('node:util');
const {values}=parseArgs({options:{modules:{type:'string'},url:{type:'string'},output:{type:'string'},captures:{type:'string'}}});
if(!values.modules||!values.url||!values.output||!values.captures)throw Error('Required: --modules --url --output --captures');
const req=createRequire(path.resolve(values.modules,'package.json')),{chromium}=req('playwright'),{PNG}=req('pngjs');
(async()=>{const browser=await chromium.launch();try{
  fs.mkdirSync(values.output,{recursive:true});const page=await browser.newPage({viewport:{width:1000,height:1150}}),errors=[];
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.goto(values.url);await page.waitForFunction(()=>stage1MachineMeta&&stage1Terrain&&stage1ObjectData&&weaponNative&&stage1ActorMeta&&Object.values(images).every(i=>i.naturalWidth),undefined,{polling:50});
  const layers=await page.evaluate(()=>{
    start();stage1Encounters.eventIndex=stage1Terrain.events.length;stage1Encounters.stageMode=4;stage1Encounters.backgroundReady=true;
    stage1Physics.cameraLocked=true;stage1Weapons.phase=702;player.invuln=4096;stage1Encounters.allocate(2,0x900,0x940);
    const seen=new Set(),captures=[];let bullets=false;const missing=new Set();
    for(let n=0;n<900;n++){
      update();const a=stage1Encounters.actors.get(0x900);
      if(!seen.has(a.state)){seen.add(a.state);captures.push({state:a.state,png:machineLayer.toDataURL()});}
      for(const actor of enemies){bullets||=actor.type===28;if(actor.meta&&!stage1ActorMeta.frames[[actor.type,actor.meta,actor.attr].join('-')])missing.add([actor.type,actor.meta,actor.attr].join('-'));}
      if(n===600)draw();
    }
    return {captures,states:[...seen],bullets,missing:[...missing]};
  });
  assert.deepEqual(layers.missing,[]);assert.ok(layers.bullets);assert.deepEqual(layers.states,[1,2,3,4,5,6,7]);
  const pixels=[];
  for(const {state,png}of layers.captures){
    const actual=PNG.sync.read(Buffer.from(png.split(',')[1],'base64')),expected=PNG.sync.read(fs.readFileSync(path.join(values.captures,`midboss-cycle-${state}-bg2.png`)));
    const different=actual.data.reduce((n,v,i)=>n+(v!==expected.data[i]),0);
    assert.equal(different,0,`Native BG2 channel values at first state ${state}`);pixels.push({state,comparedPixels:512*256});
  }
  await page.screenshot({path:path.join(values.output,'original-midboss-active.png'),fullPage:true});
  const combat=await page.evaluate(()=>{
    const root=stage1Encounters.actors.get(0x900),initialHP=root.hp;keyboardKeys.add('z');let hit=false,defeat=false,release=false;
    const states=new Set();let t=0;
    for(;t<1800;t++){
      update();const a=stage1Encounters.actors.get(0x900);hit||=!!a&&a.hp<initialHP;if(a)states.add(a.state);defeat||=stage1Encounters.machineFinished;
      if(defeat&&!stage1Physics.cameraLocked){release=true;break;}
    }
    keyboardKeys.clear();draw();return {initialHP,hit,defeat,release,updates:t,states:[...states],mode};
  });
  assert.equal(combat.initialHP,256);assert.ok(combat.hit&&combat.defeat&&combat.release);assert.equal(combat.mode,'play');
  await page.screenshot({path:path.join(values.output,'original-midboss-defeated.png'),fullPage:true});
  const progression=await page.evaluate(()=>{
    const before=stage1Physics.camera;keyboardKeys.add('arrowright');for(let n=0;n<100;n++)update();keyboardKeys.clear();
    return {before,after:stage1Physics.camera,mode};
  });
  assert.ok(progression.after>progression.before);assert.equal(progression.mode,'play');assert.deepEqual(errors,[]);
  const arena=await page.evaluate(()=>{
    start();stage1Physics.camera=stage1Physics.renderCamera=4080;stage1Physics.x=4207;stage1Encounters.camera=4080;
    stage1Encounters.eventIndex=stage1Terrain.events.findIndex(e=>e.trigger>=4080);player.invuln=8192;
    keyboardKeys.add('arrowright');let locked=false;
    for(let n=0;n<350;n++){update();if(stage1Physics.cameraLocked){locked=true;break;}}
    keyboardKeys.clear();keyboardKeys.add('z');let attacked=false;
    for(let n=0;n<2200&&!stage1Encounters.machineFinished;n++){
      update();attacked||=enemies.some(a=>a.type===28);
    }
    keyboardKeys.clear();keyboardKeys.add('arrowright');for(let n=0;n<130;n++)update();keyboardKeys.clear();draw();
    return {locked,attacked,complete:stage1Encounters.machineFinished,camera:stage1Physics.camera,
      backgroundPage:stage1Encounters.backgroundPage,backgroundReady:stage1Encounters.backgroundReady,mode,lives};
  });
  assert.ok(arena.locked&&arena.complete&&arena.attacked);assert.ok(arena.camera>4384);assert.equal(arena.backgroundPage,256);assert.equal(arena.mode,'play');assert.deepEqual(errors,[]);
  const report={url:values.url,pixels,states:layers.states,bullets:layers.bullets,combat,progression,arena,errors,
    limits:'Controlled encounter at entry with protected player; actual machine-gun damage and movement after defeat, no HP edit. BG2 layer pixels, not full screen/sprites/effects timing parity. This is the mid-stage machine, not the end boss or stage clear.'};
  fs.writeFileSync(path.join(values.output,'midboss-checks.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
