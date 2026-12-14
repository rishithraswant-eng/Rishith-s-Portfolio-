import * as THREE from './vendor/three.module.js';
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};

function bone(a,b,r,material){const end=new THREE.Vector3(...b),start=new THREE.Vector3(...a),v=end.clone().sub(start);const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r*.6,r,v.length(),5),material);mesh.position.copy(start.add(end).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return mesh;}
function wing(side,skin,vein){
  const g=new THREE.Group(),s=new THREE.Shape();s.moveTo(0,.14);s.quadraticCurveTo(.24,.56,.8,.49);s.lineTo(1.46,.04);s.lineTo(1.65,-.34);s.quadraticCurveTo(1.18,-.08,1.07,-.49);s.quadraticCurveTo(.9,-.16,.7,-.6);s.quadraticCurveTo(.52,-.28,.31,-.53);s.lineTo(0,-.2);s.closePath();
  const mesh=new THREE.Mesh(new THREE.ShapeGeometry(s,22),skin);g.add(mesh);
  for(const end of [[1.65,-.34,.005],[1.07,-.49,.005],[.7,-.6,.005],[.31,-.53,.005]])g.add(bone([.27,.29,.015],end,.009,vein));
  g.add(bone([0,.14,.02],[.27,.29,.02],.028,vein));g.add(bone([.27,.29,.02],[.8,.49,.02],.016,vein));g.add(bone([.8,.49,.02],[1.65,-.34,.02],.011,vein));g.scale.x=side;return g;
}
function model(){
  const bat=new THREE.Group();
  const fur=new THREE.MeshStandardMaterial({color:0x30251f,roughness:.94});
  const skin=new THREE.MeshStandardMaterial({color:0x251b1b,roughness:.63,metalness:.015,side:THREE.DoubleSide});
  const vein=new THREE.MeshStandardMaterial({color:0x665043,roughness:.7});
  const body=new THREE.Mesh(new THREE.SphereGeometry(1,18,14),fur);body.scale.set(.17,.32,.14);bat.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.16,16,12),fur);head.position.set(0,.32,.02);bat.add(head);
  const nose=new THREE.Mesh(new THREE.SphereGeometry(.065,12,8),skin);nose.scale.set(1,.65,.7);nose.position.set(0,.29,.16);bat.add(nose);
  for(const side of [-1,1]){
    const ear=new THREE.Mesh(new THREE.ConeGeometry(.075,.22,7),fur);ear.position.set(side*.105,.48,.005);ear.rotation.z=-side*.18;bat.add(ear);
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.014,8,6),new THREE.MeshStandardMaterial({color:0x090707,roughness:.2}));eye.position.set(side*.085,.35,.145);bat.add(eye);
    bat.add(bone([side*.09,-.2,0],[side*.15,-.43,0],.018,fur));
    for(let j=0;j<3;j++)bat.add(bone([side*.15+(j-1)*.025,-.43,0],[side*.15+(j-1)*.025,-.48,.04],.006,vein));
  }
  const left=wing(-1,skin,vein),right=wing(1,skin,vein);bat.add(left,right);bat.userData.wings=[left,right];return bat;
}

export class BatColony{
  constructor(scene,camera,host,reduced=false){
    this.scene=scene;this.camera=camera;this.host=host;this.reduced=reduced;this.bats=[];this.time=0;
    const fill=new THREE.HemisphereLight(0xc6d0d3,0x15100b,1.4);scene.add(fill);
    this.light=new THREE.DirectionalLight(0xc2d7e8,1.8);this.light.position.set(-3,8,8);scene.add(this.light);
    this.overlay=document.createElement('div');this.overlay.className='bat-targets';host.parentElement.append(this.overlay);
    this.status=document.createElement('p');this.status.className='bat-status';this.status.setAttribute('role','status');this.overlay.append(this.status);
    const places=[[-2.25,2.05,5,.68,0],[2.15,2.4,1,.7,0],[-7.1,4.25,-25,.9,.48],[7.3,3.9,-26,.82,.48],[-5.7,5.9,-34,.8,.58],[8.9,5.6,-36,.88,.58]];
    places.forEach(([x,y,z,scale,minProgress],i)=>{
      const group=model();group.position.set(x,y,z);group.rotation.set(.07,(i%2?-.25:.2),Math.PI+(i%2?-.07:.08));group.scale.setScalar(scale);scene.add(group);
      const button=document.createElement('button');button.className='bat-target';button.setAttribute('aria-label','Wake hanging bat '+(i+1));button.title='Wake the bat';this.overlay.append(button);
      const bat={group,button,home:group.position.clone(),scale,minProgress,phase:i*1.7,state:'hanging',wake:0,side:x<0?-1:1};
      button.addEventListener('click',()=>this.wake(bat));this.bats.push(bat);
    });
  }
  wake(bat){if(bat.state!=='hanging')return;bat.state='flying';bat.wake=this.time;bat.button.hidden=true;bat.button.disabled=true;this.status.textContent='The bat wakes and flies deeper into the cave.';}
  update(time,progress,night){
    this.time=time;this.light.intensity=1.2-night*.35;
    this.camera.updateMatrixWorld();
    const w=this.host.clientWidth,h=this.host.clientHeight;
    for(const bat of this.bats){
      if(bat.state==='gone')continue;const g=bat.group,wings=g.userData.wings;
      if(bat.state==='hanging'){
        g.rotation.z=Math.PI+Math.sin(time*.25+bat.phase)*.012;
        wings[0].rotation.set(0,1.36,-.12);wings[1].rotation.set(0,-1.36,.12);
        g.scale.setScalar(bat.scale*(1+Math.sin(time*.55+bat.phase)*.006));
      }else{
        const elapsed=time-bat.wake,u=ease((elapsed-.35)/4.2),unfold=ease(elapsed/.65);
        if(elapsed>4.8){g.visible=false;bat.state='gone';bat.button.hidden=true;continue;}
        g.position.set(bat.home.x*(1-u)+Math.sin(u*Math.PI*2)*bat.side*3.2,bat.home.y-.6*ease(elapsed/.35)+Math.sin(u*Math.PI)*1.2-u*1.4,bat.home.z-u*42);
        g.rotation.set(-u*.2,Math.sin(u*Math.PI*2)*.5,Math.PI*(1-unfold)+Math.sin(u*Math.PI*3)*.22);
        const flap=Math.sin(elapsed*29)*(.35+.45*unfold);
        wings[0].rotation.set(0,(1-unfold)*1.36,-flap);wings[1].rotation.set(0,-(1-unfold)*1.36,flap);
        g.scale.setScalar(bat.scale*(1-ease((elapsed-3.7)/1.1)));
      }
      if(bat.state==='hanging'){
        const point=g.position.clone().project(this.camera);
        const visible=progress>=bat.minProgress&&this.camera.position.z>g.position.z+.8&&Math.abs(point.x)<.96&&Math.abs(point.y)<.82&&point.z<1;
        bat.button.hidden=!visible;
        if(visible){bat.button.style.left=(point.x*.5+.5)*w+'px';bat.button.style.top=(-point.y*.5+.5)*h+'px';}
      }
    }
  }
}
