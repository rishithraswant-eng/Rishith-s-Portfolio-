// Quiet, spatial pond ambience. No audio files, downloads or autoplay permission workarounds.
export class PondAudio {
  constructor(){this.context=null;this.enabled=false;this.started=false;this.timer=null;}
  init(){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    const a=this.context=new AC();this.master=a.createGain();this.master.gain.value=0;
    const limiter=a.createDynamicsCompressor();limiter.threshold.value=-20;limiter.ratio.value=5;this.master.connect(limiter);limiter.connect(a.destination);
    // A long stereo bed avoids an obvious short noise loop. Different filters create
    // low water movement and a higher trickle, with independent slow modulation.
    const buffer=a.createBuffer(2,a.sampleRate*13,a.sampleRate);
    for(let channel=0;channel<2;channel++){const data=buffer.getChannelData(channel);let brown=0;for(let i=0;i<data.length;i++){brown=(brown+(Math.random()*2-1)*.025)/1.025;data[i]=brown*2.8;}}
    this.layer(buffer,{type:'lowpass',frequency:320,gain:.25,rate:.93,lfo:.11,depth:.035});
    this.layer(buffer,{type:'bandpass',frequency:1400,gain:.22,rate:1.13,lfo:.19,depth:.055});
    const breeze=a.createBuffer(2,a.sampleRate*17,a.sampleRate);for(let c=0;c<2;c++){const d=breeze.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*.13;}
    this.layer(breeze,{type:'lowpass',frequency:800,gain:.055,rate:1,lfo:.065,depth:.025});
    return true;
  }
  layer(buffer,{type,frequency,gain,rate,lfo,depth}){const a=this.context,source=a.createBufferSource(),filter=a.createBiquadFilter(),volume=a.createGain();source.buffer=buffer;source.loop=true;source.playbackRate.value=rate;filter.type=type;filter.frequency.value=frequency;filter.Q.value=.55;volume.gain.value=gain;source.connect(filter);filter.connect(volume);volume.connect(this.master);const mod=a.createOscillator(),amount=a.createGain();mod.frequency.value=lfo;amount.gain.value=depth;mod.connect(amount);amount.connect(volume.gain);source.start();mod.start();}
  async start(){if(!this.context&&!this.init())return false;await this.context.resume();this.started=true;this.setEnabled(true);return true;}
  setEnabled(enabled){this.enabled=enabled;if(this.context)this.master.gain.setTargetAtTime(enabled?.36:0,this.context.currentTime,.65);if(enabled&&!this.timer)this.schedule();if(!enabled&&this.timer){clearTimeout(this.timer);this.timer=null;}}
  async toggle(){if(!this.started)return this.start();if(this.context.state==='suspended')await this.context.resume();this.setEnabled(!this.enabled);return this.enabled;}
  schedule(){this.timer=setTimeout(()=>{this.timer=null;if(!this.enabled)return;if(!document.hidden&&this.context.state==='running'){this.drop(.35);if(Math.random()<.16)this.bird();}this.schedule();},1100+Math.random()*3200);}
  drop(strength=1){if(!this.enabled||this.context.state!=='running')return;const a=this.context,start=a.currentTime;for(let i=0;i<2;i++){const o=a.createOscillator(),g=a.createGain(),pan=a.createStereoPanner();const t=start+i*.04;pan.pan.value=(Math.random()-.5)*1.2;o.type='sine';o.frequency.setValueAtTime(280+Math.random()*180,t);o.frequency.exponentialRampToValueAtTime(95+Math.random()*50,t+.15);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.022*strength,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.connect(g);g.connect(pan);pan.connect(this.master);o.start(t);o.stop(t+.22);o.onended=()=>{o.disconnect();g.disconnect();pan.disconnect();};}}
  bird(){const a=this.context;for(let i=0;i<3;i++){const o=a.createOscillator(),g=a.createGain(),pan=a.createStereoPanner(),t=a.currentTime+i*.13;pan.pan.value=-.65;o.frequency.setValueAtTime(2500+i*140,t);o.frequency.exponentialRampToValueAtTime(3600-i*120,t+.045);o.frequency.exponentialRampToValueAtTime(2300,t+.1);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.003,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.11);o.connect(g);g.connect(pan);pan.connect(this.master);o.start(t);o.stop(t+.13);o.onended=()=>{o.disconnect();g.disconnect();pan.disconnect();};}}
}
