const assert=require('node:assert/strict');
const P=require('../web/stage1-physics.js'),E=require('../web/stage1-encounters.js');
const t=require('../web/assets/stage1-terrain.json'),d=require('../web/assets/stage1-object-data.json');
const r=require('../reverse-engineering/stage1-barricade-reference.json'),art=require('../web/assets/stage1-actors.json');
const backgrounds=require('../web/assets/stage1-turrets.json');
const signed=n=>n&32768?n-65536:n;
let compared=0;
for(const {setup,frames,patches=[]}of r.scenes) {
  const p=new P(t),e=new E(d,t,p);e.eventIndex=t.events.length;
  if(setup.type===4){e.stageMode=4;p.cameraLocked=true;}
  e.allocate(setup.type,0x900,0x940,{x:setup.x,y:setup.y});
  for(const [n,f]of frames.entries()) {
    if(n===setup.killCenterAt)e.actors.get(0x8c0).hp=-1;
    if(n===setup.killGunsAt){e.actors.get(0x840).hp=-1;e.actors.get(0x880).hp=-1;}
    if(n===setup.lockAt)e.allocate(8,0x900,0x940);
    if(setup.type===5)p.step();
    else {p.x=f.player.x+f.scroll+f.player.xf/65536;p.y=f.player.y+f.player.yf/65536;}
    e.step({camera:p.camera,player:{...f.player},phase:f.phase,random:f.random});
    assert.deepEqual(e.patches.map(p=>{const f=backgrounds.frames[p.pointer];assert.ok(f,`Original background $${p.pointer.toString(16)}`);
      return {frame:n,address:p.address,pointer:p.pointer,columns:f.width/32,count:f.width*f.height/128};}),
      patches.filter(p=>p.frame===n),`${setup.name} ${n}: original background commands`);
    assert.equal(e.stageMode,f.stageMode,`${setup.name} ${n}: camera mode`);
    if(setup.type===5){assert.equal(p.camera,f.scroll,`Auto camera ${n}`);assert.equal(p.x,f.scroll+f.player.x+f.player.xf/65536,`Auto player ${n}`);}
    assert.deepEqual([...e.actors.keys()].sort((a,b)=>a-b),f.actors.map(a=>a[0]),`${setup.name} ${n}: slots`);
    for(const [slot,...w]of f.actors) {
      const a=e.actors.get(slot),label=`${setup.name} ${n} $${slot.toString(16)}`;
      assert.deepEqual([a.type,a.x,a.y,a.meta,a.attr,a.state,a.flags,a.hp,a.vx,a.vy,a.seq,a.timer,a.wait],
        [w[8],signed(w[5])+w[4]/65536,signed(w[7])+w[6]/65536,w[0],w[1],w[9],w[11],signed(w[3]),
          signed(w[13])+w[12]/65536,signed(w[15])+w[14]/65536,w[16],signed(w[17]),w[18]],label);
      if(a.meta)assert.ok(art.frames[[a.type,a.meta,a.attr].join('-')],`${label}: original art`);
      compared++;
    }
  }
}
console.log(`${compared} barricade actor states and 330 auto-scroll/lock frames match controlled ROM fixtures.`);
