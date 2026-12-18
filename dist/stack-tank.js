import {isMobile,lowEffects,frameGap} from './device.js';
const nodes=49;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function mountStackTank(tray,reduced){
  const back=document.createElement('canvas');
  const front=document.createElement('canvas');
  back.className='stack-tank-back';
  front.className='stack-tank-front';
  for(const canvas of [back,front])canvas.setAttribute('aria-hidden','true');
  const scenery=back.getContext('2d');
  const glass=front.getContext('2d');
  if(!scenery||!glass)return {size(){},setActive(){},track(){},reset(){}};
  tray.prepend(back);
  tray.append(front);

  const aquarium=new Image();
  aquarium.src='./assets/stack-aquarium.webp';
  aquarium.addEventListener('load',()=>{if(!frame)paint();});
  const displacement=new Float32Array(nodes);
  const velocity=new Float32Array(nodes);
  const acceleration=new Float32Array(nodes);
  const surface=new Float32Array(nodes);
  let contacts=new WeakMap();
  const droplets=[];
  const bubbles=[];
  const motes=Array.from({length:22},(_,i)=>({x:((i*47+19)%101)/101,y:((i*29+7)%101)/101,r:.6+i%3*.3}));
  let width=0,height=0,depth=0,time=0,frame=0,last=0,active=false;

  function size(w,h){
    if(w===width&&h===height)return;
    width=w;
    height=h;
    depth=height*.29;
    const ratio=Math.min(devicePixelRatio||1,isMobile?1:1.5);
    for(const [canvas,ctx] of [[back,scenery],[front,glass]]){
      canvas.width=Math.round(width*ratio);
      canvas.height=Math.round(height*ratio);
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    }
    paint();
  }

  function heightAt(x){
    const index=clamp(x/width*(nodes-1),0,nodes-1);
    const left=Math.floor(index),right=Math.min(left+1,nodes-1);
    return surface[left]+(surface[right]-surface[left])*(index-left);
  }

  function ripple(x,energy){
    const where=Math.round(x/width*(nodes-1));
    for(let i=Math.max(0,where-3);i<=Math.min(nodes-1,where+3);i++){
      velocity[i]=clamp(velocity[i]-energy*(1-Math.abs(i-where)/4),-280,220);
    }
    const y=heightAt(x);
    if(energy<37)return;
    for(let i=0;i<Math.min(7,Math.ceil(energy/20))&&droplets.length<58;i++){
      droplets.push({x,y,vx:(Math.random()-.5)*125,vy:-38-Math.random()*energy*.63,
        life:.31+Math.random()*.36,r:.9+Math.random()*1.5});
    }
    for(let i=0;i<3&&bubbles.length<46;i++){
      bubbles.push({x:x+(Math.random()-.5)*22,y:y+8+Math.random()*27,
        phase:Math.random()*7,r:1+Math.random()*2.6,speed:12+Math.random()*17});
    }
  }

  function track(tools,radius){
    if(!active||reduced.matches||!width)return;
    for(const tool of tools){
      const immersion=tool.y+radius*.58-heightAt(tool.x);
      const previous=contacts.get(tool);
      if(previous===undefined||Math.abs(immersion)>3){
        contacts.set(tool,immersion);
      }
      if(previous===undefined)continue;
      if(previous<-3&&immersion>3&&tool.vy>34){
        ripple(tool.x,clamp(tool.vy*.235,24,145));
      }else if(previous>3&&immersion<-3&&tool.vy<-68){
        ripple(tool.x,clamp(Math.abs(tool.vy)*.105,18,75));
      }
    }
  }

  function advance(dt){
    const substeps=Math.ceil(dt/.011);
    const step=dt/substeps;
    for(let j=0;j<substeps;j++){
      for(let i=0;i<nodes;i++){
        const neighbors=displacement[Math.max(0,i-1)]+displacement[Math.min(nodes-1,i+1)]-2*displacement[i];
        acceleration[i]=neighbors*207-displacement[i]*29;
      }
      for(let i=0;i<nodes;i++){
        velocity[i]=(velocity[i]+acceleration[i]*step)*Math.exp(-step*2.8);
        displacement[i]=clamp(displacement[i]+velocity[i]*step,-depth*.70,depth*.65);
      }
    }
    for(let i=droplets.length-1;i>=0;i--){
      const p=droplets[i];
      p.life-=dt;
      p.x+=p.vx*dt;
      p.y+=p.vy*dt;
      p.vy+=270*dt;
      if(p.life<=0||(p.vy>0&&p.y>heightAt(p.x)))droplets.splice(i,1);
    }
    for(let i=bubbles.length-1;i>=0;i--){
      const p=bubbles[i];
      p.y-=p.speed*dt;
      p.x+=Math.sin(time*3+p.phase)*dt*6;
      if(p.y<heightAt(p.x))bubbles.splice(i,1);
    }
    if(bubbles.length<15&&Math.random()<dt*5.6){
      bubbles.push({x:width*(.04+Math.random()*.92),y:height-9,phase:Math.random()*7,
        r:.8+Math.random()*2.7,speed:19+Math.random()*17});
    }
  }

  function waterPath(ctx,offset=0){
    const spacing=width/(nodes-1);
    ctx.beginPath();
    ctx.moveTo(0,surface[0]+offset);
    for(let i=1;i<nodes-1;i++){
      ctx.quadraticCurveTo(i*spacing,surface[i]+offset,(i+.5)*spacing,(surface[i]+surface[i+1])*.5+offset);
    }
    ctx.lineTo(width,surface[nodes-1]+offset);
  }

  function waterArea(ctx,offset=0){
    waterPath(ctx,offset);
    ctx.lineTo(width,height);
    ctx.lineTo(0,height);
    ctx.closePath();
  }

  function drawBed(night){
    scenery.save();
    waterArea(scenery,-5);
    scenery.clip();
    const bottom=scenery.createLinearGradient(0,depth,0,height);
    bottom.addColorStop(0,night?'#315f61':'#719594');
    bottom.addColorStop(.70,night?'#0d3037':'#315b63');
    bottom.addColorStop(1,night?'#202735':'#65525b');
    scenery.fillStyle=bottom;
    scenery.fillRect(0,0,width,height);

    if(aquarium.naturalWidth){
      const imageTop=depth-height*.16;
      const imageHeight=height-imageTop;
      const scale=Math.max(width/aquarium.naturalWidth,imageHeight/aquarium.naturalHeight);
      const wide=aquarium.naturalWidth*scale,tall=aquarium.naturalHeight*scale;
      scenery.globalAlpha=night?.91:.76;
      const offset=width<560?.09:.5;
      scenery.drawImage(aquarium,(width-wide)*offset,height-tall,wide,tall);
      scenery.globalAlpha=1;
    }

    const haze=scenery.createLinearGradient(0,depth,0,height);
    haze.addColorStop(0,night?'#3569648c':'#b2dad17d');
    haze.addColorStop(.67,night?'#0b2a3824':'#48909c35');
    haze.addColorStop(1,night?'#1d152833':'#b780a72b');
    scenery.fillStyle=haze;
    scenery.fillRect(0,0,width,height);

    scenery.globalCompositeOperation='screen';
    scenery.filter=isMobile?'none':'blur(5px)';
    for(let i=0;i<5;i++){
      const start=width*(.021+i*.237)+Math.sin(time*.46+i*1.64)*width*.023;
      const spread=width*(.034+(i%3)*.012);
      const ray=scenery.createLinearGradient(0,depth,0,height-8);
      ray.addColorStop(0,night?'#a2ffdf26':'#ecfff533');
      ray.addColorStop(.63,'#8de9d010');
      ray.addColorStop(1,'#7cd8dc00');
      scenery.fillStyle=ray;
      scenery.beginPath();
      scenery.moveTo(start-spread*.13,heightAt(start)-1);
      scenery.lineTo(start+spread*.13,heightAt(start)-1);
      scenery.lineTo(start+spread*1.45,height);
      scenery.lineTo(start-spread*.46,height);
      scenery.fill();
    }
    scenery.filter='none';
    for(const m of motes){
      const x=m.x*width+Math.sin(time*.37+m.y*6)*10;
      const y=depth+((m.y-time*.014)%1+1)%1*(height-depth);
      scenery.fillStyle=night?'#cbf9e04a':'#ebfff06a';
      scenery.beginPath();
      scenery.arc(x,y,m.r,0,Math.PI*2);
      scenery.fill();
    }
    scenery.globalCompositeOperation='source-over';
    for(const bubble of bubbles){
      scenery.strokeStyle='#c7fff888';
      scenery.lineWidth=.85;
      scenery.beginPath();
      scenery.arc(bubble.x,bubble.y,bubble.r,0,Math.PI*2);
      scenery.stroke();
    }
    scenery.restore();
  }

  function drawGlass(night){
    const tint=glass.createLinearGradient(0,depth,0,height);
    tint.addColorStop(0,night?'#58d7c029':'#b7f8e338');
    tint.addColorStop(.24,'#5aa49b1b');
    tint.addColorStop(1,'#263c6122');
    waterArea(glass);
    glass.fillStyle=tint;
    glass.fill();

    const film=glass.createLinearGradient(0,depth-21,0,depth+23);
    film.addColorStop(0,'#b2eee966');
    film.addColorStop(1,'#52c7bd00');
    glass.save();
    waterPath(glass,-8);
    const spacing=width/(nodes-1);
    for(let i=nodes-1;i>=0;i--)glass.lineTo(i*spacing,surface[i]+2);
    glass.closePath();
    glass.fillStyle=film;
    glass.fill();
    glass.restore();

    glass.save();
    waterPath(glass);
    glass.lineWidth=4.4;
    glass.strokeStyle=night?'#82e9db43':'#ecfff294';
    glass.shadowColor=night?'#7bf5e2':'#bffdf0';
    glass.shadowBlur=isMobile?0:13;
    glass.stroke();
    glass.shadowBlur=0;
    glass.lineWidth=1.35;
    glass.strokeStyle=night?'#c4fff1cf':'#effff7ef';
    glass.stroke();
    glass.restore();

    for(const p of droplets){
      glass.fillStyle='rgba(196,255,247,'+clamp(p.life*2,0,.8)+')';
      glass.beginPath();
      glass.ellipse(p.x,p.y,p.r*.78,p.r*1.23,0,0,Math.PI*2);
      glass.fill();
    }
  }

  function paint(){
    if(!width||!height)return;
    for(let i=0;i<nodes;i++){
      const position=i/(nodes-1);
      const drift=Math.sin(position*14-time*1.5)*2
        +Math.sin(position*6.3+time*.94)*3+Math.sin(position*36-time*1.9)*.54;
      surface[i]=depth+displacement[i]+drift;
    }
    const night=document.documentElement.dataset.theme==='dark';
    scenery.clearRect(0,0,width,height);
    glass.clearRect(0,0,width,height);
    drawBed(night);
    drawGlass(night);
  }

  function animate(now){
    if(now-last>=(isMobile&&lowEffects()?66:27)){
      const dt=Math.min(.055,last?(now-last)/1000:1/30);
      last=now;
      time+=dt;
      advance(dt);
      paint();
    }
    frame=requestAnimationFrame(animate);
  }

  function setActive(next){
    active=next;
    if(active&&!document.hidden&&!reduced.matches){
      if(!frame){last=0;frame=requestAnimationFrame(animate);}
      return;
    }
    cancelAnimationFrame(frame);
    frame=0;
    if(reduced.matches){
      displacement.fill(0);
      velocity.fill(0);
      droplets.length=bubbles.length=0;
      paint();
    }
  }

  new MutationObserver(()=>{if(!frame)paint();}).observe(document.documentElement,
    {attributes:true,attributeFilter:['data-theme']});
  tray.addEventListener('pointerdown',event=>{
    if(!active||reduced.matches||!width||event.button!==0||event.target.closest('.stack-token'))return;
    const rect=tray.getBoundingClientRect();
    const x=event.clientX-rect.left;
    if(event.clientY-rect.top>heightAt(x)-10)ripple(x,108);
  });

  document.addEventListener('visibilitychange',()=>setActive(active));
  return {size,setActive,track,reset(){contacts=new WeakMap();}};
}

