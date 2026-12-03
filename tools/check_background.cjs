const assert=require('node:assert/strict'),crypto=require('node:crypto'),P=require('../web/stage1-physics.js'),E=require('../web/stage1-encounters.js');
const d=require('../web/assets/stage1-object-data.json'),t=require('../web/assets/stage1-terrain.json'),r=require('../reverse-engineering/stage1-background-reference.json');
let count=0;
const screens=require('../web/assets/stage1-machine.json').backgroundScreens;
for(const {param,updates}of r.scenes){
  const e=new E(d,t,new P(t));e.eventIndex=t.events.length;e.allocate(3,0x9c0,0xa00,{param});
  const words=new Uint16Array(screens['0']);
  for(const [n,f]of updates.entries()){
    e.step({phase:f.phase});const a=e.actors.get(0x9c0);
    assert.deepEqual([e.backgroundMode,e.backgroundColumn&65535,e.backgroundSource,+e.backgroundReady,a?.type||0,a?.state||0],
      [f.mode,f.column,f.source,f.ready,f.type,f.state],`Background source ${param} update ${n}`);count++;
    for(const {column}of e.backgroundWrites)for(let y=0;y<32;y++){const i=(column>>5)*1024+y*32+(column&31);words[i]=screens[param][i];}
    assert.equal(crypto.createHash('sha256').update(Buffer.from(words.buffer)).digest('hex'),f.bg2Sha256,`All 2048 native BG2 words, source ${param} update ${n}`);
  }
}
console.log(`${count} native background-controller states and ${count*2048} streamed BG2 tile words matched.`);
