const assert=require('node:assert/strict');
const Encounters=require('../web/stage1-encounters.js'),Physics=require('../web/stage1-physics.js');
const data=require('../web/assets/stage1-object-data.json'),terrain=require('../web/assets/stage1-terrain.json');
const reference=require('../reverse-engineering/stage1-object-reference.json');
const physics=new Physics(terrain),engine=new Encounters(data,terrain,physics);
const signed=n=>n&32768?n-65536:n;
let compared=0;
for(const [index,f]of reference.frames.entries()) {
  physics.x=f.scroll+f.player.x;physics.y=f.player.y;
  engine.step({camera:f.scroll,player:{...f.player},phase:f.phase,random:f.random});
  for(const row of f.actors) {
    const[slot,type,x,xf,y,yf,meta,attr,state,seq,timer]=row;
    const a=engine.actors.get(slot),context=`frame ${index}, actor $${slot.toString(16)}`;
    assert.ok(a,context);
    assert.deepEqual([a.type,a.x,a.y,a.meta,a.attr,a.state,a.seq,a.timer],
      [type,signed(x)+xf/65536,signed(y)+yf/65536,meta,attr,state,seq,signed(timer)],context);
    compared++;
  }
}
// Original carrier pickup: destroy the native carrier and collect its drop.
const pickupEngine=new Encounters(data,terrain,new Physics(terrain));
pickupEngine.step({camera:16,player:{x:56,y:200,flags:1}});
const carrier=[...pickupEngine.actors.values()].find(a=>a.type===15);
carrier.hp=-1;
pickupEngine.step({camera:16,player:{x:56,y:200,flags:1}});
assert.equal(carrier.state,3,'First carrier drops its native barrier pickup');
assert.equal(carrier.param,6);
carrier.x=56;carrier.y=190;carrier.vx=carrier.vy=0;
const collected=pickupEngine.step({camera:16,player:{x:56,y:200,flags:1},phase:636});
assert.equal(collected.pickups[0].kind,6);
console.log(`${compared} actor states match 370 original-ROM frames (carriers, car, infantry generator, infantry, grenadier and grenades); pickup lifecycle smoke check passed.`);
