const cues={
  step:{frequency:590,gain:.16,length:.17,band:'lowpass'},
  land:{frequency:210,gain:.27,length:.25,band:'lowpass'},
  latch:{frequency:410,gain:.22,length:.24,band:'bandpass'},
  splash:{frequency:1050,gain:.20,length:.45,band:'lowpass'},
  rope:{frequency:345,gain:.065,length:.37,band:'bandpass'},
  gate:{frequency:185,gain:.20,length:.32,band:'lowpass'},
};

export class ForestAudio {
  constructor() {
    this.enabled=false;
    this.active=false;
    this.lastEnvironment=-10;
    this.motif=0;
  }

  async toggle() {
    if(this.enabled){
      this.enabled=false;
      this.setActive(false);
      return false;
    }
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
    this.master=c.createGain();
    this.master.gain.value=0;
    const compressor=c.createDynamicsCompressor();
    compressor.threshold.value=-22;
    compressor.knee.value=15;
    compressor.ratio.value=3;
    compressor.attack.value=.015;
    compressor.release.value=.3;
    this.master.connect(compressor).connect(c.destination);

    const size=c.sampleRate*8;
    this.noise=c.createBuffer(1,size,c.sampleRate);
    const data=this.noise.getChannelData(0);
    let tail=0;
    for(let i=0;i<size;i++){
      tail=.83*tail+(Math.random()*2-1)*.17;
      data[i]=tail;
    }
    // Blend the loop seam without dipping to silence.
    for(let i=0;i<512;i++){
      const ratio=i/511;
      data[size-512+i]=data[size-512+i]*(1-ratio)+data[i]*ratio;
    }

    this.air=this.layer(0.35,'lowpass',380,.12);
    this.leaves=this.layer(1.72,'bandpass',1670,.032);
    this.water=this.layer(3.85,'bandpass',760,.026);
    this.low=this.drone(48.999,.028);
    this.high=this.drone(73.416,.0155);
    this.nextNote=c.currentTime+2.4;
  }

  layer(offset,type,frequency,volume) {
    const c=this.context,source=c.createBufferSource(),band=c.createBiquadFilter(),level=c.createGain();
    source.buffer=this.noise;source.loop=true;source.loopStart=512/c.sampleRate;
    band.type=type;band.frequency.value=frequency;band.Q.value=.65;
    level.gain.value=volume;
    source.connect(band).connect(level).connect(this.master);
    source.start(c.currentTime,offset);
    return {band,level};
  }

  drone(frequency,volume) {
    const c=this.context,osc=c.createOscillator(),gain=c.createGain();
    osc.type='sine';osc.frequency.value=frequency;gain.gain.value=volume;
    osc.connect(gain).connect(this.master);osc.start();
    return gain;
  }

  setActive(isActive) {
    this.active=isActive;
    if(!this.context)return;
    this.master.gain.setTargetAtTime(isActive && this.enabled ? .89 : 0,this.context.currentTime,.12);
  }

  environment({chapter,night,wind,pace,clock}) {
    if(!this.enabled||!this.active||!this.context||clock-this.lastEnvironment<.22)return;
    this.lastEnvironment=clock;
    const now=this.context.currentTime;
    this.air.band.frequency.setTargetAtTime(wind?790:430-night*163,now,1.2);
    this.air.level.gain.setTargetAtTime(wind?.27:.12+night*.05,now,.95);
    this.leaves.level.gain.setTargetAtTime((wind?.09:.038)+Math.sin(clock*.58)*.016,now,.55);
    this.water.level.gain.setTargetAtTime([0,2,5].includes(chapter)?.085:.018,now,.75);
    this.low.gain.setTargetAtTime(chapter===8?.058:.027+night*.018,now,1.27);
    this.high.gain.setTargetAtTime(.019+night*.007,now,1.03);
    if(now>=this.nextNote){
      const notes=[146.83,174.61,130.81,196,146.83,110,130.81];
      this.note(notes[this.motif++%notes.length],night?.029:.042,3.2,'sine');
      this.nextNote=now+3.8+(this.motif%3)*1.10+(pace>4?.42:0);
    }
  }

  note(frequency,level,duration,type='sine',delay=0) {
    const c=this.context,time=c.currentTime+delay;
    const tone=c.createOscillator(),envelope=c.createGain();
    tone.frequency.value=frequency;tone.type=type;
    envelope.gain.setValueAtTime(.0001,time);
    envelope.gain.exponentialRampToValueAtTime(level,time+(type==='sine'?.35:.018));
    envelope.gain.exponentialRampToValueAtTime(.0001,time+duration);
    tone.connect(envelope).connect(this.master);
    tone.start(time);tone.stop(time+duration+.04);
  }

  effect(type,surface='soil') {
    if(!this.enabled||!this.active||!this.context)return;
    const c=this.context,time=c.currentTime;
    if(type==='bell'){
      [311.13,467.14,737.12].forEach((pitch,i)=>this.note(pitch,.075/(i+1),1.85,'triangle',i*.018));
      return;
    }
    if(type==='found'){
      [196,293.66].forEach((pitch,i)=>this.note(pitch,.042,1.2,'sine',i*.085));
      return;
    }
    const cue=cues[type];
    if(!cue)return;
    const sound=c.createBufferSource(),filter=c.createBiquadFilter(),envelope=c.createGain();
    sound.buffer=this.noise;sound.playbackRate.value=.85+Math.random()*.3;
    filter.type=cue.band;
    filter.frequency.value=(surface==='wood'?390:cue.frequency)*(1+Math.random()*.3);
    sound.connect(filter).connect(envelope).connect(this.master);
    envelope.gain.setValueAtTime(.0001,time);
    envelope.gain.exponentialRampToValueAtTime(cue.gain,time+.013);
    envelope.gain.exponentialRampToValueAtTime(.0001,time+cue.length);
    sound.start(time,Math.random()*4);sound.stop(time+cue.length+.02);
    if(surface==='wood'||type==='latch')this.note(104+Math.random()*27,.035,.24,'triangle');
  }
}
