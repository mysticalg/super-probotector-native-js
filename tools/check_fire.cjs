const assert=require('node:assert/strict'),P=require('../web/stage1-physics.js'),E=require('../web/stage1-encounters.js');
const data=require('../web/assets/stage1-object-data.json'),terrain=require('../web/assets/stage1-terrain.json');
const art=require('../web/assets/stage1-actors.json'),reference=require('../reverse-engineering/stage1-fire-reference.json');
const signed=n=>n&32768?n-65536:n;let states=0,updates=0;
for(const {setup,updates:frames}of reference.scenes){
  const p=new P(terrain),e=new E(data,terrain,p);e.eventIndex=terrain.events.length;
  e.allocate(44,setup.slot,setup.slot+64,{x:setup.x,y:setup.y,param:setup.param});
  for(const [n,f]of frames.entries()){
    e.step({camera:f.scroll,phase:f.phase,random:f.random,player:{x:56,y:200,flags:1,bounds:f.bounds}});
    const label=`jet ${setup.param} update ${n}`;assert.equal(f.mod3,f.phase&3);
    assert.deepEqual([...e.actors.keys()].sort((a,b)=>a-b),f.actors.map(a=>a[0]),`${label}: slots`);
    for(const [slot,...w]of f.actors){
      const a=e.actors.get(slot);
      assert.deepEqual([a.type,a.x,a.y,a.meta,a.attr,a.flags,a.state,a.vx,a.vy,a.seq,a.timer],
        [w[8],signed(w[5])+w[4]/65536,signed(w[7])+w[6]/65536,w[0],w[1],w[11],w[9],signed(w[13])+w[12]/65536,signed(w[15])+w[14]/65536,w[16],signed(w[17])],`${label}: actor ${slot.toString(16)}`);
      if(a.type===44)assert.deepEqual([a.wait,a.period,a.jetMode,a.jetSpeed],[w[18],w[24],signed(w[25]),signed(w[26])+w[27]/65536],`${label}: jet controls`);
      if(a.meta)assert.ok(art.frames[[a.type,a.meta,a.attr].join('-')],`${label}: original fire frame`);states++;
    }
    updates++;
  }
}
console.log(`${updates} native fire-jet updates and ${states} emitter/particle states matched, including original art availability.`);
