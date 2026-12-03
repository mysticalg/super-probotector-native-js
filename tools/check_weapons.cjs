const assert=require('node:assert/strict');
const Weapons=require('../web/stage1-weapons.js');
const data=require('../web/assets/weapon-native.json');
const reference=require('../reverse-engineering/stage1-weapon-reference.json');
const signed=n=>n&32768?n-65536:n;
let states=0, occupied=0;
for(const weapon of reference.weapons) {
  const native=new Weapons(data);
  for(const [n,frame] of weapon.frames.entries()) {
    native.step({id:weapon.id,fire:true});
    for(let i=0;i<10;i++) {
      const expected=frame.find(p=>p[0]===0xac0+i*32), actual=native.slots[i];
      const context=`weapon ${weapon.id}, frame ${n}, slot ${i}`;
      states++;
      if(!expected){assert.equal(actual.type,0,context);continue;}
      occupied++;
      const words=expected.slice(1);
      assert.deepEqual([actual.type,actual.x,actual.y,actual.sprite,actual.damage,actual.vx,actual.vy],
        [words[8],signed(words[5])+words[4]/65536,signed(words[7])+words[6]/65536,words[1],words[3],
          signed(words[13])+words[12]/65536,signed(words[15])+words[14]/65536],context);
      if(actual.sprite)assert.ok(data.sprites[actual.sprite],`${context}: missing original shot art`);
    }
  }
}
// Collision changes damage and starts the translated next-frame impact state.
const native=new Weapons(data),target={x:88,y:175,width:16,height:-30,hp:2};
for(let n=0;n<12;n++)native.step({fire:true,targets:[target]});
assert.ok(target.hp<0,'Machine gun can destroy a damageable target');
assert.ok(native.slots.some(p=>p.type===21 || p.hit<0),'Impact state recorded');
console.log(`${states} slot states (${occupied} occupied) match six original-ROM 100-frame firing traces; target damage smoke check passed.`);
