// Controlled native actor fixtures, not a natural Stage 1 playthrough.
const fs=require('node:fs'),path=require('node:path');
const {parseArgs}=require('node:util'),{createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},output:{type:'string'},checkpoint:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.output)throw Error('Required: --rom --snesjs --output');
const r=createReference(values),v8=require('node:v8');
if(values.checkpoint&&fs.existsSync(values.checkpoint))r.restore(v8.deserialize(fs.readFileSync(values.checkpoint)));
else {r.enter();if(values.checkpoint)fs.writeFileSync(values.checkpoint,v8.serialize(r.save()));}
const initial=r.save(),m=r.snes.ram,w=r.word;
function put(a,n){m[a]=n&255;m[a+1]=(n>>>8)&255;}
const scenes=[];
for(const setup of [
  {name:'car-destroy',type:17,slot:0x280,x:180,y:208,playerX:56,playerY:200,frames:150,hitAt:20},
  {name:'wall-ambush',type:53,x:200,y:152,parameter:8,playerX:56,playerY:200,frames:140},
  {name:'turret-fire',type:13,x:180,y:200,parameter:0,playerX:56,playerY:200,frames:240},
  {name:'turret-destroy',type:13,x:180,y:200,parameter:0,playerX:56,playerY:200,frames:100,hitAt:60},
  {name:'dog-charge',type:30,x:80,y:190,playerX:200,playerY:200,frames:100},
  {name:'dog-hit',type:30,x:80,y:190,playerX:200,playerY:200,frames:80,hitAt:40},
  {name:'dog-wait',type:30,x:180,y:190,playerX:56,playerY:200,frames:40},
  {name:'dog-wake',type:30,x:80,y:190,playerX:120,playerY:200,frames:40},
  ...[56,240].map(playerX=>({name:`sniper-hit-${playerX}`,type:23,x:180,y:104,playerX,playerY:200,frames:120,hitAt:80})),
  ...[[56,200],[240,200],[56,40],[240,40]].map(([playerX,playerY])=>
    ({name:`sniper-${playerX}-${playerY}`,type:23,x:180,y:104,playerX,playerY,frames:160}))
]) {
  r.restore(initial);m.fill(0,0x280,0xac0);
  // Skip the current page's event records; all fixtures remain on page zero.
  put(0x1602,require('../web/assets/stage1-terrain.json').events.filter(e=>e.page===0).length*10);
  const slot=setup.slot||0x300;put(slot+16,setup.type);put(slot+10,setup.x);put(slot+14,setup.y);put(slot+58,setup.parameter||0);
  const frames=[],patches=[],appliedTiles=[],seenPatches=new Set();let random=[],bounds,phase;
  r.hook(c=>{if(r.pc===0xfe1a)patches.push({frame:frames.length,address:c.br[0],pointer:c.br[2],count:w(8)});
    if(r.pc===0xe8ef){random=[w(0xe8),w(0xea)];phase=w(0x78);
    put(0x20a,setup.playerX);put(0x20e,setup.playerY);put(0x216,3);put(0x1f8a,1);
    bounds={left:w(0x206),bottom:w(0x210),right:w(0x228),top:w(0x22a)};
  }});
  for(let n=0;n<setup.frames;n++) {
    // Supply a protected player to isolate each actor's native routine.
    put(0x20a,56);put(0x20e,200);put(0x216,3);put(0x1f8a,1);
    put(0x21a,0);put(0x218,0);put(0x21e,0);put(0x21c,0);
    if(n===setup.hitAt)put(slot+6,0xffff);
    r.run(1);
    for(const patch of patches.filter(p=>p.frame===n-2))if(!seenPatches.has(patch.pointer)) {
      seenPatches.add(patch.pointer);
      appliedTiles.push({pointer:patch.pointer,frame:n,
        words:Array.from({length:8},(_,y)=>Array.from({length:4},(_,x)=>r.snes.ppu.vram[(patch.address+y*32+x)&32767]))});
    }
    const actors=[];
    for(let at=0x280;at<0xac0;at+=64)if(w(at+16)) {
      actors.push([at,...Array.from({length:32},(_,i)=>w(at+i*2))]);
    }
    frames.push({phase,scroll:w(0x1380),random,player:{x:w(0x20a),y:w(0x20e),flags:w(0x216),bounds},actors});
  }
  scenes.push({setup,frames,patches,appliedTiles});console.log(setup.name,frames.length,'frames');
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});
fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,
  scope:'Controlled actor injection at Stage 1 entry; page-zero event cursor advanced to its terminator; player reset before physics then positioned/protected at actor-update entry each frame; captured camera and cached player bounds are supplied to checks; negative HP injected at hitAt in hit fixtures. Turret tile words are read from the PPU after queued writes. These fixtures do not establish natural progression.',scenes})+'\n');
