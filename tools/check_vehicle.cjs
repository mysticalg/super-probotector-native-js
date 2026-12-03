const assert=require('node:assert/strict');
const P=require('../web/stage1-physics.js'),E=require('../web/stage1-encounters.js'),W=require('../web/stage1-weapons.js');
const terrain=require('../web/assets/stage1-terrain.json'),data=require('../web/assets/stage1-object-data.json'),weaponData=require('../web/assets/weapon-native.json');
const reference=require('../reverse-engineering/stage1-vehicle-reference.json'),art=require('../web/assets/stage1-actors.json');
const signed=n=>n&32768?n-65536:n;
let actorStates=0,playerStates=0,projectileStates=0;
for(const {setup,updates,patches}of reference.scenes) {
  const p=new P(terrain),e=new E(data,terrain,p),weapons=new W(weaponData);e.eventIndex=terrain.events.length;
  e.allocate(9,0x9c0,0xa00,{x:setup.x,y:setup.y});
  if(setup.mount){p.x=60;p.y=158;p.vy=1;p.grounded=false;p.lifeMode=4;}
  for(const [n,f]of updates.entries()) {
    if(setup.target&&n===25)e.allocate(23,0x300,0x340,{x:140,y:184});
    if(setup.target&&n===26)e.actors.get(0x300).hp=64;
    // Reproduce only the documented injected projectiles, not target HP edits.
    if(setup.damage)for(const [slot,...w]of f.beforeActors||[])if(w[8]===24&&!w[30]&&!e.actors.has(slot))
      e.allocate(24,slot,slot+64,{x:signed(w[5])+w[4]/65536,y:signed(w[7])+w[6]/65536,
        vx:signed(w[13])+w[12]/65536,vy:signed(w[15])+w[14]/65536,flags:w[11],meta:w[0],attr:w[1],width:w[20],height:signed(w[21]),state:w[9]});
    const held=f.player[17],horizontal=held&0x100?1:held&0x200?-1:0;
    const v=p.step({horizontal,jump:!!(held&0x8000),down:!!(held&0x400),fire:!!(held&0x4000),
      cannonReady:weapons.slots.slice(0,10).every(p=>!p.type),phase:f.phase});
    weapons.step({fire:!!(held&0x4000),canFire:!p.vehicleMode&&p.lifeMode<7,cannonShot:p.cannonShot,
      player:v,horizontal,vertical:held&0x800?-1:held&0x400?1:0,targets:e.targets});
    const player={...v,pose:v.pose??p.vehiclePose,bounds:p.contact?.bounds,flags:v.hidden?0:p.lifeMode>=7?0x8000:p.grace||p.vehicleMode?3:1};
    e.step({camera:v.camera,player,random:f.random,phase:f.phase});
    const w=f.player,label=`${setup.name} update ${n}`;
    assert.deepEqual([p.x,p.y,p.camera,p.vy],[w[5]+f.scroll+w[4]/65536,signed(w[7])+w[6]/65536,f.scroll,signed(w[15])+w[14]/65536],`${label}: player motion`);playerStates++;
    if(w[9]===9||w[9]===10){assert.equal(p.vehicleMode,w[9],`${label}: ride state`);assert.equal(p.vehiclePose,w[16],`${label}: original pose`);}
    else assert.equal(p.vehicleMode,0,`${label}: unmounted`);
    assert.deepEqual(e.vehicleCommands.map(c=>({...c,phase:f.phase})),patches.filter(c=>c.phase===f.phase).map(({frame,...c})=>c),`${label}: BG2 updates`);
    assert.deepEqual([...e.actors.keys()].sort((a,b)=>a-b),f.actors.map(a=>a[0]),`${label}: actor slots`);
    for(const [slot,...a]of f.actors) {
      const actual=e.actors.get(slot);
      assert.deepEqual([actual.type,actual.x,actual.y,actual.meta,actual.attr,actual.state,actual.flags,actual.hp,actual.vx,actual.vy,actual.seq,actual.timer],
        [a[8],signed(a[5])+a[4]/65536,signed(a[7])+a[6]/65536,a[0],a[1],a[9],a[11],signed(a[3]),signed(a[13])+a[12]/65536,signed(a[15])+a[14]/65536,a[16],signed(a[17])],`${label}: actor $${slot.toString(16)}`);
      if(actual.type===9){assert.deepEqual([actual.animPointer,actual.driveMode],[a[29],a[26]],`${label}: vehicle controls`);assert.equal(actual.vehicleWindow,f.window,`${label}: native vehicle HDMA offset`);}
      if(actual.meta)assert.ok(art.frames[[actual.type,actual.meta,actual.attr].join('-')],`${label}: original actor art`);
      actorStates++;
    }
    for(const [i,a]of f.projectiles.entries()) {
      const actual=weapons.slots[i];
      if(!a[8]){assert.equal(actual.type,0,`${label}: empty projectile ${i}`);continue;}
      assert.deepEqual([actual.type,actual.x,actual.y,actual.vx,actual.vy,actual.sprite,actual.damage],
        [a[8],signed(a[5])+a[4]/65536,signed(a[7])+a[6]/65536,signed(a[13])+a[12]/65536,signed(a[15])+a[14]/65536,a[1],a[3]],`${label}: projectile ${i}`);
      if(actual.sprite)assert.ok(weaponData.sprites[actual.sprite],`${label}: original cannon art`);projectileStates++;
    }
  }
}
console.log(`${playerStates} completed native player updates, ${actorStates} vehicle/armor/effect states and ${projectileStates} cannon/trail states matched.`);
