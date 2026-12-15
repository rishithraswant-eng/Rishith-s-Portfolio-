export const END = 96;
export const SWING = {x:46.8, y:5.7, length:5.5};
export const EGGS = [
  {x:11.9, name:'The first note', text:'An old school pencil. The first ideas were written in the margins.'},
  {x:39.1, name:'A pond between worlds', text:'A little stone stamped with a koi, hidden where the trail leaves the water.'},
  {x:94.7, name:'The other earcup', text:'A spare earcup marked with a tiny Solkrit sketch. The next chapter is still taking shape.'},
];
const checkpoints = [1.2,13.2,26.6,40.6,53.3,64.6,81.4];
const moveToward=(value,target,step)=>value+Math.sign(target-value)*Math.min(step,Math.abs(target-value));
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const logPivot={x:20.35,y:.14,length:10.8};

export function stageAt(x) {
  return x<12?0:x<26?1:x<53?2:x<81?3:4;
}

export function createRunner(saved={}) {
  const checkpoint=checkpoints.includes(saved.checkpoint)?saved.checkpoint:checkpoints[0];
  return {
    x:checkpoint,y:0,vx:0,vy:0,grounded:true,facing:1,crouch:false,checkpoint,
    latch:checkpoint>25,logAngle:checkpoint>25?0:.58,logSpeed:0,
    swingAngle:-.94,swingSpeed:0,onSwing:false,bellTime:0,
    done:checkpoint>81&&saved.done===true,
    eggs:new Set(Array.isArray(saved.eggs)?saved.eggs.filter(x=>Number.isInteger(x)&&EGGS[x]):[]),
  };
}

export function restartAtCheckpoint(p) {
  return Object.assign(p,createRunner({checkpoint:p.checkpoint,eggs:[...p.eggs],done:p.done}));
}

export function swingPoint(angle) {
  return {x:SWING.x+Math.sin(angle)*SWING.length,y:SWING.y-Math.cos(angle)*SWING.length-.20};
}

function floorAt(x,p) {
  if(x<=15.7||x>=25&&x<=42||x>=51.6)return 0;
  if(p.latch&&x>16-1.1&&x<25.8){
    const local=(x-logPivot.x)/Math.cos(p.logAngle);
    if(Math.abs(local)<=logPivot.length/2)return logPivot.y+local*Math.sin(p.logAngle);
  }
  return -Infinity;
}

function operate(p) {
  if(!p.grounded)return '';
  if(!p.latch && Math.abs(p.x-14.25)<2){
    p.latch=true;
    return 'The counterweight drops. The log is settling.';
  }
  if(p.x>39.8&&p.x<=42.05&&!p.onSwing){
    p.onSwing=true;p.grounded=false;p.swingAngle=-.94;p.swingSpeed=.28;
    return 'Lean right to build momentum, then press W to jump.';
  }
  if(p.x>63.8&&p.x<67.15){
    p.bellTime=7;
    return 'The spider turns toward the bell. Cross now.';
  }
  const egg=EGGS.findIndex((item,i)=>Math.abs(item.x-p.x)<1.12&&!p.eggs.has(i));
  if(egg>=0){
    p.eggs.add(egg);
    return 'Found: '+EGGS[egg].name;
  }
  return '';
}

export function runnerStep(p, input, dt) {
  if(input.reset){restartAtCheckpoint(p);return 'Back at the last checkpoint.';}
  const event=input.interact?operate(p):'';
  const axis=Number(Boolean(input.right))-Number(Boolean(input.left));
  p.crouch=Boolean(input.down)&&p.grounded&&!p.onSwing;
  if(axis)p.facing=axis;
  p.bellTime=Math.max(0,p.bellTime-dt);
  if(p.latch){
    const load=p.grounded&&p.x>15.8&&p.x<25?clamp((p.x-logPivot.x)*-.019,-.085,.085):0;
    p.logSpeed+=(load-p.logAngle)*19*dt;
    p.logSpeed*=Math.exp(-dt*5.5);
    p.logAngle+=p.logSpeed*dt;
  }

  if(p.onSwing){
    p.swingSpeed+=(axis*1.45-5.2*Math.sin(p.swingAngle))*dt;
    p.swingSpeed*=Math.exp(-dt*.12);
    p.swingAngle+=p.swingSpeed*dt;
    if(Math.abs(p.swingAngle)>1.32){p.swingAngle=Math.sign(p.swingAngle)*1.32;p.swingSpeed*= -.34;}
    const point=swingPoint(p.swingAngle);p.x=point.x;p.y=point.y;
    if(input.jump){
      p.vx=clamp(Math.cos(p.swingAngle)*SWING.length*p.swingSpeed,-7.6,7.6);
      p.vy=clamp(Math.sin(p.swingAngle)*SWING.length*p.swingSpeed+4.8,3.3,8.6);
      p.onSwing=false;
    }else return event;
  }else if(input.jump&&p.grounded&&!p.crouch){
    p.vy=7.9;p.grounded=false;
  }

  if(p.grounded||axis)p.vx=moveToward(p.vx,axis*(p.crouch?2.6:5.35),dt*(p.grounded?29:12));
  const previousY=p.y;
  const oldGround=floorAt(p.x,p);
  p.x=clamp(p.x+p.vx*dt,.35,END);
  const ground=floorAt(p.x,p);
  if(p.grounded&&Number.isFinite(ground)&&Math.abs(ground-oldGround)<.6){
    p.y=ground;
  }else{
    p.grounded=false;
    p.vy-=18*dt;
    p.y+=p.vy*dt;
    if(p.vy<=0&&p.y<=ground&&previousY>=ground-.17){
      p.y=ground;p.vy=0;p.grounded=true;
    }
  }

  if(p.y< -3.6||(p.x>68.3&&p.x<79.3&&p.bellTime<=0)){
    const spider=p.y>=-3.6;
    restartAtCheckpoint(p);
    return spider?'The spider returned. Ring the bell and cross while it turns.':'Back at the last checkpoint.';
  }
  if(p.grounded){
    for(const point of checkpoints){
      if(p.x>=point&&point>p.checkpoint)p.checkpoint=point;
    }
    if(p.x>93.3&&!p.done){p.done=true;return 'Trail complete. You reached the overlook.';}
  }
  return event;
}

// Stops use the same world coordinates and obstacle states as Self Explore.
const tour = [
  {t:0,x:1.2,y:0},{t:2,x:2.8,y:0},{t:5,x:5.7,y:0},{t:8,x:8.7,y:0},
  {t:12,x:14.2,y:0},{t:15,x:14.2,y:0},{t:19,x:25.7,y:0},
  {t:21,x:28.3,y:0},{t:24,x:32.2,y:0},{t:27,x:36.4,y:0},{t:30,x:41,y:0},
  {t:33,x:41,y:0},{t:34.2,x:42.35,y:2.25},{t:36.4,x:50.65,y:1.55},
  {t:37.1,x:53.4,y:1.1},{t:37.6,x:54.2,y:0},{t:40,x:54.8,y:0},
  {t:43,x:58.6,y:0},{t:46,x:62,y:0},{t:50,x:65.5,y:0},{t:52,x:65.5,y:0},
  {t:56,x:80,y:0},{t:59,x:83.3,y:0},{t:62,x:87.4,y:0},{t:65,x:92.2,y:0},{t:69,x:95.4,y:0},
  {t:73,x:95.4,y:0},
];
export const TOUR_LENGTH=73;
export const TOUR_STOPS=[0,12,30,50,59];
export function guidePose(time) {
  const t=((time%TOUR_LENGTH)+TOUR_LENGTH)%TOUR_LENGTH;
  const i=tour.findIndex(point=>point.t>t);
  const a=tour[i-1], b=tour[i];
  const f=(t-a.t)/(b.t-a.t);
  let x=a.x+(b.x-a.x)*f, y=a.y+(b.y-a.y)*f;
  const swing=t>=34.2&&t<36.4;
  let swingAngle=-.94;
  if(swing){
    swingAngle=-.94+(t-34.2)/2.2*1.71;
    ({x,y}=swingPoint(swingAngle));
  }
  const logAngle=.58*(1-clamp((t-12.5)/2.2,0,1));
  if(x>15.7&&x<25)y=Math.max(.06,logPivot.y+(x-logPivot.x)*Math.tan(logAngle));
  return {x,y,vx:t>=12&&t<15||t>=30&&t<33||t>=50&&t<52?0:(b.x-a.x)/(b.t-a.t),
    vy:0, grounded:y<.26&&!swing,facing:1,crouch:false,logAngle,swingAngle,
    onSwing:swing,latch:t>=12.5,bellTime:t>=50.7&&t<57.7?57.7-t:0};
}
