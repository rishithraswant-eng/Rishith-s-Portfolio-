// Minecraft water effects beneath an original, sparse ambient melody.
// Audio starts only after a genuine user gesture. All samples are hosted locally.
export class PondAudio {
  constructor(){this.context=null;this.enabled=false;this.started=false;this.timer=null;this.buffers={};this.activeLoops=[];this.phrase=0;this.loaded=null;this.lastDrop=-10;}
  init(){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    const a=this.context=new AC();this.master=a.createGain();this.master.gain.value=0;
    const limiter=a.createDynamicsCompressor();limiter.threshold.value=-22;limiter.ratio.value=4;this.master.connect(limiter);limiter.connect(a.destination);
    this.reverb=a.createConvolver();const impulse=a.createBuffer(2,Math.floor(a.sampleRate*3.6),a.sampleRate);
    for(let c=0;c<2;c++){const data=impulse.getChannelData(c);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,3.5)*.55;}
    this.reverb.buffer=impulse;const wet=a.createGain();wet.gain.value=.25;this.reverb.connect(wet);wet.connect(this.master);
    this.loaded=Promise.allSettled(['water','underwater','swim1','swim2','bubbles'].map(async name=>{const response=await fetch(`./assets/audio/${name}.ogg`);if(!response.ok)throw new Error('Pond sample unavailable');this.buffers[name]=await a.decodeAudioData(await response.arrayBuffer());})).then(()=>{this.startWaterLoops();});
    return true;
  }
  startWaterLoops(){if(this.activeLoops.length)return;for(const [name,level] of [['water',.13],['underwater',.022]]){if(!this.buffers[name])continue;const source=this.context.createBufferSource(),gain=this.context.createGain();source.buffer=this.buffers[name];source.loop=true;gain.gain.value=level;source.connect(gain);gain.connect(this.master);source.start();this.activeLoops.push(source);}}
  async start(){if(!this.context&&!this.init())return false;await this.context.resume();this.started=true;this.setEnabled(true);return true;}
  setEnabled(value){this.enabled=value;if(this.context)this.master.gain.setTargetAtTime(value?.64:0,this.context.currentTime,.7);if(value&&!this.timer)this.schedule(true);if(!value&&this.timer){clearTimeout(this.timer);this.timer=null;}}
  async toggle(){if(!this.started)return this.start();if(this.context.state==='suspended')await this.context.resume();this.setEnabled(!this.enabled);return this.enabled;}
  schedule(first=false){this.timer=setTimeout(()=>{this.timer=null;if(!this.enabled)return;if(!document.hidden&&this.context.state==='running'){this.playPhrase();this.sample('bubbles',.035,(Math.random()-.5)*.9);}this.schedule();},first?1600:13500+Math.random()*7000);}
  sample(name,volume,pan=0){if(!this.enabled||this.context.state!=='running'||!this.buffers[name])return;const a=this.context,source=a.createBufferSource(),gain=a.createGain(),panner=a.createStereoPanner();source.buffer=this.buffers[name];gain.gain.value=volume;panner.pan.value=pan;source.connect(gain);gain.connect(panner);panner.connect(this.master);source.start();source.onended=()=>{source.disconnect();gain.disconnect();panner.disconnect();};}
  drop(strength=1){if(!this.context||!this.enabled)return;const now=this.context.currentTime;if(now-this.lastDrop<.25)return;this.lastDrop=now;this.sample(Math.random()<.5?'swim1':'swim2',.11*strength,(Math.random()-.5)*.8);}
  playPhrase(){
    // Original D-major / B-minor phrases; no Minecraft soundtrack is copied.
    const phrases=[[62,69,66,73],[59,66,62,69],[55,62,66,71],[57,64,69,66]];
    const notes=phrases[this.phrase++%phrases.length],start=this.context.currentTime+.05;
    for(let i=0;i<notes.length;i++)this.note(notes[i],start+i*1.45,.045,i%2?-.24:.24);
    this.note(notes[0]-12,start,.025,-.1);
  }
  note(midi,start,volume,pan){const a=this.context,f=440*2**((midi-69)/12),gain=a.createGain(),filter=a.createBiquadFilter(),panner=a.createStereoPanner();filter.type='lowpass';filter.frequency.value=1900;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.025);gain.gain.exponentialRampToValueAtTime(volume*.28,start+.6);gain.gain.exponentialRampToValueAtTime(.0001,start+5.8);panner.pan.value=pan;gain.connect(filter);filter.connect(panner);panner.connect(this.master);filter.connect(this.reverb);
    let remaining=3;for(const [harmonic,level,detune] of [[1,1,-2],[2,.15,2],[3,.035,-1]]){const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=f*harmonic;o.detune.value=detune;g.gain.value=level;o.connect(g);g.connect(gain);o.start(start);o.stop(start+6);o.onended=()=>{o.disconnect();g.disconnect();if(!--remaining){gain.disconnect();filter.disconnect();panner.disconnect();}};}}
}
