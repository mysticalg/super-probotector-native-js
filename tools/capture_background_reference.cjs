const fs=require('node:fs'),v8=require('node:v8'),path=require('node:path'),crypto=require('node:crypto'),{parseArgs}=require('node:util');
const {createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},checkpoint:{type:'string'},output:{type:'string'},captures:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.checkpoint||!values.output)throw Error('Required: --rom --snesjs --checkpoint --output');
const r=createReference(values);r.restore(v8.deserialize(fs.readFileSync(values.checkpoint)));const initial=r.save(),m=r.snes.ram,w=r.word;
const put=(a,n)=>{m[a]=n&255;m[a+1]=(n>>>8)&255;},scenes=[];
for(const param of [512,256,1280]){
  r.hook(()=>{});r.restore(initial);m.fill(0,0x280,0xac0);put(0x1602,50);put(0x9d0,3);put(0x9fa,param);
  const updates=[];let phase;
  r.hook(c=>{if(r.pc===0xe8ef)phase=w(0x78);if(r.pc===0x1a892&&c.br[1]===0x200)updates.push({phase,mode:w(0x13fa),column:w(0x13c2),source:w(0x13fc),ready:w(0x13fe),state:w(0x9d2),type:w(0x9d0),
    bg2Sha256:crypto.createHash('sha256').update(Buffer.from(r.snes.ppu.vram.slice(0x4800,0x5000).buffer)).digest('hex'),
    ...(values.captures?{bg2:Array.from(r.snes.ppu.vram.slice(0x4800,0x5000))}:{})});});
  for(let n=0;n<70;n++)r.run(1);scenes.push({param,updates});
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,scope:'Native type-3 controllers injected separately at entry; other events skipped. Logical state only, no streaming pixel/timing claim.',scenes})+'\n');
console.log(scenes.map(s=>({param:s.param,first:s.updates[0],end:s.updates.find(f=>!f.type)})));
