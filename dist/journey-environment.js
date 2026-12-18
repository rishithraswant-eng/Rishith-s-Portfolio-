import {isMobile,lowEffects,frameGap} from './device.js';
import * as THREE from './vendor/three.module.js';

const up=new THREE.Vector3(0,1,0);
const point=(x,y,z)=>new THREE.Vector3(x,y,z);

function randomSequence(seed) {
  return ()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
}

// Each grove is one mesh. Cross sections are warped so bark, forks and
// exposed roots retain their shape at every camera angle.
function barkTube(batch, points, rings, sides, radius, tint, seed) {
  const curve=new THREE.CatmullRomCurve3(points);
  const base=batch.positions.length/3;
  const tangent=new THREE.Vector3(), bitangent=new THREE.Vector3(), normal=new THREE.Vector3();
  const center=new THREE.Vector3();
  let length=0;
  const previous=new THREE.Vector3().copy(points[0]);
  for(let ring=0;ring<=rings;ring++){
    const t=ring/rings;
    curve.getPoint(t,center);
    length+=previous.distanceTo(center);
    previous.copy(center);
    curve.getTangent(t,tangent);
    normal.set(0,0,1).cross(tangent).normalize();
    bitangent.crossVectors(tangent,normal);
    for(let spoke=0;spoke<sides;spoke++){
      const a=spoke/sides*Math.PI*2;
      const r=radius(t)*(1+.11*Math.sin(a*3+seed+t*5)+.08*Math.sin(a*5-t*9+seed));
      const n=Math.cos(a)*r, b=Math.sin(a)*r;
      batch.positions.push(center.x+normal.x*n+bitangent.x*b,center.y+normal.y*n+bitangent.y*b,center.z+normal.z*n+bitangent.z*b);
      batch.uv.push(spoke/sides,length*.21+seed);
      const shade=tint*(.9+.1*Math.sin(a*3+seed+t*9));
      batch.colors.push(shade,shade,shade);
      if(ring<rings){
        const a=base+ring*sides+spoke, b=base+ring*sides+(spoke+1)%sides;
        batch.indices.push(a,b,a+sides,b,b+sides,a+sides);
      }
    }
  }
}

function foliage(batch,center,reach,rise,density,tint,random) {
  for(let leaf=0;leaf<density;leaf++){
    const angle=random()*Math.PI*2;
    const radius=Math.sqrt(random());
    const x=center.x+Math.sin(angle)*reach*radius;
    const y=center.y+Math.cos(angle)*rise*radius;
    const z=center.z+(random()-.5)*.78;
    const size=.024+random()**2*.106;
    const turn=random()*Math.PI;
    const dx=Math.cos(turn)*size,dy=Math.sin(turn)*size,dz=(random()-.5)*size;
    const base=batch.positions.length/3;
    batch.positions.push(x-dx,y-dy,z-dz,x+dy*.56,y-dx*.56,z,
      x+dx,y+dy,z+dz,x-dy*.56,y+dx*.56,z+size*.18);
    batch.indices.push(base,base+1,base+2,base,base+2,base+3);
    batch.uv.push(0,0,.18,.61,.49,.94,.70,.61);
    const color=tint*(.42+random()*.47);
    for(let i=0;i<4;i++)batch.colors.push(color*.79,color,color*.85);
  }
}

export function buildWoodland(scene) {
  const random=randomSequence(307024);
  const layers=[
    {depth:-42,spacing:1.72,day:0x646965,night:0x282d2a,height:12},
    {depth:-30,spacing:2.2,day:0x525a55,night:0x1f2824,height:14},
    {depth:-20,spacing:2.45,day:0x414a45,night:0x161f1b,height:15.5},
    {depth:-11,spacing:3.25,day:0x303a34,night:0x0c1512,height:14},
    {depth:-5.4,spacing:5.6,day:0x242c28,night:0x090f0e,height:12},
  ];
  return layers.map(({depth,spacing,day,night,height},layer)=>{
    const material=isMobile?new THREE.MeshLambertMaterial({color:day,vertexColors:true,side:THREE.FrontSide}):new THREE.MeshStandardMaterial({color:day,vertexColors:true,roughness:.98,side:THREE.DoubleSide});
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 barkUv;');
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbarkUv=uv;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 barkUv;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',[
        '#include <color_fragment>',
        'float warp=sin(barkUv.y*11.2)*.011+sin(barkUv.y*23.4)*.004;',
        'float furrow=sin((barkUv.x+warp)*91.106)+.45*sin((barkUv.x-warp*.6)*186.105);',
        'float spring=sin(barkUv.y*16.2+barkUv.x*16.);',
        'diffuseColor.rgb *= .85+.11*smoothstep(-.65,.65,furrow)+.045*spring;',
      ].join('\n'));
    };
    for(let start=-32;start<142;start+=16){
      const batch={positions:[],indices:[],colors:[],uv:[]};
      for(let x=start;x<start+16;x+=spacing){
        const root=x+(random()-.48)*spacing*1.43;
        const z=depth+(random()-.5)*(3+layer*.45);
        const treeHeight=height*(.44+random()*.72);
        const lean=(random()-.5)*(1.35+layer*.38);
        const bend=(random()-.5)*1.85;
        const rise=.55*Math.sin(root*.40+layer)+.29*Math.sin(root*.79);
        const base=-2.85+rise;
        const wide=(.10+random()**1.5*.39)*(layer>2?1.28:1);
        const tint=.53+random()*.43;
        const jitter=random()*5;
        const trunk=[
          point(root,base-.65,z),point(root+bend*.38,base+.35,z+.18),
          point(root+bend,base+treeHeight*.29,z-.23),
          point(root+lean*.65,base+treeHeight*.62,z+.12),
          point(root+lean,base+treeHeight,z-.46),
        ];
        const axis=new THREE.CatmullRomCurve3(trunk);
        barkTube(batch,trunk,isMobile?6:(layer<2?9:16),isMobile?5:(layer<2?6:10),
          t=>.022+wide*(1-t)**.85+wide*.42*Math.exp(-55*t*t),tint,jitter);
        const branches=layer<2?3:2+Math.floor(random()*5);
        const sprouts=treeHeight<10.4&&random()>.38;
        if(sprouts&&layer>0){
          foliage(batch,trunk.at(-1),.65+random()*.48,.34+random()*.32,65,tint,random);
        }
        for(let i=0;i<branches;i++){
          const a=axis.getPoint(.32+i*.091+random()*.135);
          const side=i%2===0?(bend>0?1:-1):(bend>0?-1:1);
          const reach=side*(.7+random()*2)*(layer>1?1.08:.73);
          const drop=(random()-.35)*1.46;
          const rise=.20+random()*1.60;
          const elbow=point(a.x+reach*(.32+random()*.31),a.y+drop,a.z+(random()-.5)*1.27);
          const tip=point(a.x+reach,a.y+drop+rise,a.z+(random()-.5)*1.83);
          barkTube(batch,[a,elbow,tip],isMobile?4:(layer<2?4:8),isMobile?4:(layer<2?5:7),t=>.005+wide*.32*(1-t)**1.28,tint,jitter+i);
          if(layer>1){
            if(sprouts&&i>0&&random()>.36){
              foliage(batch,tip,.49+random()*.46,.22+random()*.32,54,tint,random);
            }
            const fork=elbow.clone().lerp(tip,.38);
            const twig=point(fork.x+reach*(.29+random()*.23),fork.y+.49+random()*.72,fork.z+.25);
            barkTube(batch,[elbow,fork,twig],5,5,t=>.003+wide*.109*(1-t),tint*.92,jitter+i);
            if(i%2===0){
              const tipEnd=point(tip.x+reach*.20,tip.y+.42,tip.z-.33);
              barkTube(batch,[fork,tip,tipEnd],4,5,t=>.002+wide*.065*(1-t),tint,jitter);
            }
          }
        }
        if(layer>1){
          if(random()>.29){
            const bush=point(root+random()*.85,base+1.85+layer*.2,z+.9);
            foliage(batch,bush,.76,.54,96,tint*.72,random);
          }
          for(const side of [-1,1]){
            const span=.66+random()*1.40;
            barkTube(batch,[point(root,base+.72,z),point(root+span*side*.52,base+.13,z+.39),
              point(root+span*side,base-.33,z+.78)],7,7,t=>.012+wide*.73*(1-t)**1.65,tint*.79,jitter);
          }
        }
      }
      const graft=new THREE.BufferGeometry();
      graft.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3));
      graft.setAttribute('color',new THREE.Float32BufferAttribute(batch.colors,3));
      graft.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2));
      graft.setIndex(batch.indices);
      graft.computeVertexNormals();
      graft.computeBoundingSphere();
      scene.add(new THREE.Mesh(graft,material));
    }
    return {material,day:new THREE.Color(day),dark:new THREE.Color(night)};
  });
}

export class JourneyWater {
  constructor(scene,clock,night,bankMaterial) {
    this.scene=scene;
    this.reflection=new THREE.WebGLRenderTarget(isMobile?160:448,isMobile?100:280,{
      minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,
    });
    this.mirror=new THREE.OrthographicCamera();
    this.projection=new THREE.Matrix4();
    this.clip=new THREE.Plane(up.clone(),0);
    this.target=new THREE.Vector3();
    this.bankMaterial=bankMaterial;
    this.clearColor=new THREE.Color();
    this.lastTime=-Infinity;
    this.lastX=Infinity;
    this.mirroredHeight={value:100};
    const material=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{
        clock,night,reflection:{value:this.reflection.texture},
        mirrorProjection:{value:this.projection},mirroredHeight:this.mirroredHeight,
      },
      vertexShader:
        'varying vec2 surface;varying vec3 world;void main(){surface=uv;world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',
      fragmentShader:waterFragment,
    });
    this.patches=[[5.14,3.25,-.79],[20.4,11.7,-.88],[46.8,13,-3.1],[92.65,4.53,-1.9]]
      .map(([x,width,y],index)=>this.makeBasin(x,width,y,index,material));
  }

  makeBasin(x,width,y,index,material) {
    const centerLine=z=>x+Math.sin(z*.26+index*2.1)*Math.min(width*.09,.69);
    const radius=z=>width*(.54+.075*Math.sin(z*.42+index)+.085*Math.cos(z*.23))
      +Math.max(0,-z-3)*.19+Math.min(1.75,Math.max(0,z-2)*.14);
    const geometry=new THREE.PlaneGeometry(width,66,12,44);
    const vertices=geometry.attributes.position;
    for(let vertex=0;vertex<vertices.count;vertex++){
      const z=-vertices.getY(vertex)-3;
      vertices.setX(vertex,centerLine(z)-x+vertices.getX(vertex)*radius(z)*2/width);
    }
    geometry.computeBoundingSphere();
    const surface=new THREE.Mesh(geometry,material);
    surface.rotation.x=-Math.PI/2;
    surface.position.set(x,y,-3);
    surface.renderOrder=3;
    this.scene.add(surface);

    // Wet stones break up the adjoining slopes. Keep the traversable ledges
    // clear and follow the same bend as the water.
    const random=randomSequence(1751+index*31);
    const stone=new THREE.IcosahedronGeometry(1,2);
    const rockCount=55;
    const stones=new THREE.InstancedMesh(stone,this.bankMaterial,rockCount);
    const transform=new THREE.Object3D();
    for(let i=0;i<rockCount;i++){
      const z=-24+random()*29;
      const side=i%2===0?-1:1;
      const size=.24+random()**2*.95;
      const edge=radius(z)*(.77+random()*.30);
      transform.position.set(centerLine(z)+side*edge,y-.10+random()*.23,z);
      transform.scale.set(size,size*(.37+random()*.25),size*(.46+random()*.34));
      transform.rotation.set(random()*.54,random()*Math.PI,random()*.38);
      transform.updateMatrix();
      stones.setMatrixAt(i,transform.matrix);
    }
    stones.computeBoundingSphere();
    this.scene.add(stones);
    return surface;
  }

  update(renderer,camera,time) {
    const center=camera.position.x;
    const reach=camera.right+2;
    let patch;
    let closest=Infinity;
    for(const surface of this.patches){
      const distance=Math.abs(surface.position.x-center);
      if(distance<closest&&distance<reach+surface.geometry.parameters.width*.5){
        closest=distance;
        patch=surface;
      }
    }
    if(!patch)return;
    const height=patch.position.y;
    const changed=height!==this.mirroredHeight.value;
    const interval=isMobile?1/5:(Math.abs(center-this.lastX)>.024?1/26:1/10);
    if(!changed&&time-this.lastTime<interval)return;
    this.lastTime=time;
    this.lastX=center;
    this.mirroredHeight.value=height;

    const mirror=this.mirror;
    camera.getWorldDirection(this.target);
    mirror.position.copy(camera.position);
    mirror.position.y=height*2-mirror.position.y;
    mirror.up.copy(up).applyQuaternion(camera.quaternion).reflect(up);
    this.target.reflect(up).add(mirror.position);
    mirror.lookAt(this.target);
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirror.updateMatrixWorld();
    this.projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    this.clip.constant=-height+.035;

    const oldTarget=renderer.getRenderTarget();
    const oldAlpha=renderer.getClearAlpha();
    const oldClipping=renderer.clippingPlanes;
    renderer.getClearColor(this.clearColor);
    for(const surface of this.patches)surface.visible=false;
    try{
      renderer.clippingPlanes=[this.clip];
      renderer.setClearColor(this.scene.fog.color,1);
      renderer.setRenderTarget(this.reflection);
      renderer.clear();
      renderer.render(this.scene,mirror);
    }finally{
      renderer.setRenderTarget(oldTarget);
      renderer.setClearColor(this.clearColor,oldAlpha);
      renderer.clippingPlanes=oldClipping;
      for(const surface of this.patches)surface.visible=true;
    }
  }
}

const waterFragment=/* glsl */`
  varying vec2 surface;
  varying vec3 world;
  uniform float clock,night,mirroredHeight;
  uniform sampler2D reflection;
  uniform mat4 mirrorProjection;

  float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
  }

  void main(){
    vec2 p=world.xz;
    float swell=noise(p*vec2(.56,1.92)+vec2(clock*.19,-clock*.46));
    float crosswind=noise(p*vec2(1.11,4.1)+vec2(-clock*.24,clock*.42));
    float lace=noise(p*vec2(2.75,10.2)+vec2(clock*.37,clock*.48));
    float wave=sin(dot(p,vec2(.78,4.8))+swell*5.3+clock*1.08);
    float trough=sin(dot(p,vec2(-1.65,9.18))+crosswind*5.6-clock*.97);
    vec3 normal=normalize(vec3(wave*.096+(crosswind-.5)*.15,1.,trough*.087+(lace-.5)*.14));
    vec3 sight=normalize(cameraPosition-world);
    float fresnel=pow(1.-clamp(dot(sight,normal),0.,1.),3.4);
    vec4 projected=mirrorProjection*vec4(world,1.);
    vec2 samplePoint=projected.xy/projected.w*.5+.5;
    samplePoint+=vec2(wave*.009+(crosswind-.5)*.021,trough*.009+(lace-.5)*.012);
    vec3 reflected=texture2D(reflection,clamp(samplePoint,.004,.996)).rgb*.56;
    reflected+=texture2D(reflection,clamp(samplePoint+vec2(.0032,.0038),.004,.996)).rgb*.24;
    reflected+=texture2D(reflection,clamp(samplePoint-vec2(.0032,.0038),.004,.996)).rgb*.20;
    float bounds=smoothstep(.003,.055,min(samplePoint.x,1.-samplePoint.x));
    bounds*=smoothstep(.003,.060,min(samplePoint.y,1.-samplePoint.y));
    bounds*=1.-step(.02,abs(world.y-mirroredHeight));
    vec3 fog=mix(vec3(.20,.224,.204),vec3(.046,.066,.068),night);
    vec3 stone=mix(vec3(.030,.046,.043),vec3(.009,.018,.023),night);
    float bed=noise(p*.84)*.55+noise(p*3.8)*.45;
    vec3 pigment=stone*(.54+bed*.92);
    reflected=mix(fog,reflected,bounds);
    vec3 color=mix(pigment,reflected,mix(.24,.82,fresnel));
    float glint=pow(clamp(dot(reflect(-normalize(vec3(-.2,.64,-.88)),normal),sight),0.,1.),36.);
    float broken=smoothstep(.42,.87,.62*swell+.38*lace);
    color+=mix(vec3(.27,.31,.27),vec3(.16,.25,.30),night)*glint*broken*.67;
    float edge=min(surface.x,1.-surface.x);
    float shore=smoothstep(.0,.18,edge);
    color*=mix(.47,1.,shore);
    float bankFade=smoothstep(.0,.15,edge);
    float distanceFade=smoothstep(-32.,-19.,p.y);
    float foreground=1.-smoothstep(16.,25.,p.y);
    float alpha=bankFade*distanceFade*foreground;
    if(alpha<.015)discard;
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
  }
`;

