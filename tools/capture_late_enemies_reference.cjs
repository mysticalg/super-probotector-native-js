// Controlled original actor fixtures. Offline research, not a level replay.
const fs=require('node:fs'),path=require('node:path'),v8=require('node:v8'),{parseArgs}=require('node:util');
const {createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},checkpoint:{type:'string'},output:{type:'string'}}});
if(!values.rom||!values.snesjs||!values.checkpoint||!values.output)throw Error('Required: --rom --snesjs --checkpoint --output');
const r=createReference(values);r.restore(v8.deserialize(fs.readFileSync(values.checkpoint)));const initial=r.save(),m=r.snes.ram,w=r.word;
const put=(a,n)=>{m[a]=n&255;m[a+1]=(n>>>8)&255;};const scenes=[];
const fixtures=[{name:'roof-infantry',type:52,slot:0x780,x:180,y:96,frames:400,sniper:true},
  {name:'roof-destroy',type:52,slot:0x780,x:180,y:96,frames:280,sniper:true,hitAt:80},
  {name:'bouncing-flame',type:43,slot:0x280,x:180,y:200,param:2,frames:420},
  {name:'flame-burst',type:47,slot:0x280,x:180,y:188,frames:400},
  ...[0xf988,0xfa20,0xf910].map(param=>({name:`emerging-${param.toString(16)}`,type:49,slot:0x300,x:180,y:184,param,frames:400})),
  {name:'emerging-defeat',type:49,slot:0x300,x:180,y:184,param:0xf988,frames:180,hitAt:60},
  {name:'debris-rain',type:51,slot:0x280,x:180,y:184,frames:560},
  {name:'stop-generator',type:54,slot:0x9c0,x:0,y:0,param:11,frames:8,generator:true}];
for(const setup of fixtures){
  r.hook(()=>{});r.restore(initial);m.fill(0,0x280,0xac0);put(0x1602,50);
  const slot=setup.slot;put(slot+16,setup.type);put(slot+10,setup.x);put(slot+14,setup.y);put(slot+58,setup.param||0);
  if(setup.sniper){put(0x910,23);put(0x90a,220);put(0x90e,104);}
  if(setup.generator)put(0x990,11);
  const updates=[],patches=[];let phase,random,bounds;
  r.hook(c=>{
    if(r.pc===0xfe1a)patches.push({phase:w(0x78),address:c.br[0],pointer:c.br[2],columns:w(2),count:w(8)});
    if(r.pc===0xe8ef){phase=w(0x78);random=[w(0xe8),w(0xea)];put(0x20a,56);put(0x20e,200);put(0x216,3);put(0x1f8a,1);
      if(updates.length===setup.hitAt)put(setup.sniper?0x906:slot+6,65535);
      bounds={left:w(0x206),bottom:w(0x210),right:w(0x228),top:w(0x22a)};
    }
    if(r.pc===0x1a892&&c.br[1]===0x200){
      const actors=[];for(let at=0x280;at<0xac0;at+=64)if(w(at+16))actors.push([at,...Array.from({length:32},(_,i)=>w(at+i*2))]);
      updates.push({phase,random,bounds,scroll:w(0x1380),actors});
    }
  });
  for(let n=0;n<setup.frames;n++){
    put(0x20a,56);put(0x20e,200);put(0x216,3);put(0x1f8a,1);put(0x21a,0);put(0x218,0);put(0x21e,0);put(0x21c,0);r.run(1);
  }
  scenes.push({setup,updates,patches});console.log(setup.name,updates.length,'completed updates');
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,
  scope:'Actors injected at entry, other stage events skipped, stationary player protected/repositioned; defeat fixtures inject negative HP at documented update. Snapshots follow completed player updates, native RNG and player bounds supplied to isolated comparisons. No natural full-stage or display-cadence parity claim.',scenes})+'\n');
