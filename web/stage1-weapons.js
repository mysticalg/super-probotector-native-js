// Native weapon spawning/update translations. Geometry, velocity vectors and
// sprite words are extracted data; this module does not execute ROM code.
(function(root) {
  'use strict';
  const empty = () => ({ type: 0, state: 0, sprite: 0, timer: 0, damage: 0, x: 0, y: 0, vx: 0, vy: 0, mode: 0, aux: 0, hit: 0 });
  const s16 = n => n & 32768 ? n - 65536 : n;
  class Stage1Weapons {
    constructor(data) { this.data = data; this.reset(); }
    reset() { this.slots = Array.from({ length: 20 }, empty); this.cooldown = 0; this.phase = 632; this.held = false; this.draws = []; this.rngX = 57077; this.rngY = 34174; this.time = 2373; }
    vector(direction) { return this.data.velocity[(direction & 126) >> 1]; }
    table(name, index) { return this.data.tables[name][index]; }
    make(index, properties) { this.slots[index] = Object.assign(empty(), properties); return this.slots[index]; }
    shiftCamera(amount) { for(const p of this.slots)if(p.type || p.mode)p.x-=amount; }
    aim(player, horizontal, vertical) {
      const left = player.face < 0;
      if(player.ground===false){
        const direction=vertical<0?(horizontal?(left?112:16):0):vertical>0?(horizontal?(left?80:48):64):left?96:32;
        const offset=direction===0?[-4,-48]:direction===16?[4,-44]:direction===112?[-16,-48]:direction===64?[-7,-32]:direction===48?[8,-32]:direction===80?[-16,-32]:left?[-16,-40]:[8,-40];
        return {direction,x:player.x+offset[0],y:player.y+offset[1]};
      }
      let key = vertical < 0 ? horizontal ? left ? 'upLeft' : 'upRight' : 'up' : vertical > 0 ? horizontal ? left ? 'downLeft' : 'downRight' : 'down' : left ? 'left' : 'right';
      const muzzle = this.data.muzzles[key];
      let offset = muzzle?.offset || (left ? [-26, -35] : [16, -35]);
      if(key==='up'&&left)offset=[-7,-64];
      if (key === 'down' && left) offset = [-34, -14];
      return { direction: key === 'down' && left ? 96 : muzzle?.direction ?? (left ? 96 : 32), x: player.x + offset[0], y: player.y + offset[1] };
    }
    emit(id, aim, logical) {
      const { direction, x, y } = aim, [vx, vy] = this.vector(direction);
      const free = order => order.find(i => !this.slots[i].type);
      if (id === 0) {
        const i = free([0,1,2,3,4,5,6,7,8,9]);
        if (i !== undefined) this.make(i, { type: 1, x, y, vx, vy, timer: 1, damage: 2, sprite: logical & 1 ? 0x3f82 : 0x3fec, aux: 0x3e0c });
      } else if (id === 1) {
        const group = [0, 5].find(start => this.slots.slice(start, start + 5).every(p => !p.type));
        if (group === undefined) return;
        for (let n = 0; n < 5; n++) {
          const [sx, sy] = this.vector(direction - 8 + n * 4);
          this.make(group + n, { type: 2, x, y, vx: sx, vy: sy, timer: 1, damage: 2, sprite: 0x3f84, aux: 0x3f0e });
        }
      } else if (id === 2) {
        const i = free([0,3,6]);
        if (i !== undefined) this.make(i, { type: 3, x, y, vx, vy, state: direction >> 3, timer: 16, damage: 4, sprite: this.table('A02D', direction >> 4), aux: 32 });
      } else if (id === 3) {
        const i = free([4,2,6,0,8]);
        if (i === undefined) return;
        const angle = (direction + 4 - i) & 126, [sx, sy] = this.vector(angle);
        this.make(i, { type: 4, x, y, vx: sx, vy: sy, timer: angle, damage: 2, sprite: 0x305e });
      } else if (id === 4) this.flame(aim);
      else if (id === 5) {
        if (this.slots.slice(0, 9).some(p => p.type)) return;
        const sprite = this.table('A07D', direction >> 4), dx = s16(this.table('A05D', direction >> 4)), dy = s16(this.table('A06D', direction >> 4));
        const timers = [0,18,4,6,8,11,13,15,18];
        for (let n = 0; n < 9; n++) this.make(n, { type: n === 1 ? 12 : 11, x: x + Math.max(0,n-1) * dx, y: y + Math.max(0,n-1) * dy,
          vx: n === 1 ? 0 : vx, vy: n === 1 ? 0 : vy, timer: timers[n], damage: n === 0 ? 4 : 0,
          sprite: n === 0 ? sprite : 0, aux: n >= 2 ? sprite : 0, hit: -1 });
      }
    }
    flame(aim) {
      const p = this.slots;
      if (!p[0].mode) {
        if (p.slice(0,10).some(s => s.type)) return;
        p[0].mode = 1; p[0].vx = p[0].vy = 0;
        for (let i=0; i<8; i++) p[i].aux = aim.direction * 4;
        for (let i=1; i<10; i++) p[i].x = 32768;
        p[0].x = aim.x + s16(this.table('A03D', aim.direction >> 4));
        p[0].y = aim.y + s16(this.table('A04D', aim.direction >> 4));
        return;
      }
      for (let i=7; i>=2; i--) p[i].aux = p[i-1].aux;
      const approach = (a,b) => Math.abs(a-b) < 5 ? b : a + (a < b ? 5 : -5);
      p[0].x = approach(p[0].x, aim.x); p[0].y = approach(p[0].y, aim.y);
      const desired = aim.direction * 4, delta = desired - p[0].aux;
      if (!delta || delta < 0 && delta >= -16 || delta > 0 && delta < 16) p[0].aux = desired;
      else p[0].aux = (p[0].aux + (delta < -256 || delta > 0 && delta < 256 ? 16 : -16)) & 511;
      for (let i=7; i>=2; i--) {
        const angle = p[i].aux >> 1;
        p[i].x = p[i-1].x + this.data.flameX[angle];
        p[i].y = p[i-1].y + this.data.flameY[angle];
        if (i===6) { p[8].x=p[i].x; p[8].y=p[i].y-12; }
        if (i===7) { p[9].x=p[i].x; p[9].y=p[i].y-16; }
      }
      p[1].aux = p[0].aux; p[1].x=p[0].x; p[1].y=p[0].y;
      for (let i=0; i<10; i++) {
        p[i].type = i ? 6 : 5; p[i].state=1;
        if (i) { p[i].timer=0x3f62 + Math.floor(i/2)*2; p[i].damage=i<=7?1:0; }
      }
    }
    advanceRandom() { // $00:8173-$819A; one NMI step.
      const old=this.rngX;
      this.rngX=(old<<1)&65535;
      this.rngY=((this.rngY<<1)|(old>>>15))&65535;
      if(!(old&32768)){this.rngX^=0x2125;this.rngY^=0x1010;}
    }
    step({ id=0, fire=false, canFire=true, cannonShot=null, player={x:56,y:200,face:1}, horizontal=0, vertical=0, targets=[] }={}) {
      this.phase++; this.time++; const logical=this.phase-1;
      this.draws=[];this.justFired=false;
      if (this.cooldown>0) this.cooldown--;
      const aim=this.aim(player,horizontal,vertical);
      if(cannonShot&&this.slots.slice(0,10).every(p=>!p.type))this.make(0,{type:7,x:cannonShot.x,y:cannonShot.y,sprite:0x3348,damage:16,hit:-1,aux:64});
      if (this.held && canFire && !this.cooldown) { const before=this.slots.map(p=>p.type);this.emit(id,aim,logical);this.justFired=this.slots.some((p,i)=>p.type&&!before[i]); this.cooldown=this.data.cadence[id]; }
      this.held=fire&&canFire;
      for (let i=0; i<this.slots.length; i++) {
        const p=this.slots[i]; if(!p.type)continue;
        if (p.type===1 || p.type===2) {
          if (p.type===2 && p.timer===0) { p.sprite=0x3e1c; p.type=1; p.timer=8; }
          else if (p.timer>=0) { if(!p.timer)p.sprite=p.aux; p.timer--; }
          if(p.hit) { p.vx=-p.vx-1/65536; p.vy=-p.vy-1/65536; p.damage=0; p.type=21; p.timer=7; }
        } else if (p.type===3) {
          if(p.timer) {
            p.timer--;
            if(p.hit || !p.timer) { p.timer=0; p.vx=p.vy=0; p.damage=0; }
          } else {
            p.aux--; if(!p.aux) { this.slots[i]=empty(); continue; }
            p.sprite=this.table('A0A7',(p.aux&14)>>1);
            const child=[i+1,i+2].find(j=>!this.slots[j]?.type);
            if(child!==undefined) {
              this.make(child,{type:13,x:Math.floor(p.x)+(this.rngX&31)-15,y:Math.floor(p.y)+(this.rngY&31)-15,timer:10,damage:4});
              const sum=this.time+this.rngX+1;
              this.rngX=sum&65535; this.rngY=(this.rngX+this.rngY+(sum>65535?1:0))&65535;
            }
          }
        } else if (p.type===4) {
          if(p.hit) { p.vx=-p.vx-1/65536;p.vy=-p.vy-1/65536;p.damage=0;p.type=21;p.timer=7; }
          else if(((i&1)===(logical&1))) {
            const target=targets.find(t=>t.hp>=0);
            if(target) {
              const goal=(Math.round(Math.atan2(target.x-p.x,-(target.y-p.y))*64/(2*Math.PI))*2)&126;
              let delta=(p.timer-goal+128)&127; if(delta>=64)delta-=128;
              p.timer=(p.timer+(delta<0?6:-6))&126;
            }
            [p.vx,p.vy]=this.vector(p.timer);
            p.sprite=this.table('A08D',((p.timer+8)&126)>>4);
          }
        } else if (p.type===5) {
          if(--p.state<0){p.x=32768;p.sprite=0x3f62;p.mode=0;}
        } else if (p.type===6) {
          if(--p.state<0){p.damage=0;p.timer=7;p.type=21;p.vy=-4;}
          else p.sprite=p.timer | (logical&2?0x4000:0);
        } else if(p.type===7) { // $00:DF5F and $00:DF00, native tank cannon.
          if(p.hit<0) {
            p.vx+=.125;
            if(logical&1) {
              const child=Array.from({length:10},(_,j)=>i+j+1).find(j=>!this.slots[j]?.type);
              if(child!==undefined)this.make(child,{type:18,x:Math.floor(p.x),y:Math.floor(p.y),vx:5,timer:16});
            }
          } else {
            if(--p.aux<0){this.slots[i]=empty();continue;}
            p.vx=0;p.sprite=0;
            const child=Array.from({length:8},(_,j)=>i+j+1).find(j=>!this.slots[j]?.type);
            if(child!==undefined)this.make(child,{type:13,x:Math.floor(p.x)+(this.rngX&31)-15,y:Math.floor(p.y)+(this.rngY&31)-15,timer:12,damage:8});
          }
        } else if(p.type===18) { // Cannon's short-lived original trails.
          p.vx-=.9375;
          if(!--p.timer){this.slots[i]=empty();continue;}
          p.sprite=this.table('A0B7',(p.timer&0xfffe)>>1);
        } else if (p.type===11) {
          if(p.timer) { if(!--p.timer) {p.damage=3;p.sprite=p.aux;} }
          else if(p.hit>=0){p.type=8;p.damage=0;p.vx=p.vy=0;p.timer=1;}
          else p.sprite=logical&2?p.sprite&0xf1ff:p.sprite|0x0200;
        } else if(p.type===12) {
          if(!--p.timer){this.slots[i]=empty();continue;}
          p.sprite=this.table('A09F',(logical&6)>>1);
        } else if(p.type===13) {
          if(p.hit)p.damage=0;
          if(--p.timer<0){this.slots[i]=empty();continue;}
          p.sprite=this.table('A0A7',(p.timer&0xfffe)>>1);
        } else if(p.type===8 || p.type===21) {
          if(!--p.timer){this.slots[i]=empty();continue;}
          p.sprite=this.table(p.type===21?'A0C7':'A09F',((p.type===21?p.timer:logical)&6)>>1);
        }
        if(p.sprite)this.draws.push({entry:p.sprite,x:p.x+(p.sprite&256?0:4),y:p.y+(p.sprite&256?0:4),slot:i});
        p.x+=p.vx;p.y+=p.vy;
        if(p.sprite && (p.x<0 || p.x>=248 || p.y< -64 || p.y>=240)){this.slots[i]=empty();continue;}
        if(p.sprite&&p.damage && (logical&1)===1) {
          for(const target of targets) {
            if(target.hp<0 || target.invulnerable)continue;
            const right=target.x+(target.width??16), top=target.y+(target.height??-32);
            if(p.x+10<target.x || p.y>=target.y || p.y+10<top || p.x>=right)continue;
            target.hp-=p.damage;
            p.hit=target.hp<0?target.hp:1;
            target.hit=true;
            break;
          }
        }
      }
      this.randomForActors=[this.rngX,this.rngY];
      this.advanceRandom();
      return this.draws;
    }
  }
  root.Stage1Weapons=Stage1Weapons;
  if(typeof module!=='undefined')module.exports=Stage1Weapons;
})(typeof globalThis!=='undefined'?globalThis:window);
