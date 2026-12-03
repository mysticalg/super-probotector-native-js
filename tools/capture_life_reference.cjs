// Controlled hazard intervention at entry, then natural idle frames. Offline only.
const fs=require('node:fs'),path=require('node:path'),{parseArgs}=require('node:util');
const {createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},output:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.output)throw Error('Required: --rom --snesjs --output');
const r=createReference(values);r.enter();
r.snes.ram[0x23c]=4;r.snes.ram[0x23d]=0;
const frames=[];
for(let n=0;n<140;n++) {
  r.run(1);
  frames.push({frame:r.frame,words:Array.from({length:32},(_,i)=>r.word(0x200+i*2)),lives:r.word(0x1f8a),scroll:r.word(0x1380),mode:r.word(0x1672)});
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});
fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,intervention:'Set player hazard word $023C=4 at Stage 1 entry, then no input for 140 frames.',frames},null,2)+'\n');
console.log('Captured native death, life decrement, respawn and grace timer for 140 frames.');
