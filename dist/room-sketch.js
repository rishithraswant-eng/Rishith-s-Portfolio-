const ink=['#e6d6a4','#9ad4bf','#d6c4e0','#b1cfe5','#e2bcaa'];
const curve=t=>t*t*(3-2*t);

export function sketchRoom(scene,origin){
  const art=scene.querySelector('svg');
  if(!art)return ()=>{};
  const drawing=document.createElement('canvas');
  drawing.className='room-sketch';
  scene.append(drawing);
  const context=drawing.getContext('2d');
  if(!context){drawing.remove();return ()=>{};}
  const rect=scene.getBoundingClientRect();
  if(!rect.width||!rect.height){drawing.remove();return ()=>{};}
  const ratio=Math.min(2,devicePixelRatio||1);
  drawing.width=Math.round(rect.width*ratio);
  drawing.height=Math.round(rect.height*ratio);
  const scale=Math.min(rect.width/800,rect.height/300)*ratio;
  const left=(drawing.width-800*scale)/2;
  const top=(drawing.height-300*scale)/2;
  const paths=[...art.querySelectorAll('path,rect,circle')].map(shape=>{
    const length=shape.getTotalLength();
    const count=Math.min(110,Math.max(4,Math.ceil(length/6)));
    return Array.from({length:count+1},(_,i)=>shape.getPointAtLength(length*i/count));
  });
  if(!paths.length){drawing.remove();return ()=>{};}
  const startAt={
    x:Math.max(15,Math.min(785,((origin.x-rect.left)*ratio-left)/scale)),
    y:Math.max(15,Math.min(285,((origin.y-rect.top)*ratio-top)/scale)),
  };
  const pointer={...startAt,active:false};
  const move=event=>{
    pointer.x=((event.clientX-rect.left)*ratio-left)/scale;
    pointer.y=((event.clientY-rect.top)*ratio-top)/scale;
    pointer.active=true;
  };
  const leave=()=>{pointer.active=false;};
  scene.addEventListener('pointermove',move);
  scene.addEventListener('pointerleave',leave);
  scene.classList.add('is-sketching');

  let frame=0,started=performance.now();
  function stop(){
    cancelAnimationFrame(frame);
    scene.removeEventListener('pointermove',move);
    scene.removeEventListener('pointerleave',leave);
    scene.classList.remove('is-sketching');
    art.style.opacity='';
    drawing.remove();
  }

  function cursor(x,y,rotation,color,opacity){
    context.save();
    context.translate(x,y);
    context.rotate(rotation);
    context.globalAlpha=opacity;
    context.fillStyle=color;
    context.strokeStyle='#213331';
    context.lineWidth=1.5;
    context.beginPath();
    context.moveTo(0,0);context.lineTo(20,9);context.lineTo(10,11);
    context.lineTo(6,20);context.closePath();context.stroke();context.fill();
    context.restore();
  }

  function paint(now){
    const time=now-started;
    const fade=curve(Math.min(1,Math.max(0,(time-1420)/390)));
    if(time>=1810){stop();return;}
    context.setTransform(1,0,0,1,0,0);
    context.clearRect(0,0,drawing.width,drawing.height);
    context.setTransform(scale,0,0,scale,left,top);
    context.lineCap='round';context.lineJoin='round';
    art.style.opacity=String(fade);
    drawing.style.opacity=String(1-fade*.94);
    const count=Math.min(ink.length,paths.length);
    const cursors=Array(count);
    paths.forEach((points,index)=>{
      const lane=index%count,pass=Math.floor(index/count);
      const cycles=Math.ceil(paths.length/count);
      const span=1090/cycles;
      const progress=Math.min(1,Math.max(0,(time-190-lane*27-pass*span)/span));
      const n=Math.floor(progress*(points.length-1));
      if(n>0){
        context.beginPath();
        context.moveTo(points[0].x,points[0].y);
        for(let i=1;i<=n;i++)context.lineTo(points[i].x,points[i].y);
        context.lineWidth=1.9;
        context.strokeStyle=ink[lane];
        context.globalAlpha=.77;
        context.stroke();
      }
      if(progress>0&&progress<1)cursors[lane]=points[n];
    });
    for(let i=0;i<count;i++){
      const seek=curve(Math.min(1,time/(190+i*27)));
      const aim=cursors[i]??paths[i][0];
      const x=startAt.x+(aim.x-startAt.x)*seek;
      const y=startAt.y+(aim.y-startAt.y)*seek;
      if(seek===1&&!cursors[i])continue;
      const magnet=pointer.active?.09:0;
      const dx=Math.max(-28,Math.min(28,(pointer.x-x)*magnet));
      const dy=Math.max(-22,Math.min(22,(pointer.y-y)*magnet));
      const heading=Math.atan2(aim.y-startAt.y,aim.x-startAt.x)-.6;
      for(let trail=4;trail>0;trail--){
        context.globalAlpha=(5-trail)*.09;
        const angle=time*.026+i+trail*.75;
        context.fillStyle=ink[i];
        context.beginPath();
        context.arc(x+dx+Math.cos(angle)*trail*4,y+dy+Math.sin(angle)*trail*3,2-trail*.19,0,2*Math.PI);
        context.fill();
      }
      cursor(x+dx,y+dy,heading,ink[i],.96);
    }
    frame=requestAnimationFrame(paint);
  }

  art.style.opacity='0';
  frame=requestAnimationFrame(paint);
  return stop;
}

