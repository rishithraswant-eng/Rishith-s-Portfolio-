import * as THREE from './vendor/three.module.js';
import {openProject} from './project-reader.js';
import {BatColony} from './cave-bats.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const root=document.querySelector('#study'),host=document.querySelector('#world');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const embedded=new URLSearchParams(location.search).has('embedded');
document.body.classList.toggle('embedded',embedded);
let active=true,modalOpen=false,night=0,nightTarget=0,fireflyMaterial,reflectionMaterial;
const collection=document.querySelector('#cave-collection');
document.querySelector('#collection-open').addEventListener('click',()=>collection.showModal());
document.querySelector('#collection-close').addEventListener('click',()=>collection.close());
function selectProject(slug){if(collection.open)collection.close();if(embedded)parent.postMessage({type:'cave:open-project',slug},location.origin);else openProject(slug).catch(()=>{});}
function setTheme(value){const dark=value==='dark';nightTarget=dark?1:0;document.documentElement.dataset.theme=dark?'dark':'light';document.querySelector('#theme-toggle').setAttribute('aria-checked',String(dark));}
try{setTheme(localStorage.getItem('rishith-pond-theme'));}catch{setTheme('light');}
document.querySelector('#theme-toggle').addEventListener('click',()=>{const value=nightTarget?'light':'dark';setTheme(value);try{localStorage.setItem('rishith-pond-theme',value);}catch{}});
window.addEventListener('message',event=>{if(!embedded||event.origin!==location.origin||event.source!==parent)return;if(event.data?.type==='cave:theme')setTheme(event.data.value);if(event.data?.type==='cave:active')active=Boolean(event.data.value);});
document.addEventListener('project-reader-state',event=>modalOpen=event.detail.open);
let pointer=0,pointerTarget=0;
root.addEventListener('pointermove',e=>{if(!e.target.closest('.photo-ribbon'))pointerTarget=(e.clientX/innerWidth-.5)*2;},{passive:true});
let target=0,progress=0,last=performance.now(),time=0,frame=0;
let renderer,scene,camera,waterMaterial,bats;
const mobile=()=>innerWidth<650;
const random=(()=>{let n=69823;return()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};})();
const first=document.querySelector('.first'),second=document.querySelector('.second'),third=document.querySelector('.third'),cue=document.querySelector('.scroll-cue'),ribbon=document.querySelector('.photo-ribbon'),deeper=document.querySelector('#deeper');
const buttons=[...document.querySelectorAll('[data-depth]')];
const chapters=[0,.37,.73,1];
function travelTo(p){root.scrollTo({top:p*(root.scrollHeight-root.clientHeight),behavior:reduced?'instant':'smooth'});}
for(const button of buttons)button.addEventListener('click',()=>travelTo(Number(button.dataset.depth)));
deeper.addEventListener('click',()=>travelTo(progress>.85?0:Math.min(1,chapters.find(p=>p>progress+.1)??1)));
root.addEventListener('scroll',()=>{target=clamp(root.scrollTop/(root.scrollHeight-root.clientHeight));},{passive:true});

function chamberGeometry(){
  // A photograph is projected onto a depth-displaced surface. The end-camera
  // is the projection origin: nearer stone, island and water produce parallax.
  const geometry=new THREE.PlaneGeometry(52,29.25,220,140);
  const pos=geometry.attributes.position,uv=geometry.attributes.uv;
  for(let i=0;i<pos.count;i++){
    const u=uv.getX(i),v=uv.getY(i),x=(u-.5)*2,y=(v-.5)*2;
    const sides=Math.pow(Math.abs(x),4)*7;
    const water=(1-smooth(.03,.34,v))*12;
    const island=Math.exp(-Math.pow(x/.52,2)-Math.pow((v-.39)/.13,2))*8;
    const roof=smooth(.77,1,v)*5;
    const depth=sides+water+island+roof;
    const z=-40+depth,project=(z+9)/-31;
    pos.setXYZ(i,pos.getX(i)*project,pos.getY(i)*project,z);
  }
  geometry.computeVertexNormals();return geometry;
}
function addChamber(texture,nightTexture){
  waterMaterial=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{map:{value:texture},nightMap:{value:nightTexture},clock:{value:0},travel:{value:0},night:{value:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
  precision highp float;uniform sampler2D map;uniform sampler2D nightMap;uniform float clock;uniform float travel;uniform float night;varying vec2 vUv;
  void main(){vec2 uv=vUv;float water=1.-smoothstep(.25,.32,uv.y);float perspective=1.-smoothstep(.02,.31,uv.y);float wave=sin(uv.y*290.+sin(uv.x*34.+clock*.24)*1.2+clock*.4)*.0009+sin(uv.y*121.-clock*.33)*.0006;uv.x+=water*wave*(.3+perspective);uv.y+=water*sin(uv.x*80.+clock*.3)*.00035;vec3 color=texture2D(map,uv).rgb;float crystal=exp(-pow((uv.x-.5)/.08,2.)-pow((uv.y-.52)/.11,2.));color+=vec3(.016,.026,.009)*crystal*(.95+.05*sin(clock*.5));color*=mix(.7,.92,smoothstep(0.,.75,travel));float border=smoothstep(0.,.09,min(vUv.x,1.-vUv.x))*smoothstep(0.,.1,min(vUv.y,1.-vUv.y));color=mix(vec3(.0024,.0044,.0033),color,border);gl_FragColor=vec4(color,1.);
  vec3 day=color;
  vec3 nocturne=texture2D(nightMap,uv).rgb;
  // Fine surface highlights sit over a photographically detailed clear pool.
  // No emissive contour curves: the broad submerged light retains stone detail.
  float glint=pow(max(0.,sin(uv.y*720.+sin(uv.x*150.+clock*.12)*.5+clock*.8)),36.)*.0012*water;
  nocturne+=vec3(.12,.32,.42)*glint;
  float crystalPulse=exp(-pow((uv.x-.5)/.085,2.)-pow((uv.y-.53)/.1,2.));
  nocturne+=vec3(.004,.01,.006)*crystalPulse*(.9+.1*sin(clock*.42));
  nocturne=mix(vec3(.0024,.0044,.0033),nocturne,border);
  gl_FragColor=vec4(mix(day,nocturne,night),1.);
  #include <colorspace_fragment>
  }`});
  const chamber=new THREE.Mesh(chamberGeometry(),waterMaterial);scene.add(chamber);
}
function addTunnel(texture){
  const material=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{map:{value:texture}},vertexShader:`varying vec3 local;varying vec3 n;void main(){local=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
  precision highp float;uniform sampler2D map;varying vec3 local;varying vec3 n;
  void main(){float front=1.-smoothstep(-3.,14.,local.z);float tile=fract(local.z*.067+atan(local.y,local.x)*.6);vec2 uv=vec2(.015+.12*tile,.045+.88*fract(local.y*.073+local.z*.019));vec3 stone=texture2D(map,uv).rgb;float grain=.78+.22*sin(local.y*19.+sin(local.x*13.)+local.z*7.);float light=.025+front*.22;vec3 color=stone*light*grain;float edge=pow(1.-abs(dot(normalize(n),normalize(vec3(.2,.2,1.)))),3.);color+=vec3(.003,.007,.003)*edge*front;gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
  }`});
  const segments=150,rings=44,positions=[],indices=[];
  for(let j=0;j<=rings;j++){
    const t=j/rings,z=14-t*17;
    for(let i=0;i<=segments;i++){
      const a=i/segments*Math.PI*2;
      const folds=.055*Math.sin(a*7+z*.42)+.025*Math.sin(a*19-z*.8)+.018*Math.cos(a*31+z*1.6);
      const radius=1+folds;
      positions.push(Math.cos(a)*(4+t*2.1)*radius,Math.sin(a)*(3+t*1.2)*radius+.15*Math.sin(z*.18),z);
    }
  }
  for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;indices.push(a,b,a+1,a+1,b,b+1);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();scene.add(new THREE.Mesh(geometry,material));
  // Separate overhang silhouettes pass above the camera, rather than scaling
  // a circular mask. Each has a different taper and longitudinal position.
  for(let i=0;i<33;i++){
    const z=12-random()*15,x=(random()-.5)*9;
    const t=(14-z)/17,rx=4+t*2.1,ry=3+t*1.2;
    const ceiling=Math.sqrt(Math.max(.05,1-Math.pow(x/rx,2)))*ry;
    const length=.3+random()*1.55;
    const geometry=new THREE.ConeGeometry(.09+random()*.16,length,7,9);
    geometry.translate(0,-length/2,0);geometry.rotateZ(Math.PI);
    const spike=new THREE.Mesh(geometry,material);spike.position.set(x,ceiling-length*.45,z);spike.rotation.z=(random()-.5)*.16;scene.add(spike);
  }
}
function addParticles(){
  const positions=[];for(let i=0;i<160;i++)positions.push((random()-.5)*17,(random()-.5)*10,15-random()*58);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const material=new THREE.PointsMaterial({color:0xb6c2a2,size:.019,transparent:true,opacity:.19,depthWrite:false,sizeAttenuation:true});scene.add(new THREE.Points(geometry,material));
  const points=[],phases=[];for(let i=0;i<300;i++){const low=i>160;points.push((random()-.5)*(low?22:23),low?-4.8+random()*3.8:-2+random()*10,low?-27-random()*12:-12-random()*27);phases.push(random()*6.283);}
  const flies=new THREE.BufferGeometry();flies.setAttribute('position',new THREE.Float32BufferAttribute(points,3));flies.setAttribute('phase',new THREE.Float32BufferAttribute(phases,1));
  const makeMaterial=reflection=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:!reflection,blending:THREE.AdditiveBlending,uniforms:{clock:{value:0},night:{value:0},ratio:{value:1},waterLine:{value:.3},resolution:{value:new THREE.Vector2(1,1)}},vertexShader:`attribute float phase;uniform float clock;uniform float ratio;varying float shimmer;void main(){vec3 p=position;p.x+=sin(clock*.21+phase)*.55;p.y+=sin(clock*.28+phase*2.)*.4;p.z+=cos(clock*.16+phase)*.45;${reflection?'p.y=-11.4-p.y;':''}vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(${reflection?'440.':'210.'}*ratio/max(5.,-mv.z),3.,${reflection?'38.':'22.'});shimmer=.52+.48*pow(.5+.5*sin(clock*.7+phase),2.);}`,fragmentShader:`precision highp float;uniform float night;uniform float clock;uniform float waterLine;uniform vec2 resolution;varying float shimmer;void main(){vec2 p=gl_PointCoord-.5;${reflection?'p.x*=3.8;p.x+=sin(p.y*44.+clock*1.7)*.04;':''}float d=length(p);float halo=exp(-d*d*23.);float core=exp(-d*d*280.);vec3 color=mix(vec3(1.,.48,.055),vec3(1.,.89,.49),core);float alpha=(halo*.25+core*.8)*shimmer*night*${reflection?'.56':'1.'};${reflection?'alpha*=1.-smoothstep(waterLine-.015,waterLine+.005,gl_FragCoord.y/resolution.y);alpha*=.6+.4*sin(gl_PointCoord.y*63.+clock*2.);':''}gl_FragColor=vec4(color,alpha);}`});
  fireflyMaterial=makeMaterial(false);reflectionMaterial=makeMaterial(true);scene.add(new THREE.Points(flies,fireflyMaterial));const reflections=new THREE.Points(flies,reflectionMaterial);reflections.renderOrder=10;scene.add(reflections);
}
function resize(){if(!renderer)return;const w=host.clientWidth,h=host.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,mobile()?1.25:1.5));renderer.setSize(w,h);camera.aspect=w/h;camera.fov=mobile()?63:48;camera.updateProjectionMatrix();}
async function init(){
  if(reduced){target=progress=1;document.body.classList.add('reduced','ready');return;}
  try{
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setClearColor(0x080e0b,1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;host.append(renderer.domElement);
    scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(48,1,.1,100);
    const loader=new THREE.TextureLoader();const [texture,nightTexture]=await Promise.all([loader.loadAsync('./assets/cave-chamber-v2.png'),loader.loadAsync('./assets/cave-chamber-night-v3.png')]);for(const t of [texture,nightTexture]){t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());}
    addChamber(texture,nightTexture);addTunnel(texture);addParticles();bats=new BatColony(scene,camera,host,reduced);resize();document.body.classList.add('ready');new ResizeObserver(resize).observe(host);
  }catch(error){document.querySelector('#loading').textContent='Static cave preview';console.warn(error);}
}
let photos=[];
async function addPhotoStudy(){
  const response=await fetch('./projects.json'),projects=await response.json();
  photos=projects.map((p,i)=>{const button=document.createElement('button');button.className='photo';button.setAttribute('aria-label','Read '+p.name+' case study');button.title=p.name;const img=document.createElement('img');img.src=p.poster;img.alt='';img.loading='lazy';button.append(img);const label=document.createElement('span');label.textContent=p.name;button.append(label);button.addEventListener('click',()=>selectProject(p.slug));button.addEventListener('focus',()=>{pointerTarget=0;button.scrollIntoView({block:'nearest',inline:'nearest'});});ribbon.append(button);const tile=document.createElement('button');tile.setAttribute('aria-label','Open '+p.name+' blog');const art=img.cloneNode();const name=document.createElement('span');name.textContent=p.name;tile.append(art,name);tile.addEventListener('click',()=>selectProject(p.slug));collection.querySelector('.collection-grid').append(tile);return button;});
}
function updateLayout(p){
  const enter=1-smooth(.08,.29,p),opening=smooth(.18,.3,p)*(1-smooth(.38,.55,p)),light=smooth(.55,.7,p);
  first.style.opacity=enter;first.style.transform=`translate(-50%,-50%) scale(${1+p*1.5})`;
  second.style.opacity=opening;const advance=Math.max(0,p-.24);second.style.transform=`translate(${-advance*140}%,${-advance*125}%) scale(${1+advance*7})`;
  third.style.opacity=light;third.style.transform=`translateY(${(1-light)*15}px)`;cue.style.opacity=1-smooth(.025,.1,p);
  ribbon.style.opacity=smooth(.68,.8,p);ribbon.style.transform=`translateY(${(1-smooth(.68,.8,p))*35}px)`;
  ribbon.style.pointerEvents=p>.72?'auto':'none';
  const spacing=mobile()?65:91,span=photos.length*spacing,drift=Math.max(0,p-.78)*span*1.6+pointer*170*smooth(.78,.95,p);
  photos.forEach((photo,i)=>{photo.tabIndex=p>.72?0:-1;if(reduced)return;let x=(i-(photos.length-1)/2)*spacing-drift;while(x<-span/2)x+=span;const angle=x/(mobile()?950:2100),depth=-Math.pow(x/(mobile()?320:700),2)*65;photo.style.transform=`translateX(calc(-50% + ${x}px)) translateY(${Math.abs(x)*.018}px) translateZ(${depth}px) rotateY(${-angle*25}deg) rotateZ(${Math.sin(i*2.1)*3}deg)`;});
  let chapter=0;if(p>.23)chapter=1;if(p>.56)chapter=2;if(p>.85)chapter=3;
  buttons.forEach((b,i)=>{if(i===chapter)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});deeper.textContent=p>.85?'Start again':'Go deeper';root.style.setProperty('--p',p);
}
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!document.hidden&&active&&!modalOpen&&!collection.open){progress+=reduced?target-progress:(target-progress)*(1-Math.exp(-dt*6));time+=dt;pointer+=(pointerTarget-pointer)*(1-Math.exp(-dt*3));night+=(nightTarget-night)*(1-Math.exp(-dt*3));updateLayout(progress);
    if(renderer&&scene&&waterMaterial){const p=smooth(0,.78,progress);camera.position.set(Math.sin(p*Math.PI)*.18,mobile()?.05:.1,18-p*27);camera.lookAt(camera.position.x*.1,.1,-45);waterMaterial.uniforms.clock.value=time;waterMaterial.uniforms.travel.value=p;waterMaterial.uniforms.night.value=night;for(const m of [fireflyMaterial,reflectionMaterial]){m.uniforms.clock.value=time;m.uniforms.night.value=night;m.uniforms.ratio.value=renderer.getPixelRatio();m.uniforms.resolution.value.set(renderer.domElement.width,renderer.domElement.height);const waterPoint=new THREE.Vector3(0,-5.7,-37.5).project(camera);m.uniforms.waterLine.value=waterPoint.y*.5+.5;}bats?.update(time,progress,night);renderer.render(scene,camera);}
  }
  frame=requestAnimationFrame(loop);
}
init();addPhotoStudy().catch(()=>{});frame=requestAnimationFrame(loop);
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);renderer?.dispose();});
