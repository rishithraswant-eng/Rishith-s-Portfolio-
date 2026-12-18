import {isMobile} from './device.js';
import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from './vendor/addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from './vendor/addons/libs/meshopt_decoder.module.js';
import {clone} from './vendor/addons/utils/SkeletonUtils.js';
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function batFlight(home,elapsed,side){const u=smooth((elapsed-.3)/4.5);return {gone:elapsed>5.3,position:new THREE.Vector3(home.x*(1-u)+Math.sin(u*Math.PI*2)*side*2.6,home.y-.45*smooth(elapsed/.35)+Math.sin(u*Math.PI)*1.2-u*.7,home.z-u*38),yaw:Math.sin(u*Math.PI*2)*.6,scale:1-smooth((elapsed-4.2)/1.1)};}

export class RealBatColony{
  constructor(scene,camera,host,renderer){this.scene=scene;this.camera=camera;this.host=host;this.renderer=renderer;this.bats=[];this.time=0;this.overlay=document.createElement('div');this.overlay.className='bat-targets';host.parentElement.append(this.overlay);this.status=document.createElement('p');this.status.className='bat-status';this.status.setAttribute('role','status');this.overlay.append(this.status);}
  async load(places){
    this.ktx=new KTX2Loader().setTranscoderPath('./vendor/addons/libs/basis/').detectSupport(this.renderer);
    const loader=new GLTFLoader().setKTX2Loader(this.ktx).setMeshoptDecoder(MeshoptDecoder);
    const asset=await loader.loadAsync('./assets/bat-real/bat-tevy.glb');
    const bounds=new THREE.Box3().setFromObject(asset.scene);
    const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    const unit=1.65/Math.max(size.x,size.z,size.y);
    let top=0,rotation=0;
    places.forEach(({anchor,scale,minProgress},i)=>{
      const [x,y,z]=anchor;
      const group=new THREE.Group(),pivot=new THREE.Group(),normalizer=new THREE.Group(),model=clone(asset.scene);
      normalizer.scale.setScalar(unit);
      normalizer.position.copy(center).multiplyScalar(-unit);
      normalizer.add(model);pivot.add(normalizer);group.add(pivot);
      model.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;}});
      const mixer=new THREE.AnimationMixer(model);
      const hang=mixer.clipAction(THREE.AnimationClip.findByName(asset.animations,'hang'));
      const fly=mixer.clipAction(THREE.AnimationClip.findByName(asset.animations,'fly'));
      hang.play();
      mixer.update(.05);
      if(i===0){
        const head=model.getObjectByName('head').getWorldPosition(new THREE.Vector3());
        const root=model.getObjectByName('root').getWorldPosition(new THREE.Vector3());
        rotation=head.y>root.y?Math.PI:0;
        pivot.rotation.z=rotation;
        top=new THREE.Box3().setFromObject(pivot,true).max.y;
      }
      pivot.rotation.z=rotation;
      group.scale.setScalar(scale);
      group.rotation.y=i%2?.17:-.17;
      // Place the highest part of the hanging pose at the rock contact.
      group.position.set(x,y-top*scale+.022,z+.22);
      group.visible=false;
      this.scene.add(group);

      const button=document.createElement('button');
      button.className='bat-target';
      button.hidden=true;
      button.setAttribute('aria-label','Wake hanging bat '+(i+1));
      button.title='Wake the bat';
      this.overlay.append(button);
      const bat={group,pivot,rotation,button,mixer,hang,fly,home:group.position.clone(),
        baseScale:scale,minProgress,state:'hanging',side:x<0?-1:1,wake:0};
      button.addEventListener('click',()=>this.wake(bat));
      this.bats.push(bat);
    });
  }
  wake(bat){if(bat.state!=='hanging')return;if(matchMedia('(prefers-reduced-motion: reduce)').matches){bat.state='gone';bat.group.visible=false;bat.button.hidden=true;bat.button.disabled=true;this.status.textContent='The bat leaves its perch.';return;}bat.state='flying';bat.wake=this.time;bat.hang.crossFadeTo(bat.fly.reset().play(),.32,false);bat.button.hidden=true;bat.button.disabled=true;this.status.textContent='The bat unfolds its wings and flies deeper into the cave.';}
  update(time,progress){
    const dt=Math.min(.05,Math.max(0,time-this.time));
    this.time=time;
    const w=this.host.clientWidth,h=this.host.clientHeight;
    for(const bat of this.bats){
      if(bat.state==='gone')continue;
      const {group,button}=bat;
      if(bat.state==='flying'){
        const elapsed=time-bat.wake,pose=batFlight(bat.home,elapsed,bat.side);
        if(pose.gone){bat.state='gone';group.visible=false;continue;}
        bat.mixer.update(dt);
        group.position.copy(pose.position);
        group.rotation.y=pose.yaw;
        bat.pivot.rotation.z=bat.rotation*(1-smooth(elapsed/.44));
        group.scale.setScalar(bat.baseScale*pose.scale);
        continue;
      }
      const inChamber=progress>=bat.minProgress&&this.camera.position.z>=group.position.z+.5;
      group.visible=inChamber;
      if(inChamber&&!isMobile)bat.mixer.update(dt);
      const point=group.position.clone().project(this.camera);
      button.hidden=!inChamber||Math.abs(point.x)>.96||Math.abs(point.y)>.94||point.z>1;
      if(!button.hidden){
        button.style.left=(point.x*.5+.5)*w+'px';
        button.style.top=(-point.y*.5+.5)*h+'px';
      }
    }
  }
  dispose(){this.ktx?.dispose();for(const b of this.bats)b.mixer.stopAllAction();}
}
