import * as THREE from './vendor/three.module.js';
import {EGGS,SWING} from './journey-engine.js';
import {milestones} from './journey-data.js';

const Y=new THREE.Vector3(0,1,0);
const vec=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;
function seeded(seed) {
  return () => (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
}

export class JourneyScene {
  constructor(host) {
    this.host=host;
    this.scene=new THREE.Scene();
    this.camera=new THREE.OrthographicCamera(-10,10,5.5,-5.5,.1,110);
    this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.domElement.setAttribute('aria-hidden','true');
    this.renderer.domElement.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      host.dispatchEvent(new Event('journey-context-lost',{bubbles:true}));
    });
    host.append(this.renderer.domElement);
    this.renderer.setClearColor(0x000000,0);
    this.scene.fog=new THREE.FogExp2(0x898d8a,.045);
    this.ambient=new THREE.HemisphereLight(0xdedfdc,0x313533,1.45);
    this.light=new THREE.DirectionalLight(0xe9ebe8,2.4);
    this.light.position.set(4,7,-5);
    this.scene.add(this.ambient,this.light);
    this.random=seeded(115922);
    this.basic={
      ground:new THREE.MeshStandardMaterial({color:0x111412,roughness:1,fog:false}),
      grass:new THREE.MeshBasicMaterial({color:0x141816,side:THREE.DoubleSide,fog:false}),
      wood:new THREE.MeshStandardMaterial({color:0x242824,roughness:.98,flatShading:true,fog:false}),
      silhouette:new THREE.MeshStandardMaterial({color:0x0c100e,roughness:.85,fog:false}),
      iron:new THREE.MeshStandardMaterial({color:0x303631,roughness:.68,fog:false}),
      marker:new THREE.MeshBasicMaterial({color:0xb7c1b8}),
    };
    this.textureGround();
    this.unitRod=new THREE.CylinderGeometry(1,1,1,7);
    this.unitSphere=new THREE.SphereGeometry(1,12,9);
    this.camX=0;
    this.lastX=1.2;
    this.night=-1;
    this.flow={value:0};
    this.waterNight={value:0};
    this.buildTerrain();
    this.buildForest();
    this.buildCanopy();
    this.buildProps();
    this.buildMist();
    this.buildGrain();
    this.buildCharacter();
    this.resizeObserver=new ResizeObserver(()=>this.resize());
    this.resizeObserver.observe(host);
    this.resize();
  }

  mesh(geometry,material,parent=this.scene) {
    const mesh=new THREE.Mesh(geometry,material);
    parent.add(mesh);
    return mesh;
  }

  sphere(x,y,z,sx,sy,sz,material,parent=this.scene) {
    const sphere=this.mesh(this.unitSphere,material,parent);
    sphere.position.set(x,y,z);sphere.scale.set(sx,sy,sz);
    return sphere;
  }

  box(x,y,z,sx,sy,sz,material,parent=this.scene) {
    const mesh=this.mesh(new THREE.BoxGeometry(sx,sy,sz),material,parent);
    mesh.position.set(x,y,z);
    return mesh;
  }

  shapeRod(rod,a,b,r) {
    rod.position.copy(a).lerp(b,.5);
    const direction=b.clone().sub(a);
    rod.quaternion.setFromUnitVectors(Y,direction.clone().normalize());
    rod.scale.set(r,direction.length(),r);
  }

  rod(a,b,r,material,parent=this.scene) {
    const mesh=this.mesh(this.unitRod,material,parent);
    this.shapeRod(mesh,a,b,r);
    return mesh;
  }

  textureGround() {
    this.basic.ground.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoil;');
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>', [
        'vec4 soil=vec4(transformed,1.);',
        '#ifdef USE_INSTANCING',
        'soil=instanceMatrix*soil;',
        '#endif',
        'vSoil=(modelMatrix*soil).xyz;',
        '#include <project_vertex>',
      ].join('\n'));
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>', [
        '#include <common>',
        'varying vec3 vSoil;',
        'float grit(vec3 x){return fract(sin(dot(x,vec3(12.9898,73.32,32.47)))*43758.54);}',
        'float soilNoise(vec3 p){vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);',
        'return mix(mix(mix(grit(i),grit(i+vec3(1,0,0)),f.x),mix(grit(i+vec3(0,1,0)),grit(i+vec3(1,1,0)),f.x),f.y),',
        'mix(mix(grit(i+vec3(0,0,1)),grit(i+vec3(1,0,1)),f.x),mix(grit(i+vec3(0,1,1)),grit(i+vec3(1,1,1)),f.x),f.y),f.z);}',
      ].join('\n'));
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'float stone=soilNoise(vSoil*vec3(4.,8.,4.))*.56+soilNoise(vSoil*22.)*.29+soilNoise(vSoil*64.)*.15;',
        'float top=exp(-abs(vSoil.y)*3.6);',
        'diffuseColor.rgb *= .43+stone*.89 + top*.25;',
      ].join('\n'));
    };
  }

  buildGrain() {
    const tile=document.createElement('canvas');tile.width=tile.height=128;
    const ctx=tile.getContext('2d'),grain=ctx.createImageData(128,128);
    for(let i=0;i<grain.data.length;i+=4){
      const light=this.random()>.49?239:14;
      grain.data[i]=grain.data[i+1]=grain.data[i+2]=light;grain.data[i+3]=this.random()*61;
    }
    ctx.putImageData(grain,0,0);
    const layer=document.createElement('div');layer.className='journey-grain';
    layer.style.backgroundImage='url('+tile.toDataURL()+')';
    this.host.append(layer);
  }

  buildTerrain() {
    const spans=[[-22,15.7],[25,42],[51.6,112]];
    for(const [left,right] of spans){
      const outline=new THREE.Shape();
      outline.moveTo(left,-5);
      outline.lineTo(left,0);
      for(let x=left+.45;x<right;x+=.45)outline.lineTo(x,(this.random()-.55)*.08);
      outline.lineTo(right,0);
      outline.lineTo(right-.17,-.58);
      outline.lineTo(right+.28,-1.8);
      outline.lineTo(right+.42,-5);
      outline.closePath();
      const bank=this.mesh(new THREE.ExtrudeGeometry(outline,{depth:5.2,bevelEnabled:false}),this.basic.ground);
      bank.position.z=-3.85;

      const stoneGeometry=new THREE.IcosahedronGeometry(1,1);
      const stones=new THREE.InstancedMesh(stoneGeometry,this.basic.ground,Math.ceil((right-left)*2));
      const object=new THREE.Object3D();
      for(let i=0;i<stones.count;i++){
        object.position.set(left+this.random()*(right-left),-.15-this.random()*1.30,1.07+this.random()*.18);
        object.scale.set(.25+this.random()*.60,.11+this.random()*.29,.12+this.random()*.25);
        object.rotation.set(this.random(),this.random()*5,this.random());
        object.updateMatrix();
        stones.setMatrixAt(i,object.matrix);
      }
      this.scene.add(stones);
    }

    const blades=[];
    for(const [start,end] of spans){
      for(let i=0;i<(end-start)*14;i++){
        const x=start+this.random()*(end-start),z=.72+this.random()*.6;
        const len=.07+Math.pow(this.random(),2)*.41,w=.024+this.random()*.043;
        blades.push(x-w,-.03,z,x+w,-.03,z,x+(this.random()-.5)*len,len,z);
      }
    }
    const grass=new THREE.BufferGeometry();
    grass.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));
    this.mesh(grass,this.basic.grass);

    const water=new THREE.ShaderMaterial({
      uniforms:{clock:this.flow,night:this.waterNight},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;uniform float clock,night;void main(){float wave=sin(v.y*64.+sin(v.x*24.+clock*.65)*2.2-clock*.7);float fade=exp(-pow((v.x-.46)*3.2,2.));float b=mix(.14,.068,night)+fade*.122+wave*.011*fade;gl_FragColor=vec4(vec3(b*.95,b,b*.97),1.);}',
    });
    for(const [x,width,depth] of [[20.4,10.8,-.88],[46.8,12,-3.1]]){
      const patch=this.mesh(new THREE.PlaneGeometry(width,12),water);
      patch.rotateX(-Math.PI/2);patch.position.set(x,depth,-3.55);
      const cut=new THREE.ShaderMaterial({
        uniforms:{night:this.waterNight},
        vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 v;uniform float night;void main(){float side=exp(-pow((v.x-.46)*3.2,2.));float top=pow(v.y,5.);float c=.036+(mix(.13,.068,night)+side*.112-.036)*top;gl_FragColor=vec4(vec3(c*.95,c,c*.97),1.);}',
      });
      const column=this.mesh(new THREE.PlaneGeometry(width,8),cut);
      column.position.set(x,depth-4.001,2.452);
    }
  }

  buildForest() {
    this.forestLayers=[];
    const bands=[
      {z:-34,step:3.4,color:0x707674,dark:0x383d3a},
      {z:-23,step:5.4,color:0x626965,dark:0x2e3330},
      {z:-13,step:7.1,color:0x4e5550,dark:0x202623},
      {z:-6,step:13.3,color:0x303632,dark:0x131714},
    ];
    const geometry=new THREE.CylinderGeometry(.70,1,1,9,3);
    const dummy=new THREE.Object3D();
    for(const band of bands){
      const parts=[];
      const add=(a,b,r,bend=.09)=>{
        const mid=a.clone().lerp(b,.53);
        mid.x+=(this.random()-.5)*a.distanceTo(b)*bend;
        mid.z+=(this.random()-.5)*a.distanceTo(b)*bend;
        const overlap=mid.clone().lerp(a,.045);
        parts.push({a,b:mid,r},{a:overlap,b,r:r*.70});
      };
      for(let x=-27;x<129;x+=band.step){
        const z=band.z+(this.random()-.5)*5,root=x+(this.random()-.5)*band.step;
        const h=4.2+this.random()*8,lean=(this.random()-.5)*1.9;
        const base=vec(root,-4.5,z),joint=vec(root+lean*.52,h*.46,z-.25),top=vec(root+lean,h,z-.54);
        const thick=(.1+this.random()*.26)*(band.z> -8?1.8:1);
        add(base,joint,thick);add(joint,top,thick*.49);
        for(let n=0;n<3+Math.floor(this.random()*2.7);n++){
          const level=.31+n*.133+this.random()*.115,side=this.random()>.5?1:-1,span=(.43+this.random()*2.1)*side;
          const a=vec(root+lean*level,h*level,z-.3);
          const b=vec(a.x+span,a.y+.6+this.random()*1.15,a.z+(this.random()-.5)*1.3);
          add(a,b,thick*.29);add(b,vec(b.x+span*.48,b.y+.63,b.z-.3),thick*.13);
          add(b,vec(b.x+span*(this.random()-.29),b.y+.38+this.random()*.98,b.z+.3),thick*.10);
          if(band.z>-26){
            add(b,vec(b.x+span*.48,b.y+.29,b.z+.16),thick*.063);
            add(b,vec(b.x-span*.12,b.y+.88,b.z-.45),thick*.07);
          }
        }
        if(band.z>-8){
          for(const sign of [-1,1])add(vec(root+sign*thick,.1,z),vec(root+sign*(.7+this.random()),-.59,z+1.05),thick*.8);
        }
      }
      const material=new THREE.MeshBasicMaterial({color:band.color});
      const batch=new THREE.InstancedMesh(geometry,material,parts.length);
      parts.forEach((part,i)=>{
        this.shapeRod(dummy,part.a,part.b,part.r);
        dummy.updateMatrix();
        batch.setMatrixAt(i,dummy.matrix);
      });
      this.scene.add(batch);
      this.forestLayers.push({material,day:new THREE.Color(band.color),dark:new THREE.Color(band.dark)});
    }
    const near=new THREE.MeshStandardMaterial({color:0x0c100e,fog:false,roughness:1,side:THREE.DoubleSide});
    for(const [x,z] of [[-4.7,3.6],[27.1,-1.8],[56.8,-2.2],[81.6,-1.7],[101,4.3]]){
      const trunk=[vec(x,-1.1,z),vec(x-.26,1.4,z-.13),vec(x-.62,3.65,z-.24),
        vec(x-.32,5.97,z-.37),vec(x+.14,9.5,z-.61)];
      this.organicTube(trunk,t=>.18+.51*(1-t)**1.5+.045*Math.sin(t*36),near,this.scene,34,13);
      for(const side of [-1,1]){
        const root=[vec(x-.13,.32,z),vec(x+side*.68,-.025,z+.41),vec(x+side*1.33,-.42,z+.6),vec(x+side*1.9,-.78,z+.91)];
        this.organicTube(root,t=>.007+.31*(1-t)**1.4,near,this.scene,18,9);
        const fork=[vec(x-.37,4.72,z-.3),vec(x+side*.68,5.23,z-.33),vec(x+side*1.53,5.39,z-.21),
          vec(x+side*2.61,5.93+side*.36,z-.35),vec(x+side*3.69,6.54+side*.34,z-.61)];
        this.organicTube(fork,t=>.008+.19*(1-t)**1.26,near,this.scene,22,9);
        const twig=[fork[2].clone(),vec(x+side*2.04,6.06,z-.23),vec(x+side*2.75,6.26,z-.43),vec(x+side*3.22,6.71,z-.58)];
        this.organicTube(twig,t=>.004+.073*(1-t),near,this.scene,17,7);
      }
    }
  }

  buildCanopy() {
    const texture=new THREE.TextureLoader().load('./assets/journey-forest-haze.webp');
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.wrapS=THREE.MirroredRepeatWrapping;
    const canopy=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{canopy:{value:texture},night:this.waterNight},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:[
        'varying vec2 v;uniform sampler2D canopy;uniform float night;',
        'void main(){',
        'vec3 photo=texture2D(canopy,vec2(v.x*2.85,v.y)).rgb;',
        'float alpha=.86*smoothstep(0.,.28,v.y);',
        'vec3 shade=photo*mix(1.04,.38,night);',
        'gl_FragColor=vec4(shade,alpha);',
        '#include <colorspace_fragment>',
        '}',
      ].join('\n'),
    });
    const plate=this.mesh(new THREE.PlaneGeometry(186,42),canopy);
    plate.position.set(46,12,-26.1);
    plate.renderOrder=1;
  }

  buildMist() {
    const canvas=document.createElement('canvas');
    canvas.width=128;canvas.height=128;
    const ctx=canvas.getContext('2d');
    const gradient=ctx.createRadialGradient(64,64,2,64,64,63);
    gradient.addColorStop(0,'rgba(237,240,237,.58)');
    gradient.addColorStop(.43,'rgba(224,230,225,.29)');
    gradient.addColorStop(1,'rgba(210,215,213,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
    const texture=new THREE.CanvasTexture(canvas);
    this.mist=[];
    for(let i=0;i<20;i++){
      const material=new THREE.SpriteMaterial({map:texture,transparent:true,opacity:.42,depthWrite:false,fog:false});
      const sprite=new THREE.Sprite(material);
      const x=-12+i*6.7,z=-9-(i%4)*4,y=.4+(i%6)*.92;
      sprite.renderOrder=2;
      sprite.position.set(x,y,z);sprite.scale.set(14+i%3*4,3.7+i%4*2,1);
      this.scene.add(sprite);
      this.mist.push({sprite,x,y});
    }
  }

  organicTube(points, profile, material, parent=this.scene, rings=26, sides=10) {
    // Keep the same mesh while the joints move. Normals follow the curved surface.
    const curve=new THREE.CatmullRomCurve3(points,false,'centripetal');
    const vertices=new Float32Array((rings+1)*sides*3);
    const normals=new Float32Array(vertices.length);
    const indices=[];
    for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position',new THREE.BufferAttribute(vertices,3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3).setUsage(THREE.DynamicDrawUsage));
    const mesh=this.mesh(geometry,material,parent);
    mesh.frustumCulled=false;
    const center=new THREE.Vector3(),tangent=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3();
    const reference=vec(0,0,1);
    const update=()=>{
      for(let i=0;i<=rings;i++){
        const t=i/rings;
        curve.getPoint(t,center);curve.getTangent(t,tangent);
        right.crossVectors(reference,tangent);
        if(right.lengthSq()<.0001)right.crossVectors(Y,tangent);
        right.normalize();up.crossVectors(tangent,right).normalize();
        const radius=profile(t);
        for(let j=0;j<sides;j++){
          const angle=j/sides*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle);
          const k=3*(i*sides+j);
          const nx=right.x*c+up.x*s,ny=right.y*c+up.y*s,nz=right.z*c+up.z*s;
          vertices[k]=center.x+radius*nx;
          vertices[k+1]=center.y+radius*ny;
          vertices[k+2]=center.z+radius*nz;
          normals[k]=nx;normals[k+1]=ny;normals[k+2]=nz;
        }
      }
      geometry.attributes.position.needsUpdate=true;
      geometry.attributes.normal.needsUpdate=true;
    };
    update();
    return {mesh,points,update};
  }

  splitLog() {
    const group=new THREE.Group();
    this.scene.add(group);
    const sides=20,rings=59,positions=[],indices=[];
    const endCuts=[
      0,.22,.10,.29,.41,.20,.04,.17,.28,.11,.09,.24,.19,.04,.37,.15,.08,.23,.31,.12,
    ];
    for(let i=0;i<=rings;i++){
      const t=i/rings;
      for(let j=0;j<sides;j++){
        const angle=j/sides*Math.PI*2;
        const flare=Math.max(0,(Math.abs(t-.5)-.38)/.12);
        const gouge=flare*flare*(endCuts[j]-.14);
        const endSign=t<.5?-1:1;
        const bark=.024*Math.sin(angle*7+.63*Math.sin(t*37))+.012*Math.sin(angle*13+t*16);
        const r=.267-.065*t+bark+.030*Math.sin(t*19)+flare*.034;
        const x=-5.4+10.8*t+endSign*gouge;
        const bend=.033*Math.sin(t*9.5)+.027*Math.sin(t*24);
        positions.push(x,Math.cos(angle)*r+bend,Math.sin(angle)*r*.86);
      }
    }
    for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
    for(const i of [0,rings]){
      const center=positions.length/3;
      positions.push(i===0?-5.37:5.37,0,0);
      for(let j=0;j<sides;j++){
        const a=i*sides+j,b=i*sides+(j+1)%sides;
        indices.push(center,i===0?b:a,i===0?a:b);
      }
    }
    const surface=new THREE.BufferGeometry();
    surface.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));surface.setIndex(indices);
    surface.computeVertexNormals();
    const bark=new THREE.MeshStandardMaterial({color:0x292d27,roughness:1,side:THREE.DoubleSide,fog:false});
    bark.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBark;');
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBark=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBark;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',[
        '#include <color_fragment>',
        'float a=atan(vBark.z,vBark.y);',
        'float furrow=.5+.5*sin(a*29.+sin(vBark.x*4.+a*3.)*1.7+sin(vBark.x*.9+a*6.)*.58);',
        'float sliver=pow(max(0.,sin(a*61.+vBark.x*.65)),9.);',
        'diffuseColor.rgb*=.56+.39*furrow+.13*sliver;',
      ].join('\n'));
    };
    this.mesh(surface,bark,group);
    for(const [x,d,z] of [[-4.8,-1,.02],[-3.15,-1,-.14],[.78,1,.09],[3.54,1,-.12],[4.94,1,.10]]){
      const length=Math.abs(x)>4.5?.43:.68;
      const points=[vec(x,.077,z),vec(x+d*length*.37,.25,z+.012),vec(x+d*length,.34,z-.026)];
      this.organicTube(points,t=>.003+.100*Math.pow(1-t,1.1),bark,group,13,7);
    }
    return group;
  }

  makeSpider() {
    this.spider=new THREE.Group();
    this.scene.add(this.spider);
    const velvet=new THREE.MeshStandardMaterial({color:0x131613,roughness:.96,fog:false,side:THREE.DoubleSide});
    const chitin=new THREE.MeshStandardMaterial({color:0x191b17,roughness:.88,fog:false,side:THREE.DoubleSide});
    const abdomen=new THREE.SphereGeometry(1,23,16);
    const skin=abdomen.attributes.position;
    for(let i=0;i<skin.count;i++){
      const x=skin.getX(i),y=skin.getY(i),z=skin.getZ(i);
      const shape=.96+.045*Math.sin(y*8+x*6)+.022*Math.sin(z*21-y*5);
      skin.setXYZ(i,x*shape,y*shape,z*shape);
    }
    abdomen.computeVertexNormals();
    const body=this.mesh(abdomen,velvet,this.spider);
    body.scale.set(.74,.48,.53);body.position.set(.38,.08,0);body.rotation.z=.18;
    this.sphere(-.48,-.03,0,.38,.27,.39,chitin,this.spider);
    this.sphere(-.19,-.027,0,.22,.18,.245,chitin,this.spider);
    for(const side of [-1,1]){
      const palp=[vec(-.61,-.13,side*.18),vec(-.88,-.22,side*.27),vec(-.99,-.38,side*.24),vec(-.89,-.46,side*.17)];
      this.organicTube(palp,t=>.002+.049*(1-t),velvet,this.spider,15,8);
    }

    this.legs=Array.from({length:8},(_,i)=>{
      const points=[vec(0,0,0),vec(.18,.23,.52),vec(.46,.51,.81),vec(.68,.06,1.0),vec(.95,-.9,1.11),vec(1.14,-1.72,1.23)];
      const tube=this.organicTube(points,t=>.004+.091*Math.pow(1-t,1.05)+.013*Math.exp(-Math.pow((t-.39)*10,2)),chitin,this.spider,24,8);
      return {...tube,side:i%2?1:-1,ordinal:Math.floor(i/2)};
    });

    this.silk=this.rod(vec(73,6,-2),vec(73,3,-1),.009,new THREE.MeshBasicMaterial({color:0x979d94,transparent:true,opacity:.31}));
    const shadow=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{strength:{value:0}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;uniform float strength;void main(){vec2 p=(v-.5)*2.;float s=exp(-dot(p,p)*3.9)*(1.-smoothstep(.72,1.,length(p)));gl_FragColor=vec4(0.,0.,0.,s*strength);}',
    });
    this.spiderShadow=this.mesh(new THREE.PlaneGeometry(6.9,3.5),shadow);
    this.spiderShadow.rotation.x=-Math.PI/2;
  }

  buildProps() {
    const {ground,wood,iron,silhouette,marker}=this.basic;
    this.log=this.splitLog();
    this.log.position.set(20.35,.01,0);
    this.sphere(20.35,-.49,0,.48,.47,.51,ground);
    this.rod(vec(13.4,-.12,-.48),vec(14.28,3.12,-.48),.13,wood);
    this.rod(vec(14.25,3.06,-.48),vec(16.65,2.78,-.48),.11,wood);
    this.weight=this.box(16.6,2.05,-.4,.48,.57,.42,iron);
    this.weightRope=this.rod(vec(16.6,2.8,-.4),vec(16.6,2,-.4),.019,iron);
    const latch=this.rod(vec(14.25,.08,.25),vec(14.55,.65,.25),.045,iron);
    latch.rotation.y=.1;
    this.sphere(14.55,.65,.25,.075,.075,.055,marker);

    for(const z of [-2.0,.22]){
      this.rod(vec(40.75,-.2,z),vec(44.3,6.1,z),.17,wood);
      this.rod(vec(52.55,-.2,z),vec(49.25,6.02,z),.17,wood);
      this.rod(vec(44.15,5.95,z),vec(49.65,5.92,z),.14,wood);
    }
    this.rod(vec(SWING.x,5.85,-2.28),vec(SWING.x,SWING.y,.23),.12,wood);
    this.swing=new THREE.Group();
    this.swing.position.set(SWING.x,SWING.y,.10);
    this.scene.add(this.swing);
    this.rod(vec(0,0,0),vec(0,-SWING.length+.36,0),.024,iron,this.swing);
    const ring=this.mesh(new THREE.TorusGeometry(.36,.048,7,30),iron,this.swing);
    ring.position.y=-SWING.length;

    const trees=[
      {x:67.4,z:-3.8,h:7.15,lean:-.42,r:.27},
      {x:75.6,z:-4.8,h:9.8,lean:.65,r:.49},
      {x:80.4,z:-3.9,h:8.15,lean:-1.1,r:.40},
    ];
    for(const {x,z,h,lean,r} of trees){
      const trunk=[vec(x,-.71,z),vec(x+lean*.46,h*.28,z+.21),vec(x+lean*.73,h*.61,z-.28),vec(x+lean,h,z-.47)];
      this.organicTube(trunk,t=>.078+r*(1-t)**1.6,wood,this.scene,31,11);
      for(const side of [-1,1]){
        this.organicTube([vec(x,.13,z),vec(x+side*.69,-.23,z+.69),vec(x+side*1.32,-.61,z+.88)],
          t=>.008+r*.58*(1-t),wood,this.scene,15,7);
        this.organicTube([trunk[2].clone(),vec(x+side*1.1,h*.66,z-.25),
          vec(x+side*2.35,h*.732,z-.46),vec(x+side*3.3,h*.83,z-.93)],
          t=>.01+r*.5*(1-t)**1.3,wood,this.scene,24,9);
      }
    }
    this.rod(vec(65.8,0,.18),vec(65.8,1.36,.18),.057,wood);
    this.rod(vec(65.8,1.3,.18),vec(66.05,1.3,.18),.06,wood);
    this.bell=this.mesh(new THREE.CylinderGeometry(.078,.20,.27,12),iron);
    this.bell.position.set(66.06,1.19,.18);
    this.sphere(66.06,1.04,.18,.044,.045,.044,marker);

    this.makeSpider();

    for(const item of milestones){
      this.rod(vec(item.x,-.1,-.38),vec(item.x,.56,-.38),.047,wood);
      const band=this.mesh(new THREE.TorusGeometry(.085,.017,5,16),marker);
      band.position.set(item.x,.66,-.35);
      this.sphere(item.x,.56,-.34,.053,.022,.029,iron);
    }
    this.eggMeshes=EGGS.map((egg,i)=>{
      const rock=this.sphere(egg.x,.09,.18,.30,.17,.20,ground);
      const mark=this.sphere(egg.x-.04,.207,.20,.046,.016,.038,marker);
      mark.rotation.z=i*.92;
      return {rock,mark};
    });
    this.rod(vec(95.2,-.02,-.4),vec(95.2,1.73,-.4),.068,wood);
    this.box(95.07,1.65,-.36,.4,.22,.09,iron);
  }

  profile(points, depth, material, parent, offset=0) {
    const shape=new THREE.Shape();
    shape.moveTo(...points[0]);
    for(const point of points.slice(1)){
      if(point.length===2)shape.lineTo(...point);
      else shape.quadraticCurveTo(...point);
    }
    shape.closePath();
    const geometry=new THREE.ExtrudeGeometry(shape,{
      depth,bevelEnabled:true,bevelSegments:2,bevelSize:.012,bevelThickness:.012,curveSegments:7,
    });
    geometry.translate(0,0,offset-depth/2);
    return this.mesh(geometry,material,parent);
  }

  buildCharacter() {
    const cloth=(color,roughness=.91)=>new THREE.MeshStandardMaterial({color,roughness,fog:false});
    const jacket=cloth(0x202221), hood=cloth(0x1a1c1a), folds=cloth(0x2a2d2a);
    const backpack=cloth(0x262825), trousers=cloth(0x191c1a), shoes=cloth(0x171916);
    const sole=cloth(0x323531), face=cloth(0x2a2a28), hair=cloth(0x101210);
    const earMetal=cloth(0x6d736c,.53), earCushion=cloth(0x181b18,.75);
    this.explorer=new THREE.Group();
    this.explorer.scale.setScalar(.86);
    this.scene.add(this.explorer);

    this.torso=new THREE.Group();
    this.explorer.add(this.torso);
    // Tailored shoulder and waist, with the folded hood visible from profile.
    this.profile([
      [-.151,.708],[-.157,.826,-.153,.989],[-.150,1.107,-.094,1.205],
      [.034,1.242,.100,1.164],[.142,1.099,.114,1.001],
      [.103,.890,.135,.739],[.048,.707],[-.104,.685],
    ],.253,jacket,this.torso);
    this.profile([
      [-.157,1.185],[-.134,1.238,-.102,1.238],[-.011,1.185],[.059,1.140],
      [-.024,1.125],[-.116,1.111],[-.187,1.143],
    ],.26,hood,this.torso);
    this.profile([
      [-.147,.727],[.123,.745],[.130,.710],[.039,.685],[-.113,.675],
    ],.214,hood,this.torso);
    this.profile([
      [.019,.911],[.106,.923],[.114,.851],[.070,.822],[.013,.838],
    ],.015,folds,this.torso,.131);
    this.profile([
      [-.164,1.129],[-.242,1.142,-.264,1.053],[-.275,.993,-.272,.851],
      [-.244,.808,-.182,.811],[-.143,.818],[-.143,1.099],
    ],.21,backpack,this.torso);
    this.profile([
      [-.247,1.072],[-.190,1.084],[-.167,1.040],[-.179,1.011],[-.249,1.024],
    ],.018,folds,this.torso,.11);

    this.head=new THREE.Group();
    this.torso.add(this.head);
    this.profile([
      [-.096,1.181],[-.103,1.228],[-.135,1.304,-.129,1.385],[-.116,1.469,-.047,1.492],
      [.047,1.492], [.112,1.468,.116,1.429],[.122,1.397],[.153,1.362],
      [.130,1.345],[.134,1.326],[.119,1.315],[.117,1.281,.089,1.265],
      [.031,1.26],[.018,1.2],
    ],.185,face,this.head);
    this.profile([
      [-.141,1.328],[-.151,1.432,-.099,1.459],[-.104,1.503],[-.057,1.513],
      [-.035,1.542],[.009,1.532],[.045,1.550],[.063,1.517],[.099,1.522],
      [.123,1.484],[.149,1.464],[.121,1.453],[.121,1.421],
      [.091,1.443],[.082,1.406],[.061,1.428],[.044,1.399],
      [-.004,1.418],[-.042,1.354],[-.079,1.319],
    ],.196,hair,this.head);

    const headband=new THREE.CatmullRomCurve3([
      vec(-.049,1.393,-.103),vec(-.051,1.485,-.083),vec(-.051,1.534,0),
      vec(-.051,1.485,.083),vec(-.049,1.393,.103),
    ]);
    this.mesh(new THREE.TubeGeometry(headband,16,.012,5,false),earMetal,this.head);
    for(const side of [-1,1]){
      const z=side*.109;
      const cup=this.mesh(new THREE.CylinderGeometry(.068,.074,.043,18),earCushion,this.head);
      cup.rotateX(Math.PI/2);cup.scale.x=.86;cup.position.set(-.054,1.38,z);
      const casing=this.mesh(new THREE.CylinderGeometry(.059,.059,.016,18),earMetal,this.head);
      casing.rotateX(Math.PI/2);casing.scale.x=.86;casing.position.set(-.054,1.38,z+side*.023);
      const pad=this.mesh(new THREE.CylinderGeometry(.048,.050,.016,16),earCushion,this.head);
      pad.rotateX(Math.PI/2);pad.scale.x=.86;pad.position.set(-.054,1.38,z+side*.034);
    }
    for(const side of [-1,1]){
      const strap=new THREE.CatmullRomCurve3([
        vec(-.194,1.078,side*.092),vec(-.090,1.195,side*.106),vec(.003,1.161,side*.128),
        vec(.025,.991,side*.138),vec(-.054,.848,side*.139),vec(-.161,.831,side*.119),
      ]);
      this.mesh(new THREE.TubeGeometry(strap,16,.012,6,false),backpack,this.torso);
    }

    const taper=new THREE.CylinderGeometry(.71,1,1,10);
    this.limbs=Array.from({length:2},()=>{
      const leg=[this.mesh(taper,trousers,this.explorer),this.mesh(taper,trousers,this.explorer)];
      const arm=[this.mesh(taper,jacket,this.explorer),this.mesh(taper,jacket,this.explorer)];
      const fist=this.sphere(0,0,0,.038,.055,.032,face,this.explorer);
      const shoe=new THREE.Group();
      this.explorer.add(shoe);
      this.profile([
        [-.041,.023],[-.045,.080],[-.018,.120],[.043,.108],[.059,.074],
        [.151,.063,.159,.032],[.135,.022],
      ],.091,shoes,shoe);
      this.profile([[-.046,.009],[-.046,.027],[.154,.027],[.150,.008]],.102,sole,shoe);
      return {leg,arm,fist,shoe};
    });
  }

  animateExplorer(p,t,reduce) {
    const speed=Math.min(1,Math.abs(p.vx)/5);
    const gait=reduce?0:t*11.8;
    const crouch=p.crouch?.27:0;
    const bob=p.grounded&&!reduce?Math.abs(Math.sin(gait))*speed*.027:0;
    this.explorer.position.set(p.x,p.y+bob,0);
    this.explorer.rotation.y=p.facing<0?Math.PI:0;
    this.torso.position.y=-crouch;
    this.torso.rotation.z=p.onSwing?.11:p.crouch?-.24:-.08*speed;
    this.head.rotation.z=p.onSwing?-.11:p.crouch?.13:.017*speed*Math.cos(gait);
    this.limbs.forEach(({leg,arm,fist,shoe},i)=>{
      const z=i===0?-.081:.081;
      const step=Math.sin(gait+i*Math.PI)*speed*.25+(i?-.066:.077)*(1-speed);
      const hip=vec(-.017,.713-crouch*.82,z);
      const knee=vec(p.onSwing?.19:p.crouch?.22:step*.65,.414-crouch*.51,z);
      const foot=vec(p.onSwing?.12:p.grounded?step:-.055,p.onSwing?.09:p.grounded?Math.max(0,step)*.46:.18,z);
      this.shapeRod(leg[0],hip,knee,.066);
      this.shapeRod(leg[1],knee,foot.clone().add(vec(0,.076,0)),.053);
      shoe.position.copy(foot);
      shoe.rotation.z=p.onSwing?-.29:p.grounded?step*1.03:-.25;
      const sleeve=vec(-.027,1.154-crouch,z*1.78);
      const elbow=vec(p.onSwing?.19:-step*.78+.011,.94-crouch+(p.onSwing?.42:0),z*1.84);
      const hand=vec(p.onSwing?.075:-step*.91+.03,.745-crouch+(p.onSwing?.70:0),z*1.89);
      this.shapeRod(arm[0],sleeve,elbow,.057);
      this.shapeRod(arm[1],elbow,hand,.044);
      fist.position.copy(hand);
    });
  }

  animateSpider(p,t,night,dt) {
    const drawn=p.bellTime>0;
    const desiredX=drawn?63.7:73.5;
    const desiredY=drawn?3.48:1.76+Math.sin(t*.83)*.056;
    if(!this.spiderReady){
      this.spider.position.set(desiredX,desiredY,-.36);
      this.spiderReady=true;
    }
    const spider=this.spider;
    const before=spider.position.x;
    spider.position.lerp(vec(desiredX,desiredY,drawn?-2.6:-.28),1-Math.exp(-dt*(drawn?1.56:1.12)));
    const velocity=(spider.position.x-before)/Math.max(dt,.001);
    const moving=clamp(Math.abs(velocity)*.35,0,1);
    const climb=clamp((spider.position.y-1.82)/1.5,0,1);
    const scale=1+night*.145;
    spider.scale.setScalar(scale);

    this.silk.visible=climb>.1;
    if(this.silk.visible)this.shapeRod(this.silk,vec(67.3,5.25,-4.25),spider.position.clone(),.009);
    this.spiderShadow.position.set(spider.position.x,.025,spider.position.z);
    this.spiderShadow.material.uniforms.strength.value=.46*(1-climb);
    this.legs.forEach(({side,ordinal,points,update})=>{
      const spread=(ordinal-1.5)*.57;
      const phase=t*(5.6+moving*4.6)+ordinal*1.61+(side>0?Math.PI:0);
      const step=Math.sin(phase)*(.13+moving*.62),lift=Math.pow(Math.max(0,Math.cos(phase)),2)*(.045+moving*.46);
      const endpoint=-spider.position.y/scale+.045+lift+climb*.61;
      const reach=1.075+ordinal*.12;
      points[0].set(spread*.51-.13,-.035,side*.235);
      points[1].set(spread*.88-.16,.35+step*.11,side*.55);
      points[2].set(spread*1.43-.11,.62+Math.sin(phase)*.095,side*.80);
      points[3].set(spread*1.97+step*.31,-.18+climb*.28,side*.94);
      points[4].set(spread*2.38+step*.66,endpoint*.65+.06,side*reach*.94);
      points[5].set(spread*2.67+step,endpoint,side*reach);
      update();
    });
  }

  resize() {
    const {clientWidth:w,clientHeight:h}=this.host;
    if(!w||!h)return;
    const aspect=w/h;
    const width=aspect<1.2?Math.max(6.4,5.65*aspect):5.65*aspect;
    const height=width/aspect;
    this.camera.left=-width;this.camera.right=width;
    this.camera.top=height;this.camera.bottom=-height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w,h,false);
  }

  render(p,{t,night,dt,reduce,peek}) {
    if(night!==this.night){
      this.night=night;
      const day=new THREE.Color(0x929692),dark=new THREE.Color(0x4a4f4d);
      this.scene.fog.color.copy(day).lerp(dark,night);
      this.scene.fog.density=.033+night*.024;
      this.ambient.intensity=1.62-night*.55;
      this.light.intensity=2.6-night*.82;
      for(const layer of this.forestLayers)layer.material.color.copy(layer.day).lerp(layer.dark,night);
      this.waterNight.value=night;
    }

    this.flow.value=t;
    this.log.rotation.z=p.logAngle;
    this.weight.position.y=2.05-(.58-p.logAngle)*1.74;
    this.shapeRod(this.weightRope,vec(16.6,2.8,-.4),vec(16.6,this.weight.position.y,-.4),.019);
    this.swing.rotation.z=p.swingAngle;
    this.bell.rotation.z=p.bellTime>5.9?.35*Math.sin(t*27)*(p.bellTime-5.9):0;
    for(let i=0;i<this.eggMeshes.length;i++)this.eggMeshes[i].mark.visible=!p.eggs?.has(i);
    this.animateExplorer(p,t,reduce);
    this.animateSpider(p,t,night,dt);
    for(const {sprite,x,y} of this.mist){
      sprite.position.x=x+Math.sin(x*.09+t*.14)*.8;
      sprite.position.y=y+Math.sin(x*.13-t*.12)*.22;
      sprite.material.opacity=.35-night*.085;
    }

    const mobile=this.host.clientWidth<700;
    const target=p.x+(mobile?1.05:2.55);
    if(Math.abs(p.x-this.lastX)>8||!this.camX||reduce)this.camX=target;
    else this.camX+=(target-this.camX)*(1-Math.exp(-dt*4.9));
    this.lastX=p.x;
    const look=reduce?0:clamp(peek,-1,1);
    this.camera.position.set(this.camX+look*.62,4.14,17);
    this.camera.lookAt(this.camX,2.2,0);
    this.renderer.render(this.scene,this.camera);
  }
}
