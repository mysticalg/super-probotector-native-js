const assert=require('node:assert/strict'),P=require('../web/stage1-physics.js'),E=require('../web/stage1-encounters.js');
const data=require('../web/assets/stage1-object-data.json'),terrain=require('../web/assets/stage1-terrain.json');
const art=require('../web/assets/stage1-actors.json'),reference=require('../reverse-engineering/stage1-late-enemies-reference.json');
const signed=n=>n&32768?n-65536:n;let states=0,updates=0;
for(const {setup,updates:frames,patches}of reference.scenes){
  const p=new P(terrain),e=new E(data,terrain,p);e.eventIndex=terrain.events.length;
  e.allocate(setup.type,setup.slot,setup.slot+64,{x:setup.x,y:setup.y,param:setup.param||0});
  if(setup.sniper)e.allocate(23,0x900,0x940,{x:220,y:104});
  if(setup.generator)e.allocate(11,0x980,0x9c0);
  for(const [n,f]of frames.entries()){
    if(n===setup.hitAt)e.actors.get(setup.sniper?0x900:setup.slot).hp=-1;
    e.step({camera:f.scroll,phase:f.phase,random:f.random,player:{x:56,y:200,flags:3,bounds:f.bounds}});
    const label=`${setup.name} update ${n}`;
    assert.deepEqual(e.machineCommands.map(c=>({phase:f.phase,...c})),patches.filter(c=>c.phase===f.phase),`${label}: original BG commands`);
    assert.deepEqual([...e.actors.keys()].sort((a,b)=>a-b),f.actors.map(a=>a[0]),`${label}: slots`);
    for(const [slot,...w]of f.actors){
      const a=e.actors.get(slot);
      assert.deepEqual([a.type,a.x,a.y,a.meta,a.attr,a.flags,a.state,a.hp,a.vx,a.vy,a.seq,a.timer,a.face],
        [w[8],signed(w[5])+w[4]/65536,signed(w[7])+w[6]/65536,w[0],w[1],w[11],w[9],signed(w[3]),signed(w[13])+w[12]/65536,signed(w[15])+w[14]/65536,w[16],signed(w[17]),w[2]],`${label}: actor ${slot.toString(16)}`);
      if(a.type===52)assert.deepEqual([a.spawnTimer,a.wait,a.scriptPointer||0,a.patchAddress||0],[w[28],w[18],w[25],w[24]],`${label}: roof controls`);
      if(a.type===49)assert.deepEqual([a.period,a.launch,a.wait,a.active],[w[25],signed(w[26]),w[18],w[24]],`${label}: emergence controls`);
      if(a.type===47)assert.deepEqual([a.wait,a.burst],[w[18],w[25]],`${label}: burst controls`);
      if(a.type===51)assert.equal(a.wait,w[18],`${label}: debris cadence`);
      if(a.meta)assert.ok(art.frames[[a.type,a.meta,a.attr].join('-')],`${label}: original actor frame`);states++;
    }
    updates++;
  }
}
console.log(`${updates} completed native updates and ${states} late enemy/projectile/effect states matched, including original BG commands and actor art.`);
