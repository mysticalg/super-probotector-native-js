// Rendered combat checks use isolated fixture arrangements where stated.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {createRequire}=require('node:module'),{parseArgs}=require('node:util');
const {values}=parseArgs({options:{modules:{type:'string'},url:{type:'string'},output:{type:'string'}}});
if(!values.modules||!values.url||!values.output)throw Error('Required: --modules --url --output');
const {chromium}=createRequire(path.resolve(values.modules,'package.json'))('playwright');
(async()=>{
  fs.mkdirSync(values.output,{recursive:true});
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:1000,height:1150}}),errors=[];
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
    await page.goto(values.url);
    assert.match(await page.title(),/Super Probotector/);
    await page.waitForFunction(()=>stage1Terrain&&stage1ObjectData&&weaponNative&&stage1ActorMeta&&stage1TurretMeta&&stage1VehicleMeta&&Object.values(images).every(i=>i.naturalWidth),undefined,{polling:50}).catch(async error=>{
      console.error({errors,loadState:await page.evaluate(()=>({terrain:!!stage1Terrain,objects:!!stage1ObjectData,weapons:!!weaponNative,actors:!!stage1ActorMeta,
        images:Object.fromEntries(Object.entries(images).map(([name,image])=>[name,[image.complete,image.naturalWidth]]))}))});throw error;
    });
    await page.keyboard.down('Enter');await page.evaluate(()=>advanceTime(17));await page.keyboard.up('Enter');
    await page.keyboard.down('ArrowRight');await page.keyboard.down('z');
    await page.evaluate(()=>advanceTime(5000));
    await page.keyboard.up('ArrowRight');await page.keyboard.up('z');
    const opening=await page.evaluate(()=>({state:JSON.parse(render_game_to_text()),
      missing:enemies.filter(e=>e.meta&&!(e.type===15&&e.state>=2)&&!stage1ActorMeta.frames[[e.type,e.meta,e.attr].join('-')]).map(e=>[e.type,e.meta,e.attr])}));
    assert.equal(opening.state.mode,'play');assert.ok(opening.state.scroll>300);
    assert.deepEqual(opening.missing,[]);
    await page.screenshot({path:path.join(values.output,'opening-combat.png'),fullPage:true});
    const weapons=[];
    // Fixture-only equip each weapon to exercise all six renderers independently.
    for(let id=0;id<6;id++) {
      const result=await page.evaluate(id=>{start();weaponSlots[0]=id;keyboardKeys.add('z');
        for(let n=0;n<20;n++)update();keyboardKeys.clear();draw();
        return {id,types:[...new Set(stage1Weapons.slots.filter(p=>p.type).map(p=>p.type))],
          drawn:weaponDraws.length,missing:weaponDraws.filter(p=>!weaponNative.sprites[p.entry]).length};},id);
      assert.ok(result.drawn>0);assert.equal(result.missing,0);weapons.push(result);
      if(id===4)await page.screenshot({path:path.join(values.output,'original-flame.png'),fullPage:true});
    }
    // Fixture arranges the actual translated S carrier near the player. Damage,
    // drop, collection, inventory replacement and firing then use normal updates.
    const pickup=await page.evaluate(()=>{
      start();stage1Encounters.eventIndex=stage1Terrain.events.length;
      stage1Encounters.allocate(15,0x300,0x340,{x:84,y:188,param:1,state:1,attr:0x3e00,flags:0x12,width:16,height:-16,aux:188});
      keyboardKeys.add('z');for(let n=0;n<12;n++)update();keyboardKeys.add('arrowright');
      for(let n=0;n<70;n++)update();keyboardKeys.clear();draw();
      return {slots:weaponSlots.slice(),types:[...new Set(stage1Weapons.slots.filter(p=>p.type).map(p=>p.type))]};
    });
    assert.equal(pickup.slots[0],1,'Collected spread pickup equips selected weapon slot');
    assert.ok(pickup.types.some(type=>type===1||type===2),'Equipped spread weapon fires');
    const enemies=[];
    for(const type of [23,30]) {
      const result=await page.evaluate(type=>{
        start();stage1Encounters.eventIndex=stage1Terrain.events.length;
        stage1Physics.x=200;player.invuln=512;
        stage1Encounters.allocate(type,0x300,0x340,{x:40,y:type===30?190:104});
        const missing=new Set(),states=new Set(),types=new Set();
        for(let n=0;n<100;n++) {
          update();
          for(const a of stage1Encounters.actors.values()) {
            types.add(a.type);if(a.type===type)states.add(a.state);
            if(a.meta&&!stage1ActorMeta.frames[[a.type,a.meta,a.attr].join('-')])missing.add([a.type,a.meta,a.attr].join('-'));
          }
          if(n===18)draw();
        }
        return {type,states:[...states],types:[...types],missing:[...missing]};
      },type);
      assert.deepEqual(result.missing,[]);
      if(type===23)assert.ok(result.types.includes(24),'Sniper emits native enemy bullets');
      else assert.ok(result.states.includes(3)&&result.states.includes(4),'Dog charges and reaches the ground');
      enemies.push(result);
      // Capture a separate visible early frame, before the actor can leave view.
      await page.evaluate(type=>{
        start();stage1Encounters.eventIndex=stage1Terrain.events.length;player.invuln=512;
        stage1Encounters.allocate(type,0x300,0x340,{x:type===30?220:160,y:type===30?200:104});
        for(let n=0;n<12;n++)update();draw();
      },type);
      await page.screenshot({path:path.join(values.output,`original-enemy-${type}.png`),fullPage:true});
    }
    const turretOpen=await page.evaluate(()=>{
      start();stage1Encounters.eventIndex=stage1Terrain.events.length;
      stage1Physics.camera=stage1Physics.renderCamera=576;stage1Physics.x=703;
      stage1Encounters.camera=576;player.invuln=512;
      stage1Encounters.allocate(13,0x780,0x7c0,{x:160,y:200,param:0,spawnWorldX:736});
      for(let n=0;n<36;n++)update();draw();
      const a=stage1Encounters.actors.get(0x780),patch=[...stage1Encounters.backgrounds.values()][0];
      return {state:a.state,hp:a.hp,patch,frame:stage1TurretMeta.frames[patch.pointer],camera:scroll};
    });
    assert.equal(turretOpen.state,3);assert.equal(turretOpen.hp,16);assert.equal(turretOpen.patch.pointer,0xb05f);
    assert.ok(turretOpen.frame);assert.equal(turretOpen.patch.worldX-turretOpen.camera,160);
    await page.screenshot({path:path.join(values.output,'original-turret-open.png'),fullPage:true});
    const turretDefeat=await page.evaluate(()=>{
      keyboardKeys.add('arrowdown');keyboardKeys.add('z');let fired=false,damaged=false;
      for(let n=0;n<180;n++) {
        update();fired||=[...stage1Encounters.actors.values()].some(a=>a.type===24);
        damaged||=[...stage1Encounters.actors.values()].some(a=>a.type===13&&a.hp<16);
      }
      keyboardKeys.clear();draw();
      return {fired,damaged,remaining:[...stage1Encounters.actors.values()].filter(a=>a.type===13).length,
        patches:[...stage1Encounters.backgrounds.values()]};
    });
    assert.ok(turretDefeat.fired);assert.ok(turretDefeat.damaged);assert.equal(turretDefeat.remaining,0);
    assert.equal(turretDefeat.patches[0].pointer,0xb067,'Crouched machine gun fire destroys turret and updates original ground art');
    await page.screenshot({path:path.join(values.output,'original-turret-destroyed.png'),fullPage:true});
    const wallAmbush=await page.evaluate(()=>{
      start();stage1Encounters.eventIndex=stage1Terrain.events.length;
      stage1Physics.camera=stage1Physics.renderCamera=1024;stage1Physics.x=1151;
      stage1Encounters.camera=1024;player.invuln=512;
      stage1Encounters.allocate(53,0x300,0x340,{x:192,y:152,param:8,spawnWorldX:1216});
      const missing=new Set(),types=new Set(),states=new Set();let fragmentCount=0;
      for(let n=0;n<100;n++) {
        update();
        fragmentCount=Math.max(fragmentCount,[...stage1Encounters.actors.values()].filter(a=>a.type===16).length);
        for(const a of stage1Encounters.actors.values()) {
          types.add(a.type);if(a.slot===0x300)states.add(a.state);
          if(a.meta&&!stage1ActorMeta.frames[[a.type,a.meta,a.attr].join('-')])missing.add([a.type,a.meta,a.attr].join('-'));
        }
      }
      draw();return {missing:[...missing],types:[...types],states:[...states],fragmentCount,
        patch:[...stage1Encounters.backgrounds.values()][0]};
    });
    assert.deepEqual(wallAmbush.missing,[]);assert.equal(wallAmbush.fragmentCount,6);
    assert.ok(wallAmbush.types.includes(53)&&wallAmbush.types.includes(10)&&wallAmbush.types.includes(24));
    assert.equal(wallAmbush.patch.pointer,0xafdf);
    const barricadeStart=await page.evaluate(()=>{
      start();stage1Encounters.eventIndex=stage1Terrain.events.length;
      stage1Physics.camera=stage1Physics.renderCamera=2048;stage1Physics.x=2175;
      stage1Physics.cameraLocked=true;stage1Encounters.camera=2048;stage1Encounters.stageMode=4;player.invuln=512;
      stage1Encounters.allocate(4,0x900,0x940,{x:176,y:192});
      keyboardKeys.add('arrowright');keyboardKeys.add('z');
      for(let n=0;n<60;n++)update();draw();
      return {centerHP:stage1Encounters.actors.get(0x8c0)?.hp,
        bullets:[...stage1Encounters.actors.values()].some(a=>a.type===22),camera:stage1Physics.camera};
    });
    assert.ok(barricadeStart.centerHP<64);assert.ok(barricadeStart.bullets);assert.equal(barricadeStart.camera,2048);
    await page.screenshot({path:path.join(values.output,'original-barricade-combat.png'),fullPage:true});
    const barricadeClear=await page.evaluate(()=>{
      const missing=new Set(),states=new Set();let releasedAt=-1;
      for(let n=0;n<500;n++) {
        update();
        for(const a of stage1Encounters.actors.values()) {
          if(a.type===4)states.add(a.state);
          if(a.meta&&!stage1ActorMeta.frames[[a.type,a.meta,a.attr].join('-')])missing.add([a.type,a.meta,a.attr].join('-'));
        }
        for(const p of stage1Encounters.patches)if(!stage1TurretMeta.frames[p.pointer])missing.add(`background ${p.pointer}`);
        if(!stage1Physics.cameraLocked&&releasedAt<0)releasedAt=n;
        if(releasedAt>=0&&n-releasedAt>=20)break;
      }
      keyboardKeys.clear();draw();
      return {missing:[...missing],states:[...states],remaining:[...stage1Encounters.actors.values()].filter(a=>[4,20,21].includes(a.type)).length,
        camera:stage1Physics.camera,locked:stage1Physics.cameraLocked,stageMode:stage1Encounters.stageMode};
    });
    assert.deepEqual(barricadeClear.missing,[]);assert.equal(barricadeClear.remaining,0);
    assert.equal(barricadeClear.locked,false);assert.equal(barricadeClear.stageMode,1);assert.ok(barricadeClear.camera>2048);
    assert.ok(barricadeClear.states.includes(5));
    await page.screenshot({path:path.join(values.output,'original-barricade-cleared.png'),fullPage:true});
    const ducking=[];
    for(const crouch of [false,true]) {
      const result=await page.evaluate(crouch=>{
        start();stage1Encounters.eventIndex=stage1Terrain.events.length;
        stage1Encounters.allocate(24,0x740,0x780,{x:100,y:184,vx:-2,vy:0,state:1,flags:0x180f,width:8,height:-8,meta:0xaf55,attr:0x3000});
        if(crouch)keyboardKeys.add('arrowdown');for(let n=0;n<40;n++)update();keyboardKeys.clear();
        return {crouch,lifeMode:stage1Physics.lifeMode,lives,top:stage1Physics.contact.bounds.top};
      },crouch);
      ducking.push(result);
    }
    assert.notEqual(ducking[0].lifeMode,0,'Low bullet damages standing player');
    assert.equal(ducking[1].lifeMode,0,'Native crouched body clears low turret bullet');assert.equal(ducking[1].lives,3);
    // Natural Right input in the actual browser integration: no fixture actors,
    // protected player, injected RNG or reference state supplied to the game.
    const naturalContact=await page.evaluate(()=>{
      start();keyboardKeys.add('arrowright');const frames=[];
      for(let n=0;n<480;n++){update();frames.push([stage1Physics.x,stage1Physics.y,stage1Physics.camera,stage1Physics.lifeMode,lives]);}
      keyboardKeys.clear();return frames;
    });
    const contactReference=require('../reverse-engineering/stage1-contact-reference.json');
    for(const [n,{after:f}]of contactReference.frames.entries()) {
      const w=f.words,y=w[7]&32768?w[7]-65536:w[7];
      assert.deepEqual(naturalContact[n],[w[5]+f.scroll+w[4]/65536,y+w[6]/65536,f.scroll,w[9],f.lives],`Browser natural contact frame ${n}`);
    }
    const death=await page.evaluate(()=>{
      start();stage1Encounters.eventIndex=stage1Terrain.events.length;stage1Physics.kill();advanceTime(17);
      return {life:JSON.parse(render_game_to_text()).life,frame,meta:playerFrameMeta[frame]?.metasprite};
    });
    assert.equal(death.life.mode,7);assert.equal(death.frame,232);assert.ok(death.meta);
    await page.screenshot({path:path.join(values.output,'original-death.png'),fullPage:true});
    const respawn=await page.evaluate(()=>{advanceTime(139*16.667);return JSON.parse(render_game_to_text());});
    assert.equal(respawn.life.lives,2);assert.equal(respawn.life.mode,0);
    await page.evaluate(()=>{for(let life=0;life<2;life++){stage1Physics.kill();advanceTime(150*16.667);}});
    assert.equal(await page.evaluate(()=>mode),'game-over');
    await page.keyboard.down('Enter');await page.evaluate(()=>advanceTime(17));await page.keyboard.up('Enter');
    assert.equal(await page.evaluate(()=>mode),'play');
    assert.equal(await page.evaluate(()=>lives),3);
    assert.deepEqual(errors,[]);
    const report={environment:{url:values.url,viewport:[1000,1150],browser:'Playwright Chromium',browserPlugin:'not available'},
      opening:opening.state,weapons,pickup,enemies,turretOpen,turretDefeat,wallAmbush,barricadeStart,barricadeClear,ducking,naturalContact:{frames:naturalContact.length,reference:'exact player fractions/camera/life/lives, no injected RNG'},death,respawn:respawn.life,retry:'passed',errors,
      limits:'Opening combat and isolated equip/pickup fixtures; no end-to-end Stage 1 completion claim.'};
    fs.writeFileSync(path.join(values.output,'combat-checks.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({openingScroll:opening.state.scroll,weapons,pickup,enemies,turretDefeat,wallAmbush,barricadeStart,barricadeClear,ducking,naturalContactFrames:naturalContact.length,death,respawn:respawn.life,retry:'passed',errors},null,2));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
