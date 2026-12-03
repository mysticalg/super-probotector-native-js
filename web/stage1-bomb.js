// Bomb stock/expansion/damage: $01:F50E and $01:A91D-$A9D0.
(function(root){
  class Stage1Bomb {
    constructor(){this.reset();}
    reset(){this.stock=1;this.radius=0;this.acceleration=1;this.fraction=0;this.x=0;this.y=0;this.colors=[0,0,0];this.started=false;}
    use({x,y,canUse=true}={}){if(!canUse||!this.stock||this.radius)return false;this.stock--;this.radius=1;this.fraction=0;this.acceleration=1;this.x=x+2;this.y=y-20;this.started=true;return true;}
    step({phase=0,cameraDelta=0,actors=[]}={}){
      this.x-=cameraDelta;
      if(!this.radius)return;
      if(this.started){this.started=false;return;}
      this.radius+=this.acceleration;if(this.radius>=255)this.radius=0;
      this.fraction+=0x800;this.acceleration+=this.fraction>>>16;this.fraction&=65535;
      if(!this.radius){this.colors=[0,0,0];return;}
      const color=(this.radius&95)|32;
      for(let i=0;i<3;i++)if(color&(32<<i))this.colors[i]=color&31;
      if(phase&1)return;
      const r=this.radius;
      for(const a of actors){
        if(a.hp<0||!(a.flags&0x10)||a.flags&0x20)continue;
        if(this.x+r<a.x||this.x-r>=a.x+(a.width??16)||this.y-r>=a.y||this.y+r<a.y+(a.height??-32))continue;
        a.hp--;a.hit=true;
      }
    }
    span(y,lut){
      if(!this.radius)return null;
      const distance=Math.abs(y-this.y);if(y<this.y-this.radius||y>=this.y+this.radius)return null;
      const index=Math.floor((this.radius-distance)*256/this.radius),extent=Math.floor(this.radius*lut[index]/256);
      return [Math.max(0,Math.floor(this.x)-extent),Math.min(255,Math.floor(this.x)+extent)];
    }
  }
  root.Stage1Bomb=Stage1Bomb;if(typeof module!=='undefined')module.exports=Stage1Bomb;
})(globalThis);
