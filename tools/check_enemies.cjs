const assert=require('node:assert/strict');
const Encounters=require('../web/stage1-encounters.js'),Physics=require('../web/stage1-physics.js');
const data=require('../web/assets/stage1-object-data.json'),terrain=require('../web/assets/stage1-terrain.json');
const reference=require('../reverse-engineering/stage1-enemy-reference.json');
const art=require('../web/assets/stage1-actors.json');
const turretArt=require('../web/assets/stage1-turrets.json');
const signed=n=>n&32768?n-65536:n;
let compared=0;
for(const event of terrain.events.filter(e=>e.type===13||e.type===53)) {
  const address=data.tables.B047[event.parameter>>1];
  assert.equal((event.trigger+event.spawnX)%512,(address&31)*8+(address&1024?256:0),'Native turret tilemap X aligns with event world position');
  assert.equal(((address&1023)>>5)*8,event.type===13?160:128,'Native background object tilemap Y');
}
for(const {setup,frames,patches=[],appliedTiles=[]}of reference.scenes) {
  for(const native of appliedTiles)assert.deepEqual(turretArt.frames[native.pointer].tileWords,native.words,`${setup.name}: original PPU turret tiles $${native.pointer.toString(16)}`);
  const physics=new Physics(terrain),engine=new Encounters(data,terrain,physics);
  engine.eventIndex=terrain.events.length;
  const slot=setup.slot||0x300;
  engine.allocate(setup.type,slot,slot+64,{x:setup.x,y:setup.y,param:setup.parameter||0});
  for(const [index,f]of frames.entries()) {
    physics.x=f.scroll+f.player.x;physics.y=f.player.y;
    if(index===setup.hitAt)engine.actors.get(slot).hp=-1;
    engine.step({camera:f.scroll,player:{...f.player},phase:f.phase,random:f.random});
    assert.deepEqual(engine.patches.map(p=>({frame:index,address:p.address,pointer:p.pointer,count:16})),
      patches.filter(p=>p.frame===index),`${setup.name} frame ${index} background commands`);
    assert.deepEqual([...engine.actors.keys()].sort((a,b)=>a-b),f.actors.map(r=>r[0]),`${setup.name} frame ${index} slots`);
    for(const [slot,...w]of f.actors) {
      const a=engine.actors.get(slot),context=`${setup.name} frame ${index}, actor $${slot.toString(16)}`;
      const fields=['type','x','y','meta','attr','state','seq','timer','flags','hp','vx','vy'];
      const actual=fields.map(k=>a[k]);
      const expected=[w[8],signed(w[5])+w[4]/65536,signed(w[7])+w[6]/65536,w[0],w[1],w[9],w[16],signed(w[17]),w[11],signed(w[3]),
        signed(w[13])+w[12]/65536,signed(w[15])+w[14]/65536];
      assert.deepEqual(actual,expected,`${context}: ${fields.join(', ')}`);compared++;
      if(a.type===13)assert.deepEqual([a.wait,a.patchPointer,a.patchDirty],[w[18],w[25],w[26]],`${context}: turret timers/graphics command`);
      if(a.type===53)assert.deepEqual([a.patchPointer,a.patchDirty],[w[25],w[26]],`${context}: wall graphics command`);
      if(a.meta)assert.ok(art.frames[[a.type,a.meta,a.attr].join('-')],`${context}: original frame available`);
    }
  }
}
console.log(`${compared} actor states match controlled original-ROM car/dog/sniper/turret/wall-ambush fixtures, including debris, bullets, defeat and background commands.`);
