import * as THREE from './vendor/three.module.js';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function random(seed){let n=seed>>>0;return()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};}

export class CaveScene {
  constructor(host,projects,onSelect){
    this.host=host;this.projects=projects;this.onSelect=onSelect;this.active=false;this.frame=0;this.progress=0;this.target=0;this.time=0;this.last=0;this.pointer=new THREE.Vector2();this.raycaster=new THREE.Raycaster();this.frames=[];this.mobile=innerWidth<700;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,this.mobile?1.35:1.65));this.renderer.setClearColor(0x07110d,0);this.renderer.autoClear=false;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.1;host.append(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-hidden','true');
    this.scene=new THREE.Scene();this.scene.fog=new THREE.FogExp2(0x14231c,.013);this.camera=new THREE.PerspectiveCamera(this.mobile?61:51,1,.1,160);this.camera.position.set(0,.2,20);
    this.background=new THREE.Scene();this.backgroundCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    this.loader=new THREE.TextureLoader();
    this.environment=this.loader.load('./assets/cave-environment.png',()=>{host.classList.add('scene-ready');this.render();});this.environment.colorSpace=THREE.SRGBColorSpace;
    this.backMaterial=new THREE.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{map:{value:this.environment},aspect:{value:1},progress:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`precision highp float;uniform sampler2D map;uniform float aspect;uniform float progress;varying vec2 vUv;
    void main(){float imageAspect=1.777;vec2 fit=vec2(1.);if(aspect>imageAspect)fit.y=imageAspect/aspect;else fit.x=aspect/imageAspect;vec2 center=vec2(mix(.5,.63,progress),.5);if(aspect<1.)center.x=mix(.64,.72,progress);vec2 uv=(vUv-.5)*fit/(1.+progress*.48)+center;vec3 color=texture2D(map,uv).rgb;float vignette=1.-smoothstep(.2,.78,length((vUv-.5)*vec2(1.,.8)));color*=mix(.61,.95,vignette);gl_FragColor=vec4(color,1.);#include <colorspace_fragment>
    }`.replace(';#include',';\n#include')});
    this.background.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.backMaterial));
    this.scene.add(new THREE.HemisphereLight(0xb5c4a5,0x07110d,1.1));
    const daylight=new THREE.DirectionalLight(0xe9ead9,2.5);daylight.position.set(-9,13,9);this.scene.add(daylight);
    const emerald=new THREE.PointLight(0x5bffc1,55,42,1.8);emerald.position.set(3,-1,-72);this.scene.add(emerald);
    this.rng=random(68199);this.addEntrance();this.addWater();this.addCrystals();this.addDust();this.addFrames();
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize();
    const canvas=this.renderer.domElement;let down=null;
    canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,scroll:document.querySelector('#work').scrollTop};});
    canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();this.pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);if(e.pointerType==='mouse'){this.raycaster.setFromCamera(this.pointer,this.camera);canvas.style.cursor=this.raycaster.intersectObjects(this.frames.map(f=>f.image)).some(hit=>hit.object.material.opacity>.4)?'pointer':'auto';}});
    canvas.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>8||Math.abs(document.querySelector('#work').scrollTop-down.scroll)>8)return;const r=canvas.getBoundingClientRect();this.raycaster.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),this.camera);const hit=this.raycaster.intersectObjects(this.frames.map(f=>f.image)).find(h=>h.object.material.opacity>.4);if(hit)this.onSelect(hit.object.userData.index);down=null;});
    canvas.addEventListener('webglcontextlost',()=>{this.setActive(false);host.dispatchEvent(new CustomEvent('cavefallback'));});
  }
  addEntrance(){
    const material=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{},vertexShader:'varying vec3 local;varying vec3 norm;void main(){local=position;norm=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`precision highp float;varying vec3 local;varying vec3 norm;float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){float n=noise(local*2.4)*.6+noise(local*8.)*.25+noise(local*23.)*.15;float light=max(.08,dot(normalize(norm),normalize(vec3(-.4,.8,.5))));vec3 stone=mix(vec3(.003,.006,.004),vec3(.025,.037,.027),n);stone*=.3+light*.7;gl_FragColor=vec4(stone,1.);\n#include <colorspace_fragment>\n}`});
    this.arches=[];
    for(const [z,scale] of [[9,1.6]]){
      const positions=[],indices=[],n=100;
      for(let k=0;k<2;k++)for(let edge=0;edge<2;edge++)for(let i=0;i<=n;i++){
        const a=i/n*Math.PI*2;const irregular=1.+.04*Math.sin(a*7.)+.027*Math.cos(a*17.)+.025*Math.sin(a*29.);const r=(edge?1.95:1)*irregular;
        positions.push(Math.cos(a)*7.8*r*scale,Math.sin(a)*4.9*r*scale+.4,(k-.5)*2.8+.3*Math.sin(a*9.));
      }
      const row=n+1;
      const connect=(a,b)=>{for(let i=0;i<n;i++)indices.push(a+i,b+i,a+i+1,b+i,b+i+1,a+i+1);};
      connect(0,row);connect(row*2,row*3);connect(0,row*2);connect(row,row*3);
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,material);mesh.position.z=z;mesh.userData.originalX=1;this.arches.push(mesh);this.scene.add(mesh);
    }
  }
  addWater(){
    this.waterMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:this.environment},clock:{value:0},resolution:{value:new THREE.Vector2(1,1)}},vertexShader:'varying vec2 vUv;varying vec3 world;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`precision highp float;uniform sampler2D map;uniform float clock;uniform vec2 resolution;varying vec2 vUv;varying vec3 world;void main(){vec2 screen=gl_FragCoord.xy/resolution;float wave=sin(world.x*2.2+clock*.7+sin(world.z*.7))*.003+sin(world.z*3.1-clock*.4)*.0015;vec2 uv=vec2(screen.x+wave,.12+screen.y*.25+wave*.7);vec3 reflection=texture2D(map,uv).rgb;float glint=pow(max(0.,sin(world.x*.9+world.z*.3+clock*.21)),18.);vec3 color=mix(vec3(.008,.032,.024),reflection,.63)+vec3(.08,.18,.09)*glint*.2;float fade=smoothstep(-95.,-35.,world.z);gl_FragColor=vec4(color,.22*(1.-smoothstep(.03,.35,screen.y)));\n#include <colorspace_fragment>\n}`});
    const water=new THREE.Mesh(new THREE.PlaneGeometry(130,200,1,1),this.waterMaterial);water.rotation.x=-Math.PI/2;water.position.set(0,-4.6,-47);water.renderOrder=-1;this.scene.add(water);
  }
  addCrystals(){
    const material=new THREE.MeshPhysicalMaterial({color:0x82e6b0,emissive:0x218760,emissiveIntensity:.9,metalness:.18,roughness:.16,transparent:true,opacity:.85,transmission:.18,thickness:1.1,flatShading:true});
    const group=new THREE.Group();group.position.set(2,-4.4,-77);this.crystals=group;
    const crystals=[[-1.1,0,.4,.42,2.3],[0,0,0,.67,4.3],[1,0,.5,.42,2.8],[-.5,0,1,.3,1.9],[.65,0,1.3,.24,1.4]];
    for(const [x,y,z,r,h] of crystals){const body=new THREE.Mesh(new THREE.CylinderGeometry(r*.85,r,h,5,1),material);body.position.set(x,y+h/2,z);body.rotation.z=x*.08;group.add(body);const tip=new THREE.Mesh(new THREE.ConeGeometry(r*.85,r*1.7,5),material);tip.position.set(x,y+h+r*.85,z);tip.rotation.z=x*.08;group.add(tip);}
    const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(2.6,2),new THREE.MeshStandardMaterial({color:0x263d2a,roughness:1,flatShading:true}));rock.scale.set(1.5,.35,1);rock.position.y=-.3;group.add(rock);
    const glow=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{clock:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'precision mediump float;varying vec2 vUv;uniform float clock;void main(){float d=length((vUv-.5)*vec2(1.,.85));float a=exp(-d*d*16.)*.2*(.93+.07*sin(clock*.6));gl_FragColor=vec4(.22,.9,.58,a);}'});
    this.glowMaterial=glow;const halo=new THREE.Mesh(new THREE.PlaneGeometry(15,12),glow);halo.position.set(0,2,-.4);group.add(halo);this.scene.add(group);
  }
  addDust(){
    const points=[];for(let i=0;i<420;i++)points.push((this.rng()-.5)*23,-3+this.rng()*12,18-this.rng()*112);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    this.dustMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{clock:{value:0},ratio:{value:1}},vertexShader:`uniform float clock;uniform float ratio;varying float light;void main(){vec3 p=position;p.x+=sin(clock*.13+p.z)*.16;p.y+=sin(clock*.18+p.x)*.23;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(29.*ratio/max(2.,-mv.z),1.,4.);light=.2+.35*sin(position.z+clock*.3)*sin(position.x*3.);}`,fragmentShader:'precision mediump float;varying float light;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.78,.88,.65,(1.-smoothstep(.05,.5,d))*light);}'});
    this.scene.add(new THREE.Points(geometry,this.dustMaterial));
  }
  addFrames(){
    this.projects.forEach((project,index)=>{
      const frame=new THREE.Group();const width=index===0?5.25:4.6,height=width*690/820;const side=index%2===0?-1:1;
      frame.position.set(side*(this.mobile?2.05:4.15),.1+Math.sin(index*1.7)*.55,-8-index*5);frame.rotation.set(-.035,side*-.15,(index%3-1)*.028);
      const rimMaterial=new THREE.MeshStandardMaterial({color:0x758173,metalness:.54,roughness:.32,transparent:true});const backMaterial=new THREE.MeshStandardMaterial({color:0x162c26,metalness:.15,roughness:.4,transparent:true});
      const back=new THREE.Mesh(new THREE.BoxGeometry(width+.22,height+.22,.12),backMaterial);frame.add(back);
      const texture=this.loader.load(project.poster);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
      const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,toneMapped:false,fog:false});const image=new THREE.Mesh(new THREE.PlaneGeometry(width,height),material);image.position.z=.075;image.userData.index=index;frame.add(image);
      for(const [x,y,w,h] of [[0,height/2+.08,width+.25,.045],[0,-height/2-.08,width+.25,.045],[-width/2-.08,0,.045,height+.25],[width/2+.08,0,.045,height+.25]]){const edge=new THREE.Mesh(new THREE.BoxGeometry(w,h,.16),rimMaterial);edge.position.set(x,y,.02);frame.add(edge);}
      this.frames.push({group:frame,image,materials:[material,rimMaterial,backMaterial],baseY:frame.position.y,side});this.scene.add(frame);
    });
  }
  resize(){
    const r=this.host.getBoundingClientRect();if(r.width<2||r.height<2)return;
    this.mobile=r.width<700;this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,this.mobile?1.35:1.65));this.renderer.setSize(r.width,r.height);this.camera.aspect=r.width/r.height;this.camera.fov=this.mobile?61:51;this.camera.updateProjectionMatrix();this.backMaterial.uniforms.aspect.value=this.camera.aspect;
    const size=new THREE.Vector2();this.renderer.getDrawingBufferSize(size);this.waterMaterial.uniforms.resolution.value.copy(size);this.dustMaterial.uniforms.ratio.value=this.renderer.getPixelRatio();
    for(const frame of this.frames){frame.group.position.x=frame.side*(this.mobile?2.05:4.15);frame.group.scale.setScalar(this.mobile?.76:1);}
    for(const arch of this.arches)arch.scale.x=this.mobile?.54:1;
    if(!this.active)this.render();
  }
  setProgress(value){this.target=clamp(value);if(this.reduced)this.progress=this.target;}
  setActive(active){this.active=active;if(active&&!this.frame){this.resize();this.last=performance.now();this.frame=requestAnimationFrame(t=>this.tick(t));}else if(!active){cancelAnimationFrame(this.frame);this.frame=0;}}
  tick(now){this.frame=0;if(!this.active)return;const dt=Math.min(.05,(now-this.last)/1000);this.last=now;if(!document.hidden&&!document.querySelector('#project-case').open){this.progress+=(this.target-this.progress)*(1-Math.exp(-dt*5.5));this.time+=dt;this.render();}this.frame=requestAnimationFrame(t=>this.tick(t));}
  render(){
    const p=this.progress;this.crystals.visible=p>.72;this.camera.position.z=20-p*78;this.camera.position.x=Math.sin(p*Math.PI*2)*.6+(this.mobile?0:this.pointer.x*.1);this.camera.position.y=.25+Math.sin(p*Math.PI)*.35;this.camera.lookAt(this.camera.position.x*.25,.1,this.camera.position.z-24);
    this.backMaterial.uniforms.progress.value=p;this.waterMaterial.uniforms.clock.value=this.time;this.glowMaterial.uniforms.clock.value=this.time;this.dustMaterial.uniforms.clock.value=this.time;
    for(const frame of this.frames){const distance=this.camera.position.z-frame.group.position.z;const opacity=smooth(.09,.19,p)*smooth(1,6,distance)*(1-smooth(39,57,distance));for(const material of frame.materials)material.opacity=opacity;frame.group.visible=opacity>.01;frame.group.position.y=frame.baseY+(this.reduced?0:Math.sin(this.time*.4+frame.group.position.z)*.055);}
    this.renderer.clear();this.renderer.render(this.background,this.backgroundCamera);this.renderer.clearDepth();this.renderer.render(this.scene,this.camera);
  }
}
