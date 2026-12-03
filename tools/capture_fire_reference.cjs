// Controlled original fire-jet actor runs; ROM and emulator remain offline.
const fs=require('node:fs'),path=require('node:path'),v8=require('node:v8'),{parseArgs}=require('node:util');
const {createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},checkpoint:{type:'string'},output:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.checkpoint||!values.output)throw Error('Required: --rom --snesjs --checkpoint --output');
const r=createReference(values);r.restore(v8.deserialize(fs.readFileSync(values.checkpoint)));const initial=r.save(),m=r.snes.ram,w=r.word;
const put=(a,n)=>{m[a]=n&255;m[a+1]=(n>>>8)&255;},scenes=[];
for(const param of [80,128,160]){
  r.restore(initial);m.fill(0,0x280,0xac0);put(0x1602,50);
  put(0x790,44);put(0x78a,180);put(0x7ba,param);
  const updates=[];let random,phase,mod3,bounds;
  r.hook(()=>{
    if(r.pc===0xe8ef){random=[w(0xe8),w(0xea)];phase=w(0x78);mod3=w(0xbe);bounds={left:w(0x206),bottom:w(0x210),right:w(0x228),top:w(0x22a)};}
    if(r.pc===0x1a892&&r.snes.cpu.br[1]===0x200){
      const actors=[];for(let slot=0x280;slot<0xac0;slot+=64)if(w(slot+16))actors.push([slot,...Array.from({length:32},(_,i)=>w(slot+i*2))]);
      updates.push({phase,mod3,random,bounds,scroll:w(0x1380),actors});
    }
  });
  for(let n=0;n<420;n++)r.run(1);
  scenes.push({setup:{param,x:180,y:0,slot:0x780},updates});console.log('Fire jet parameter',param,updates.length,'updates');
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,
  scope:'Type 44 injected at Stage 1 entry, unrelated events skipped, stationary player. Completed player-update snapshots; original RNG supplied to isolated actor comparison. No full-stage traversal or display timing claim.',scenes})+'\n');
