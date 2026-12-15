export class ForestAudio {
  constructor() {
    this.enabled=false;
  }
  async toggle() {
    if(this.enabled){this.enabled=false;this.setActive(false);return false;}
    if(!this.context)this.build();
    await this.context.resume();
    this.enabled=true;
    this.setActive(true);
    return true;
  }
  build() {
    const Context=window.AudioContext||window.webkitAudioContext;
    this.context=new Context();
    const c=this.context;
    this.master=c.createGain();this.master.gain.value=0;this.master.connect(c.destination);
    const size=c.sampleRate*4;
    const buffer=c.createBuffer(1,size,c.sampleRate);
    const data=buffer.getChannelData(0);
    let prev=0;
    for(let i=0;i<size;i++){prev=.89*prev+(Math.random()*2-1)*.11;data[i]=prev;}
    for(let i=0;i<300;i++){
      data[i]*=i/300;
      data[size-i-1]*=i/300;
    }
    this.noise=buffer;
    const air=c.createBufferSource();air.buffer=buffer;air.loop=true;
    const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=270;
    const level=c.createGain();level.gain.value=.105;
    air.connect(filter).connect(level).connect(this.master);air.start();
  }
  setActive(active) {
    if(!this.context)return;
    this.master.gain.setTargetAtTime(active && this.enabled ? .68 : 0,this.context.currentTime,.12);
  }
  effect(type) {
    if(!this.enabled||!this.context)return;
    const c=this.context,time=c.currentTime;
    const envelope=c.createGain();
    envelope.gain.value=.0001;
    envelope.connect(this.master);
    if(type==='step'||type==='land'||type==='latch'){
      const sound=c.createBufferSource();sound.buffer=this.noise;
      const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=type==='step'?610:330;
      sound.connect(filter).connect(envelope);
      envelope.gain.exponentialRampToValueAtTime(type==='step'?.16:.33,time+.016);
      envelope.gain.exponentialRampToValueAtTime(.0001,time+.19);
      sound.start(time,Math.random()*2);sound.stop(time+.20);
    }else{
      const pitches=type==='bell'?[422,703,977]:[300,450];
      for(const frequency of pitches){
        const tone=c.createOscillator();tone.frequency.value=frequency;
        tone.connect(envelope);tone.start(time);tone.stop(time+1.31);
      }
      envelope.gain.exponentialRampToValueAtTime(type==='bell'?.048:.021,time+.02);
      envelope.gain.exponentialRampToValueAtTime(.0001,time+1.29);
    }
  }
}
