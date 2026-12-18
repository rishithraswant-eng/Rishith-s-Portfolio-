import {isMobile,lowEffects,frameGap} from './device.js';
import {mountStackTank} from './stack-tank.js';

const groups=[
  {name:'AI & Data',color:'lagoon',tools:[
    ['Python','python','Experiments and data workflows'],
    ['PyTorch','pytorch','Neural architectures, including LNNs and GNNs'],
    ['RAG pipelines','rag','Retrieval, context and generation'],
    ['R','r','Statistical exploration'],
  ]},
  {name:'Backend & Systems',color:'amber',tools:[
    ['FastAPI','fastapi','Application APIs'],
    ['Node.js','nodedotjs','Server-side JavaScript and application services'],
    ['PostgreSQL','postgresql','Relational data and persistence'],
    ['Firebase','firebase','App state, authentication and storage'],
    ['Docker','docker','Packaging and reproducible environments'],
    ['Kubernetes','kubernetes','Container orchestration'],
    ['C','c','Low-level programming and systems fundamentals'],
    ['C++','cplusplus','Systems programming and performance'],
    ['Java','java','Object-oriented application development'],
  ]},
  {name:'Frontend & Design',color:'fern',tools:[
    ['React','react','Interfaces and web interactions'],
    ['React Native','react','Mobile app experiences'],
    ['HTML','html5','Semantic page structure'],
    ['CSS','css','Layout, typography and motion'],
    ['Figma','figma','Prototyping and custom typography'],
  ]},
];

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const step=1/120;
const settleTime=.45;
const capsuleAspect=1.72;

export function mountStack(root,scrollRoot,reduced) {
  root.innerHTML='<div class="stack-controls"><ul class="stack-legend" aria-label="Tool groups"></ul><button class="stack-reset" type="button">Drop again <span aria-hidden="true">↻</span></button></div><div class="stack-tray" role="group" aria-label="Interactive tech stack"></div>';
  const legend=root.querySelector('.stack-legend');
  const tray=root.querySelector('.stack-tray');
  const tank=mountStackTank(tray,reduced);
  const reset=root.querySelector('.stack-reset');
  const details=document.querySelector('#stack-explanation');
  const tools=[];
  for(const group of groups){
    const key=document.createElement('li');
    key.className=group.color;
    key.textContent=group.name;
    legend.append(key);
    for(const [name,icon,use] of group.tools){
      const button=document.createElement('button');
      button.type='button';
      button.className='stack-token '+group.color;
      button.innerHTML='<span class="stack-glass"></span><span class="stack-symbol"><img alt="" draggable="false" src="./assets/stack/'+icon+'.svg"><span>'+name+'</span></span>';
      button.setAttribute('aria-pressed','false');
      button.setAttribute('aria-label',name+', '+group.name);
      tray.append(button);
      tools.push({button,name,use,group:group.name,x:0,y:0,vx:0,vy:0,angle:0});
    }
  }

  let width=0,height=0,radius=0,halfWidth=0,active=false,started=false;
  let frame=0,prior=0,bank=0,quiet=0,drag=null,selected=null;
  let suppressClick=false;

  function render(){
    for(const tool of tools){
      tool.button.style.transform='translate3d('+(tool.x-halfWidth).toFixed(2)+'px,'+(tool.y-radius).toFixed(2)+'px,0)';
      tool.button.style.setProperty('--slosh',(Math.sin(tool.angle*.027)*10+clamp(tool.vx*.025,-11,11)).toFixed(2)+'deg');
    }
    tank.track(tools,radius);
  }

  function rest(){
    const stride=halfWidth*2+10;
    const columns=Math.max(1,Math.floor((width-12)/stride));
    const rows=Math.ceil(tools.length/columns);
    const gap=Math.min(radius*2+13,(height-25)/rows);
    tools.forEach((tool,i)=>{
      const row=Math.floor(i/columns),end=Math.min(columns,tools.length-row*columns);
      tool.x=width/2+(i%columns-(end-1)/2)*stride;
      tool.y=height-15-(rows-row-.5)*gap;
      tool.vx=tool.vy=tool.angle=0;
    });
    render();
  }

  function size(){
    const previousWidth=width,previousHeight=height;
    if(!tray.clientWidth||!tray.clientHeight)return;
    width=tray.clientWidth;
    height=tray.clientHeight;
    tank.size(width,height);
    radius=width<560?clamp(width/11.2,23,31):clamp(width/27,26,36);
    halfWidth=radius*capsuleAspect;
    tray.style.setProperty('--diameter',radius*2+'px');
    tray.style.setProperty('--capsule-width',halfWidth*2+'px');
    if(!started||reduced.matches){rest();return;}
    for(const tool of tools){
      tool.x=clamp(tool.x*width/Math.max(1,previousWidth),halfWidth,width-halfWidth);
      tool.y=Math.min(height-radius,tool.y+height-previousHeight);
    }
    render();
    wake();
  }

  function drop(){
    if(!width)return;
    drag?.tool.button.classList.remove('is-held');
    drag=null;
    started=true;
    tank.reset();
    if(reduced.matches){rest();return;}
    const columns=Math.max(1,Math.floor(width/(halfWidth*2+12)));
    tools.forEach((tool,i)=>{
      const column=i%columns,row=Math.floor(i/columns);
      tool.x=(column+.5)*width/columns+(Math.random()-.5)*8;
      tool.y=-radius-row*(radius*2+18)-column%4*18;
      tool.vx=(Math.random()-.5)*110;
      tool.vy=18+Math.random()*50;
      tool.angle=(Math.random()-.5)*80;
    });
    render();
    wake();
  }

  function tick(dt){
    const minDistance=radius*2;
    const spine=2*(halfWidth-radius);
    for(const tool of tools){
      if(tool===drag?.tool)continue;
      tool.vy+=1080*dt;
      tool.vx*=Math.exp(-dt*.68);
      tool.x+=tool.vx*dt;
      tool.y+=tool.vy*dt;
      tool.angle+=tool.vx*dt*38/radius;
      if(tool.x<halfWidth||tool.x>width-halfWidth){
        tool.x=clamp(tool.x,halfWidth,width-halfWidth);
        tool.vx*=-.46;
      }
      if(tool.y>height-radius){
        tool.y=height-radius;
        tool.vy=Math.abs(tool.vy)<40?0:tool.vy*-.44;
        tool.vx*=Math.exp(-dt*3.4);
      }
    }
    for(let i=0;i<tools.length;i++)for(let j=i+1;j<tools.length;j++){
      const a=tools[i],b=tools[j],x=b.x-a.x,dy=b.y-a.y;
      // The rounded ends sit on either end of a horizontal spine.
      const dx=Math.sign(x)*Math.max(0,Math.abs(x)-spine);
      if(Math.abs(dx)>=minDistance||Math.abs(dy)>=minDistance)continue;
      const distance=Math.hypot(dx,dy);
      if(distance>=minDistance)continue;
      const nx=distance?dx/distance:0,ny=distance?dy/distance:1;
      const heldA=a===drag?.tool,heldB=b===drag?.tool;
      const overlap=(minDistance-distance)*(heldA||heldB?1:.52);
      if(!heldA){a.x-=nx*overlap;a.y-=ny*overlap;}
      if(!heldB){b.x+=nx*overlap;b.y+=ny*overlap;}
      const approach=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
      if(approach<0){
        const impulse=approach*.67;
        if(!heldA){a.vx+=impulse*nx;a.vy+=impulse*ny;}
        if(!heldB){b.vx-=impulse*nx;b.vy-=impulse*ny;}
      }
    }
    const calm=tools.every(tool=>tool.y>0&&Math.hypot(tool.vx,tool.vy)<24);
    quiet=calm&&!drag?quiet+dt:0;
  }

  function animate(now){
    frame=0;
    if(isMobile&&prior&&now-prior<frameGap()){frame=requestAnimationFrame(animate);return;}
    if(!active)return;
    bank+=prior?Math.min(.14,(now-prior)/1000):step;
    prior=now;
    while(bank>=step){
      tick(step);
      bank-=step;
    }
    render();
    if(quiet<settleTime)frame=requestAnimationFrame(animate);
    else for(const tool of tools)tool.vx=tool.vy=0;
  }

  function wake(){
    quiet=0;
    if(active&&!frame&&!reduced.matches){
      prior=bank=0;
      frame=requestAnimationFrame(animate);
    }
  }

  function select(tool){
    selected?.button.setAttribute('aria-pressed','false');
    selected=tool;
    tool.button.setAttribute('aria-pressed','true');
    const heading=document.createElement('strong');
    heading.textContent=tool.name;
    const description=document.createElement('span');
    description.textContent=tool.use;
    details.replaceChildren(heading,description);
  }

  for(const tool of tools){
    const {button}=tool;
    button.addEventListener('click',()=>{
      if(!suppressClick)select(tool);
    });
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0||drag||reduced.matches)return;
      button.setPointerCapture(event.pointerId);
      const bounds=tray.getBoundingClientRect();
      drag={tool,id:event.pointerId,sx:event.clientX,sy:event.clientY,moved:false,
        offsetX:tool.x+bounds.left-event.clientX,offsetY:tool.y+bounds.top-event.clientY,
        last:event.timeStamp};
      tool.vx=tool.vy=0;
      button.classList.add('is-held');
      wake();
    });
  }

  document.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    const x=event.clientX-drag.sx,y=event.clientY-drag.sy;
    if(!drag.moved&&Math.hypot(x,y)<5)return;
    drag.moved=true;
    const {tool}=drag;
    const bounds=tray.getBoundingClientRect();
    const nextX=clamp(event.clientX-bounds.left+drag.offsetX,halfWidth,width-halfWidth);
    const nextY=clamp(event.clientY-bounds.top+drag.offsetY,radius,height-radius);
    const dt=Math.max(.012,(event.timeStamp-drag.last)/1000);
    tool.vx=clamp((nextX-tool.x)/dt,-1400,1400);
    tool.vy=clamp((nextY-tool.y)/dt,-1400,1400);
    tool.angle+=(nextX-tool.x)*38/radius;
    tool.x=nextX;
    tool.y=nextY;
    drag.last=event.timeStamp;
    render();
    wake();
  });

  const release=event=>{
    if(drag?.id!==event.pointerId)return;
    const {tool,moved}=drag;
    suppressClick=moved;
    tool.button.classList.remove('is-held');
    const throwStrength=event.type==='pointerup'?Math.max(0,1-(event.timeStamp-drag.last)/160):0;
    tool.vx=clamp(tool.vx*throwStrength,-1200,1200);
    tool.vy=clamp(tool.vy*throwStrength,-1100,1100);
    drag=null;
    setTimeout(()=>{suppressClick=false;},0);
    wake();
  };
  document.addEventListener('pointerup',release);
  document.addEventListener('pointercancel',release);

  reset.addEventListener('click',drop);
  new ResizeObserver(size).observe(tray);
  const visibility=new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting;
    tank.setActive(active);
    if(active){
      size();
      if(!started)drop();
      else wake();
    }else{
      cancelAnimationFrame(frame);
      frame=0;
    }
  },{root:scrollRoot,threshold:.24});
  visibility.observe(tray);
  reduced.addEventListener('change',()=>{
    reset.hidden=reduced.matches;
    tank.setActive(active);
    cancelAnimationFrame(frame);
    frame=0;
    if(reduced.matches)rest();
    else if(active)drop();
  });
  reset.hidden=reduced.matches;
}

