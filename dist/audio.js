// Original generative pond score and synthesized water. No samples, tracks or external audio.
export class PondAudio {
  constructor(){this.context=null;this.enabled=false;this.started=false;this.timer=null;this.phrase=0;this.lastDrop=-10;}
  init(){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    const a=this.context=new AC();this.master=a.createGain();this.master.gain.value=0;
    const limiter=a.createDynamicsCompressor();limiter.threshold.value=-22;limiter.ratio.value=4;this.master.connect(limiter);limiter.connect(a.destination);
    this.reverb=a.createConvolver();const impulse=a.createBuffer(2,Math.floor(a.sampleRate*4.2),a.sampleRate);
    for(let c=0;c<2;c++){const data=impulse.getChannelData(c);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,3)*.48;}
    this.reverb.buffer=impulse;const wet=a.createGain();wet.gain.value=.3;this.reverb.connect(wet);wet.connect(this.master);
    const noise=a.createBuffer(2,a.sampleRate*19,a.sampleRate);
    for(let c=0;c<2;c++){const data=noise.getChannelData(c);let brown=0;for(let i=0;i<data.length;i++){brown=(brown+(Math.random()*2-1)*.022)/1.022;data[i]=brown*2.5;}}
    for(const [frequency,level,rate] of [[380,.13,.97],[1700,.08,1.12]]){const source=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain();source.buffer=noise;source.loop=true;source.playbackRate.value=rate;filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=.6;gain.gain.value=level;source.connect(filter);filter.connect(gain);gain.connect(this.master);const lfo=a.createOscillator(),depth=a.createGain();lfo.frequency.value=frequency===380?.09:.17;depth.gain.value=level*.25;lfo.connect(depth);depth.connect(gain.gain);source.start();lfo.start();}
    return true;
  }
  async start(){if(!this.context&&!this.init())return false;await this.context.resume();this.started=true;this.setEnabled(true);return true;}
  setEnabled(value){this.enabled=value;if(this.context)this.master.gain.setTargetAtTime(value?.67:0,this.context.currentTime,.7);if(value&&!this.timer)this.schedule(true);if(!value&&this.timer){clearTimeout(this.timer);this.timer=null;}}
  async toggle(){if(!this.started)return this.start();if(this.context.state==='suspended')await this.context.resume();this.setEnabled(!this.enabled);return this.enabled;}
  schedule(first=false){this.timer=setTimeout(()=>{this.timer=null;if(!this.enabled)return;if(!document.hidden&&this.context.state==='running')this.playPhrase();this.schedule();},first?900:22000);}
  drop(strength=1){if(!this.context||!this.enabled||this.context.state!=='running')return;const a=this.context,now=a.currentTime;if(now-this.lastDrop<.3)return;this.lastDrop=now;for(let i=0;i<3;i++){const o=a.createOscillator(),gain=a.createGain(),pan=a.createStereoPanner(),t=now+i*.035;o.frequency.setValueAtTime(310+Math.random()*220,t);o.frequency.exponentialRampToValueAtTime(110+Math.random()*60,t+.13);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.013*strength,t+.007);gain.gain.exponentialRampToValueAtTime(.0001,t+.21);pan.pan.value=(Math.random()-.5)*.8;o.connect(gain);gain.connect(pan);pan.connect(this.master);o.start(t);o.stop(t+.23);o.onended=()=>{o.disconnect();gain.disconnect();pan.disconnect();};}}
  playPhrase(){
    // Composed for this site. Slow felt-piano figures over warm sustained harmonies.
    const phrases=[{bass:52,notes:[64,71,68,75,76,71,66,68]},{bass:49,notes:[68,73,71,64,75,68,66,64]},{bass:45,notes:[64,69,73,76,71,66,64,61]},{bass:47,notes:[66,71,73,78,75,71,68,66]}];
    const p=phrases[this.phrase++%phrases.length],start=this.context.currentTime+.06;
    this.note(p.bass,start,.033,0,12);this.note(p.bass+7,start+.12,.014,.15,11);
    for(let i=0;i<p.notes.length;i++){const t=start+i*2.35+(i%3===1?.16:0);this.note(p.notes[i],t,i%4===0?.064:.045,i%2?-.22:.22,7.4);if(i===3||i===7)this.note(p.notes[i]+12,t+.24,.012,-.14,5);}
  }
  note(midi,start,volume,pan,duration){const a=this.context,f=440*2**((midi-69)/12),gain=a.createGain(),filter=a.createBiquadFilter(),panner=a.createStereoPanner();filter.type='lowpass';filter.frequency.setValueAtTime(2400,start);filter.frequency.exponentialRampToValueAtTime(650,start+duration);gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.026);gain.gain.exponentialRampToValueAtTime(volume*.3,start+.7);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);panner.pan.value=pan;gain.connect(filter);filter.connect(panner);panner.connect(this.master);filter.connect(this.reverb);
    let remaining=3;for(const [harmonic,level,detune] of [[1,1,-2],[2,.13,2],[3,.025,-1]]){const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=f*harmonic;o.detune.value=detune;g.gain.value=level;o.connect(g);g.connect(gain);o.start(start);o.stop(start+duration+.1);o.onended=()=>{o.disconnect();g.disconnect();if(!--remaining){gain.disconnect();filter.disconnect();panner.disconnect();}};}}
}
