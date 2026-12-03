// Original PCM effects are enabled by default; browser audio unlock follows a gesture.
(function(root){
  class NativeSfx {
    constructor(version){this.enabled=true;this.context=null;this.buffers=new Map();this.version=version;this.played=0;this.pending=[];this.active=new Set();this.ready=this.load();}
    async load(){try{const m=await fetch(`assets/audio/sfx/manifest.json?v=${this.version}`).then(r=>r.json());this.manifest=m;const files=await Promise.all(Object.entries(m.sounds).map(async([id,s])=>[+id,await fetch(`assets/audio/sfx/${s.file}?v=${this.version}`).then(r=>r.arrayBuffer())]));this.files=new Map(files);if(this.context)await this.decode();}catch(e){this.error=e.message;}}
    async decode(){if(!this.files||this.decoding)return;this.decoding=true;for(const[id,bytes]of this.files){try{this.buffers.set(id,await this.context.decodeAudioData(bytes.slice(0)));}catch(e){this.error=e.message;}}this.decoding=false;}
    unlock(){if(!this.context){const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)return;this.context=new Audio();this.output=this.context.createGain();this.output.channelCountMode='explicit';this.output.channelCount=this.stereo===false?1:2;this.output.connect(this.context.destination);this.decode();}if(this.context.state==='suspended')this.context.resume().catch(()=>{});}
    setStereo(value){this.stereo=!!value;if(this.output)this.output.channelCount=this.stereo?2:1;}
    setEnabled(value){this.enabled=!!value;if(!this.enabled)for(const source of this.active){try{source.stop();}catch(_){}}else this.unlock();}
    play(id){if(!this.enabled||this.context?.state!=='running')return;const buffer=this.buffers.get(id);if(!buffer)return;const mask=this.manifest.sounds[id].voiceMask||0xc0;for(const old of this.active)if(old.voiceMask&mask){try{old.stop();}catch(_){}}const source=this.context.createBufferSource();source.voiceMask=mask;source.buffer=buffer;source.connect(this.output);this.active.add(source);source.onended=()=>this.active.delete(source);source.start();this.played++;}
  }
  root.NativeSfx=NativeSfx;
})(globalThis);
