import * as THREE from './vendor/three.module.js';
import {EGGS,SWING,shutterHeight,gust} from './journey-engine.js';
import {milestones} from './journey-data.js';
import {LAND,LAMPS,LAMP_ORDER,LIFT,terrainY} from './journey-route.js';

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
    this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:false,powerPreference:'high-performance'});
    this.resolutionScale=Math.min(devicePixelRatio||1,1.0);
    this.renderer.setPixelRatio(this.resolutionScale);
    this.averageFrame=1/60;
    this.frameSamples=0;
    this.rodAxis=new THREE.Vector3();
    this.dayFog=new THREE.Color(0xa9aeaa);
    this.darkFog=new THREE.Color(0x454b47);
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
    this.moreObstacles();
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
    const direction=this.rodAxis.subVectors(b,a);
    const length=direction.length();
    if(length>0)rod.quaternion.setFromUnitVectors(Y,direction.multiplyScalar(1/length));
    rod.scale.set(r,length,r);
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
    const spans=LAND;
    for(const [left,right] of spans){
      const outline=new THREE.Shape();
      outline.moveTo(left,-5);
      outline.lineTo(left,terrainY(left));
      for(let x=left+.45;x<right;x+=.45)outline.lineTo(x,terrainY(x)+(this.random()-.55)*.08);
      outline.lineTo(right,terrainY(right));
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
        const x=left+this.random()*(right-left);
        object.position.set(x,terrainY(x)-.15-this.random()*1.30,1.07+this.random()*.18);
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
        const x=start+this.random()*(end-start),z=.72+this.random()*.6,gy=terrainY(x);
        const len=.07+Math.pow(this.random(),2)*.41,w=.024+this.random()*.043;
        blades.push(x-w,gy-.03,z,x+w,gy-.03,z,x+(this.random()-.5)*len,gy+len,z);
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
    for(const [x,width,depth] of [[5.14,2.44,-.79],[20.4,10.8,-.88],[46.8,12,-3.1],[92.65,3.74,-1.9]]){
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
      const chunks=new Map();
      for(const part of parts){
        const key=Math.floor((part.a.x+part.b.x)*.5/16);
        if(!chunks.has(key))chunks.set(key,[]);
        chunks.get(key).push(part);
      }
      for(const items of chunks.values()){
        const batch=new THREE.InstancedMesh(geometry,material,items.length);
        items.forEach((part,i)=>{
          this.shapeRod(dummy,part.a,part.b,part.r);
          dummy.updateMatrix();
          batch.setMatrixAt(i,dummy.matrix);
        });
        batch.computeBoundingSphere();
        this.scene.add(batch);
      }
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
    for(let i=0;i<14;i++){
      const material=new THREE.SpriteMaterial({map:texture,transparent:true,opacity:.42,depthWrite:false,fog:false});
      const sprite=new THREE.Sprite(material);
      const x=-8+i*10.0,z=-9-(i%4)*4,y=.4+(i%6)*.92;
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
    geometry.computeBoundingSphere();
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
      tube.mesh.frustumCulled=false;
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
      const y=terrainY(item.x);
      this.rod(vec(item.x,y-.1,-.38),vec(item.x,y+.56,-.38),.047,wood);
      const band=this.mesh(new THREE.TorusGeometry(.085,.017,5,16),marker);
      band.position.set(item.x,y+.66,-.35);
      this.sphere(item.x,y+.56,-.34,.053,.022,.029,iron);
    }
    this.eggMeshes=EGGS.map((egg,i)=>{
      const rock=this.sphere(egg.x,.09,.18,.30,.17,.20,ground);
      const mark=this.sphere(egg.x-.04,.207,.20,.046,.016,.038,marker);
      mark.rotation.z=i*.92;
      return {rock,mark};
    });
    this.rod(vec(118,-.02,-.4),vec(118,1.73,-.4),.068,wood);
    this.box(117.87,1.65,-.36,.4,.22,.09,iron);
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

  moreObstacles() {
    const {wood,ground,iron,marker}=this.basic;
    const rope=(a,b,r)=>this.rod(a,b,r,iron);
    const post=(x,z,y=0,h=1.9)=>this.organicTube([
      vec(x,y-.12,z),vec(x+.05,y+h*.51,z-.06),vec(x-.04,y+h,z),
    ],t=>.085+.048*(1-t),wood,this.scene,10,7);
    const portal=(x,h,z=-.24)=> {
      post(x,-1.04,0,h+.52);post(x,z+.89,0,h+.47);
      this.box(x,h+.41,-.25,.3,.18,1.85,wood);
    };
    const grate=(x,y,width=1.54)=>{
      const group=new THREE.Group();group.position.set(x,y,0);this.scene.add(group);
      for(let i=0;i<5;i++)this.box(0,0,(i-2)*width/5,.18,1.45,.132,wood,group);
      for(const bar of [-.49,.49])this.box(.026,bar,0,.12,.078,width,iron,group);
      return group;
    };

    for(const [side,x] of [[1,4],[-1,6.35]]){
      for(let n=0;n<4;n++)this.organicTube([
        vec(x+side*.09,-.14-n*.09,.99+n*.05),
        vec(x-side*(.08+n*.04),-.39-n*.11,1.17+n*.025),
        vec(x-side*(.13+n*.081),-.52-n*.17,1.32+n*.01),
      ],t=>.005+.056*(1-t),wood,this.scene,10,6);
    }
    for(const z of [-.84,-.09]){
      this.organicTube([vec(7.93,-.44,z-.42),vec(8.24,1.09,z),vec(8.71,1.15,z-.06),
        vec(9.33,1.00,z+.03),vec(10.16,1.14,z),vec(10.73,.78,z-.31),vec(11.18,-.49,z-.55)],
        t=>.093+.21*(1-t)**1.45+.025*Math.sin(t*16),wood,this.scene,32,11);
    }
    this.organicTube([vec(8.17,-.18,-1.05),vec(8.05,.81,-1.10),vec(7.85,2.37,-1.31),vec(7.64,3.91,-1.6)],
      t=>.06+.27*(1-t)**1.5,wood,this.scene,28,10);

    this.crate=new THREE.Group();this.scene.add(this.crate);
    this.box(0,.38,0,.88,.76,.77,wood,this.crate);
    for(const side of [-1,1]){
      this.box(side*.38,.38,.395,.071,.77,.029,iron,this.crate);
      this.box(0,.38+side*.32,.395,.89,.069,.029,iron,this.crate);
    }
    const band=this.box(0,.38,.402,1.00,.082,.035,iron,this.crate);band.rotation.z=.677;
    this.plate=this.box(31.43,.035,0,1.09,.081,1.05,iron);
    portal(32.26,1.93);
    this.wicket=grate(32.26,.68);

    this.deck=new THREE.Group();this.scene.add(this.deck);this.deck.position.set(35.96,0,0);
    for(let i=0;i<9;i++){
      const x=(i-4)*.268;
      const board=this.box(x,-.082,0,.237,.094,1.58,wood,this.deck);
      board.rotation.z=(this.random()-.5)*.085;
      board.rotation.y=(this.random()-.5)*.065;
    }
    for(const z of [-.56,.56]){
      rope(vec(34.7,-.06,z),vec(35.96,-.36,z),.043);
      rope(vec(35.96,-.36,z),vec(37.22,-.06,z),.043);
    }

    portal(56.0,2.08);portal(57.31,2.08);
    this.shutter=grate(56.1,.69);
    this.shutterLink=rope(vec(55.9,2.35,.51),vec(56.08,1.36,.51),.021);
    this.winch=new THREE.Group();this.winch.position.set(60.55,.66,.10);this.scene.add(this.winch);
    this.mesh(new THREE.TorusGeometry(.44,.039,8,25),iron,this.winch);
    for(let i=0;i<6;i++){
      const angle=i/6*Math.PI*2;
      this.rod(vec(0,0,0),vec(Math.cos(angle)*.42,Math.sin(angle)*.42,0),.029,wood,this.winch);
    }
    this.sphere(0,0,0,.079,.079,.10,iron,this.winch);
    portal(62.65,1.93);
    this.hoistGate=grate(62.65,.68);

    this.lanterns=LAMPS.map((x,i)=>{
      post(x,-.03,0,1.13);
      const frame=this.mesh(new THREE.TorusGeometry(.158,.028,7,17),iron);
      frame.position.set(x,1.02,.09);
      const material=marker.clone();material.color.setHex(0x535750);
      return this.sphere(x,1.02,.088,.084,.113,.059,material);
    });
    portal(88.05,1.91);
    this.signalGate=grate(88.05,.68);

    for(const [x,z] of [[91.0,-1.13],[94.42,-1.13],[94.42,.78]]){
      post(x,z,0,4.17);
    }
    rope(vec(90.82,4.14,-1.1),vec(94.61,4.14,-1.1),.11);
    this.liftDeck=new THREE.Group();this.scene.add(this.liftDeck);
    this.liftDeck.position.x=92.61;
    for(let i=0;i<13;i++)this.box(-1.75+i*.29,-.08,0,.276,.13,1.87,wood,this.liftDeck);
    this.liftRopes=[91.04,94.21].map(x=>rope(vec(x,4.15,-.70),vec(x,-.06,-.70),.026));

    this.reeds=[];
    const reedShape=new THREE.ConeGeometry(.026,1,5);
    for(let i=0;i<39;i++){
      const x=103.6+this.random()*10.9,z=-.55+this.random()*1.55;
      const height=.24+this.random()*.89;
      const reed=this.mesh(reedShape,this.basic.grass);
      reed.scale.y=height;
      this.reeds.push({reed,x,z,height,phase:this.random()*6.28});
    }
    post(108.55,-.72,0,2.15);
    this.windRibbons=[];
    for(let i=0;i<3;i++){
      const cloth=this.box(108.83+i*.08,1.92-i*.13,-.72,.55+i*.17,.066,.016,marker);
      this.windRibbons.push(cloth);
    }
    this.dust=this.makeDust();
  }

  makeDust() {
    const data=new Float32Array(48*3);
    const base=Array.from({length:48},()=>[104+this.random()*11,.1+this.random()*1.52,(this.random()-.5)*3,this.random()*6.28]);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(data,3).setUsage(THREE.DynamicDrawUsage));
    const points=new THREE.Points(geometry,new THREE.PointsMaterial({color:0xdaded8,size:.027,transparent:true,opacity:0,depthWrite:false}));
    points.frustumCulled=false;this.scene.add(points);
    return {data,base,points};
  }

  renderObstacles(p,t) {
    this.crate.position.x=p.crateX;
    this.plate.position.y=p.crateX>=31.41?.011:.035;
    this.wicket.position.y=p.crateX>=31.42?2.29:.68;
    this.deck.rotation.x=p.deckLoad*.53*Math.sin(t*15);
    this.deck.position.y=p.deckLoad>=.29?-.83:-p.deckLoad*.19;
    const opening=shutterHeight(p.clock);
    this.shutter.position.y=.69+opening;
    if(Math.abs(p.x-56)<13)this.shapeRod(this.shutterLink,vec(55.9,2.35,.51),vec(56.08,1.36+opening,.51),.021);
    this.winch.rotation.z=-p.windlass*Math.PI*4;
    this.hoistGate.position.y=.68+p.windlass*1.63;
    this.signalGate.position.y=p.beacons===3?2.28:.68;
    this.lanterns.forEach((lamp,i)=>lamp.material.color.setHex(LAMP_ORDER.indexOf(i)<p.beacons?0xd0ddd2:0x535750));
    this.liftDeck.position.y=p.lift*LIFT.rise;
    if(Math.abs(p.x-92)<15)this.liftRopes.forEach((rope,i)=>{
      const x=i===0?91.04:94.21;
      this.shapeRod(rope,vec(x,4.15,-.70),vec(x,this.liftDeck.position.y,-.70),.026);
    });
    const windVisible=p.x>92;
    this.dust.points.visible=windVisible;
    if(windVisible){
      const force=gust(p.clock);
      for(const {reed,x,z,height,phase} of this.reeds){
        const angle=.16+force*.95+Math.sin(t*4+phase)*.16;
        reed.rotation.z=angle;
        reed.position.set(x-Math.sin(angle)*height*.49,Math.cos(angle)*height*.48,z);
      }
      this.windRibbons.forEach((ribbon,i)=>ribbon.rotation.z=.3+Math.sin(t*6+i*.7)*.24+force*.58);
      const {data,base,points}=this.dust;
      base.forEach(([x,y,z,phase],i)=>{
        data[i*3]=104+((x-104-t*(1.2+force*2.4))%11+11)%11;
        data[i*3+1]=y+Math.sin(t*2.2+phase)*.14;
        data[i*3+2]=z;
      });
      points.geometry.attributes.position.needsUpdate=true;
      points.material.opacity=force*.42;
    }
  }

  buildCharacter() {
    const fabric=(color)=>new THREE.MeshStandardMaterial({color,roughness:.96,fog:false});
    const hood=fabric(0x101513), coat=fabric(0x171c1a), sleeve=fabric(0x1c211e);
    const shadow=fabric(0x0b100e), cuff=fabric(0x292f2b);
    const earcup=fabric(0x68716b), cushion=fabric(0x242c28);
    this.explorer=new THREE.Group();
    this.scene.add(this.explorer);
    this.stride=0;
    this.gripPosition=new THREE.Vector3();

    this.torso=new THREE.Group();
    this.explorer.add(this.torso);
    this.profile([
      [-.171,-.115],[-.185,-.044,-.146,.070],[-.151,.169,-.099,.251],
      [-.036,.307,.067,.275],[.161,.232,.149,.132],[.127,.073,.174,-.087],
      [.133,-.132,.029,-.142],[-.108,-.139,-.171,-.115],
    ],.24,coat,this.torso);

    this.head=new THREE.Group();
    this.head.position.set(-.015,.265,0);
    this.torso.add(this.head);
    // The hood itself defines the outline. The face sits inside its opening in shadow.
    this.profile([
      [-.085,-.027],[-.211,.011,-.228,.149],[-.240,.276,-.162,.368],
      [-.114,.428,.001,.431],[.122,.434,.204,.368],[.249,.327,.272,.252],
      [.258,.239,.224,.244],[.198,.220,.204,.160],[.216,.076,.138,.041],
      [.085,.001,.071,-.048],[-.011,-.063,-.085,-.027],
    ],.25,hood,this.head);
    this.profile([
      [.161,.272],[.200,.277,.227,.236],[.213,.199,.230,.170],
      [.215,.158],[.209,.100,.169,.085],[.122,.074,.108,.124],
      [.110,.221,.161,.272],
    ],.166,shadow,this.head);

    const band=new THREE.CatmullRomCurve3([
      vec(-.088,.211,-.139),vec(-.088,.350,-.111),vec(-.088,.432,0),
      vec(-.088,.350,.111),vec(-.088,.211,.139),
    ]);
    this.mesh(new THREE.TubeGeometry(band,16,.013,6,false),cushion,this.head);
    const padMesh=new THREE.CylinderGeometry(.082,.087,.044,20);
    const ringMesh=new THREE.CylinderGeometry(.068,.073,.017,20);
    const capMesh=new THREE.CylinderGeometry(.051,.054,.013,20);
    for(const side of [-1,1]){
      for(const [geometry,material,depth] of [
        [padMesh,cushion,.135],[ringMesh,earcup,.158],[capMesh,cushion,.170],
      ]){
        const cup=this.mesh(geometry,material,this.head);
        cup.rotation.x=Math.PI/2;
        cup.scale.x=.90;
        cup.position.set(-.08,.218,side*depth);
      }
    }

    this.limbs=[-1,1].map(side=>{
      const upper=new THREE.Group(),lower=new THREE.Group(),shoe=new THREE.Group();
      this.explorer.add(upper,lower,shoe);
      const pant=side<0?shadow:hood;
      this.profile([
        [-.068,.04],[.061,.032],[.065,-.076,.046,-.169],
        [.008,-.211,-.046,-.184],[-.078,-.119,-.068,.04],
      ],.092,pant,upper);
      this.profile([
        [-.048,.027],[.045,.024],[.044,-.065,.035,-.155],
        [.009,-.185,-.034,-.159],[-.050,-.077,-.048,.027],
      ],.080,pant,lower);
      this.profile([
        [-.044,-.048],[-.054,-.026,-.034,.037],[.030,.041],
        [.045,.004,.099,-.005],[.135,-.012,.123,-.043],
        [.086,-.057,-.044,-.048],
      ],.082,pant,shoe);

      const arm=new THREE.Group();
      const forearm=new THREE.Group();
      forearm.position.set(0,-.165,0);
      arm.position.set(-.055,.184,side*.124);
      arm.add(forearm);
      this.torso.add(arm);
      this.profile([
        [-.040,.050],[.032,.059,.060,.013],[.069,-.065,.044,-.153],
        [.017,-.189,-.035,-.168],[-.060,-.122,-.062,-.033],[-.060,.027,-.040,.050],
      ],.105,side<0?shadow:sleeve,arm);
      this.profile([
        [-.046,.022],[.048,.026],[.043,-.039,.032,-.122],
        [.012,-.145,-.035,-.128],[-.047,-.052,-.046,.022],
      ],.087,side<0?shadow:sleeve,forearm);
      this.sphere(0,-.139,0,.034,.041,.033,side<0?shadow:cuff,forearm);
      return {upper,lower,shoe,arm,forearm,side};
    });
  }

  animateExplorer(p,reduce) {
    const effort=Math.min(1,Math.abs(p.vx)/5);
    const gait=reduce?0:this.stride;
    const crouching=p.crouch;
    const swinging=p.onSwing;
    const rise=p.grounded&&!reduce?(1-Math.abs(Math.cos(gait)))*effort*.025:0;
    const hipHeight=crouching?.253:.401+rise;
    this.explorer.position.set(p.x,p.y,0);
    this.explorer.rotation.y=p.facing<0?Math.PI:0;
    this.torso.position.set(crouching?.098:0,hipHeight,0);
    this.torso.rotation.z=swinging?-.19:crouching?-.67:-.11*effort;
    this.head.rotation.z=swinging?.06:crouching?.38:Math.cos(gait)*effort*.033;

    for(const {upper,lower,shoe,arm,forearm,side} of this.limbs){
      const phase=gait+(side<0?Math.PI:0);
      const stride=Math.sin(phase)*effort;
      const lift=Math.max(0,Math.cos(phase))*effort;
      const z=side*.064;
      const ankleX=swinging?-.05+side*.056:crouching?-.06+side*.035:
        p.grounded?stride*.184+side*.067*(1-effort):side*.088-.058;
      const ankleY=swinging?.137:crouching?.057:p.grounded?.056+lift*.075:.118+side*.042;
      const hipX=crouching?.058:-.017;
      const y=hipHeight-.055;
      const dx=ankleX-hipX,dy=ankleY-y;
      const distance=Math.hypot(dx,dy)||.001;
      const bend=Math.sqrt(Math.max(0,.168**2-(distance*.5)**2));
      const kneeX=(ankleX+hipX)*.5-dy*bend/distance;
      const kneeY=(ankleY+y)*.5+dx*bend/distance;
      upper.position.set(hipX,y,z);
      upper.rotation.z=Math.atan2(kneeX-hipX,y-kneeY);
      lower.position.set(kneeX,kneeY,z);
      lower.rotation.z=Math.atan2(ankleX-kneeX,kneeY-ankleY);
      shoe.position.set(ankleX,ankleY,z);
      shoe.rotation.z=swinging?-.35:p.grounded?-.32*lift:-.20;
      arm.rotation.z=swinging?2.76:crouching?.32:-stride*.62+.065;
      forearm.rotation.z=swinging?.25:crouching?.45:p.grounded?.16+Math.max(0,-stride)*.49:.58;
    }
    if(swinging){
      const hand=this.limbs[p.facing<0?0:1].forearm;
      const grip=hand.localToWorld(this.gripPosition.set(0,-.139,0));
      // The engine tracks the feet. Align the nearer hand with the rotating ring.
      this.explorer.position.x+=p.x-.32*Math.sin(p.swingAngle)-grip.x;
      this.explorer.position.y+=p.y+1.36-.32*Math.cos(p.swingAngle)-grip.y;
    }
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
      this.scene.fog.color.copy(this.dayFog).lerp(this.darkFog,night);
      this.scene.fog.density=.033+night*.024;
      this.ambient.intensity=1.62-night*.55;
      this.light.intensity=2.6-night*.82;
      for(const layer of this.forestLayers)layer.material.color.copy(layer.day).lerp(layer.dark,night);
      this.waterNight.value=night;
    }

    this.averageFrame+=.055*(dt-this.averageFrame);
    if(++this.frameSamples%90===0&&this.averageFrame>1/45&&this.resolutionScale>.68){
      this.resolutionScale=Math.max(.68,this.resolutionScale-.11);
      this.renderer.setPixelRatio(this.resolutionScale);
      this.resize();
    }
    this.flow.value=t;
    this.renderObstacles(p,t);
    this.log.rotation.z=p.logAngle;
    this.weight.position.y=2.05-(.58-p.logAngle)*1.74;
    if(Math.abs(p.x-20)<15)this.shapeRod(this.weightRope,vec(16.6,2.8,-.4),vec(16.6,this.weight.position.y,-.4),.019);
    this.swing.rotation.z=p.swingAngle;
    this.bell.rotation.z=p.bellTime>5.9?.35*Math.sin(t*27)*(p.bellTime-5.9):0;
    for(let i=0;i<this.eggMeshes.length;i++)this.eggMeshes[i].mark.visible=!p.eggs?.has(i);
    this.stride+=Math.abs(p.vx)*dt*2.8;
    this.animateExplorer(p,reduce);
    const spiderVisible=p.x>=53&&p.x<=86;
    this.spider.visible=spiderVisible;
    this.spiderShadow.visible=spiderVisible;
    if(spiderVisible)this.animateSpider(p,t,night,dt);
    else {this.silk.visible=false;this.spiderReady=false;}
    for(const {sprite,x,y} of this.mist){
      sprite.visible=Math.abs(x-p.x)<25;
      if(!sprite.visible)continue;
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
