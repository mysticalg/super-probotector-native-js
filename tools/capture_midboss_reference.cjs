// Offline controlled Stage 1 type-2 set piece, including native BG commands.
const fs=require('node:fs'),path=require('node:path'),v8=require('node:v8'),{parseArgs}=require('node:util');
const {createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},checkpoint:{type:'string'},output:{type:'string'},captures:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.checkpoint||!values.output||!values.captures)throw Error('Required: --rom --snesjs --checkpoint --output --captures');
const r=createReference(values);r.restore(v8.deserialize(fs.readFileSync(values.checkpoint)));const initial=r.save(),m=r.snes.ram,w=r.word;
const put=(a,n)=>{m[a]=n&255;m[a+1]=(n>>>8)&255;};fs.mkdirSync(values.captures,{recursive:true});
const scenes=[],art=[],seen=new Set();
for(const setup of [{name:'midboss-cycle',frames:1500},{name:'midboss-defeat',frames:1150,hitAt:900}]){
  r.hook(()=>{});
  r.restore(initial);m.fill(0,0x280,0xac0);put(0x1602,50);
  // The native type-3 controller streams the arena's BG2 page.
  put(0x9d0,3);put(0x9fa,512);put(0x13ba,4);
  r.run(70);m.fill(0,0x280,0xac0);put(0x910,2);
  const updates=[],patches=[],states=new Set();let phase,random,flags,bounds;
  const actors=()=>{const rows=[];for(let slot=0x280;slot<0xac0;slot+=64)if(w(slot+16))rows.push([slot,...Array.from({length:32},(_,i)=>w(slot+i*2))]);return rows;};
  r.hook(c=>{
    if(r.pc===0xfe1a)patches.push({phase:w(0x78),address:c.br[0],pointer:c.br[2],columns:w(2),count:w(8)});
    if(r.pc===0xfded)patches.push({phase:w(0x78),address:c.br[0],direct:w(0)});
    if(r.pc===0xe8ef){phase=w(0x78);random=[w(0xe8),w(0xea)];flags=[w(0xe4),w(0xe6),w(0xbe),w(0xc0)];
      put(0x20a,56);put(0x20e,200);put(0x216,3);put(0x1f8a,1);
      if(updates.length===setup.hitAt)put(0x906,65535);
      bounds={left:w(0x206),bottom:w(0x210),right:w(0x228),top:w(0x22a)};
    }
    if(r.pc===0x1a892&&c.br[1]===0x200){
      const state=w(0x912);updates.push({phase,random,flags,bounds,scroll:w(0x1380),background:[w(0x13c0),w(0x13d8)],stageMode:w(0x13ba),actors:actors()});
      if(!states.has(state)){
        states.add(state);fs.writeFileSync(path.join(values.captures,`${setup.name}-${state}-vram.bin`),Buffer.from(r.snes.ppu.vram.buffer));
        fs.writeFileSync(path.join(values.captures,`${setup.name}-${state}-cgram.bin`),Buffer.from(r.snes.ppu.cgram.buffer));
      }
      for(const [slot,...a]of actors())if(a[0]>=0x8000){
        const key=[a[8],a[0],a[1]].join('-');if(seen.has(key))continue;seen.add(key);
        art.push({type:a[8],meta:a[0],attr:a[1],frame:r.frame,ppu:{sprAdr1:r.snes.ppu.sprAdr1,sprAdr2:r.snes.ppu.sprAdr2}});
        fs.writeFileSync(path.join(values.captures,`vram-${key}.bin`),Buffer.from(r.snes.ppu.vram.buffer));
        fs.writeFileSync(path.join(values.captures,`cgram-${key}.bin`),Buffer.from(r.snes.ppu.cgram.buffer));
      }
    }
  });
  for(let n=0;n<setup.frames;n++){
    put(0x20a,56);put(0x20e,200);put(0x216,3);put(0x1f8a,1);put(0x21a,0);put(0x218,0);put(0x21e,0);put(0x21c,0);r.run(1);
  }
  scenes.push({setup,updates,patches});console.log(setup.name,updates.length,'updates, states',Array.from(states));
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,
  scope:'Native BG page controller run at entry, stage camera mode 4 supplied, actor 2 injected, unrelated events skipped, stationary protected/repositioned player; defeat fixture writes negative HP at update 900. Completed player-update snapshots, native RNG and phase flags supplied to isolated comparison. Not a natural full-stage run.',scenes})+'\n');
fs.writeFileSync(path.join(values.captures,'scout.json'),JSON.stringify({art},null,2)+'\n');
