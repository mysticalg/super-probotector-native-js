const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createRequire}=require('node:module'),{parseArgs}=require('node:util');
const {values}=parseArgs({options:{modules:{type:'string'},url:{type:'string'},output:{type:'string'}}});
if(!values.modules||!values.url||!values.output)throw Error('Required: --modules --url --output');
const {chromium}=createRequire(path.resolve(values.modules,'package.json'))('playwright');
(async()=>{const browser=await chromium.launch();try{
  fs.mkdirSync(values.output,{recursive:true});const page=await browser.newPage({viewport:{width:1000,height:1150}}),errors=[];
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.goto(values.url);await page.waitForFunction(()=>stage1Terrain&&stage1ObjectData&&weaponNative&&stage1VehicleMeta&&stage1MachineMeta&&stage1ActorMeta&&Object.values(images).every(i=>i.naturalWidth),undefined,{polling:50});
  const jets=await page.evaluate(()=>{
    start();stage1Encounters.eventIndex=stage1Terrain.events.length;
    stage1Encounters.allocate(44,0x780,0x7c0,{x:140,y:0,param:80});const missing=new Set(),modes=new Set();let minY=208,particles=0;
    for(let n=0;n<240;n++){
      update();modes.add(stage1Encounters.actors.get(0x780).jetMode);
      for(const a of enemies)if(a.type===45){particles++;minY=Math.min(minY,a.y);if(a.meta&&!stage1ActorMeta.frames[[a.type,a.meta,a.attr].join('-')])missing.add([a.type,a.meta,a.attr].join('-'));}
      if(n===95)draw();
    }
    return {modes:[...modes],minY,particles,missing:[...missing]};
  });
  assert.deepEqual(jets.missing,[]);assert.ok(jets.modes.includes(1)&&jets.modes.includes(-1)&&jets.modes.includes(0));assert.ok(jets.minY<100);
  await page.screenshot({path:path.join(values.output,'original-fire-jet.png'),fullPage:true});
  const contact=await page.evaluate(()=>{
    start();stage1Encounters.eventIndex=stage1Terrain.events.length;stage1Physics.x=120;
    stage1Encounters.allocate(44,0x780,0x7c0,{x:120,y:0,param:80});let hurt=false;
    for(let n=0;n<160;n++){update();hurt||=stage1Physics.lifeMode>=7;}return {hurt,lives};
  });
  assert.ok(contact.hurt,'Original fire particles damage player');
  const tank=await page.evaluate(()=>{
    start();stage1Encounters.eventIndex=stage1Terrain.events.length;stage1Physics.x=60;
    stage1Encounters.allocate(9,0x9c0,0xa00,{x:16,y:200});update();keyboardKeys.add('x');update();keyboardKeys.clear();
    for(let n=0;n<100&&stage1Physics.vehicleMode!==10;n++)update();
    const boarded=stage1Physics.vehicleMode===10,a=stage1Encounters.actors.get(0x9c0);
    stage1Encounters.allocate(44,0x780,0x7c0,{x:76,y:0,param:32});let ejected=false;const armor=new Set([a.hp]);
    for(let n=0;n<100;n++){update();armor.add(a.hp);ejected||=a.hp===0&&stage1Physics.vehicleMode===0;}
    draw();return {boarded,ejected,armor:[...armor]};
  });
  assert.ok(tank.boarded&&tank.ejected);assert.deepEqual(tank.armor,[16,0],'A native type-45 flame destroys all vehicle armor');assert.deepEqual(errors,[]);
  const report={url:values.url,jets,contact,tank,errors,limits:'Controlled emitter/player/vehicle positions; ordinary update damage and boarding. No natural full-stage completion claim.'};
  fs.writeFileSync(path.join(values.output,'fire-checks.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
