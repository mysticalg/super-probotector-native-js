// Translated Stage 1 object routines. Untranslated records are retained
// in pendingTypes rather than replaced with invented periodic enemy waves.
(function(root) {
  'use strict';
  const s16=n=>n&32768?n-65536:n;
  const updateSlots=[...Array.from({length:31},(_,n)=>0x300+n*64),0x280,0x2c0];
  function actor(slot,type,x=0,y=0,param=0) {
    return {slot,type,x,y,param,state:0,meta:0,attr:0,flags:0,hp:0,face:0,
      vx:0,vy:0,seq:0,timer:0,wait:0,aux:0,extra:0,width:0,height:0,contact:false,hit:false};
  }
  class Stage1Encounters {
    constructor(data,terrain,physics,difficulty=1) { this.data=data;this.terrain=terrain;this.physics=physics;this.difficulty=difficulty;this.reset(); }
    reset() { this.actors=new Map();this.eventIndex=0;this.camera=0;this.phase=632;this.pendingTypes=new Set();this.pickups=[];this.sounds=[];this.damagePlayer=false;this.score=0;this.rngX=57077;this.rngY=34174;this.patches=[];this.backgrounds=new Map();this.stageMode=1;this.vehicleCommands=[];this.backgroundMode=0;
      this.backgroundReady=false;this.backgroundColumn=0;this.backgroundSource=0;this.backgroundPage=0;this.backgroundWrites=[];this.backgroundReload=false;this.machineCommands=[];this.machineH=0;this.machineV=0;this.machineActive=false;this.machineFinished=false; }
    table(name,i=0) { return this.data.tables[name][i]; }
    terrainAt(x,y) { // The native streaming buffer has loaded 33 tile columns.
      if(x>=(this.camera&~7)+264)return 0;
      return this.physics.terrain(x,y);
    }
    allocate(type,start=0x300,end=0x780,props={}) {
      for(let slot=start;slot<end;slot+=64)if(!this.actors.has(slot)) {
        const a=Object.assign(actor(slot,type),props);this.actors.set(slot,a);return a;
      }
      return null;
    }
    allocateDown(type,start,props={}) {
      for(let slot=start;slot>=0x300;slot-=64)if(!this.actors.has(slot))return this.allocate(type,slot,slot+64,props);
      return null;
    }
    animate(a) {
      if(!a.seq)return;
      a.timer--;
      if(a.timer>0)return;
      let at=a.seq+(a.timer===0?6:0),record=this.data.sequences[at];
      for(let n=0;record?.jump&&n<30;n++){at=record.jump;record=this.data.sequences[at];}
      if(!record)throw Error(`Missing native animation record ${at.toString(16)}`);
      a.seq=record.duration?at:0;a.timer=record.duration;
      a.meta=a.face?record.left:record.right;
    }
    sequence(a,pointer) { a.seq=pointer;a.timer=0; }
    effect(x,y,pointer=0xc4df,start=0x300) {
      return this.allocate(29,start,0x8c0,{x,y,seq:pointer,meta:0xaea0,attr:0x3200,flags:3});
    }
    enemyShot(x,y,direction) {
      const v=this.data.enemyVectors[this.difficulty][(direction&126)>>1];
      // $01:9CEA searches downward from $0740, sharing ordinary actor slots.
      for(let slot=0x740;slot>=0x300;slot-=64)if(!this.actors.has(slot))
        return this.allocate(24,slot,slot+64,{x,y,vx:v[0],vy:v[1]});
      return null;
    }
    dead(a) {
      this.sounds.push(11);
      a.type=27;a.meta=this.table('C7AB',a.face?1:0);a.seq=0;a.flags=3;
      a.vx=s16(this.table('C7AF',a.face?1:0))+this.table('C7B3',a.face?1:0)/65536;
      a.vy=-4;a.wait=16;a.state=1;a.hp=0;this.score+=100;
    }
    overlap(a,player) {
      const x=Math.floor(a.x),y=Math.floor(a.y);
      const b=player.bounds||{left:player.x,right:player.x+6,bottom:player.y,top:player.y-35};
      return b.right>=x && b.left<=x+a.width && b.bottom>y+a.height && b.top<y;
    }
    carrier(a,player) { // $01:C60A-$C822
      if(!a.state) {
        a.attr=0x3e00;a.width=16;a.height=-16;a.state=1;
        if(a.extra) { this.openCarrier(a);return; }
        a.flags=0x12;this.sequence(a,0xb183);a.vy=-2;a.aux=a.y;
        if(a.x<0){a.x=-16;a.vx=2;}else{a.x=256;a.vx=-3;}
        return;
      }
      if(a.state===1) {
        if(a.hp<0)this.openCarrier(a);
        a.vy+=a.y<=a.aux ? .25 : -.25;a.y+=a.vy;a.x+=Math.trunc(a.vx);return;
      }
      if(a.contact) {
        this.sounds.push(18);
        this.pickups.push({kind:a.param,id:a.param>=1&&a.param<=5?a.param:null});a.remove=true;return;
      }
      if(!--a.wait){a.remove=true;return;}
      if(a.wait<48&&!(this.phase&1))a.meta=0;
      else a.meta=this.table('B18F',a.param);
      if(a.vy>=0) {
        const left=this.terrainAt(a.x+this.camera,a.y),right=this.terrainAt(a.x+16+this.camera,a.y);
        if(left&0x807e&&right&0x807e){a.y=Math.floor(a.y)&~7;a.vy=0;}
      }
      a.vy+=.125;
    }
    openCarrier(a) {
      a.vx=0;a.seq=0;a.timer=0;a.meta=this.table('B18F',a.param);
      a.state+=this.table('B19D',a.param);a.attr=a.state===3?0x3000:0x3e00;
      a.wait=512;a.vy=-2;a.flags=0xb;a.hp=0;
    }
    car(a) { // $01:C823-$C99E
      if(!a.state) {
        Object.assign(a,{meta:0xb374,flags:0x4013,attr:0x3e00,wait:128,aux:512,extra:1024,hp:16,width:52,height:-40,state:1});return;
      }
      if(a.state===1) {
        this.solidActors(a);
        if(a.hp>=0)return;
        this.sounds.push(66);
        Object.assign(a,{state:2,flags:3,meta:0xb3c1,backupMeta:0xb3c1,seq:0,vx:-.5,vy:-5,aux:-5,wait:96});
        const metas=this.data.tables.B1AD,ys=this.data.tables.B1B9,xs=this.data.tables.B1C5;
        for(let n=5;n>0;n--)this.allocate(16,0x300,0x780,{x:a.x,y:a.y,meta:metas[n],backupMeta:metas[n],attr:0x3e00,flags:3,vx:s16(xs[n]),vy:s16(ys[n]),aux:s16(ys[n]),wait:64});
        return;
      }
      if(!(this.phase&1)) {
        const effect=this.effect(Math.floor(a.x)+(this.random[0]&63),Math.floor(a.y)-(this.random[1]&31)-1,0xc527);
        if(effect)effect.vy=-1;
      }
      this.debris(a);
    }
    generator(a) { // $01:BBDD, normal difficulty timer tables.
      if(!a.state){a.wait=64;a.aux=128;a.state=1;}
      if(!--a.wait) {
        a.wait=(this.random[0]&127)+this.table('AFE3',this.difficulty);
        const spawn=this.allocate(10,0x300,0x780,{x:272,y:200,vx:-2+0x97ff/65536,face:2});
        if(spawn)this.initSoldier(spawn,(this.random[0]&15)<this.table('AFEF',this.difficulty));
        return;
      }
      if(!--a.aux) {
        a.aux=(this.random[1]&255)+this.table('AFE9',this.difficulty);
        const spawn=this.allocate(10,0x300,0x780,{x:-16,y:200,vx:1+0xa800/65536});
        if(spawn)this.initSoldier(spawn,(this.random[0]&15)<this.table('AFEF',this.difficulty));
      }
    }
    initSoldier(a,red) {
      a.hp=red?this.table('AFF5',this.difficulty):0;a.attr=red?0x3600:0x3400;
      a.type=10;a.y=200;a.flags=0x81f;a.width=16;a.height=-32;a.state=red?2:1;
      a.wait=red?this.random[0]&63:12;a.extra=3;this.sequence(a,0xafad);
    }
    soldier(a) { // $01:B915-$BA97, walking and aimed straight fire.
      if(a.hp<0||a.extra<0){this.dead(a);return;}
      if(a.state===4){ // $01:BB9A: leave the rooftop after the native delay.
        if(--a.wait<0){a.timer=a.seq=0;a.vy=-2+(a.vy-Math.floor(a.vy));a.state=5;a.meta=a.face?0xb427:0xb16d;}return;
      }
      if(a.state===5){ // $01:BBB6: fall from the roof into the ordinary walk path.
        if(Math.floor(a.y)>200){a.y=200+(a.y-Math.floor(a.y));a.state=1;a.seq=0xafad;a.vy=0;}
        else a.vy+=.1875+1/65536;
        return;
      }
      if(a.state===2) {
        if(a.x>=32&&a.x<208&&--a.wait<0) {
          a.wait=6;a.vx=0;a.seq=0xafc7;a.state=3;
        }
      } else if(a.state===3) {
        if(!a.seq) {
          a.state=1;this.sequence(a,0xafad);a.wait=0x7000;
          a.face=a.x>=128?0:2;a.vx=a.face?-2+0x97ff/65536:1+0xa800/65536;
        } else if(!--a.wait) this.enemyShot(Math.floor(a.x)+(a.face?0:8),Math.floor(a.y)-22,a.face?48:16);
      }
      if((a.state===1||a.state===2)&&a.collisionBits) {
        const bits=a.collisionBits;a.collisionBits=0;
        if(bits&4){this.dead(a);return;}
        a.extra--;a.timer=0;
        if(bits&0x200){a.x+=1;a.face=0;a.vx=1+0xa800/65536;}
        else if(bits&0x400){a.x-=1;a.face=2;a.vx=-2+0x97ff/65536;}
      }
    }
    solidActors(solid) { // $01:B870, collision with cars/solid objects.
      for(const a of this.actors.values()) {
        if(![10,30].includes(a.type))continue;
        const sx=Math.floor(solid.x),sy=Math.floor(solid.y),x=Math.floor(a.x),y=Math.floor(a.y);
        const right=sx+solid.width-x,left=x+a.width-sx,top=y-(sy+solid.height),bottom=sy-(y+a.height);
        if(right<0||left<0||top<=0||bottom<=0)continue;
        if(Math.min(top,bottom)<Math.min(right,left)) {
          if(top<bottom&&a.vy>=0){a.y=sy+solid.height+(a.y-y);a.collisionBits=(a.collisionBits||0)|0x80;}
        } else if(right<left){a.x=sx+solid.width+(a.x-x);a.collisionBits=(a.collisionBits||0)|0x200;}
        else {a.x=sx-a.width+(a.x-x);a.collisionBits=(a.collisionBits||0)|0x400;}
      }
    }
    solidPlayer(solid) { // Common $01:9D60 solid-object separation.
      const player=this.player;if(!player||!player.flags)return;
      const contact=this.physics.contact;
      const sx=Math.floor(solid.x),sy=Math.floor(solid.y),x=contact?.screenX??Math.floor(player.x),y=contact?Math.floor(contact.y):Math.floor(player.y);
      const bounds=contact?.bounds??player.bounds??{right:x+6,top:y-35};
      const right=sx+solid.width-x,left=bounds.right-sx,top=y-(sy+solid.height),bottom=sy-bounds.top;
      if(right<0||left<0||top<=0||bottom<=0)return 0;
      const oldX=contact?.worldX??this.physics.x,oldY=contact?.y??this.physics.y;
      const fx=oldX-Math.floor(oldX),fy=oldY-Math.floor(oldY);
      let bits=0;
      if(Math.min(top,bottom)<Math.min(right,left)) {
        if(top<bottom&&this.physics.vy>=0){this.physics.y=sy+solid.height+1+fy;this.physics.vy=0;this.physics.grounded=true;bits=0x80;
          if(solid.type===9){this.physics.vehicleTop=true;this.physics.vehicleStanding=true;this.physics.exitingVehicle=false;}}
      } else {
        this.physics.x=this.camera+(right<left?sx+solid.width-1:x-bounds.right+sx+1)+fx;
        this.physics.blocked|=right<left?0x200:0x400;
        bits=right<left?0x200:0x400;
        if(this.physics.lifeMode>=7)this.physics.deathVx=0;
      }
      player.x=Math.floor(this.physics.x)-this.camera;player.y=Math.floor(this.physics.y);player.worldX=this.physics.x;
      return bits;
    }
    grenadier(a,player) { // $01:CA4B-$CB9F
      const distance=Math.abs(player.x-a.x);
      if(a.state<3||a.state>=7)a.face=player.x<a.x?2:0;
      if(a.hp<0){this.dead(a);return;}
      if(!a.state) {
        Object.assign(a,{attr:0x3400,flags:0x1f,width:16,height:-32,hp:this.table('B1D9',this.difficulty),state:1});
      }
      if(a.state===1||a.state===7) {a.meta=this.table('B289',a.face>>1);a.wait=this.table('B1DF',this.difficulty);a.state=2;return;}
      if([2,4,6].includes(a.state)){if(!--a.wait)a.state++;return;}
      if(a.state===3){a.meta=this.table('B28D',a.face>>1);a.wait=12;a.state=4;return;}
      if(a.state===5) {
        const angle=((distance>>2)&60)|a.face;
        const grenade=this.allocate(19,0x300,0x780,{x:a.x+s16(this.table('B1E5',a.face>>1)),y:a.y-32,face:a.face,
          vx:s16(this.table('B1E9',angle>>1))+this.table('B239',angle>>1)/65536,vy:-6});
        if(grenade){a.meta=this.table('B291',a.face>>1);a.wait=16;a.state=6;}
        else {a.meta=this.table('B289',a.face>>1);a.wait=12;a.state=2;}
      }
    }
    grenade(a) { // $01:CBA0-$CC0D
      if(!a.state){a.attr=0x3000;a.flags=0x180d;a.width=8;a.height=-8;this.sequence(a,0xb295);a.state=1;return;}
      if(a.contact||a.vehicleHit||this.terrainAt(a.x+this.camera,a.y)&0x2000) {
        a.type=29;a.attr=0x3200;a.flags=3;a.vx=a.vy=0;this.sequence(a,0xc527);return;
      }
      const next=a.vy+.25;
      a.vy=Math.floor(next)>Math.floor(a.vy)&&Math.floor(next)>=6?6:next;
    }
    nativeAngle(dx,dy) { // $1D:ABAD, byte arithmetic and the original ratio lookup.
      dx=Math.trunc(dx);dy=Math.trunc(dy);
      if(!(dx&255))return dy<0?0:128;
      if(!(dy&255))return dx<0?192:64;
      const x=Math.abs(dx)&255,y=Math.abs(dy)&255;
      if(x===y)return dx<0?(dy<0?224:160):(dy<0?32:96);
      const q=this.data.angleLookup[Math.floor(Math.min(x,y)*256/Math.max(x,y))];
      return (dx<0?(dy<0?(y>x?-q:192+q):(y>x?128+q:192-q)):
        (dy<0?(y>x?q:64-q):(y>x?128-q:64+q)))&255;
    }
    sniper(a,player) { // $01:CC0E-$CD4D
      if(a.state<3&&player.flags) {
        a.face=player.x<a.x?2:0;
        a.aim=this.nativeAngle(player.x-Math.floor(a.x),player.y-Math.floor(a.y));
        a.aimFrame=(((a.aim+16)>>3)&28)|a.face;
        a.meta=this.table('C49F',a.aimFrame>>1);
      }
      if(a.hp<0){this.dead(a);return;}
      if(!a.state)Object.assign(a,{attr:0x2600,flags:0x1f,width:16,height:-32,
        hp:this.table('C44F',this.difficulty),vx:0,vy:0,state:1});
      if(a.state===1||a.state===5){a.wait=this.table('C455',this.difficulty);a.state=2;return;}
      if(a.state===2||a.state===4){if(!--a.wait)a.state++;return;}
      if(a.state===3) {
        const shot=this.enemyShot(Math.floor(a.x)+s16(this.table('C45F',a.aimFrame>>1)),
          Math.floor(a.y)+s16(this.table('C47F',a.aimFrame>>1)),((a.aim+4)>>2)&62);
        if(shot){a.meta=this.table('C4BF',a.aimFrame>>1);a.wait=16;a.state=4;}
      }
    }
    dog(a,player) { // $01:CE86-$CFD9
      if(a.hp<0){this.killDog(a);return;}
      if(!a.state) {
        Object.assign(a,{flags:3,attr:0x3800,vx:0,vy:0,face:0,state:1});
        this.sequence(a,0xc725);
      }
      if(a.state===1) {
        if(!player.flags||((Math.floor(a.x)-32)&65535)>=player.x)return;
        a.face=0;this.sequence(a,0xc763);a.state=2;
      }
      if(a.state===2) {
        if(!this.difficulty||!player.flags||((Math.floor(a.x)+80)&65535)>=player.x)return;
        Object.assign(a,{flags:0x81f,width:16,height:-16,hp:this.table('C71F',this.difficulty),vx:2,vy:.5,face:0,state:3});
        this.sequence(a,0xc789);
      }
      if(a.state===3) {if(a.y<200)return;a.vy=0;a.state=4;return;}
      if(a.state===4){if(a.collisionBits){a.collisionBits=0;this.killDog(a);}return;}
      if(a.state===5) {
        if(!--a.wait){a.y-=16;a.vy=-1+(a.vy-Math.floor(a.vy));a.vx=0;a.type=29;a.meta=0xaea0;a.flags=3;a.face=0;a.attr=0x3200;this.sequence(a,0xc4df);}
        else a.vy+=.25;
      }
    }
    killDog(a) {
      this.sounds.push(11);
      Object.assign(a,{hp:0,flags:7,vx:-.5,vy:-4,face:0,wait:16,state:5});
      this.sequence(a,0xc79d);this.score+=100;
    }
    patchTurret(a) { // $01:C12B -> $00:FE1A, two vertically stacked 32px descriptors.
      const address=this.table('B047',a.param>>1);
      this.patches.push({address,pointer:a.patchPointer,worldX:a.patchWorldX,y:((address&1023)>>5)*8});
      a.patchDirty=0;
    }
    turret(a) { // $01:C047-$C17D
      if(a.collisionBits||a.hp<0) {
        this.sounds.push(48);
        a.collisionBits=0;a.hp=0;a.patchPointer=0xb067;a.patchDirty=1;
        a.flags=3;a.state=5;a.wait=32;this.score+=100;
      }
      if(!a.state) {
        Object.assign(a,{flags:3,width:32,height:-16,hp:16,state:1,
          patchWorldX:a.spawnWorldX??Math.floor(a.x)+this.camera,patchPointer:0,patchDirty:0});return;
      }
      if(a.state===1){if(a.x<232){a.patchPointer=0xb057;a.state=2;}return;}
      if(a.state===2) {
        if((this.phase&7)===1) {
          this.patchTurret(a);a.patchPointer+=4;
          if(a.patchPointer>=0xb063){a.flags=0x481f;a.state=3;a.wait=16;}
        }
        return;
      }
      if(a.state===3){if(!--a.wait){a.wait=33;a.state=4;}return;}
      if(a.state===4) {
        if(!--a.wait){a.wait=128;a.state=3;return;}
        if(a.wait===32||a.wait===16) {
          this.enemyShot(Math.floor(a.x),184,48);a.patchDirty=1;a.patchPointer=0xb063;
        } else if(!a.patchDirty){a.patchDirty=1;a.patchPointer=0xb05f;}
        if((this.phase&3)===1)this.patchTurret(a);
        return;
      }
      if(a.state===5) {
        if(a.patchDirty&&(this.phase&3)===1)this.patchTurret(a);
        if(!--a.wait){a.remove=true;return;}
        if(!(this.phase&7)){const effect=this.effect(Math.floor(a.x)+(this.random[1]&31),200,0xc4df,0x300);if(effect)effect.vy=-1;}
      }
    }
    ambush(a) { // $01:BA98-$BB99, infantry emerging through the wall.
      if(a.hp<0){a.hp=0;this.dead(a);return;}
      if(!a.state){Object.assign(a,{patchPointer:0xafdf,patchDirty:1,flags:1,
        patchWorldX:a.spawnWorldX??Math.floor(a.x)+this.camera,hp:this.table('AFF5',this.difficulty),state:1});return;}
      if(a.state===1){if(a.x<208)a.state=2;return;}
      if(a.state===2) {
        if(a.patchDirty){if((this.phase&3)===3)this.patchTurret(a);return;}
        Object.assign(a,{flags:3,vy:-3,meta:0xb1c1,attr:0x3600,state:3});
        for(let n=5;n>=0;n--)this.allocate(16,0x300,0x780,{x:Math.floor(a.x)+s16(this.table('AF7D',n)),
          y:s16(this.table('AF89',n)),vx:s16(this.table('AFA1',n))+this.table('AF95',n)/65536,
          flags:1,wait:32,attr:0x3400,aux:-2,meta:0xb1eb,backupMeta:0xb1eb});
        return;
      }
      if(a.state===3&&Math.floor(a.vy)>=0){a.flags=0x81f;a.width=16;a.height=-32;a.state=4;}
      if(a.state===4) {
        if(a.collisionBits){this.dead(a);return;}
        if(Math.floor(a.y)>200) {
          a.type=10;a.y=200+(a.y-Math.floor(a.y));a.vy=0;a.face=a.x>=128?2:0;
          a.vx=a.face?-2+0x97ff/65536:1+0xa800/65536;
          a.hp=this.table('AFF5',this.difficulty);a.state=2;a.wait=8;a.extra=3;this.sequence(a,0xafad);return;
        }
      }
      // BB84's CMP leaves carry set on the descending path.
      a.vy+=.1875+(a.state===4?1/65536:0);
    }
    debris(a) { // $01:C973-$C9BD, native blink and terrain bounce.
      if(!--a.wait){a.remove=true;return;}
      if(a.wait<16)a.meta=(this.phase&1)?a.backupMeta:0;
      if(Math.floor(a.vy)>=0&&this.terrainAt(a.x+this.camera,a.y)) {
        a.y=Math.floor(a.y)&~7;a.vy=0;
        if(!a.aux)return;
        a.aux++;a.vy=a.aux;
      }
      a.vy+=.15625;
    }
    patchAt(address,pointer) {
      const localX=(address&31)*8+(address&1024?256:0),localY=((address&1023)>>5)*8;
      let worldX=(this.camera&~511)+localX;
      // A native 512px tilemap ring can wrap forward across the loaded pages.
      if(worldX+128<=this.camera)worldX+=512;
      this.patches.push({address,pointer,worldX,y:localY});
    }
    barricade(a) { // $01:C2F7-$C514
      if(!a.state){a.flags=0x41;a.width=96;a.height=-240;a.state=1;return;}
      this.solidActors(a);
      if(a.state===1) {
        if(this.stageMode!==4)return;
        this.allocate(20,0x8c0,0x900,{x:192,y:176,width:16,height:-16,hp:64,flags:0x4010});
        for(const [slot,x,wait,address,idle,fire,dead]of [[0x840,168,0,0x4194,0x7480,0x7560,0x7600],[0x880,200,24,0x4198,0x74a0,0x75e0,0x7620]])
          this.allocate(21,slot,slot+64,{x,y:128,width:16,height:-16,hp:40,flags:0x4010,wait,address,idle,fire,dead});
        a.state=2;return;
      }
      if(a.state===2) {
        if(this.actors.get(0x8c0)?.hp<0){for(const slot of [0x840,0x880,0x8c0]){const child=this.actors.get(slot);if(child)child.flags=0x8000;}a.state=3;}
        return;
      }
      if(a.state===3) {a.scriptPointer=0xb0b1;a.state=4;for(const child of this.actors.values())if(child.type===23)child.hp=-1;return;}
      if(a.state===4){if(!(this.phase&15))a.state=5;return;}
      if(!(this.phase&1)) {
        const effect=this.effect(160+(this.random[0]&127),216-(this.random[1]&7)-1,0xc4df);
        if(effect){effect.vy=-3;if(effect.slot===0x300)effect.x++;}
      }
      const phase=this.phase&15;
      if(phase>=1&&phase<=3) {
        this.patchAt(0x4114+(phase-1)*256,a.scriptPointer+[0,0,12,24][phase]);
        if(phase===2){a.scriptPointer+=30;if(a.scriptPointer>=0xb183){a.remove=true;this.stageMode=1;this.physics.cameraLocked=false;}}
      }
    }
    barricadeGun(a) { // $01:C524-$C5DE
      if(a.state) {
        if(!(this.phase&3)) {
          const effect=this.effect(Math.floor(a.x)+(this.random[0]&15),Math.floor(a.y)-(this.random[1]&15)-1);
          if(effect){effect.vy=-1;if(!--a.wait)a.remove=true;}
        }
        return;
      }
      if(a.hp<0){a.state=1;a.wait=8;this.patchAt(a.address,a.dead);return;}
      a.wait++;
      if(a.wait===40){a.wait=0;this.patchAt(a.address,a.idle);}
      else if(a.wait===32) {
        const projectile=this.allocate(22,0x3c0,0x780,{x:Math.floor(a.x)-8,y:Math.floor(a.y)-7,
          vx:(this.random[0]&1)-2+.25,vy:-1,flags:0x180f,meta:0xb40d,attr:0x3e00,width:8,height:-8});
        if(projectile)this.patchAt(a.address,a.fire);
      }
    }
    barricadeShot(a) { // $01:C5DF-$C609
      if(!a.contact&&!a.vehicleHit){a.vy+=.125;if(a.y<200)return;}
      a.vy=-1+(a.vy-Math.floor(a.vy));a.vx=0;a.type=29;a.flags=3;a.meta=0xaea0;a.attr=0x3200;a.face=0;this.sequence(a,0xc527);
    }
    vehicleCollision(vehicle,a,mode) { // $01:B870 with the vehicle's crush masks.
      const sx=Math.floor(vehicle.x),sy=Math.floor(vehicle.y),x=Math.floor(a.x),y=Math.floor(a.y);
      const right=sx+vehicle.width-x,left=x+a.width-sx,top=y-(sy+vehicle.height),bottom=sy-(y+a.height);
      if(right<0||left<0||top<=0||bottom<=0)return false;
      if(Math.min(top,bottom)<Math.min(right,left)) {
        if(top<bottom&&a.vy>=0){a.y=sy+vehicle.height+(a.y-y);a.collisionBits=(a.collisionBits||0)|0x80;}
      } else if(right<left){a.x=sx+vehicle.width+(a.x-x);a.collisionBits=(a.collisionBits||0)|0x200|(mode===2?4:0);}
      else {a.x=sx-a.width+(a.x-x);a.collisionBits=(a.collisionBits||0)|0x400|(mode===1?4:0);}
      return true;
    }
    fireJet(a) { // $01:D4CC-$D57B, rising fire emitted from the ground.
      if(!a.state){
        a.period=a.wait=(a.param-this.table('C833',this.difficulty))&65535;
        a.state=1;a.flags=3;a.y=200;a.jetSpeed=-3;a.jetMode=0;return;
      }
      if(a.jetMode>0){a.jetSpeed-=.75;if(Math.floor(a.jetSpeed)<-16)a.jetMode=-1;}
      else if(a.jetMode<0){a.jetSpeed+=.25;if(Math.floor(a.jetSpeed)>=-5)a.jetMode=0;}
      else if(!--a.wait){a.wait=a.period;a.jetMode=1;}
      if(!(this.phase&3))this.allocate(45,0x400,0x780,{x:Math.floor(a.x),y:208,vy:a.jetSpeed,
        flags:0x180f,seq:0xc5c9,width:14,height:-14});
    }
    fireParticle(a) { // $01:D57C -> $01:CE1E, native sprite/palette sequence.
      a.vy+=.75;
      if(!a.seq){a.remove=true;return;}
      a.attr=this.data.sequences[a.seq].left;
    }
    roof(a) { // $01:D58F-$D659, infantry above the sniper-triggered collapse.
      if(!a.state){a.state=1;a.flags=3;a.spawnTimer=3;a.fxWidth=63;a.fxHeight=31;return;}
      if(a.state===1){
        const sniper=this.actors.get(0x900);if(sniper?.type!==23)return;
        if(sniper.hp<0){a.state=2;a.scriptPointer=0xc859;a.patchAddress=0x4418;a.wait=96;return;}
        if(!--a.spawnTimer){
          a.spawnTimer=((this.random[1]>>>8)&63)+33;
          const x=Math.floor(a.x)+25,left=x>=128;
          this.allocateDown(10,0x700,{x,y:104,hp:0,attr:0x3400,flags:0x81f,width:16,height:-32,state:4,
            wait:12,extra:3,face:left?2:0,vx:left?-2+0x97ff/65536:1+0xa800/65536,seq:0xafad});
        }return;
      }
      if(a.state===2||a.state===3){
        if((this.phase&3)===2){a.state++;this.machinePatch(a.patchAddress,a.scriptPointer,2,48);a.scriptPointer=0xc865;a.patchAddress=0x4000;}
        return;
      }
      if(a.state===4){this.scriptedExplosion(a);return;}
      if(!(this.phase&7)){const fx=this.effect(Math.floor(a.x)+(this.random[0]&63),Math.floor(a.y)-(this.random[1]&31)-1,0xc5ab);if(fx)fx.vy=-2;}
    }
    bouncingFlame(a) { // $01:D208-$D297, fireball with falling embers.
      if(!a.state){Object.assign(a,{wait:a.param,flags:3,vy:-3,meta:0xaea5,attr:0x3e00,state:1});return;}
      a.vy+=0x1900/65536;
      if(Math.floor(a.y)>192){a.y=192+(a.y-Math.floor(a.y));let speed=-3;if(!--a.wait){a.wait=a.param;speed=-6;}a.vy=speed+(a.vy-Math.floor(a.vy));}
      if(!(this.phase&3))this.allocateDown(46,0x8c0,{x:Math.floor(a.x),y:Math.floor(a.y),vy:4,flags:13,seq:0xc7f9,attr:0x3e00,width:12,height:-12});
    }
    flameBurst(a) { // $01:D199-$D207.
      if(!a.state){Object.assign(a,{wait:4,flags:1,state:1,burst:0});return;}
      if(Math.floor(a.x)<-128||Math.floor(a.x)>=288){a.remove=true;return;}
      if(!a.burst){if(--a.wait)return;a.burst=36;a.wait=this.table('C7F3',this.difficulty);}
      if(!(this.phase&3)){
        const child=this.allocateDown(48,0x840,{x:Math.floor(a.x),y:Math.floor(a.y),vx:2.5,vy:-7,flags:13,seq:0xc7f9,attr:0x3e00,width:12,height:-12});
        if(child)a.burst--;
      }
    }
    ember(a) { // $01:D298-$D2E7, shared falling/burst ember path.
      if(a.type===48)a.vy+=.1875;
      if(Math.floor(a.y)<184)return;
      if(!(a.slot&64)){a.remove=true;return;}
      const mask=this.random[1]&32768?0:65535;
      Object.assign(a,{flags:1,type:29,seq:0xc4df,timer:0,vy:-2+(a.vy-Math.floor(a.vy)),vx:s16((this.random[0]&1)^mask)+this.random[0]/65536});
    }
    emerging(a) { // $01:D2E8-$D3D9, periodic rising enemy and defeat.
      if(!a.state){
        a.period=a.param&255;a.launch=s16((a.param>>>8)|0xff00);a.wait=4;a.state=1;a.hp=this.table('C82D',this.difficulty);a.width=16;a.height=-16;
        Object.assign(a,{flags:3,timer:0,seq:0xc4df,active:0,vy:-3,y:192,face:0,attr:0x3e00});return;
      }
      if(!a.active){
        if(!a.seq){a.timer=0;a.seq=0xc5ab;a.y=184+(a.y-Math.floor(a.y));a.attr=0x3000;}
        if(!--a.wait){Object.assign(a,{flags:31,active:1,wait:a.period,vy:a.launch,y:192+(a.y-Math.floor(a.y)),face:a.face+1,seq:0xc7f9,attr:0x3e00});}
        return;
      }
      if(a.hp<0){Object.assign(a,{type:29,face:0,flags:3,meta:0xaea0,attr:0x3200,seq:0xc4df,timer:0});return;}
      a.vy+=.1875;
      if(!(this.phase&3)){
        const x=Math.floor(a.x)-4+(this.random[0]&15),carry=a.x<0&&x>=0?1:0;
        this.allocateDown(29,0x840,{x,y:Math.floor(a.y)+12+carry,vy:2,flags:1,seq:0xc69b});
      }
      if(Math.floor(a.y)>=196)Object.assign(a,{flags:3,timer:0,seq:0xc4df,active:0,vy:-3+(a.vy-Math.floor(a.vy)),y:192+(a.y-Math.floor(a.y)),face:0,attr:0x3e00});
    }
    burningDebris(a) { // $01:D3DA-$D40A.
      if(a.hp>=0){a.vy+=.125;if(Math.floor(a.y)<204)return;a.vy=-2+(a.vy-Math.floor(a.vy));}
      Object.assign(a,{flags:1,seq:0xc5ab,type:29,timer:0});
    }
    debrisRain(a) { // $01:D40B-$D4CB.
      if(!a.flags){a.flags=3;a.wait=65535;return;}
      a.wait=(a.wait+1)&65535;if(Math.floor(a.x)<48){a.remove=true;return;}
      a.launch=a.wait&256?-3:-7;
      if(this.phase&1)return;
      const slotProps={x:Math.floor(a.x),y:Math.floor(a.y),vy:(this.random[0]&7)+a.launch+1,
        vx:s16((this.random[0]&1)^(this.random[1]&32768?0:65535))+this.random[0]/65536};
      for(let slot=0x840;slot>=0x300;slot-=64)if(!this.actors.has(slot)){
        this.allocate(slot&64?29:50,slot,slot+64,{...slotProps,flags:slot&64?1:31,seq:slot&64?0xc527:0xc813,
          ...(slot&64?{}:{attr:0x3e00,width:12,height:-12})});break;
      }
    }
    scriptedExplosion(a) { // Shared $01:D65A-$D6D2.
      if(!--a.wait){a.state++;return;}
      const fx=this.effect(Math.floor(a.x)-12+(this.random[0]&a.fxWidth),Math.floor(a.y)-12-(this.random[1]&a.fxHeight),0xc527);
      if(fx){
        if(fx.slot===0x300)fx.x++;
        if(!(this.phase&1))fx.seq=0xc5ff;
        else {
          const ix=(this.random[0]&14)>>1,iy=((this.random[1]+this.phase)&14)>>1;
          fx.vx=s16(this.table('C839',iy))+this.table('C849',ix)/65536;fx.vy=s16(this.table('C839',ix))+this.table('C849',iy)/65536;
          fx.x=Math.floor(a.x)+Math.ceil(a.fxWidth/2);fx.y=Math.floor(a.y)-Math.floor(a.fxHeight/2)-(a.fxHeight&1?0:1);
        }
      }
    }
    machinePatch(address,pointer,columns=1,count=8,direct=false) {
      this.machineCommands.push(direct?{address,direct:pointer}:{address,pointer,columns,count});
      if(address<0x4800){this.patchAt(address,pointer);const patch=this.patches.at(-1);patch.machineKey=`1-${pointer}-${columns}-${count}`;
        this.backgrounds.set(`${patch.worldX}-${patch.y}`,patch);}
    }
    machineGun(a) { // $01:B282-$B307, destructible arcing projectiles.
      if(!(this.phase&this.table('AC72',this.difficulty))) {
        const iy=this.random[0]&7,ix=(this.random[1]&7)+iy;
        for(let slot=0x300;slot<0x780;slot+=64)if(!this.actors.has(slot)){
          this.allocate(28,slot,slot+64,{x:Math.floor(a.x)+2,y:Math.floor(a.y)-64,flags:0x1f,attr:0x3000,width:8,height:-8,
            vy:s16(this.table('AC78',iy)),vx:s16(this.table('AC98',ix&7))+this.table('AC88',ix)/65536});break;
        }
      }
      this.machinePatch(0x4d8c,this.phase&4?0xb580:0xb5a0,1,8,true);
    }
    machineTracks(a) {
      this.machinePatch(0x4e88,this.phase&2?0xace8:0xace0,4,32);
      this.machinePatch(0x4e08,this.phase&2?0xbf40:0xb600,1,8,true);
      if(a.fireEnabled)this.machineGun(a);
    }
    machineParticle(a) { // $01:B362-$B3C2.
      if(Math.floor(a.y)>=200||a.hit){
        if(Math.floor(a.y)>=200)a.vy=-2;
        Object.assign(a,{type:29,flags:3,meta:0xaea0,attr:0x3200,face:0,seq:0xc5ab,timer:0});return;
      }
      const vy=Math.floor(a.vy);
      a.meta=vy<0?(vy< -2?0xaf96:0xafb9):vy<1?0xafb4:vy<3?0xafaf:0xafaa;
      if(vy<3)a.vy+=.25;
    }
    machine(a) { // $01:AFBD-$B361, Stage 1 mid-stage machine.
      if(a.state>0&&a.state<8&&a.hp<0){
        Object.assign(a,{vx:0,flags:0,hp:0,wait:128,state:8});
        for(const [address,id]of [[0x4d8c,0xb540],[0x4e0c,0xb520],[0x4d90,0xb560]])this.machinePatch(address,id,1,8,true);
        return;
      }
      if(a.state){this.machineH=348-Math.floor(a.x);this.machineV=168-Math.floor(a.y);}
      if(!a.state){
        if(this.stageMode!==4||!this.backgroundReady)return;
        this.machineActive=true;
        Object.assign(a,{width:80,height:-64,hp:256,x:156,y:168,scriptPointer:0xacf0,wait:0,state:1});return;
      }
      if(a.state===1){
        const fx=this.effect(120+(this.random[0]&127),208-(this.random[1]&15)-1,0xc6ad);if(fx)fx.vy=-4;
        if(a.wait>=16)a.wait=0;
        if(a.wait<3){
          this.machinePatch(0x4010+a.wait*256+(this.camera&256?1024:0),a.scriptPointer+a.wait*16,4,64);
          if(a.wait===2){a.scriptPointer+=48;if(a.scriptPointer>=0xaf30){a.state=2;a.wait=96;}}
        }
        a.wait++;return;
      }
      if(a.state===2){if(!--a.wait){a.state=3;a.flags=1;a.vy=.25;a.vx=-.5;a.face=1;}return;}
      if(a.state===3){
        if(Math.floor(a.y)>=200){a.flags=0x401d;a.vy=0;a.wait=1;a.state=4;}
        this.machinePatch(0x4e08,this.phase&2?0xaca8:0xacb8,4,64);return;
      }
      if(a.state===4){
        if(a.wait){a.wait--;this.machinePatch(0x4e88,0xacd8,4,32);}
        else {a.state=5;this.machinePatch(0x4d88,0xacc8,4,64);}return;
      }
      if(a.state===5){
        if(Math.floor(a.x)<40){a.state=6;a.vx=a.vx-Math.floor(a.vx);a.face=0;a.fireEnabled=1;return;}
        this.machineTracks(a);return;
      }
      if(a.state===6){
        if(a.face?Math.floor(a.x)<a.turnX:Math.floor(a.x)>=144){a.scriptPointer=256;a.vx=0;a.state=7;return;}
        this.machineTracks(a);return;
      }
      if(a.state===7){
        if(this.difficulty<2)a.fireEnabled=0;
        if(!a.scriptPointer){a.face^=1;if(a.face)a.turnX=96;a.vx=a.face?-.5:.5;a.state=6;this.machinePatch(0x4d8c,0xb5a0,1,8,true);return;}
        a.scriptPointer--;this.machineGun(a);return;
      }
      if(a.state===8){
        if(!--a.wait){a.state=9;a.wait=48;a.fxWidth=63;a.fxHeight=31;return;}
        const fx=this.effect(Math.floor(a.x)+(this.random[0]&63),176-(this.random[1]&15)-1,0xc527);if(fx)fx.vy=-4;return;
      }
      if(a.state===9){
        if(!--a.wait){a.state=10;return;}
        const fx=this.effect(Math.floor(a.x)-12+(this.random[0]&a.fxWidth),Math.floor(a.y)-12-(this.random[1]&a.fxHeight),0xc527);
        if(fx){
          if(fx.slot===0x300)fx.x++;
          if(!(this.phase&1))fx.seq=0xc5ff;
          else {
            const ix=(this.random[0]&14)>>1,iy=((this.random[1]+this.phase)&14)>>1;
            fx.vx=s16(this.table('C839',iy))+this.table('C849',ix)/65536;
            fx.vy=s16(this.table('C839',ix))+this.table('C849',iy)/65536;
            fx.x=Math.floor(a.x)+Math.ceil(a.fxWidth/2);fx.y=Math.floor(a.y)-Math.floor(a.fxHeight/2)-(a.fxHeight&1?0:1);
          }
        }return;
      }
      if(a.state===10){this.machineH=0;a.remove=true;this.stageMode=1;this.physics.cameraLocked=false;this.machineFinished=true;}
    }
    vehicleGraphics(a,full=false) {
      const damaged=a.animPointer===0xaf5a,index=(this.phase&4)?0:1;
      const pointer=full?0xaf66:a.animPointer+(index?6:0);
      a.pendingVehicleImage=full?'damaged-1':`${damaged?'damaged':'healthy'}-${index}`;
      this.vehicleCommands.push({address:full?0x4e8c:0x4f0c,pointer,columns:3,count:full?48:24});
      if(full)a.imageDirty=false;
    }
    vehicleActor(a,player) { // $01:B53B-$B740, native tank and armor states.
      const p=this.physics;
      if((a.state===3||a.hp>0&&a.hp<9)&&!(this.phase&7)) {
        const effect=this.effect(Math.floor(a.x)+(this.random[0]&63),Math.floor(a.y)-(this.random[1]&31)-1,0xc527);
        if(effect){effect.vy=-2;if(a.state===3&&effect.slot===0x300)effect.x++;}
      }
      if(!a.state){Object.assign(a,{flags:0x41,width:88,height:-38,hp:16,state:1,driveMode:0,animPointer:0xaf4e,
        imageDirty:false,vehicleImage:'healthy-0',vehicleVisible:false,vehicleWindow:0});return;}
      if(a.state===4){a.vehicleVisible=false;if(this.backgroundMode===2)a.remove=true;return;}
      if(a.state===3) {
        if(!--a.wait||a.x>=-256&&a.x< -128){a.state=4;a.flags=0;a.vehicleVisible=false;a.vehicleWindow=0;return;}
        if(a.imageDirty){if(!(this.phase&3))this.vehicleGraphics(a,true);return;}
        if(!(this.phase&1))this.effect(Math.floor(a.x)+(this.random[0]&63),Math.floor(a.y)-(this.random[1]&31)-1,0xc5ed,0x280);
        this.solidPlayer(a);
        for(const other of this.actors.values())if(other!==a&&(other.flags&0x800)&&this.vehicleCollision(a,other,0)&&other.flags&0x1000)other.vehicleHit=true;
        a.vehicleVisible=!(a.wait<96&&!(this.phase&1));a.vehicleWindow=a.vehicleVisible?360-Math.floor(a.x):0;return;
      }
      if(a.state===1&&!p.justEjected) {
        const bits=this.solidPlayer(a);
        if((bits&0x80)&&!(player.flags&0x8000)&&a.x+32>=0&&player.x>Math.floor(a.x)+40&&player.x<=Math.floor(a.x)+48) {
          p.mountVehicle(a,player.pose??58);player.x=Math.floor(p.x)-this.camera;player.y=Math.floor(p.y);player.flags|=2;
        }
        if(a.x>=-256&&a.x< -128){a.state=4;a.flags=0;}
      }
      if(a.state===2) {
        const oldX=p.justMounted?p.x:p.contact?.worldX??p.x;
        a.x=Math.floor(oldX)-this.camera-40+(a.x-Math.floor(a.x));a.vx=p.previousIntegerDelta||0;
      }
      const wasRidden=p.vehicle===a||p.justEjected;
      const drive=wasRidden?p.previousVehicleDriveMode:a.driveMode||0;
      for(const slot of [0x280,0x2c0,...updateSlots.slice(0,23)]) {
        const other=this.actors.get(slot);
        if(!other||other===a||!(other.flags&0x800)||!this.vehicleCollision(a,other,drive)||!(other.flags&0x1000))continue;
        other.vehicleHit=true;
        a.hp=other.type===45?0:a.hp-1;
        if(!a.hp){a.state=3;a.wait=128;}
        if(a.hp===8||!a.hp){a.imageDirty=true;a.animPointer=0xaf5a;break;}
      }
      a.vehicleVisible=true;a.vehicleWindow=360-Math.floor(a.x);
      if(a.imageDirty){if(!(this.phase&3))this.vehicleGraphics(a,true);}
      else if(wasRidden&&p.previousIntegerDelta&&!(this.phase&3))this.vehicleGraphics(a);
      if(!a.hp&&p.vehicle===a&&p.vehicleMode===10){p.ejectVehicle(a);player.x=Math.floor(p.x)-this.camera;player.y=Math.floor(p.y);player.vy=p.vy;player.ground=false;}
      if(p.vehicle===a&&p.vehicleMode===10){a.flags=0x40;a.driveMode=p.vehicleDriveMode;}
    }
    step({camera=0,player={x:56,y:200,flags:1},random=null,phase=null}={}) {
      const delta=camera-this.camera;this.camera=camera;this.phase=phase??this.phase+1;
      this.player=player;
      this.random=random||[this.rngX,this.rngY];
      this.backgroundWrites=[];this.backgroundReload=false;
      // $00:C8E8/$C8A8: background page initialization and 64 streamed columns.
      if(this.backgroundMode===1){this.backgroundMode=2;this.backgroundColumn=504;}
      else if(this.backgroundMode===2&&!this.backgroundReady){
        const column=((this.backgroundColumn>>3)^32)&63;
        this.backgroundWrites.push({column,sourceX:this.backgroundPage*2+column*8});
        this.backgroundColumn-=8;
        if(this.backgroundColumn===248)this.backgroundSource+=128;
        if(this.backgroundColumn===-8)this.backgroundReady=true;
      }
      // The native call queues tile writes for the following NMI.
      for(const p of this.patches)this.backgrounds.set(`${p.worldX}-${p.y}`,p);
      this.pickups=[];this.sounds=[];this.damagePlayer=false;this.patches=[];this.vehicleCommands=[];
      this.machineCommands=[];
      for(const a of this.actors.values())if(a.pendingVehicleImage){a.vehicleImage=a.pendingVehicleImage;delete a.pendingVehicleImage;}
      while(this.eventIndex<this.terrain.events.length&&this.terrain.events[this.eventIndex].trigger<=camera) {
        const event=this.terrain.events[this.eventIndex];
        if(![2,3,4,5,8,9,11,13,15,17,18,23,30,43,44,47,49,51,52,53,54].includes(event.type)){this.pendingTypes.add(event.type);this.eventIndex++;continue;}
        const a=this.allocate(event.type,event.slotStart,event.slotEnd,{x:event.spawnX+camera-event.trigger,y:event.spawnY,param:event.parameter,spawnWorldX:event.trigger+event.spawnX});
        if(!a)break;
        this.eventIndex++;
      }
      // $00:E8EF updates ordinary actors before $00:E8E4's two solid slots.
      for(const slot of updateSlots) {
        const a=this.actors.get(slot);if(!a)continue;
        if(a.flags&0x8000){this.actors.delete(slot);continue;}
        if(a.flags&1){a.x+=a.vx-delta;a.y+=a.vy;}
        if(a.flags&2&&(a.x< -32||a.x>=288||a.y< -32||a.y>=288)){this.actors.delete(slot);continue;}
        // $00:BE8E selects one player per frame; single-player contact is even phase.
        a.contact=!(this.phase&1)&&!!(a.flags&8)&&!!player.flags&&!(player.flags&0x8000)&&this.overlap(a,player);
        if(a.contact&&a.type!==15&&!(player.flags&2))this.damagePlayer=true;
        this.animate(a);
        if(a.type===15)this.carrier(a,player);
        else if(a.type===17)this.car(a);
        else if(a.type===11)this.generator(a);
        else if(a.type===10)this.soldier(a);
        else if(a.type===18)this.grenadier(a,player);
        else if(a.type===19)this.grenade(a);
        else if(a.type===23)this.sniper(a,player);
        else if(a.type===30)this.dog(a,player);
        else if(a.type===13)this.turret(a);
        else if(a.type===53)this.ambush(a);
        else if(a.type===4)this.barricade(a);
        else if(a.type===21)this.barricadeGun(a);
        else if(a.type===22)this.barricadeShot(a);
        else if(a.type===9)this.vehicleActor(a,player);
        else if(a.type===2)this.machine(a);
        else if(a.type===3){
          if(!a.state){this.backgroundMode=1;this.backgroundPage=this.backgroundSource=a.param&0xfff0;this.backgroundReady=false;this.backgroundReload=true;this.machineActive=false;a.state=1;}
          else if(this.backgroundReady){this.backgroundMode=a.param&15;a.remove=true;}
        }
        else if(a.type===28)this.machineParticle(a);
        else if(a.type===44)this.fireJet(a);
        else if(a.type===45)this.fireParticle(a);
        else if(a.type===52)this.roof(a);
        else if(a.type===43)this.bouncingFlame(a);
        else if(a.type===47)this.flameBurst(a);
        else if(a.type===46||a.type===48)this.ember(a);
        else if(a.type===49)this.emerging(a);
        else if(a.type===50)this.burningDebris(a);
        else if(a.type===51)this.debrisRain(a);
        else if(a.type===54){for(let at=0x280;at<0xac0;at+=64){const target=this.actors.get(at);if(target?.type===a.param){this.actors.delete(at);break;}}a.remove=true;}
        else if(a.type===5){this.physics.autoScroll=true;a.remove=true;}
        else if(a.type===8){
          const snapped=(this.camera+128)&~255,shift=snapped-this.camera;
          this.physics.autoScroll=false;this.physics.cameraLocked=true;this.physics.camera=snapped;this.physics.x+=shift;
          if(this.physics.contact)this.physics.contact.worldX+=shift;
          this.camera=snapped;player.worldX=this.physics.x;player.x=Math.floor(this.physics.x)-snapped;
          this.stageMode=4;a.remove=true;
        }
        else if(a.type===24) { // $01:CFDA, palette cycle and deferred contact removal.
          if(!a.state){a.flags=0x180f;a.width=8;a.height=-8;a.seq=0;a.meta=0xaf55;a.state=1;}
          else if(a.contact||a.vehicleHit){a.flags=0x8000;a.remove=true;}
          a.attr=this.table('C7A3',(this.phase&6)>>1);
        }
        else if(a.type===27) { if(!--a.wait){a.y-=16;a.vx=0;a.vy=-1+(a.vy-Math.floor(a.vy));a.type=29;a.meta=0xaea0;a.flags=3;a.face=0;a.attr=0x3200;this.sequence(a,0xc4df);}else a.vy+=.25; }
        else if(a.type===29) { if(!a.seq)a.remove=true; else a.attr=this.data.sequences[a.seq].left; }
        else if(a.type===16)this.debris(a);
        // $00:EA24-$EA55: one-update native hit palette, then restoration.
        if(a.flashAttr){a.attr=a.flashAttr;a.flashAttr=0;}
        else if(a.hit&&!(a.flags&0x20)){a.flashAttr=a.attr;a.attr=(a.attr&0x3000)|0x200;}
        a.hit=false;
        if(a.remove)this.actors.delete(slot);
      }
      for(const a of this.actors.values())if(a.type===17&&a.state===1||a.type===4&&a.state>=1)this.solidPlayer(a);
      const old=this.random[0];this.rngX=(old<<1)&65535;this.rngY=((this.random[1]<<1)|(old>>>15))&65535;
      if(!(old&32768)){this.rngX^=0x2125;this.rngY^=0x1010;}
      return {actors:[...this.actors.values()],pickups:this.pickups,patches:this.patches,damagePlayer:this.damagePlayer,pendingTypes:[...this.pendingTypes]};
    }
    get targets() { const order=slot=>slot<0x300?slot+0x1000:slot;return [...this.actors.values()].filter(a=>(a.flags&0x10)&&a.hp>=0).sort((a,b)=>order(a.slot)-order(b.slot)); }
  }
  root.Stage1Encounters=Stage1Encounters;
  if(typeof module!=='undefined')module.exports=Stage1Encounters;
})(typeof globalThis!=='undefined'?globalThis:window);
