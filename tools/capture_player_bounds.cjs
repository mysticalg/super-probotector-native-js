// Natural short inputs at entry; sample the cached bounds used by native actors.
const fs=require('node:fs'),v8=require('node:v8'),path=require('node:path'),{parseArgs}=require('node:util');
const {createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},output:{type:'string'},checkpoint:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.output)throw Error('Required: --rom --snesjs --output');
const r=createReference(values);
if(values.checkpoint&&fs.existsSync(values.checkpoint))r.restore(v8.deserialize(fs.readFileSync(values.checkpoint)));else r.enter();
const initial=r.save(),scenarios={};
for(const [name,pads]of Object.entries({crouch:Array(8).fill(32),releaseCrouch:[32,32,32,0,0,0],
  walkDown:Array(8).fill(160),jump:[1,...Array(60).fill(0)],runJump:[129,...Array(60).fill(128)],up:Array(6).fill(16)})) {
  r.restore(initial);const frames=[];let bounds;
  r.hook(()=>{if(r.pc===0xe8e4)bounds={left:r.word(0x206),right:r.word(0x228),top:r.word(0x22a),bottom:r.word(0x210)};});
  for(const pad of pads){r.run(1,pad);frames.push({pad,bounds});}
  scenarios[name]=frames;
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,
  scope:'Natural entry input sequences, cached body bounds sampled before solid/actor update; no player/actor edits.',scenarios})+'\n');
console.log('Captured native standing, crouched and airborne bounds.');
