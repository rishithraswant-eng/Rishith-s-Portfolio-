import {isMobile,lowEffects,frameGap} from './device.js';
import * as THREE from './vendor/three.module.js';
import {RealBatColony} from './cave-wildlife.js';

const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function seeded(){let seed=41311;return()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}

function chamberPoint(u,v){
  const x=(u-.5)*2,y=(v-.5)*2;
  const edge=Math.pow(Math.abs(x),3)*10;
  const island=Math.exp(-Math.pow(x/.47,2)-Math.pow((v-.44)/.17,2))*8;
  const roof=smooth(.66,1,v)*8;
  const relief=Math.sin(u*51+v*29)*Math.sin(v*31)*.34;
  const back=35-edge-island-roof+relief;
  const pool=Math.min(34,5.65/Math.max(.02,(.5-v)*29.25/31));
  const depth=back+(pool-back)*(1-smooth(.26,.32,v));
  return [x*26*depth/31,y*14.625*depth/31,-9-depth];
}
function tunnelPoint(angle,z){
  const t=(17-z)/34,vertical=Math.sin(angle);
  const radius=1+.055*Math.sin(angle*7+z*.42)+.025*Math.sin(angle*19-z*.8)+.018*Math.cos(angle*31+z*1.6);
  return [Math.cos(angle)*(4.1+t*5.2)*radius,vertical*(vertical<0?8:3.4+t*2.4)*radius+.15*Math.sin(z*.18),z];
}
function caveRoosts(){
  const tunnel=[
    [2.08,2,.68,0],[1.02,-2,.65,0],[2.10,-9,.74,.15],
  ].map(([angle,z,scale,minProgress])=>({anchor:tunnelPoint(angle,z),scale,minProgress}));
  // The UVs mark the undersides of photographed ledges and stalactites.
  const chamber=[
    [.120,.805,1.06,.46],[.158,.846,.97,.49],[.181,.889,.93,.52],
    [.365,.887,.97,.55],[.521,.904,.93,.57],[.619,.865,1.04,.57],
    [.749,.824,1.16,.55],[.832,.811,1.04,.57],[.900,.847,1.03,.53],
  ].map(([u,v,scale,minProgress])=>({anchor:chamberPoint(u,v),scale,minProgress}));
  return [...tunnel,...chamber];
}

function chamberGeometry(){
  // Project the photograph onto a displaced cavern surface.
  const geometry=new THREE.PlaneGeometry(52,29.25,isMobile?90:220,isMobile?55:140);
  const pos=geometry.attributes.position,uv=geometry.attributes.uv;
  for(let i=0;i<pos.count;i++)pos.setXYZ(i,...chamberPoint(uv.getX(i),uv.getY(i)));
  geometry.computeVertexNormals();return geometry;
}
function addChamber(scene,texture,nightTexture){
  const waterMaterial=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{map:{value:texture},nightMap:{value:nightTexture},clock:{value:0},travel:{value:0},night:{value:0},ripple:{value:new THREE.Vector3(-1,-1,-100)},pulse:{value:0},foreground:{value:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
  precision highp float;uniform sampler2D map;uniform sampler2D nightMap;uniform float clock;uniform float travel;uniform float night;uniform vec3 ripple;uniform float pulse;uniform float foreground;varying vec2 vUv;
  void main(){vec2 uv=vUv;float water=1.-smoothstep(.25,.32,uv.y);float perspective=1.-smoothstep(.02,.31,uv.y);float wave=sin(uv.y*290.+sin(uv.x*34.+clock*.24)*1.2+clock*.4)*.0009+sin(uv.y*121.-clock*.33)*.0006;uv.x+=water*wave*(.3+perspective);uv.y+=water*sin(uv.x*80.+clock*.3)*.00035;vec2 rippleDelta=(vUv-ripple.xy)*vec2(1.6,1.);
  float d=length(rippleDelta),age=max(0.,clock-ripple.z);
  float ring=cos((d-age*.17)*190.)*exp(-pow((d-age*.17)*31.,2.))*exp(-age*1.7);
  uv+=normalize(rippleDelta+vec2(.0001))*ring*.006*water;
  uv.x=1.-abs(mod(uv.x,2.)-1.);
  uv.y=clamp(uv.y,.002,.998);
  vec3 color=texture2D(map,uv).rgb;float crystal=exp(-pow((uv.x-.5)/.08,2.)-pow((uv.y-.52)/.11,2.));color+=vec3(.016,.026,.009)*crystal*(.95+.05*sin(clock*.5));color*=mix(.7,.92,smoothstep(0.,.75,travel));
  vec3 day=color;
  vec3 nocturne=texture2D(nightMap,uv).rgb;
  // Fine surface highlights sit over a photographically detailed clear pool.
  // No emissive contour curves: the broad submerged light retains stone detail.
  float glint=pow(max(0.,sin(uv.y*720.+sin(uv.x*150.+clock*.12)*.5+clock*.8)),36.)*.0012*water;
  nocturne+=vec3(.12,.32,.42)*glint;
  float crystalPulse=exp(-pow((uv.x-.5)/.085,2.)-pow((uv.y-.53)/.1,2.));
  nocturne+=vec3(.004,.01,.006)*crystalPulse*(.9+.1*sin(clock*.42));
  
  gl_FragColor=vec4(mix(day,nocturne,night)*(1.-foreground*.48*smoothstep(.009,.06,vUv.y))+vec3(.14,.32,.19)*crystalPulse*pulse+vec3(.12,.25,.27)*max(0.,ring)*water*.1,1.);
  #include <colorspace_fragment>
  }`});
  const chamber=new THREE.Mesh(chamberGeometry(),waterMaterial);scene.add(chamber);
  // The pool continues under the camera. Its front mesh overlaps the far
  // pool and fills the region previously occupied by the dark gap.
  const extension=new THREE.PlaneGeometry(74,60,48,64);
  extension.rotateX(-Math.PI/2);
  extension.translate(0,-5.69,7);
  const position=extension.attributes.position,uv=extension.attributes.uv;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i);
    const distance=Math.max(0,z+21);
    uv.setXY(i,.5+x/(20.1+distance*.22),.002+.065*(1-Math.exp(-distance*.13)));
  }
  const foreground=waterMaterial.clone();
  for(const key of ['clock','night','travel'])foreground.uniforms[key]=waterMaterial.uniforms[key];
  foreground.uniforms.foreground.value=1;
  const pool=new THREE.Mesh(extension,foreground);
  scene.add(pool);
  return {chamber,pool,material:waterMaterial,foreground};
}
function addTunnel(scene,texture,random){
  const material=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{map:{value:texture}},vertexShader:`varying vec3 local;varying vec3 n;void main(){local=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
  precision highp float;uniform sampler2D map;varying vec3 local;varying vec3 n;
  void main(){float front=1.-smoothstep(-3.,14.,local.z);float tile=fract(local.z*.067+atan(local.y,local.x)*.6);vec2 uv=vec2(.015+.12*tile,.045+.88*fract(local.y*.073+local.z*.019));vec3 stone=texture2D(map,uv).rgb;float grain=.78+.22*sin(local.y*19.+sin(local.x*13.)+local.z*7.);float light=.052+front*.40;vec3 color=stone*light*grain;float edge=pow(1.-abs(dot(normalize(n),normalize(vec3(.2,.2,1.)))),3.);color+=vec3(.003,.007,.003)*edge*front;gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
  }`});
  const segments=isMobile?64:150,rings=isMobile?20:44,positions=[],indices=[];
  for(let j=0;j<=rings;j++){
    const t=j/rings,z=17-t*34;
    for(let i=0;i<=segments;i++){
      const a=i/segments*Math.PI*2;
      positions.push(...tunnelPoint(a,z));
    }
  }
  for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;indices.push(a,b,a+1,a+1,b,b+1);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();scene.add(new THREE.Mesh(geometry,material));
  // Separate overhang silhouettes pass above the camera, rather than scaling
  // a circular mask. Each has a different taper and longitudinal position.
  for(let i=0;i<33;i++){
    const z=14-random()*16,x=(random()-.5)*9;
    const t=(17-z)/34,rx=4.1+t*5.2,ry=3.4+t*2.4;
    const ceiling=Math.sqrt(Math.max(.05,1-Math.pow(x/rx,2)))*ry;
    const length=.25+random()*.95;
    const geometry=new THREE.ConeGeometry(.09+random()*.16,length,7,9);
    geometry.translate(0,-length/2,0);geometry.rotateZ(Math.PI);
    const spike=new THREE.Mesh(geometry,material);spike.position.set(x,ceiling-length*.45,z);spike.rotation.z=(random()-.5)*.16;scene.add(spike);
  }
}
function addParticles(scene,random){
  const positions=[];for(let i=0;i<160;i++)positions.push((random()-.5)*17,(random()-.5)*10,15-random()*58);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const material=new THREE.PointsMaterial({color:0xb6c2a2,size:.019,transparent:true,opacity:.19,depthWrite:false,sizeAttenuation:true});scene.add(new THREE.Points(geometry,material));
  const points=[],phases=[];for(let i=0;i<(isMobile?100:300);i++){const low=i>160;points.push((random()-.5)*(low?22:23),low?-4.8+random()*3.8:-2+random()*10,low?-27-random()*12:-12-random()*27);phases.push(random()*6.283);}
  const flies=new THREE.BufferGeometry();flies.setAttribute('position',new THREE.Float32BufferAttribute(points,3));flies.setAttribute('phase',new THREE.Float32BufferAttribute(phases,1));
  const makeMaterial=reflection=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:!reflection,blending:THREE.AdditiveBlending,uniforms:{clock:{value:0},night:{value:0},ratio:{value:1},waterLine:{value:.3},resolution:{value:new THREE.Vector2(1,1)}},vertexShader:`attribute float phase;uniform float clock;uniform float ratio;varying float shimmer;void main(){vec3 p=position;p.x+=sin(clock*.21+phase)*.55;p.y+=sin(clock*.28+phase*2.)*.4;p.z+=cos(clock*.16+phase)*.45;${reflection?'p.y=-11.4-p.y;':''}vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(${reflection?'440.':'210.'}*ratio/max(5.,-mv.z),3.,${reflection?'38.':'22.'});shimmer=.52+.48*pow(.5+.5*sin(clock*.7+phase),2.);}`,fragmentShader:`precision highp float;uniform float night;uniform float clock;uniform float waterLine;uniform vec2 resolution;varying float shimmer;void main(){vec2 p=gl_PointCoord-.5;${reflection?'p.x*=3.8;p.x+=sin(p.y*44.+clock*1.7)*.04;':''}float d=length(p);float halo=exp(-d*d*23.);float core=exp(-d*d*280.);vec3 color=mix(vec3(1.,.48,.055),vec3(1.,.89,.49),core);float alpha=(halo*.25+core*.8)*shimmer*night*${reflection?'.56':'1.'};${reflection?'alpha*=1.-smoothstep(waterLine-.015,waterLine+.005,gl_FragCoord.y/resolution.y);alpha*=.6+.4*sin(gl_PointCoord.y*63.+clock*2.);':''}gl_FragColor=vec4(color,alpha);}`});
  const fireflyMaterial=makeMaterial(false),reflectionMaterial=makeMaterial(true);scene.add(new THREE.Points(flies,fireflyMaterial));const reflections=new THREE.Points(flies,reflectionMaterial);reflections.renderOrder=10;scene.add(reflections);return [fireflyMaterial,reflectionMaterial];
}

export class LivingCave {
  constructor(host) {
    this.host=host;
    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color(0x101b18);
    this.camera=new THREE.PerspectiveCamera(48,1,.1,140);
    this.renderer=new THREE.WebGLRenderer({antialias:!isMobile,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    host.append(this.renderer.domElement);
    this.orbit=new THREE.Vector2();
    this.view=new THREE.Vector2();
    this.pointer=new THREE.Vector2();
    this.ray=new THREE.Raycaster();
    this.pulse=0;
    this.scene.add(new THREE.HemisphereLight(0xb5c7d9,0x594536,2.5));
    this.rim=new THREE.DirectionalLight(0xc4ddc0,2);
    this.rim.position.set(-6,8,-3);
    this.scene.add(this.rim);
    const overlay=document.createElement('div');
    overlay.className='space-targets';
    this.crystalButton=document.createElement('button');
    this.crystalButton.className='space-target';
    this.crystalButton.setAttribute('aria-label','Illuminate the cave crystals');
    this.crystalButton.hidden=true;
    this.crystalButton.addEventListener('click',()=>this.energize());
    this.status=document.createElement('p');
    this.status.className='bat-status';
    this.status.setAttribute('role','status');
    overlay.append(this.crystalButton,this.status);
    host.parentElement.append(overlay);
    this.observer=new ResizeObserver(()=>this.resize());
    this.observer.observe(host);
    this.bindInput();
    this.resize();
  }

  async load() {
    const loader=new THREE.TextureLoader();
    const textures=await Promise.all(['cave-chamber-day.webp','cave-chamber-night.webp'].map(name=>loader.loadAsync('./assets/'+name)));
    for(const texture of textures){
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=4;
    }
    this.chamber=addChamber(this.scene,...textures);
    addTunnel(this.scene,textures[0],seeded());
    this.particles=addParticles(this.scene,seeded());
    this.bats=new RealBatColony(this.scene,this.camera,this.host,this.renderer);
    this.bats.load(isMobile?caveRoosts().filter((_,i)=>i%2===0):caveRoosts()).catch(error=>console.warn('Bat asset:',error.message));
    this.ready=true;
    this.host.classList.add('space-ready');
  }

  bindInput() {
    const canvas=this.renderer.domElement;
    canvas.style.touchAction='pan-y';
    canvas.style.cursor='grab';
    let drag;
    const locate=event=>{
      const rect=canvas.getBoundingClientRect();
      this.pointer.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
    };
    canvas.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      locate(event);
      drag={x:event.clientX,y:event.clientY,orbit:this.orbit.clone()};
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove',event=>{
      locate(event);
      if(!drag)return;
      const x=event.clientX-drag.x,y=event.clientY-drag.y;
      if(event.pointerType==='touch'&&Math.abs(y)>Math.abs(x))return;
      this.orbit.set(clamp(drag.orbit.x+x*.013,-3.6,3.6),clamp(drag.orbit.y-y*.008,-1.3,1.3));
    });
    canvas.addEventListener('pointerup',event=>{
      if(drag&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<7)this.touch();
      drag=null;
    });
    canvas.addEventListener('pointercancel',()=>{drag=null;});
    canvas.addEventListener('pointerleave',()=>this.pointer.set(0,0));
  }

  touch() {
    if(!this.ready)return;
    this.ray.setFromCamera(this.pointer,this.camera);
    const hit=this.ray.intersectObjects([this.chamber.chamber,this.chamber.pool])[0];
    if(!hit)return;
    if(hit.uv.y<.32){
      const material=hit.object.material;
      material.uniforms.ripple.value.set(hit.uv.x,hit.uv.y,this.time);
      this.status.textContent='Ripples spread across the pool.';
    }
  }

  energize() {
    this.pulse=1;
    this.status.textContent='The crystals brighten.';
  }

  resetView(){this.orbit.set(0,0);}

  resize() {
    const w=this.host.clientWidth,h=this.host.clientHeight;
    if(w<2||h<2)return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,isMobile?.85:1.25));
    this.renderer.setSize(w,h);
    this.camera.aspect=w/h;
    this.camera.fov=isMobile?(w<h?62:68):48;
    this.camera.updateProjectionMatrix();
  }

  update(progress,night,time,dt) {
    if(!this.ready)return;
    this.time=time;
    this.view.lerp(this.orbit,1-Math.exp(-dt*6));
    const travel=smooth(0,.78,progress);
    const turn=.25+.75*smooth(.15,.7,progress);
    const x=this.view.x*turn;
    const y=this.view.y*turn;
    this.camera.position.set(x+this.pointer.x*.24,y+this.pointer.y*.12,14-travel*23);
    this.camera.lookAt(x*.3+this.pointer.x*.2,y*.3+this.pointer.y*.12,-40);
    this.camera.updateMatrixWorld();
    this.pulse*=Math.exp(-dt*1.6);
    const {material,foreground}=this.chamber;
    material.uniforms.clock.value=time;
    material.uniforms.night.value=night;
    material.uniforms.travel.value=travel;
    material.uniforms.pulse.value=this.pulse;
    foreground.uniforms.pulse.value=0;
    this.rim.intensity=2-night*.65;
    for(const m of this.particles){
      m.uniforms.clock.value=time;
      m.uniforms.night.value=night;
      m.uniforms.ratio.value=this.renderer.getPixelRatio();
      m.uniforms.resolution.value.set(this.renderer.domElement.width,this.renderer.domElement.height);
      const waterPoint=new THREE.Vector3(0,-5.65,-40).project(this.camera);
      m.uniforms.waterLine.value=waterPoint.y*.5+.5;
    }
    const gem=new THREE.Vector3(0,1.55,-34).project(this.camera);
    this.crystalButton.hidden=progress<.55||Math.abs(gem.x)>.88;
    this.crystalButton.style.left=(gem.x*.5+.5)*this.host.clientWidth+'px';
    this.crystalButton.style.top=(.5-gem.y*.5)*this.host.clientHeight+'px';
    this.bats.update(time,progress,night);
    this.renderer.render(this.scene,this.camera);
  }

  dispose() {
    this.observer.disconnect();
    this.bats?.dispose();
    this.renderer.dispose();
  }
}
