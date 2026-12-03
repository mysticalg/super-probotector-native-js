// Natural Right input, with pre-solid and post-update native player state.
const fs=require('node:fs'),v8=require('node:v8'),path=require('node:path'),{parseArgs}=require('node:util');
const {createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},output:{type:'string'},checkpoint:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.output)throw Error('Required: --rom --snesjs --output');
const r=createReference(values);
if(values.checkpoint&&fs.existsSync(values.checkpoint))r.restore(v8.deserialize(fs.readFileSync(values.checkpoint)));else r.enter();
const w=r.word;
function player(){return {words:Array.from({length:32},(_,i)=>w(0x200+i*2)),lives:w(0x1f8a),grace:w(0x1f88),scroll:w(0x1380),delta:w(0x138e),phase:w(0x78)};}
const frames=[];let beforeSolid,beforeActors,random;
r.hook(()=>{if(r.pc===0xe8e4)beforeSolid=player();if(r.pc===0xe8ef){beforeActors=player();random=[w(0xe8),w(0xea)];}});
for(let n=0;n<480;n++){r.run(1,128);frames.push({beforeSolid,beforeActors,random,after:player()});}
fs.mkdirSync(path.dirname(values.output),{recursive:true});
fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,scope:'480 natural Right-input frames; no actor, player, RNG or event edits.',frames})+'\n');
console.log('Captured 480 natural contact/movement frames.');
