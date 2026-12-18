import {isMobile,lowEffects,frameGap} from './device.js';
import * as THREE from './vendor/three.module.js';

const subdiv=16;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const wrap=(x,length)=>((x%length)+length)%length;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};

export function mountRibbon(host,projects,openProject,reduced) {
  const pictures=projects.map((project,i)=>{
    const button=document.createElement('button');
    button.className='photo';
    button.type='button';
    button.setAttribute('aria-label','Read '+project.name+' case study');
    button.title=project.name;
    button.tabIndex=-1;
    const photo=document.createElement('img');
    photo.alt='';
    photo.src=project.poster;
    photo.draggable=false;
    const caption=document.createElement('span');
    caption.textContent=project.name;
    button.append(photo,caption);
    host.append(button);
    return {button,photo,caption,project,i};
  });

  let renderer;
  if(!reduced&&!isMobile){
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});}
    catch{renderer=null;}
  }
  if(!renderer){
    host.classList.add('ribbon-static');
    for(const {button,project} of pictures)button.addEventListener('click',()=>openProject(project.slug));
    return {
      update(progress){reveal(host,pictures,progress);},
      dispose(){},
    };
  }
  host.classList.add('ribbon-curved');

  const canvas=renderer.domElement;
  canvas.className='ribbon-paint';
  canvas.setAttribute('aria-hidden','true');
  host.prepend(canvas);
  const pause=document.createElement('button');
  pause.type='button';
  pause.className='ribbon-pause';
  pause.textContent='Pause';
  pause.setAttribute('aria-label','Pause gallery motion');
  pause.tabIndex=-1;
  host.append(pause);
  renderer.setClearColor(0,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(0,1,0,-1,.01,10);
  camera.position.z=1;
  const clock={value:0},night={value:0};
  const images=new THREE.TextureLoader();
  const count=pictures.length;

  for(const item of pictures){
    const texture=images.load(item.project.poster,asset=>{
      item.material.uniforms.sourceRatio.value=asset.image.width/asset.image.height;
    });
    texture.colorSpace=THREE.SRGBColorSpace;
    const mix={
      map:{value:texture},sourceRatio:{value:1.5},cardRatio:{value:1.8},
      matte:{value:item.project.slug==='phantasm-forensics'?1:0},clock,night,
    };
    item.material=printing(mix,false);
    item.ripple=printing(mix,true);
    item.surface=new THREE.Mesh(new THREE.PlaneGeometry(1,1,subdiv,1),item.material);
    item.reflection=new THREE.Mesh(new THREE.PlaneGeometry(1,1,subdiv,1),item.ripple);
    item.surface.frustumCulled=item.reflection.frustumCulled=false;
    item.surface.renderOrder=2;
    scene.add(item.reflection,item.surface);
    item.button.addEventListener('click',event=>{
      if(blockClick&&event.detail){event.preventDefault();return;}
      openProject(item.project.slug);
    });
    item.button.addEventListener('focus',()=>{
      if(item.button.matches(':focus-visible'))center(item.i);
    });
  }

  let width=0,height=0,spacing=0,radius=0,printHeight=0;
  let phase=0,lastProgress=0,coast=0,manual=false,focused=false,hover=false,keyboard=false;
  let drag=null,blockClick=false,visible=false;

  function size(){
    width=host.clientWidth;
    height=host.clientHeight;
    if(!renderer||!width||!height)return;
    radius=width*.62;
    spacing=clamp(width*.221,171,325);
    printHeight=Math.min(145,height*.59);
    camera.right=width;
    camera.bottom=-height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
    renderer.setSize(width,height,false);
    for(const item of pictures)item.material.uniforms.cardRatio.value=spacing*.955/printHeight;
  }

  function center(i){
    phase=i;
    coast=0;
    keyboard=true;
  }

  const resize=new ResizeObserver(size);
  resize.observe(host);
  size();
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    host.classList.remove('ribbon-curved');
    host.classList.add('ribbon-static');
    pause.hidden=true;
    renderer?.dispose();
    renderer=null;
  });
  pause.addEventListener('click',()=>{
    manual=!manual;
    pause.textContent=manual?'Play':'Pause';
    pause.setAttribute('aria-label',manual?'Play gallery motion':'Pause gallery motion');
    coast=0;
  });
  host.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse')hover=true;});
  host.addEventListener('pointerleave',()=>{hover=false;});
  host.addEventListener('focusin',()=>{focused=true;});
  host.addEventListener('focusout',event=>{
    if(!host.contains(event.relatedTarget)){focused=false;keyboard=false;}
  });
  host.addEventListener('keydown',event=>{
    const i=pictures.findIndex(({button})=>button===event.target);
    if(i<0||!['ArrowLeft','ArrowRight'].includes(event.key)||!renderer)return;
    event.preventDefault();
    const next=wrap(i+(event.key==='ArrowRight'?1:-1),count);
    center(next);
    pictures[next].button.focus({preventScroll:true});
  });
  host.addEventListener('pointerdown',event=>{
    if(event.button!==0||event.target.closest('.ribbon-pause')||!renderer)return;
    drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,t:event.timeStamp,moved:false};
    coast=0;
  });
  host.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    if(!drag.moved){
      const x=event.clientX-drag.startX,y=event.clientY-drag.startY;
      if(Math.abs(y)>10&&Math.abs(y)>Math.abs(x)){drag=null;return;}
      if(Math.abs(x)<6)return;
      drag.moved=true;
      host.setPointerCapture(event.pointerId);
      host.classList.add('ribbon-dragging');
    }
    const delta=(drag.x-event.clientX)/spacing;
    phase+=delta;
    coast=clamp(delta/Math.max(.014,(event.timeStamp-drag.t)/1000),-7,7);
    drag.x=event.clientX;
    drag.t=event.timeStamp;
  });
  function release(event){
    if(drag?.id!==event.pointerId)return;
    blockClick=drag.moved;
    if(event.type==='pointercancel'||event.timeStamp-drag.t>120)coast=0;
    drag=null;
    if(!keyboard)focused=false;
    host.classList.remove('ribbon-dragging');
    setTimeout(()=>{blockClick=false;},0);
  }
  host.addEventListener('pointerup',release);
  host.addEventListener('pointercancel',release);
  host.addEventListener('lostpointercapture',release);
  host.addEventListener('wheel',event=>{
    const sideways=event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY);
    if(!renderer||(!sideways&&(lastProgress<.96||event.deltaY<0)))return;
    event.preventDefault();
    const units=event.deltaMode===1?16:event.deltaMode===2?width:1;
    const distance=(sideways?(event.deltaX||event.deltaY):event.deltaY*1.08)*units;
    phase+=distance/spacing;
    coast=clamp(distance/spacing*3.8,-6,6);
  },{passive:false});

  function bend(x,clock){
    const theta=x/radius;
    const front=Math.cos(theta);
    const heightScale=.58+.42*front;
    const crest=Math.sin(theta*2.25+clock*.68)*17;
    return [width/2+Math.sin(theta)*radius,21+(1-front)*31+crest,heightScale];
  }

  function draw(item,local,t){
    const centerX=local*spacing;
    const [x,top,factor]=bend(centerX,t);
    const active=Math.abs(centerX/radius)<1.28;
    item.surface.visible=item.reflection.visible=active;
    if(!active){
      item.button.style.transform='translate3d(-500px,0,0)';
      return;
    }
    const positions=item.surface.geometry.attributes.position;
    const reflections=item.reflection.geometry.attributes.position;
    const uv=item.surface.geometry.attributes.uv;
    for(let j=0;j<=subdiv;j++){
      const [sx,y,scale]=bend(centerX+(uv.getX(j)-.5)*spacing*.955,t);
      const drop=printHeight*scale;
      positions.setXYZ(j,sx,-y,0);
      positions.setXYZ(j+subdiv+1,sx,-y-drop,0);
      const start=y+drop+28;
      reflections.setXYZ(j,sx,-start-drop*.67,0);
      reflections.setXYZ(j+subdiv+1,sx,-start,0);
    }
    positions.needsUpdate=reflections.needsUpdate=true;
    const breadth=Math.max(62,spacing*.95*Math.cos(centerX/radius));
    item.button.style.width=breadth+'px';
    item.button.style.height=(factor*printHeight+26)+'px';
    item.button.style.transform='translate3d('+(x-breadth/2)+'px,'+top+'px,0)';
    item.caption.style.opacity=String(smooth(.11,.46,Math.cos(centerX/radius)));
  }

  return {
    update(progress,dt,theme,time){
      const on=progress>.72;
      if(on!==visible){
        visible=on;
        pause.tabIndex=on?0:-1;
      }
      reveal(host,pictures,progress);
      if(!renderer||!width||!height||progress<.67){lastProgress=progress;return;}
      if(!drag){
        const automatic=!manual&&!hover&&!focused;
        if(automatic)phase+=dt*(36/spacing);
        if(!keyboard)phase+=coast*dt;
        coast*=Math.exp(-dt*4.3);
        if(automatic&&lastProgress>.67)phase+=(progress-lastProgress)*4.4;
      }
      lastProgress=progress;
      phase=wrap(phase,count);
      const motionTime=manual||focused?clock.value:time;
      clock.value=motionTime;
      night.value=theme;
      for(const item of pictures)draw(item,wrap(item.i-phase+count/2,count)-count/2,motionTime);
      renderer.render(scene,camera);
    },
    dispose(){
      resize.disconnect();
      for(const item of pictures){
        item.surface.geometry.dispose();
        item.reflection.geometry.dispose();
        item.material.uniforms.map.value.dispose();
        item.material.dispose();item.ripple.dispose();
      }
      renderer?.dispose();
    },
  };
}

function reveal(host,pictures,progress){
  const amount=smooth(.68,.80,progress);
  host.style.opacity=String(amount);
  host.style.transform='translateY('+((1-amount)*27)+'px)';
  const active=progress>.72;
  if(host.inert===!active)return;
  host.inert=!active;
  host.style.pointerEvents=active?'auto':'none';
  for(const {button} of pictures)button.tabIndex=active?0:-1;
}

function printing(uniforms,reflection){
  return new THREE.ShaderMaterial({
    uniforms,
    depthTest:false,depthWrite:false,transparent:true,
    vertexShader:'varying vec2 art;void main(){art=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 art;
      uniform sampler2D map;
      uniform float sourceRatio,cardRatio,matte,clock,night;
      void main(){
        vec2 p=art;
        vec2 edge=abs(art-.5)-vec2(.479,.461);
        float corner=length(max(edge,0.))-.020;
        float border=1.-smoothstep(-.004,.006,corner);
        ${reflection?`p.x+=sin(p.y*57.+clock*1.9)*.017*p.y+sin(p.y*151.-clock*.53)*.006;`:''}
        vec2 crop=sourceRatio>cardRatio?vec2(cardRatio/sourceRatio,1.):vec2(1.,sourceRatio/cardRatio);
        if(matte>.5)crop=vec2(cardRatio/sourceRatio,1.);
        p=(p-.5)*crop+.5;
        vec3 pigment=texture2D(map,clamp(p,.002,.998)).rgb;
        float inPrint=step(0.,p.x)*step(p.x,1.)*step(0.,p.y)*step(p.y,1.);
        pigment=mix(vec3(.019,.035,.038),pigment,inPrint);
        ${reflection?`
          pigment*=mix(vec3(.58,.73,.63),vec3(.48,.69,.81),night);
          border*=.32*pow(1.-art.y,2.1)*(.8+.2*sin(art.y*142.+clock*1.75));
        `:`
          float paper=1.-smoothstep(.0,.009,min(min(art.x,1.-art.x),min(art.y,1.-art.y)));
          pigment=mix(pigment,vec3(.20,.22,.18),paper*.60);
        `}
        gl_FragColor=vec4(pigment,border);
        #include <colorspace_fragment>
      }`,
  });
}

