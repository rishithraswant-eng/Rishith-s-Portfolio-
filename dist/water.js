// A lightweight, resolution-capped water surface. The pond remains visible if WebGL is unavailable.
export class WaterSurface {
  constructor(canvas) {
    this.canvas=canvas;this.night=0;this.nightTarget=0; this.gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,powerPreference:'low-power'});
    const gl=this.gl; if(!gl)return;
    const vertex=`attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
    const fragment=`precision mediump float;
      uniform vec2 resolution;uniform float time;uniform vec3 waves[8];uniform sampler2D bed;uniform vec2 imageSize;uniform float night;
      float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float softNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
      float driftField(vec2 p){float v=0.,a=.55;for(int i=0;i<4;i++){v+=softNoise(p)*a;p=mat2(1.6,1.2,-1.2,1.6)*p+1.7;a*=.45;}return v;}
      float caustic(vec2 uv,float t){
        vec2 p=mod(uv*5.5,6.283185)-250.;vec2 i=p;float c=1.;
        for(int n=0;n<4;n++){float tt=t*(1.-(3.5/float(n+1)));i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));c+=1./max(.08,length(vec2(p.x/(sin(i.x+tt)/.008),p.y/(cos(i.y+tt)/.008))));}
        c/=4.;c=1.15-pow(c,1.4);return pow(clamp(abs(c),0.,1.),8.);
      }
      void main(){
        vec2 uv=gl_FragCoord.xy/resolution;vec2 aspect=vec2(resolution.x/resolution.y,1.);vec2 q=uv*aspect;
        float light=caustic(q,time*.13)*.16+caustic(q*1.34+2.,time*.1)*.065;
        float ripple=0.;vec2 refraction=vec2(sin(q.y*15.+time*.24),cos(q.x*13.+time*.21))*.00065;
        for(int k=0;k<8;k++){vec3 w=waves[k];float age=time-w.z;if(age>0.&&age<4.){vec2 offset=(uv-w.xy)*aspect;float d=length(offset);float radius=age*.13;float env=exp(-pow((d-radius)*36.,2.))*exp(-age*.9);ripple+=pow(max(0.,sin(d*180.-age*22.)),6.)*env*.29;refraction+=offset/max(d,.001)*cos(d*180.-age*22.)*env*.006;}}
        float rays=pow(max(0.,sin(q.x*4.+q.y*1.8+sin(q.y*3.+time*.1))),12.)*.016;
        float viewportAspect=resolution.x/resolution.y;float imgAspect=imageSize.x/imageSize.y;vec2 fit=vec2(1.);if(viewportAspect>imgAspect)fit.y=imgAspect/viewportAspect;else fit.x=viewportAspect/imgAspect;
        vec2 sampleUV=(uv-.5)*fit*.976+.5+refraction;
        vec3 color=texture2D(bed,sampleUV).rgb*.94;
        vec3 dayColor=color+vec3(.56,.88,.72)*(light*.35+ripple*.48+rays);
        vec3 nightColor=vec3(.004,.011,.025)+color*vec3(.23,.39,.58);
        float moonPool=exp(-length((uv-vec2(.74,.82))*vec2(2.2,3.7))*3.);
        nightColor+=vec3(.11,.22,.37)*moonPool;
        nightColor+=vec3(.3,.67,1.)*(light*.5+ripple*.68+rays*.5);
        // Broad submerged illumination follows drifting fields, preserving the
        // photographed stones and plants instead of drawing emissive outlines.
        vec2 flow=vec2(driftField(q*2.1+time*.009),driftField(q*2.5+7.-time*.007));
        float cyanPool=driftField(q*3.2+flow*1.2+vec2(time*.006,0.));
        float violetPool=driftField(q*2.6-flow+vec2(11.,time*.005));
        float clarity=.32+sqrt(max(0.,dot(color,vec3(.21,.71,.08))));
        vec3 lagoon=mix(vec3(.035,.16,.95),vec3(.015,.90,.78),smoothstep(.3,.73,cyanPool));
        lagoon=mix(lagoon,vec3(.50,.10,.90),smoothstep(.42,.73,violetPool)*.68);
        float submerged=(.06+.85*smoothstep(.25,.76,cyanPool))*clarity;
        nightColor+=color*lagoon*submerged;
        float violetA=exp(-dot((uv-vec2(.22,.72))*vec2(2.7,3.2),(uv-vec2(.22,.72))*vec2(2.7,3.2)));
        float violetB=exp(-dot((uv-vec2(.82,.24))*vec2(3.3,3.4),(uv-vec2(.82,.24))*vec2(3.3,3.4)));
        float purpleLight=(violetA+violetB)*(.28+.65*driftField(q*4.3+flow+time*.006));
        nightColor+=color*vec3(.58,.065,1.25)*purpleLight;
        nightColor+=vec3(.07,.008,.12)*purpleLight*light*2.;
        nightColor+=color*vec3(.03,.17,.21)*light*2.;
        float shimmer=.93+.07*sin(time*.22+q.x*4.);
        float upperBank=exp(-pow((uv.x-.13)*9.,2.)-pow((uv.y-.73)*4.8,2.));
        float lowerBank=exp(-pow((uv.x-.17)*6.,2.)-pow((uv.y-.13)*10.,2.));
        float goldenLight=(upperBank+lowerBank)*.065*shimmer;
        // Warm submerged lamps: amber cores and soft gold on the nearby stones.
        nightColor+=vec3(1.,.57,.16)*goldenLight;
        nightColor+=vec3(1.,.76,.36)*light*upperBank*.5;
        color=mix(dayColor,nightColor,night);
        gl_FragColor=vec4(color,1.);
      }`;
    const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.warn('Water shader unavailable:',gl.getShaderInfoLog(s));return null;}return s;};
    const v=compile(gl.VERTEX_SHADER,vertex),f=compile(gl.FRAGMENT_SHADER,fragment);if(!v||!f){this.gl=null;return;}
    this.program=gl.createProgram();gl.attachShader(this.program,v);gl.attachShader(this.program,f);gl.linkProgram(this.program);
    if(!gl.getProgramParameter(this.program,gl.LINK_STATUS)){this.gl=null;return;}
    gl.useProgram(this.program);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const pos=gl.getAttribLocation(this.program,'p');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    this.loc={resolution:gl.getUniformLocation(this.program,'resolution'),time:gl.getUniformLocation(this.program,'time'),waves:gl.getUniformLocation(this.program,'waves[0]'),bed:gl.getUniformLocation(this.program,'bed'),imageSize:gl.getUniformLocation(this.program,'imageSize'),night:gl.getUniformLocation(this.program,'night')};
    this.texture=gl.createTexture();this.image=new Image();this.image.onload=()=>{if(!this.gl)return;gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.image);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);this.ready=true;this.render(0);};this.image.src='./assets/pond-bed.png';
    this.waveData=new Float32Array(24);this.waveData.fill(-100);this.nextWave=0;
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.gl=null;canvas.style.opacity='0';});
  }
  resize(w,h){if(!this.gl)return;const scale=Math.min(1,1100/w);this.canvas.width=Math.round(w*scale);this.canvas.height=Math.round(h*scale);this.gl.viewport(0,0,this.canvas.width,this.canvas.height);}
  ripple(x,y,t,w,h){if(!this.gl)return;const i=(this.nextWave++%8)*3;this.waveData[i]=x/w;this.waveData[i+1]=1-y/h;this.waveData[i+2]=t;}
  setTheme(dark,immediate=false){this.nightTarget=dark?1:0;if(immediate)this.night=this.nightTarget;}
  render(t){const gl=this.gl;if(!gl||!this.ready)return;this.night+=(this.nightTarget-this.night)*.055;gl.useProgram(this.program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.uniform1i(this.loc.bed,0);gl.uniform1f(this.loc.night,this.night);gl.uniform2f(this.loc.imageSize,this.image.naturalWidth,this.image.naturalHeight);gl.uniform2f(this.loc.resolution,this.canvas.width,this.canvas.height);gl.uniform1f(this.loc.time,t);gl.uniform3fv(this.loc.waves,this.waveData);gl.drawArrays(gl.TRIANGLES,0,6);}
}
