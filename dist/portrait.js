import {isMobile,lowEffects,frameGap} from './device.js';
// The alpha channel of the cutout defines the particle silhouette. No background pixels are sampled.
export class PortraitParticles {
  constructor(stage){
    this.stage=stage;this.canvas=stage.querySelector('canvas');this.image=stage.querySelector('img');this.active=false;this.routeActive=false;this.visible=true;this.ready=false;this.frame=0;this.strength=0;this.hover=false;this.burst=0;this.pointer={x:-1000,y:-1000};this.clock=0;this.last=0;this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
    this.gl=this.canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,powerPreference:'low-power'});
    if(!this.gl)return;
    const gl=this.gl;
    const vertex=`precision highp float;attribute vec2 home;attribute vec4 tint;attribute vec2 seed;uniform vec2 resolution;uniform vec2 pointer;uniform float activity;uniform float burst;uniform float time;uniform float size;uniform float pixelRatio;uniform float night;uniform float motion;varying vec4 color;
    void main(){
      float halo=step(.88,seed.y);float depth=seed.x*2.-1.;float phase=seed.y*6.283185;
      vec2 delta=home-pointer;float distanceToPointer=length(delta);
      float local=pow(max(0.,1.-distanceToPointer/size),1.25)*activity;
      float force=max(local,burst*(.25+seed.x*.75));
      vec2 direction=delta/max(distanceToPointer,1.);
      vec2 eddy=vec2(sin(time*.35+phase+home.y*.012),cos(time*.28+phase+home.x*.009));
      vec2 grain=vec2(sin(seed.x*127.1),cos(seed.y*311.7));
      vec2 haze=grain*(.7+halo*17.)+eddy*(.6+halo*9.)*motion;
      vec2 offset=(direction*(25.+seed.y*95.)+vec2(.8,-.7)*seed.x*100.+eddy*(18.+seed.y*45.))*force;
      vec2 position=home+haze+offset;
      gl_Position=vec4(position.x/resolution.x*2.-1.,1.-position.y/resolution.y*2.,0.,1.);
      gl_PointSize=pixelRatio*(2.+seed.x*1.4+halo*.5+force*.45);
      float luminance=dot(tint.rgb,vec3(.2126,.7152,.0722));
      float tone=.12+pow(luminance,.65)*.66+depth*.07;
      tone=mix(tone,.20+tone*.8,night);
      vec3 grey=vec3(tone*.96,tone,tone*1.025);
      float alpha=tint.a*(.82+seed.x*.16)*(1.-halo*.48)*(1.-force*.28);
      color=vec4(grey,alpha);
    }`;
    const fragment=`precision mediump float;varying vec4 color;void main(){float d=length(gl_PointCoord-.5);float edge=1.-smoothstep(.15,.5,d);gl_FragColor=vec4(color.rgb,color.a*edge);}`;
    const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){console.warn('Portrait particles unavailable; using the cutout image.');return null;}return shader;};
    const v=compile(gl.VERTEX_SHADER,vertex),f=compile(gl.FRAGMENT_SHADER,fragment);if(!v||!f){this.gl=null;return;}
    this.program=gl.createProgram();gl.attachShader(this.program,v);gl.attachShader(this.program,f);gl.linkProgram(this.program);if(!gl.getProgramParameter(this.program,gl.LINK_STATUS)){this.gl=null;return;}
    this.locations={};for(const name of ['resolution','pointer','activity','burst','time','size','pixelRatio','night','motion'])this.locations[name]=gl.getUniformLocation(this.program,name);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.ready=false;this.stage.classList.remove('particles-ready');cancelAnimationFrame(this.frame);});
    stage.addEventListener('portraitvisibility',e=>{this.visible=e.detail;this.setActive(this.routeActive);});
    stage.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=stage.getBoundingClientRect();this.pointer={x:e.clientX-r.left,y:e.clientY-r.top};this.hover=true;});
    stage.addEventListener('pointerleave',()=>{this.hover=false;});
    stage.addEventListener('click',()=>{if(this.reduced.matches)return;this.burst=1;this.hover=false;if(this.active&&!this.frame){this.last=performance.now();this.frame=requestAnimationFrame(t=>this.tick(t));}});
    document.addEventListener('effectschange',()=>{this.setActive(this.routeActive);this.draw();});
    this.reduced.addEventListener('change',()=>{this.strength=0;this.burst=0;this.draw();});
    this.observer=new ResizeObserver(()=>{if(this.active)this.resize();});this.observer.observe(stage);
    if(this.image.complete&&this.image.naturalWidth)this.prepare();else this.image.addEventListener('load',()=>this.prepare(),{once:true});
  }
  setActive(active){this.routeActive=active;this.active=active&&this.visible;if(!this.gl)return;if(this.active){this.resize();if(this.ready&&!this.frame){this.last=performance.now();this.frame=requestAnimationFrame(t=>this.tick(t));}}else{cancelAnimationFrame(this.frame);this.frame=0;this.hover=false;this.strength=0;this.burst=0;}}
  prepare(){this.loaded=true;if(this.active)this.resize();}
  resize(){
    if(!this.loaded||!this.gl)return;const r=this.stage.getBoundingClientRect();if(r.width<1||r.height<1)return;
    this.width=r.width;this.height=r.height;this.dpr=Math.min(devicePixelRatio||1,isMobile?1:1.5);this.canvas.width=Math.round(r.width*this.dpr);this.canvas.height=Math.round(r.height*this.dpr);
    const gl=this.gl;gl.viewport(0,0,this.canvas.width,this.canvas.height);
    const scale=Math.min(r.width*.91/this.image.naturalWidth,r.height*.96/this.image.naturalHeight);const w=Math.round(this.image.naturalWidth*scale),h=Math.round(this.image.naturalHeight*scale);const ox=Math.round((r.width-w)*.38),oy=Math.round(r.height-h);
    const sampler=document.createElement('canvas');sampler.width=w;sampler.height=h;const c=sampler.getContext('2d',{willReadFrequently:true});c.drawImage(this.image,0,0,w,h);const pixels=c.getImageData(0,0,w,h).data;
    const positions=[],colors=[],seeds=[];const step=isMobile?3.2:1.5;
    for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){const ix=Math.floor(x),iy=Math.floor(y),i=(iy*w+ix)*4;if(pixels[i+3]<48)continue;positions.push(ox+x,oy+y);colors.push(pixels[i]/255,pixels[i+1]/255,pixels[i+2]/255,pixels[i+3]/255);const n=Math.sin(ix*12.9898+iy*78.233)*43758.5453;const m=Math.sin(ix*39.346+iy*11.135)*24634.634;seeds.push(n-Math.floor(n),m-Math.floor(m));}
    gl.useProgram(this.program);if(this.buffers)this.buffers.forEach(b=>gl.deleteBuffer(b));this.buffers=[];for(const [name,data,components] of [['home',positions,2],['tint',colors,4],['seed',seeds,2]]){const buffer=gl.createBuffer();this.buffers.push(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);const loc=gl.getAttribLocation(this.program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,components,gl.FLOAT,false,0,0);}
    this.count=positions.length/2;this.ready=true;this.stage.classList.add('particles-ready');this.draw();if(this.active&&!this.frame){this.last=performance.now();this.frame=requestAnimationFrame(t=>this.tick(t));}
  }
  tick(now){this.frame=0;if(isMobile&&now-this.last<frameGap()){this.frame=requestAnimationFrame(t=>this.tick(t));return;}if(!this.active||!this.ready)return;const dt=Math.min((now-this.last)/1000,.05);this.last=now;if(!document.hidden){this.clock+=dt;const target=this.hover&&!this.reduced.matches?1:0;this.strength+=(target-this.strength)*(1-Math.exp(-dt*5));this.burst*=Math.exp(-dt*1.25);if(this.reduced.matches){this.strength=0;this.burst=0;}this.draw();}if(!isMobile||!lowEffects()||this.burst>.015)this.frame=requestAnimationFrame(t=>this.tick(t));}
  draw(){if(!this.gl||!this.ready)return;const gl=this.gl,l=this.locations;gl.useProgram(this.program);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(l.resolution,this.width,this.height);gl.uniform2f(l.pointer,this.pointer.x,this.pointer.y);gl.uniform1f(l.activity,this.strength);gl.uniform1f(l.burst,this.burst);gl.uniform1f(l.time,this.clock);gl.uniform1f(l.size,Math.min(145,this.width*.32));gl.uniform1f(l.pixelRatio,this.dpr);gl.uniform1f(l.night,document.documentElement.dataset.theme==='dark'?1:0);gl.uniform1f(l.motion,this.reduced.matches?0:1);gl.drawArrays(gl.POINTS,0,this.count);}
}
