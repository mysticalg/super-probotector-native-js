// Isolated tank arrangement; boarding and all controls use normal game updates.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createRequire}=require('node:module'),{parseArgs}=require('node:util');
const {values}=parseArgs({options:{modules:{type:'string'},url:{type:'string'},output:{type:'string'}}});
if(!values.modules||!values.url||!values.output)throw Error('Required: --modules --url --output');
const {chromium}=createRequire(path.resolve(values.modules,'package.json'))('playwright');
(async()=>{
  fs.mkdirSync(values.output,{recursive:true});const browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:1000,height:1150}}),errors=[];
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
    await page.goto(values.url);
    await page.waitForFunction(()=>stage1Terrain&&stage1ObjectData&&weaponNative&&stage1VehicleMeta&&stage1MachineMeta&&stage1ActorMeta&&Object.values(images).every(i=>i.naturalWidth),undefined,{polling:50});
    const board=await page.evaluate(()=>{
      start();stage1Encounters.eventIndex=stage1Terrain.events.length;stage1Physics.x=60;
      stage1Encounters.allocate(9,0x9c0,0xa00,{x:16,y:200});update();
      keyboardKeys.add('x');update();keyboardKeys.clear();
      for(let n=0;n<80&&!stage1Physics.vehicleMode;n++)update();
      for(let n=0;n<40&&stage1Physics.vehicleMode===9;n++)update();draw();
      return {mode:stage1Physics.vehicleMode,pose:frame,armor:stage1Encounters.actors.get(0x9c0).hp,
        image:stage1Encounters.actors.get(0x9c0).vehicleImage,originalFrame:!!stage1VehicleMeta.frames['healthy-0']};
    });
    assert.equal(board.mode,10);assert.equal(board.pose,231);assert.equal(board.armor,16);assert.ok(board.originalFrame);
    await page.screenshot({path:path.join(values.output,'original-vehicle-boarded.png'),fullPage:true});
    const drive=await page.evaluate(()=>{
      const startX=stage1Physics.x;keyboardKeys.add('arrowright');for(let n=0;n<20;n++)update();const right=stage1Physics.x;
      keyboardKeys.clear();keyboardKeys.add('arrowleft');for(let n=0;n<10;n++)update();keyboardKeys.clear();
      return {startX,right,left:stage1Physics.x};
    });
    assert.ok(drive.right>drive.startX&&drive.left<drive.right);
    const cannon=await page.evaluate(()=>{
      stage1Encounters.allocate(23,0x300,0x340,{x:180,y:184});update();
      keyboardKeys.add('z');update();update();
      const projectile=stage1Weapons.slots.find(p=>p.type===7),shot=projectile&&{sprite:projectile.sprite,damage:projectile.damage};
      const recoil=stage1Physics.recoil;let damaged=false,killed=false,missing=new Set();
      for(let n=0;n<50;n++){
        update();const a=stage1Encounters.actors.get(0x300);damaged||=!!a&&a.hp<0;killed||=a?.type===29;
        for(const d of weaponDraws)if(!weaponNative.sprites[d.entry])missing.add(d.entry);
      }
      keyboardKeys.clear();draw();return {shot,recoil,damaged,killed,missing:[...missing]};
    });
    assert.equal(cannon.shot.damage,16);assert.equal(cannon.shot.sprite,0x3348);assert.ok(cannon.recoil<0);
    assert.ok(cannon.damaged||cannon.killed,'Cannon damages the native sniper');assert.deepEqual(cannon.missing,[]);
    await page.screenshot({path:path.join(values.output,'original-vehicle-cannon.png'),fullPage:true});
    const jumpOut=await page.evaluate(()=>{keyboardKeys.add('x');update();keyboardKeys.clear();return {mode:stage1Physics.vehicleMode,vy:stage1Physics.vy,grace:stage1Physics.grace};});
    assert.equal(jumpOut.mode,0);assert.ok(jumpOut.vy<0);assert.equal(jumpOut.grace,96);
    const armor=await page.evaluate(()=>{
      start();stage1Encounters.eventIndex=stage1Terrain.events.length;stage1Physics.x=60;
      stage1Encounters.allocate(9,0x9c0,0xa00,{x:16,y:200});update();keyboardKeys.add('x');update();keyboardKeys.clear();
      for(let n=0;n<100&&stage1Physics.vehicleMode!==10;n++)update();
      const a=stage1Encounters.actors.get(0x9c0);let ejected=false,damagedArt=false,missing=new Set();
      for(let n=0;n<180;n++){
        if(n<16)stage1Encounters.allocate(24,0x300,0x780,{x:a.x+20,y:184,vx:0,vy:0,state:1,flags:0x180f,width:8,height:-8,meta:0xaf55,attr:0x3000});
        update();ejected||=!stage1Physics.vehicleMode&&a.hp===0;damagedArt||=a.vehicleImage?.startsWith('damaged');
        for(const actor of enemies)if(actor.meta&&!stage1ActorMeta.frames[[actor.type,actor.meta,actor.attr].join('-')])missing.add([actor.type,actor.meta,actor.attr].join('-'));
        if(n===24)draw();
      }
      return {ejected,damagedArt,hp:a.hp,state:a.state,visible:a.vehicleVisible,missing:[...missing]};
    });
    assert.ok(armor.ejected&&armor.damagedArt);assert.equal(armor.hp,0);assert.equal(armor.state,4);assert.equal(armor.visible,false);assert.deepEqual(armor.missing,[]);
    assert.deepEqual(errors,[]);
    const report={url:values.url,board,drive,cannon,jumpOut,armor,errors,
      limits:'Controlled tank/sniper/projectile arrangements, ordinary keyboard gameplay updates; no complete Stage 1 run or physical-controller verification.'};
    fs.writeFileSync(path.join(values.output,'vehicle-checks.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
