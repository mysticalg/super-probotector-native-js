const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createRequire}=require('node:module'),{parseArgs}=require('node:util');
const {values}=parseArgs({options:{modules:{type:'string'},url:{type:'string'},output:{type:'string'}}});
if(!values.modules||!values.url||!values.output)throw Error('Required: --modules --url --output');
const {chromium}=createRequire(path.resolve(values.modules,'package.json'))('playwright');
(async()=>{const browser=await chromium.launch();try{
  fs.mkdirSync(values.output,{recursive:true});const page=await browser.newPage({viewport:{width:1000,height:1150}}),errors=[];
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.goto(values.url);await page.waitForFunction(()=>stage1MachineMeta&&stage1Terrain&&stage1ObjectData&&weaponNative&&stage1ActorMeta&&Object.values(images).every(i=>i.naturalWidth),undefined,{polling:50});
  const roof=await page.evaluate(()=>{
    start();stage1Encounters.eventIndex=stage1Terrain.events.length;stage1Encounters.camera=1350;
    stage1Physics.camera=stage1Physics.renderCamera=1350;stage1Physics.x=1406;player.invuln=4096;
    const roof=stage1Encounters.allocate(52,0x780,0x7c0,{x:138,y:96});
    stage1Encounters.allocate(23,0x900,0x940,{x:202,y:104});let soldiers=0;
    for(let n=0;n<100;n++){update();soldiers=Math.max(soldiers,enemies.filter(a=>a.type===10).length);}
    // Place the protected player near the roof, then use ordinary firing input.
    stage1Physics.x=1520;stage1Physics.y=114;stage1Physics.vy=0;stage1Physics.grounded=false;
    keyboardKeys.add('z');let triggered=false;const states=new Set();
    for(let n=0;n<400;n++){update();states.add(roof.state);triggered||=roof.state>=2;}
    keyboardKeys.clear();draw();return {soldiers,triggered,states:[...states],patches:[...stage1Encounters.backgrounds.values()].filter(p=>p.machineKey),mode};
  });
  assert.ok(roof.soldiers>0&&roof.triggered);assert.ok(roof.states.includes(4)&&roof.states.includes(5));
  assert.ok(roof.patches.some(p=>p.pointer===0xc859)&&roof.patches.some(p=>p.pointer===0xc865));
  assert.equal(roof.patches.find(p=>p.pointer===0xc865).worldX,1536,'Collapsed roof spans the native tilemap-ring boundary');
  await page.screenshot({path:path.join(values.output,'original-roof-collapsed.png'),fullPage:true});
  const encounters=[];
  for(const type of [43,47,49,51]){
    const result=await page.evaluate(type=>{
      start();stage1Encounters.eventIndex=stage1Terrain.events.length;player.invuln=4096;
      const a=stage1Encounters.allocate(type,type===49?0x300:0x280,type===49?0x340:0x2c0,{x:180,y:type===43?200:184,param:type===49?0xf988:2});
      const missing=new Set(),types=new Set();let minY=208,damagedDebris=false;
      if(type===49||type===51)keyboardKeys.add('z');
      const frames=type===49?2600:420;
      for(let n=0;n<frames;n++){
        const debris=enemies.filter(a=>a.type===50);update();damagedDebris||=debris.some(a=>a.type===29&&a.hp<0);
        for(const actor of enemies){types.add(actor.type);minY=Math.min(minY,actor.y);if(actor.meta&&!stage1ActorMeta.frames[[actor.type,actor.meta,actor.attr].join('-')])missing.add([actor.type,actor.meta,actor.attr].join('-'));}
        if(n===25)draw();
      }
      keyboardKeys.clear();return {type,types:[...types],minY,missing:[...missing],defeated:a.type===29&&a.hp<0,initialHP:type===49?stage1ObjectData.tables.C82D[difficulty]:0,damagedDebris};
    },type);
    assert.deepEqual(result.missing,[]);assert.ok(result.minY<180);
    if(type===43)assert.ok(result.types.includes(46));
    if(type===47)assert.ok(result.types.includes(48));
    if(type===49){assert.equal(result.initialHP,64);assert.ok(result.defeated,'Ordinary gunfire defeats all native 64 HP');}
    if(type===51){assert.ok(result.types.includes(50));assert.ok(result.damagedDebris,'Burning debris takes ordinary weapon damage');}
    encounters.push(result);await page.screenshot({path:path.join(values.output,`original-late-enemy-${type}.png`),fullPage:true});
  }
  const contact=await page.evaluate(()=>{
    start();stage1Encounters.eventIndex=stage1Terrain.events.length;stage1Physics.x=120;
    stage1Encounters.allocate(43,0x280,0x2c0,{x:120,y:200,param:2});let hurt=false;
    for(let n=0;n<100;n++){update();hurt||=stage1Physics.lifeMode>=7;}return {hurt,lives};
  });assert.ok(contact.hurt,'Native falling embers hurt an unprotected player');
  assert.deepEqual(errors,[]);const report={url:values.url,roof,encounters,contact,errors,
    limits:'Controlled positions and protected players except the damage fixture; actual firing/target HP, no enemy HP edits. Full natural progression, quake, end boss and clear remain incomplete.'};
  fs.writeFileSync(path.join(values.output,'late-enemies-checks.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
