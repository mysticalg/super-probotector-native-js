const assert=require('node:assert/strict');
const Physics=require('../web/stage1-physics.js'),terrain=require('../web/assets/stage1-terrain.json');
const reference=require('../reverse-engineering/stage1-life-reference.json');
const signed=n=>n&32768?n-65536:n;
const p=new Physics(terrain);p.kill();
for(const [index,f]of reference.frames.entries()) {
  const w=f.words,view=p.step();
  assert.deepEqual([p.x,p.y,p.lifeMode,p.lives,p.grace],
    [w[5]+w[4]/65536,signed(w[7])+w[6]/65536,w[9],f.lives,w[18]],`Life frame ${index}`);
  if(view.pose!==null&&view.pose!==undefined)assert.equal(view.pose,w[16],`Original death/respawn pose ${index}`);
  if(p.lifeMode>=7)assert.equal(view.hidden,p.lifeMode===14||p.lifeMode===15);
}
assert.equal(p.lives,2);assert.equal(p.lifeMode,0);
// Repeated deaths reach zero lives and do not underflow or respawn automatically.
for(let life=0;life<2;life++){p.kill();for(let i=0;i<150;i++)p.step();}
assert.equal(p.lives,0);assert.equal(p.lifeMode,14);
console.log('140 native life-state frames match fractional positions, action, life count, grace timer and forced sprite poses; repeated-death check passed.');
