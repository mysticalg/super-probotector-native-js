const assert=require('node:assert/strict'),P=require('../web/stage1-physics.js');
const t=require('../web/assets/stage1-terrain.json'),reference=require('../reverse-engineering/stage1-player-bounds-reference.json');
let frames=0;
for(const [name,steps]of Object.entries(reference.scenarios)) {
  const p=new P(t);
  for(const [n,f]of steps.entries()) {
    p.step({horizontal:f.pad&128?1:f.pad&64?-1:0,jump:!!(f.pad&1),down:!!(f.pad&32)});
    assert.deepEqual(p.contact.bounds,f.bounds,`${name} body bounds frame ${n}`);frames++;
  }
}
console.log(`${frames} native cached body bounds match standing, crouch, release, diagonal walk, jump and running jump.`);
