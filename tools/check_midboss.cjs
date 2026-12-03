const assert=require('node:assert/strict'),P=require('../web/stage1-physics.js'),E=require('../web/stage1-encounters.js');
const data=require('../web/assets/stage1-object-data.json'),terrain=require('../web/assets/stage1-terrain.json');
const art=require('../web/assets/stage1-actors.json'),reference=require('../reverse-engineering/stage1-midboss-reference.json');
const signed=n=>n&32768?n-65536:n;let states=0,updates=0;
for(const {setup,updates:frames,patches}of reference.scenes){
  const p=new P(terrain),e=new E(data,terrain,p);e.eventIndex=terrain.events.length;e.stageMode=4;e.backgroundReady=true;e.machineH=e.machineV=0;
  e.allocate(2,0x900,0x940);
  for(const [n,f]of frames.entries()){
    if(n===setup.hitAt)e.actors.get(0x900).hp=-1;
    e.step({camera:f.scroll,phase:f.phase,random:f.random,player:{x:56,y:200,flags:3,bounds:f.bounds}});
    const label=`${setup.name} update ${n}`;
    assert.deepEqual(f.flags,[f.phase&2,f.phase&4,f.phase&3,f.phase&7],`${label}: native phase flags`);
    assert.deepEqual([e.machineH,e.machineV,e.stageMode],[...f.background.map(signed),f.stageMode],`${label}: background/camera`);
    assert.deepEqual(e.machineCommands.map(c=>({phase:f.phase,...c})),patches.filter(c=>c.phase===f.phase),`${label}: original BG commands`);
    assert.deepEqual([...e.actors.keys()].sort((a,b)=>a-b),f.actors.map(a=>a[0]),`${label}: slots`);
    for(const [slot,...w]of f.actors){
      const a=e.actors.get(slot);
      assert.deepEqual([a.type,a.x,a.y,a.meta,a.attr,a.flags,a.state,a.hp,a.vx,a.vy,a.seq,a.timer,a.face],
        [w[8],signed(w[5])+w[4]/65536,signed(w[7])+w[6]/65536,w[0],w[1],w[11],w[9],signed(w[3]),signed(w[13])+w[12]/65536,signed(w[15])+w[14]/65536,w[16],signed(w[17]),w[2]],`${label}: actor ${slot.toString(16)}`);
      if(a.type===2)assert.deepEqual([a.wait,a.scriptPointer,(a.state>=9?a.fxWidth:a.turnX)||0,a.fireEnabled||0],[w[18],w[24],w[26],w[28]],`${label}: machine controls`);
      if(a.meta)assert.ok(art.frames[[a.type,a.meta,a.attr].join('-')],`${label}: original actor frame`);states++;
    }
    updates++;
  }
}
console.log(`${updates} completed native updates and ${states} machine/projectile/effect states matched, including original BG commands and actor art.`);
