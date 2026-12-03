const assert=require('node:assert/strict');
const Physics=require('../web/stage1-physics.js'),Encounters=require('../web/stage1-encounters.js');
const terrain=require('../web/assets/stage1-terrain.json'),data=require('../web/assets/stage1-object-data.json');
const reference=require('../reverse-engineering/stage1-contact-reference.json');
const signed=n=>n&32768?n-65536:n;
const p=new Physics(terrain),engine=new Encounters(data,terrain,p);
let blockedFrames=0,deathFrames=0;
for(const [index,f]of reference.frames.entries()) {
  const v=p.step({horizontal:1}),player={x:v.x,y:v.y,face:v.face,
    flags:v.hidden?0:p.lifeMode>=7?0x8000:p.grace?3:1};
  const result=engine.step({camera:v.camera,player,phase:f.beforeSolid.phase,random:f.random});
  if(result.damagePlayer&&!p.grace&&p.lifeMode<7)p.pendingDamage=true;
  const w=f.after.words;
  assert.deepEqual([p.x,p.y,p.camera,p.lifeMode,p.lives,p.grace],
    [w[5]+f.after.scroll+w[4]/65536,signed(w[7])+w[6]/65536,f.after.scroll,w[9],f.after.lives,w[18]],`Natural contact frame ${index}`);
  if(p.blocked)blockedFrames++;if(p.lifeMode===7)deathFrames++;
}
assert.ok(blockedFrames>100);assert.ok(deathFrames>20);assert.equal(p.lives,2);
console.log(`${reference.frames.length} natural-input ROM frames match player fractions, camera, life mode, lives and grace through car blocking, enemy contact, death and moving respawn (native RNG supplied).`);
