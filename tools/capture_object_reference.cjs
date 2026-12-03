// Natural-input actor survey. No actor/player/invulnerability memory edits.
const fs=require('node:fs'),path=require('node:path');
const {parseArgs}=require('node:util'),{createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},output:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.output)throw Error('Required: --rom --snesjs --output');
const r=createReference(values);r.enter();
const frames=[],spawns=[];let random=[0,0];
r.hook(c=>{
  if(r.pc===0xce25)spawns.push({frame:r.frame,slot:c.br[1],type:c.br[0],record:c.br[2],scroll:r.word(0x1380)});
  if(r.pc===0xe8ef)random=[r.word(0xe8),r.word(0xea)];
});
for(let i=0;i<480;i++) {
  r.run(1,128);
  const w=r.word,actors=[];
  for(let slot=0x280;slot<0xac0;slot+=0x40)if(w(slot+16))actors.push({slot,words:Array.from({length:32},(_,n)=>w(slot+n*2))});
  frames.push({frame:r.frame,phase:w(0x78),random,scroll:w(0x1380),delta:w(0x138e),player:{x:w(0x20a),y:w(0x20e),face:w(0x204)?-1:1,flags:w(0x216)},actors});
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,scope:'480 frames natural Right input from Stage 1 entry, no actor interventions.',frames,spawns},null,2)+'\n');
console.log('Captured',frames.length,'natural movement actor frames.');
