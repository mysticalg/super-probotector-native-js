// Native translations of terrain classification ($00:CB9D), foot dispatch
// ($01:83A3/$94C2), and the common standing/jumping movement path.
// ROM-derived geometry/decision tables are data; no ROM is executed here.
(function(root) {
  'use strict';
  class Stage1Physics {
    constructor(data) { this.data = data; this.reset(); }
    reset() { this.x = 56; this.y = 200; this.vy = 0; this.grounded = true; this.face = 1; this.camera = 0; this.renderCamera = 0; this.lastJump = false; this.pendingJump = false;
      this.lifeMode=0;this.lives=3;this.grace=0;this.deathPose=232;this.lifeTimer=0;this.deathInitial=false;this.deathVx=0;this.blocked=0;this.contact=null;this.pendingDamage=false;this.autoScroll=false;this.autoFraction=0;this.cameraLocked=false;this.bodyCrouched=false;this.bodyAirborne=false;
      this.phase=631;this.vehicleMode=0;this.vehicle=null;this.vehiclePose=0;this.recoil=0;this.integerDelta=0;this.previousIntegerDelta=0;this.vehicleDriveMode=0;this.previousVehicleDriveMode=0;this.lastFire=false;this.fireEdge=false;this.cannonShot=null;this.justEjected=false;
      this.justMounted=false;this.exitingVehicle=false;this.vehicleTop=false;this.vehicleStanding=false; }
    cacheContact(x,y,top=35,bottom=0) {
      this.contact={worldX:x,y,screenX:Math.floor(x)-this.camera,
        bounds:{left:Math.floor(x)-this.camera,right:Math.floor(x)-this.camera+6,bottom:Math.floor(y)-bottom,top:Math.floor(y)-top}};
    }
    advanceCamera(oldX,follow=true) {
      if(this.autoScroll){this.autoFraction+=0x6800;this.camera+=1+(this.autoFraction>>>16);this.autoFraction&=65535;this.x=Math.max(this.camera+10,this.x);}
      else if(!this.cameraLocked&&follow)this.camera=Math.max(this.camera,Math.floor(oldX)-127);
      if(this.cameraLocked)this.x=Math.min(this.camera+240,this.x);
    }
    kill() { // $01:989F, caller supplies an actual hazard/contact result.
      if(this.lifeMode>=7)return;
      this.lifeMode=7;this.lifeTimer=40;this.deathPose=232;this.grace=0;
      this.deathVx=this.face<0?1+0x6800/65536:-2+0x97ff/65536;
      this.vy=-5+0xdfff/65536;this.grounded=false;this.deathInitial=true;this.pendingJump=false;
      this.bodyCrouched=false;this.bodyAirborne=false;
      this.exitingVehicle=false;this.vehicleTop=false;this.vehicleStanding=false;
    }
    mountVehicle(vehicle,pose=58) { // $01:B845, landing on the narrow hatch.
      const fraction=this.x-Math.floor(this.x);
      this.x=this.camera+Math.floor(vehicle.x)+40+fraction;
      this.vehicle=vehicle;this.vehicleMode=9;this.vehiclePose=pose;this.vy=0;this.lifeMode=0;this.grace=0;
      this.justMounted=true;this.exitingVehicle=false;this.vehicleTop=false;
      this.grounded=false;this.pendingDamage=false;this.recoil=0;this.integerDelta=0;vehicle.state=2;
    }
    ejectVehicle(vehicle=this.vehicle) { // $01:A698, jump out or armor exhausted.
      const oldX=this.contact?.worldX??this.x,oldY=this.contact?.y??this.y;
      this.x=oldX+1;this.y=oldY-2;this.vy=-6+0x3fff/65536;this.y+=this.vy;
      this.vehicleMode=0;this.vehicle=null;this.grounded=false;this.recoil=0;this.grace=96;
      this.justEjected=true;this.pendingJump=false;this.integerDelta=0;this.vehicleDriveMode=0;this.bodyAirborne=true;
      this.exitingVehicle=true;
      if(vehicle){vehicle.x=Math.floor(oldX)-this.camera-40+(vehicle.x-Math.floor(vehicle.x));if(vehicle.hp>0)vehicle.state=1;vehicle.flags=0x41;vehicle.vx=0;vehicle.driveMode=0;}
    }
    vehicleStep({horizontal=0,jump=false,cannonReady=true}={}) {
      const oldX=this.x,oldY=this.y,oldMode=this.vehicleMode,vehicle=this.vehicle;
      const jumpEdge=jump&&!this.lastJump;this.lastJump=jump;this.pendingJump=false;
      this.renderCamera=this.camera;this.previousIntegerDelta=this.integerDelta;this.previousVehicleDriveMode=this.vehicleDriveMode;
      this.advanceCamera(oldX);
      let vx=0;
      if(oldMode===9) { // $01:A371, sink into the hatch before accepting controls.
        if(Math.floor(this.y)>=200){this.y=200+(this.y-Math.floor(this.y));this.vy=0;this.face=1;this.vehicleMode=10;this.vehiclePose=231;}
        else {
          this.vy+=.25;
          if(!(this.phase&3)){this.vehiclePose++;if(this.vehiclePose>=62)this.vehiclePose=58;}
          this.y+=this.vy;
        }
      }
      if(this.vehicleMode===10) { // $01:A3A6 / $01:A67A, cannon recoil and driving.
        if(this.fireEdge&&cannonReady) {
          this.cannonShot={x:Math.floor(oldX)-this.camera+32,y:160};
          this.recoil=-7+0xdfff/65536;
        }
        if(Math.floor(this.recoil))this.recoil+=.28125;else this.recoil=0;
        if(jumpEdge||!vehicle?.hp) {
          this.cacheContact(oldX,oldY,38);this.ejectVehicle(vehicle);
          return {...this.lifeView(oldX),pose:this.vehiclePose,vehicleMode:0};
        }
        const blocked=this.blocked;this.blocked=0;
        vx=(horizontal>0?(blocked&0x200?0:1+0x6800/65536):horizontal<0?-2+0x97ff/65536:0)+this.recoil;
        const next=this.x+vx,fraction=next-Math.floor(next);
        this.x=this.camera+Math.max(10,Math.min(240,Math.floor(next)-this.camera))+fraction;
      }
      this.integerDelta=Math.floor(this.x)-Math.floor(oldX);
      this.vehicleDriveMode=this.integerDelta<0?1:this.integerDelta>0?2:0;
      this.cacheContact(oldX,oldY,oldMode===9?40:38,oldMode===9?13:0);
      if(oldMode===10)this.contact.bounds.right=this.contact.bounds.left+40;
      this.grounded=this.vehicleMode===10;
      return {...this.lifeView(oldX),pose:this.vehiclePose,vehicleMode:this.vehicleMode};
    }
    lifeView(oldX) {
      return {worldX:this.x,x:Math.floor(this.x)-this.camera,y:Math.floor(this.y),vx:this.x-oldX,vy:this.vy,
        ground:this.grounded,face:this.face,camera:this.camera,renderCamera:this.renderCamera,
        lifeMode:this.lifeMode,lives:this.lives,invuln:this.grace,hidden:this.lifeMode===14||this.lifeMode===15,
        pose:this.lifeMode===7||this.lifeMode===8?this.deathPose:this.lifeMode===4?211:null,fallen:false};
    }
    lifeStep({horizontal=0}={}) { // $01:9914-$99ED, normal Stage 1 respawn scan.
      const oldX=this.x,oldY=this.y,oldMode=this.lifeMode;this.renderCamera=this.camera;
      if(this.lifeMode===7) {
        if(!this.deathInitial) {
          this.lifeTimer--;
          if(this.lifeTimer && !(this.lifeTimer&7)){this.deathPose++;if(this.deathPose===237)this.deathPose=233;}
          if(this.y>=288||this.vy>=0&&this.support(true)) {
            this.lifeMode=8;this.lifeTimer=32;this.deathVx=0;this.deathPose=237;this.vy=0;
            return this.lifeView(oldX);
          }
          if(Math.floor(this.vy)<6)this.vy+=.25;
        }
        this.deathInitial=false;
        const next=this.x+this.deathVx,fraction=next-Math.floor(next);
        this.x=this.camera+Math.max(10,Math.min(240,Math.floor(next)-this.camera))+fraction;
        this.y+=this.vy;
      } else if(this.lifeMode===8) {
        if(--this.lifeTimer<0){this.x=this.camera+10+(this.x-Math.floor(this.x));this.y=0;this.lifeMode=14;this.lives=Math.max(0,this.lives-1);}
      } else if(this.lifeMode===14) {
        if(this.lives)this.lifeMode=15;
      } else if(this.lifeMode===15) {
        const fraction=this.x-Math.floor(this.x);
        let spawn=null;
        // $01:9AA6: scan down twenty tile rows, then right up to 32 columns.
        for(let col=0;col<32&&!spawn;col++)for(let row=0;row<20;row++) {
          const x=((this.camera+56)&~7)+col*8,y=48+row*8;
          if(this.terrain(x,y)){spawn={x,y};break;}
        }
        this.x=spawn?spawn.x+fraction:this.camera+128+fraction;
        this.x+=horizontal>0?1+0x6800/65536:horizontal<0?-2+0x97ff/65536:0;
        this.blocked=0;
        this.y=spawn?Math.max(32,spawn.y-56):128;this.vy=-2;this.face=1;
        this.lifeMode=4;this.grace=95;this.y+=this.vy;
      } else if(this.lifeMode===4) {
        this.grace=Math.max(0,this.grace-1);
        if(horizontal)this.face=horizontal;
        this.x+=horizontal>0?1+0x6800/65536:horizontal<0?-2+0x97ff/65536:0;
        if(this.vy>=0&&this.support(true)){this.lifeMode=0;this.grounded=true;this.vy=0;}
        else {if(Math.floor(this.vy)<6)this.vy+=.25;this.y+=this.vy;}
      }
      this.advanceCamera(oldX,oldMode===4);
      const view=this.lifeView(oldX);
      this.cacheContact(oldX,oldY);
      if(oldMode===4)view.pose=211;
      return view;
    }
    terrain(x, y) {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || x >= this.data.width || y < 0 || y >= 224) return 0;
      return this.data.terrain[(y >> 3) * (this.data.width >> 3) + (x >> 3)];
    }
    adjust(routine, probe = 6) {
      const x = Math.floor(this.x), y = Math.floor(this.y), base = y & ~7;
      const half = (x & 15) >> 1, near = ((x + probe) & 15) >> 1;
      const reset = () => { this.vy = 0; };
      switch (routine) {
        case '9204': this.y = base; reset(); break;
        case '9279': this.y = base + 7 - half - 1; reset(); break;
        case '92a9': this.y = base + 7 - half; break;
        case '92d4': this.y = base + 14 - half - 1; reset(); break;
        case '9306': this.y = base - half; break;
        case '932b': this.y = ((y + 8) & ~7) + 7 - half - 1; reset(); break;
        case '935f': this.y = ((y + 8) & ~7) + 7 - half; break;
        case '938e': this.y = base + near - 1; reset(); break;
        case '93bb': this.y = base + near; break;
        case '93e3': this.y = base + 14 - (7 - near) - 1; reset(); break;
        case '941b': this.y = base - (7 - near); break;
        case '9446': this.y = ((y + 8) & ~7) + near - 1; reset(); break;
        case '947a': this.y = ((y + 8) & ~7) + near; break;
      }
    }
    support(falling) {
      const flags = this.data.dispatch.flags;
      const left = flags.indexOf(this.terrain(this.x, this.y));
      const right = flags.indexOf(this.terrain(this.x + 6, this.y));
      if (left < 0 || right < 0) throw Error('Untranslated terrain class');
      const result = this.data.dispatch[falling ? 'fall' : 'ground'][left * flags.length + right];
      const correction = this.data.corrections[result];
      if (!correction.flag) return false;
      this.adjust(correction.routine);
      if (falling && correction.flag & 0x8000) this.adjust('9204');
      return true;
    }
    step({ horizontal = 0, jump = false, down = false, fire=false, cannonReady=true, phase=null } = {}) {
      this.phase=phase??this.phase+1;this.cannonShot=null;this.justEjected=false;this.justMounted=false;
      const priorFireEdge=this.fireEdge;this.fireEdge=fire&&!this.lastFire;this.lastFire=fire;
      if(this.vehicleMode){const nextEdge=this.fireEdge;this.fireEdge=priorFireEdge;const view=this.vehicleStep({horizontal,jump,cannonReady});this.fireEdge=nextEdge;return view;}
      if(this.pendingDamage){this.pendingDamage=false;this.kill();}
      if(this.lifeMode){this.lastJump=jump;this.pendingJump=false;return this.lifeStep({horizontal});}
      this.grace=Math.max(0,this.grace-1);
      const oldX = this.x,oldY=this.y,oldVy=this.vy,blocked=this.blocked,wasAirborne=!this.grounded,wasCrouched=this.bodyCrouched;this.blocked=0;this.previousIntegerDelta=this.integerDelta;
      if(this.exitingVehicle&&wasAirborne) {
        if(this.vehiclePose<58)this.vehiclePose=58;
        else if(!(this.phase&(oldVy<0?1:3))){this.vehiclePose++;if(this.vehiclePose>=62)this.vehiclePose=58;}
      }
      const jumpEdge = this.pendingJump;
      this.pendingJump = jump && !this.lastJump; this.lastJump = jump;
      if (horizontal) this.face = horizontal;
      // $01:A78F/$A7B3: asymmetric signed fixed-point words from the ROM.
      this.x += horizontal > 0 ? (blocked&0x400?0:1 + 0x6800 / 65536) : horizontal < 0 ? (blocked&0x200?0:-2 + 0x97ff / 65536) : 0;
      this.x = Math.max(this.camera + 10, Math.min(this.data.width - 16, this.x));
      if (this.grounded) {
        this.grounded = this.support(false)||!!this.vehicleTop;
        if (this.grounded && jumpEdge) { this.grounded = false; this.vy = -6; }
        else if (!this.grounded) {this.vy = 0;if(this.vehicleStanding)this.lifeMode=4;}
      }
      this.vehicleTop=false;
      if (!this.grounded) {
        // $01:8254: add $4000 to the velocity fraction, cap at +6.
        this.vy = Math.min(6, this.vy + 0.25);
        this.y += this.vy;
        if (!this.lifeMode&&this.vy >= 0 && this.support(true)) { this.grounded = true; this.vy = 0; }
      }
      if(!this.grounded)this.vehicleStanding=false;
      this.renderCamera = this.camera;
      this.advanceCamera(oldX);
      const aerial=this.bodyAirborne||!this.grounded;
      this.cacheContact(oldX,oldY,aerial?40:wasCrouched?14:35,aerial?13:0);
      this.bodyAirborne=wasAirborne;
      this.bodyCrouched=down&&this.grounded&&!horizontal;
      this.integerDelta=Math.floor(this.x)-Math.floor(oldX);
      return { worldX: this.x, x: Math.floor(this.x) - this.camera, y: Math.floor(this.y),
        vx: this.x - oldX, vy: this.vy, ground: this.grounded, face: this.face,
        camera: this.camera, renderCamera: this.renderCamera, fallen: this.y >= 288, crouched: down && this.grounded,
        lifeMode:this.lifeMode,lives:this.lives,invuln:this.grace,pose:this.lifeMode===4?211:this.exitingVehicle?this.vehiclePose:null };
    }
  }
  root.Stage1Physics = Stage1Physics;
  if (typeof module !== 'undefined') module.exports = Stage1Physics;
})(typeof globalThis !== 'undefined' ? globalThis : window);
