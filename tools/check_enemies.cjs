const assert=require('node:assert/strict');
const Encounters=require('../web/stage1-encounters.js'),Physics=require('../web/stage1-physics.js');
const data=require('../web/assets/stage1-object-data.json'),terrain=require('../web/assets/stage1-terrain.json');
const reference=require('../reverse-engineering/stage1-enemy-reference.json');
const art=require('../web/assets/stage1-actors.json');
const signed=n=>n&32768?n-65536:n;
let compared=0;
for(const {setup,frames}of reference.scenes) {
  const physics=new Physics(terrain),engine=new Encounters(data,terrain,physics);
  engine.eventIndex=terrain.events.length;
  engine.allocate(setup.type,0x300,0x340,{x:setup.x,y:setup.y});
  for(const [index,f]of frames.entries()) {
    physics.x=f.scroll+f.player.x;physics.y=f.player.y;
    if(index===setup.hitAt)engine.actors.get(0x300).hp=-1;
    engine.step({camera:f.scroll,player:{...f.player},phase:f.phase,random:f.random});
    assert.deepEqual([...engine.actors.keys()].sort((a,b)=>a-b),f.actors.map(r=>r[0]),`${setup.name} frame ${index} slots`);
    for(const [slot,...w]of f.actors) {
      const a=engine.actors.get(slot),context=`${setup.name} frame ${index}, actor $${slot.toString(16)}`;
      const fields=['type','x','y','meta','attr','state','seq','timer','flags','hp','vx','vy'];
      const actual=fields.map(k=>a[k]);
      const expected=[w[8],signed(w[5])+w[4]/65536,signed(w[7])+w[6]/65536,w[0],w[1],w[9],w[16],signed(w[17]),w[11],signed(w[3]),
        signed(w[13])+w[12]/65536,signed(w[15])+w[14]/65536];
      assert.deepEqual(actual,expected,`${context}: ${fields.join(', ')}`);compared++;
      if(a.meta)assert.ok(art.frames[[a.type,a.meta,a.attr].join('-')],`${context}: original frame available`);
    }
  }
}
console.log(`${compared} actor states match controlled original-ROM dog/sniper fixtures, including aimed bullets and dog defeat.`);
