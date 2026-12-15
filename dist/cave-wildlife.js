import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from './vendor/addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from './vendor/addons/libs/meshopt_decoder.module.js';
import {clone} from './vendor/addons/utils/SkeletonUtils.js';
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function batFlight(home,elapsed,side){const u=smooth((elapsed-.3)/4.5);return {gone:elapsed>5.3,position:new THREE.Vector3(home.x*(1-u)+Math.sin(u*Math.PI*2)*side*2.6,home.y-.45*smooth(elapsed/.35)+Math.sin(u*Math.PI)*1.2-u*.7,home.z-u*38),yaw:Math.sin(u*Math.PI*2)*.6,scale:1-smooth((elapsed-4.2)/1.1)};}

export class RealBatColony{
  constructor(scene,camera,host,renderer){this.scene=scene;this.camera=camera;this.host=host;this.renderer=renderer;this.bats=[];this.time=0;this.overlay=document.createElement('div');this.overlay.className='bat-targets';host.parentElement.append(this.overlay);this.status=document.createElement('p');this.status.className='bat-status';this.status.setAttribute('role','status');this.overlay.append(this.status);}
  async load(){
    this.ktx=new KTX2Loader().setTranscoderPath('./vendor/addons/libs/basis/').detectSupport(this.renderer);const loader=new GLTFLoader().setKTX2Loader(this.ktx).setMeshoptDecoder(MeshoptDecoder);const asset=await loader.loadAsync('./assets/bat-real/bat-tevy.glb');
    // Keep the tunnel sparse and cluster the larger colony in the pool chamber.
    const places=[
      [-2.8,3.0,3,.68,0],
      [3.1,3.3,-1,.65,0],
      [-2.1,2.9,-8,.78,.15],
      [-7.1,4.5,-24,1.05,.38],
      [7.5,4.3,-29,1,.4],
      [-4.8,6.7,-35,.9,.5],
      [-4.1,3.6,-23,1.2,.54],
      [-2.3,5.3,-25,1.1,.56],
      [.4,4.1,-26,1.2,.56],
      [2.7,5.1,-25,1.16,.56],
      [4.3,3.25,-22,1.24,.54],
      [6.1,5.6,-27,1.05,.56],
    ];
    const bounds=new THREE.Box3().setFromObject(asset.scene),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());const unit=1.65/Math.max(size.x,size.z,size.y);
    places.forEach(([x,y,z,scale,minProgress],i)=>{
      const group=new THREE.Group(),normalizer=new THREE.Group(),model=clone(asset.scene);normalizer.scale.setScalar(unit);normalizer.position.copy(center).multiplyScalar(-unit);normalizer.add(model);group.add(normalizer);group.position.set(x,y,z);group.scale.setScalar(scale);group.rotation.y=i%2?.3:-.3;this.scene.add(group);
      model.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;}});
      const mixer=new THREE.AnimationMixer(model),hang=mixer.clipAction(THREE.AnimationClip.findByName(asset.animations,'hang')),fly=mixer.clipAction(THREE.AnimationClip.findByName(asset.animations,'fly'));hang.play();mixer.update(.05);
      const button=document.createElement('button');button.className='bat-target';button.hidden=true;button.setAttribute('aria-label','Wake hanging bat '+(i+1));button.title='Wake the bat';this.overlay.append(button);
      const bat={group,button,mixer,hang,fly,home:new THREE.Vector3(x,y,z),baseScale:scale,minProgress,state:'hanging',side:x<0?-1:1,wake:0};button.addEventListener('click',()=>this.wake(bat));this.bats.push(bat);
    });
  }
  wake(bat){if(bat.state!=='hanging')return;if(matchMedia('(prefers-reduced-motion: reduce)').matches){bat.state='gone';bat.group.visible=false;bat.button.hidden=true;bat.button.disabled=true;this.status.textContent='The bat leaves its perch.';return;}bat.state='flying';bat.wake=this.time;bat.hang.crossFadeTo(bat.fly.reset().play(),.32,false);bat.button.hidden=true;bat.button.disabled=true;this.status.textContent='The bat unfolds its wings and flies deeper into the cave.';}
  update(time,progress,night){const dt=Math.min(.05,Math.max(0,time-this.time));this.time=time;const w=this.host.clientWidth,h=this.host.clientHeight;
    for(const b of this.bats){if(b.state==='gone')continue;b.mixer.update(dt);if(b.state==='flying'){const pose=batFlight(b.home,time-b.wake,b.side);if(pose.gone){b.state='gone';b.group.visible=false;continue;}b.group.position.copy(pose.position);b.group.rotation.y=pose.yaw;b.group.scale.setScalar(b.baseScale*pose.scale);}else{const point=b.group.position.clone().project(this.camera);b.button.hidden=progress<b.minProgress||this.camera.position.z<b.group.position.z+.5||Math.abs(point.x)>.96||Math.abs(point.y)>.78||point.z>1;if(!b.button.hidden){b.button.style.left=(point.x*.5+.5)*w+'px';b.button.style.top=(-point.y*.5+.5)*h+'px';}}
    }
  }
  dispose(){this.ktx?.dispose();for(const b of this.bats)b.mixer.stopAllAction();}
}
