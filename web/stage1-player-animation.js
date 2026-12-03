// Original player animation families from $01:80F6-$837E/$8D83.
(function(root){
  class Stage1PlayerAnimation {
    constructor(){this.reset();}
    reset(){this.pose=0;this.air=false;this.base=0;this.recoil=0;}
    step({ground=true,horizontal=0,vertical=0,phase=632,vy=0,fired=false,override=null}={}){
      if(override!==null){this.air=!ground;return override;}
      if(!ground){
        if(!this.air)this.pose=104;
        else if(this.pose<58||this.pose>=62)this.pose=58;
        else if(!(phase&(vy<0?1:3)))this.pose=this.pose===61?58:this.pose+1;
        this.air=true;this.base=0;this.recoil=0;return this.pose;
      }
      if(this.air)this.pose=0;this.air=false;
      this.base=horizontal?(vertical<0?30:vertical>0?46:14):vertical<0?26:vertical>0?42:0;
      if(horizontal){if(!(phase&7))this.pose=(this.pose+2)%12;}else this.pose=0;
      // Overlay 1 is the original recoil frame, never a facing flag.
      if(fired)this.recoil=1;
      const id=this.base+this.pose+this.recoil;
      if(!(phase&1))this.recoil=0;
      return id;
    }
  }
  root.Stage1PlayerAnimation=Stage1PlayerAnimation;if(typeof module!=='undefined')module.exports=Stage1PlayerAnimation;
})(globalThis);
