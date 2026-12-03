// Offline controlled barricade/camera fixtures; no traversal completion claim.
const fs=require('node:fs'),v8=require('node:v8'),path=require('node:path'),{parseArgs}=require('node:util');
const {createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},output:{type:'string'},checkpoint:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.output)throw Error('Required: --rom --snesjs --output');
const r=createReference(values);
if(values.checkpoint&&fs.existsSync(values.checkpoint))r.restore(v8.deserialize(fs.readFileSync(values.checkpoint)));else r.enter();
const initial=r.save(),m=r.snes.ram,w=r.word;
const put=(a,n)=>{m[a]=n&255;m[a+1]=(n>>>8)&255;};
const scenes=[];
for(const setup of [{name:'barricade',frames:360,type:4,x:176,y:192,killCenterAt:150},
  {name:'barricade-guns',frames:280,type:4,x:176,y:192,killGunsAt:80,killCenterAt:150},
  {name:'auto-scroll',frames:100,type:5,x:0,y:0},
  {name:'auto-scroll-lock',frames:230,type:5,x:0,y:0,lockAt:183}]) {
  r.restore(initial);m.fill(0,0x280,0xac0);put(0x1602,50);
  if(setup.type===4)put(0x13ba,4);
  put(0x910,setup.type);put(0x90a,setup.x);put(0x90e,setup.y);
  const frames=[],patches=[];let random=[],phase;
  r.hook(c=>{
    if(r.pc===0xfe1a)patches.push({frame:frames.length,address:c.br[0],pointer:c.br[2],columns:w(2),count:w(8)});
    if(r.pc===0xfded)patches.push({frame:frames.length,address:c.br[0],pointer:w(0),columns:1,count:8});
    if(r.pc===0xe8ef){random=[w(0xe8),w(0xea)];phase=w(0x78);}
  });
  for(let n=0;n<setup.frames;n++) {
    if(setup.type===4){put(0x20a,56);put(0x20e,200);put(0x216,3);}
    if(n===setup.killCenterAt)put(0x8c6,65535);
    if(n===setup.killGunsAt){put(0x846,65535);put(0x886,65535);}
    if(n===setup.lockAt)put(0x910,8);
    r.run(1);
    const actors=[];for(let slot=0x280;slot<0xac0;slot+=64)if(w(slot+16))actors.push([slot,...Array.from({length:32},(_,i)=>w(slot+i*2))]);
    frames.push({phase,random,scroll:w(0x1380),scrollFraction:w(0x1384),stageMode:w(0x13ba),auto:w(0x13b4),
      player:{x:w(0x20a),xf:w(0x208),y:w(0x20e),yf:w(0x20c),flags:w(0x216)},actors});
  }
  scenes.push({setup,frames,patches});console.log(setup.name,frames.length);
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});
fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,
  scope:'Inject parent at entry, skip page-zero events. Barricade fixtures force camera mode 4 and protect/reposition player; center HP becomes negative at frame 150, and gun HP at frame 80 in the guns fixture. Auto-scroll fixtures inject type 5 with idle input, and type 8 at lockAt in the lock fixture. No natural stage progression claim.',scenes})+'\n');
