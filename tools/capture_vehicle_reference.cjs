// Controlled vehicle injection and native inputs. Offline research only.
const fs=require('node:fs'),v8=require('node:v8'),path=require('node:path'),{parseArgs}=require('node:util');
const {createReference}=require('./reference_driver.cjs');
const {values}=parseArgs({options:{rom:{type:'string'},snesjs:{type:'string'},output:{type:'string'},checkpoint:{type:'string'},'logical-only':{type:'boolean'}}});
if(!values.rom||!values.snesjs||!values.output)throw Error('Required: --rom --snesjs --output');
const r=createReference(values);
if(values.checkpoint&&fs.existsSync(values.checkpoint))r.restore(v8.deserialize(fs.readFileSync(values.checkpoint)));else r.enter();
const initial=r.save(),m=r.snes.ram,w=r.word;
const put=(a,n)=>{m[a]=n&255;m[a+1]=(n>>>8)&255;};
const scenes=[],executed=new Map(),weaponCode=new Map();
for(const setup of [{name:'parked',frames:80,x:128,y:200},
  {name:'mount-drive',frames:240,x:16,y:200,mount:true},
  {name:'armor-destruction',frames:260,x:16,y:200,mount:true,damage:true},
  {name:'cannon-impact',frames:180,x:16,y:200,mount:true,target:true}]) {
  r.restore(initial);m.fill(0,0x280,0xac0);put(0x1602,50);
  put(0x9d0,9);put(0x9ca,setup.x);put(0x9ce,setup.y);
  if(setup.mount){put(0x20a,60);put(0x20e,158);put(0x212,4);put(0x21e,1);put(0x21c,0);}
  const frames=[],patches=[],updates=[];let random=[],phase,before,early,beforeActors;
  const projectiles=()=>Array.from({length:20},(_,i)=>Array.from({length:16},(_,j)=>w(0xac0+i*32+j*2)));
  const actors=()=>{const rows=[];for(let slot=0x280;slot<0xac0;slot+=64)if(w(slot+16))rows.push([slot,...Array.from({length:32},(_,i)=>w(slot+i*2))]);return rows;};
  const snapshot=()=>({phase,early,random,before,beforeActors,player:Array.from({length:32},(_,i)=>w(0x200+i*2)),projectiles:projectiles(),
    cameraDelta:w(0x1506),poseBase:w(0x1500),scroll:w(0x1380),backgroundScroll:w(0x13c0),vehicleGlobals:[w(0x1658),w(0x165a),w(0x165c)],window:w(0x13807),actors:actors()});
  r.hook(c=>{
    if(r.pc===0xfe1a)patches.push({frame:frames.length,phase:w(0x78),address:c.br[0],pointer:c.br[2],columns:w(2),count:w(8)});
    if(r.pc===0xe8ef){
      const n=updates.length;
      if(setup.target&&n===25){m.fill(0,0x300,0x340);put(0x310,23);put(0x30a,140);put(0x30e,184);}
      if(setup.target&&n===26)put(0x306,64); // Controlled durable target exercises impact explosions.
      if(setup.damage&&n>=60&&n<76) {
        let slot=0x740;while(slot>=0x300&&w(slot+16))slot-=64;
        if(slot>=0x300){m.fill(0,slot,slot+64);put(slot+16,24);put(slot+18,1);put(slot+22,0x180f);put(slot+10,w(0x9ca)+20);put(slot+14,184);put(slot+40,8);put(slot+42,0xfff8);put(slot,0xaf55);put(slot+2,0x3000);}
      }
      random=[w(0xe8),w(0xea)];phase=w(0x78);before=Array.from({length:32},(_,i)=>w(0x200+i*2));beforeActors=actors();
    }
    if(r.pc===0x1a8f0&&c.br[1]===0x200)early={phase:w(0x78),player:Array.from({length:32},(_,i)=>w(0x200+i*2))};
    if(r.pc===0x1a892&&c.br[1]===0x200)updates.push({sourceFrame:r.frame,...snapshot()});
    if(w(0x212)===9&&c.br[1]===0x200&&r.pc>=0x18000&&r.pc<0x1b000&&!executed.has(r.pc))executed.set(r.pc,r.disassembly());
    if(w(0xad0)===7&&c.br[1]===0xac0&&r.pc<0x18000&&!weaponCode.has(r.pc))weaponCode.set(r.pc,r.disassembly());
  });
  for(let n=0;n<setup.frames;n++) {
    const pad=setup.name==='mount-drive'?(n<25?0:n<80?128:n<115?64:n<155?130:n<185?1:n<210?16:32):setup.target&&n>=30?2:0;
    r.run(1,pad);
    frames.push({pad,...snapshot()});
  }
  scenes.push(values['logical-only']?{setup,updates,patches,displayFrameCount:frames.length}:{setup,frames,updates,patches});console.log(setup.name,frames.length,'last player action',w(0x212));
}
fs.mkdirSync(path.dirname(values.output),{recursive:true});
fs.writeFileSync(values.output,JSON.stringify({romSha256:r.sha256,
  sampling:'Completed native player updates at $01:A892 with X=$0200. Armor bullets injected immediately before actor updates at $00:E8EF. This fixture does not establish display timing parity.',
  scope:'Inject native type 9 at entry and skip page-zero events. Mount fixtures place a falling player above its hatch. Armor fixture injects sixteen zero-velocity native enemy bullets; no armor HP writes. Cannon-impact fixture injects a native sniper at update 25 and sets its HP to 64 at update 26 to exercise a surviving target. Graphics are not loaded as in a natural approach.',scenes})+'\n');
fs.writeFileSync(values.output+'.asm',[...executed].map(([pc,asm])=>pc.toString(16)+' '+asm).join('\n')+'\n');
fs.writeFileSync(values.output+'.weapons.asm',[...weaponCode].map(([pc,asm])=>pc.toString(16)+' '+asm).join('\n')+'\n');
