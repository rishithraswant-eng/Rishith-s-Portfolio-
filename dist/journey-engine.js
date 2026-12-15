import {hurdles,INDEX,LAND,LAMPS,LAMP_ORDER,LIFT,END,STEP,terrainY} from './journey-route.js';
export {END,STEP};
export const SWING={x:46.8,y:5.7,length:5.5};
export const EGGS=[
  {x:11.64,name:'The first note',text:'An old school pencil. The first ideas were written in the margins.'},
  {x:38.55,name:'A pond between worlds',text:'A little stone stamped with a koi, hidden where the trail leaves the water.'},
  {x:117.1,name:'The other earcup',text:'A spare earcup marked with a tiny Solkrit sketch. The next chapter is still taking shape.'},
];

const logPivot={x:20.35,y:.14,length:10.8};
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const lerp=(a,b,t)=>a+(b-a)*t;
const toward=(value,target,step)=>value+Math.sign(target-value)*Math.min(step,Math.abs(target-value));
const saw=(value,length)=>((value%length)+length)%length;
const smooth=(x)=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const near=(x,y,r)=>Math.abs(x-y)<r;

export function stageAt(x) {
  for(let i=hurdles.length-1;i>0;i--)if(x>=hurdles[i].start)return i;
  return 0;
}
export function shutterHeight(clock) {
  const phase=saw(clock,5.4);
  return smooth((phase-1.15)/.55)*(1-smooth((phase-4.12)/.6))*1.75;
}
export function gust(clock) {
  const strength=.5+.5*Math.sin(clock*2.15);
  return strength*strength;
}
export function swingPoint(angle) {
  return {x:SWING.x+Math.sin(angle)*SWING.length,y:SWING.y-Math.cos(angle)*SWING.length-1.36};
}

export function createRunner(saved={}) {
  const cleared=Number.isInteger(saved.cleared)?clamp(saved.cleared,0,hurdles.length):0;
  const checkpoint=cleared===hurdles.length?hurdles.at(-1).marker:hurdles[cleared].start;
  return {
    cleared,checkpoint,done:cleared===hurdles.length,x:checkpoint,y:terrainY(checkpoint),vx:0,vy:0,
    grounded:true,crouch:false,facing:1,clock:0,coyote:0,jumpBuffer:0,
    latch:cleared>INDEX.log,logAngle:cleared>INDEX.log?0:.58,logSpeed:0,
    crateX:cleared>INDEX.crate?31.43:29.7,deckLoad:0,crossedDeck:cleared>INDEX.planks,
    swingAngle:-.94,swingSpeed:0,onSwing:false,usedSwing:cleared>INDEX.swing,bellTime:0,
    windlass:cleared>INDEX.winch?1:0,beacons:cleared>INDEX.lanterns?3:0,
    lift:cleared>INDEX.lift?1:0,liftActive:false,
    eggs:new Set(Array.isArray(saved.eggs)?saved.eggs.filter(x=>Number.isInteger(x)&&EGGS[x]):[]),
  };
}
export function restartAtCheckpoint(p) {
  return Object.assign(p,createRunner({cleared:p.cleared,eggs:[...p.eggs]}));
}

function groundAt(x,p) {
  if(LAND.some(([from,to])=>x>=from&&x<=to))return terrainY(x);
  if(p.latch&&x>15&&x<25.8){
    const local=(x-logPivot.x)/Math.cos(p.logAngle);
    if(Math.abs(local)<=logPivot.length/2)return logPivot.y+local*Math.sin(p.logAngle);
  }
  if(!p.crossedDeck&&p.deckLoad>=.29&&x>34.85&&x<37.1)return -Infinity;
  if(x>=34.85&&x<=37.1)return -.045;
  if(x>LIFT.start&&x<LIFT.end)return p.lift*LIFT.rise;
  return -Infinity;
}

function operate(p) {
  if(!p.grounded)return '';
  const key=hurdles[p.cleared]?.key;
  if(key==='log'&&!p.latch&&near(p.x,14.25,1.4)){
    p.latch=true;
    return 'The counterweight falls. Wait for the log to settle.';
  }
  if(key==='swing'&&p.x>=40.25&&p.x<=42.05){
    p.onSwing=true;p.usedSwing=true;p.grounded=false;p.coyote=0;p.swingAngle=-.94;p.swingSpeed=.28;
    return 'Swing forward with D, then press W to release.';
  }
  if(key==='spider'&&near(p.x,65.9,1.66)){
    p.bellTime=7.6;
    return 'The spider turns toward the bell. Cross now.';
  }
  if(key==='lanterns'){
    const lamp=LAMPS.findIndex(x=>near(p.x,x,.73));
    if(lamp!==-1&&p.beacons<3){
      p.beacons=lamp===LAMP_ORDER[p.beacons]?p.beacons+1:lamp===1?1:0;
      return ['The sequence resets. Start in the middle.','Middle lit. Go left.','Left lit. Finish on the right.','The signal latch opens.'][p.beacons];
    }
  }
  if(key==='lift'&&p.x>LIFT.start+.12&&p.x<LIFT.end-.5&&!p.liftActive){
    p.liftActive=true;
    return 'Hold your position while the platform rises.';
  }
  const egg=EGGS.findIndex((item,i)=>near(item.x,p.x,1.05)&&!p.eggs.has(i));
  if(egg>=0){p.eggs.add(egg);return 'Found: '+EGGS[egg].name;}
  return '';
}

function advanceMechanisms(p,input,dt,axis) {
  if(p.latch){
    const load=p.grounded&&p.x>15.8&&p.x<25?clamp((p.x-logPivot.x)*-.018,-.079,.079):0;
    p.logSpeed+=(load-p.logAngle)*19*dt;
    p.logSpeed*=Math.exp(-dt*5.5);
    p.logAngle+=p.logSpeed*dt;
  }
  if(input.use&&axis>0&&p.grounded&&p.x<=p.crateX&&p.x>p.crateX-1.03){
    p.crateX=Math.min(31.43,p.crateX+dt*2.15);
  }
  if(!p.crossedDeck&&p.x>34.8&&p.x<37.22&&p.grounded){
    p.deckLoad=clamp(p.deckLoad+(Math.abs(p.vx)>3.35?dt:-dt*.5),0,.32);
    if(p.x>36.97&&p.deckLoad<.24)p.crossedDeck=true;
  }
  if(input.use&&p.grounded&&near(p.x,60.55,1.05))p.windlass=Math.min(1,p.windlass+dt*.79);
  if(p.liftActive)p.lift=Math.min(1,p.lift+dt*.46);
}

function blockAt(p,previousX) {
  if(p.x<=previousX)return;
  let wall=Infinity;
  if((!p.crouch||p.y>.10)&&previousX<10.25)wall=Math.min(wall,Math.max(8.59,previousX));
  if(previousX<p.crateX-.44&&p.crateX<31.43)wall=Math.min(wall,p.crateX-.48);
  if(previousX<32.28&&p.crateX<31.42)wall=Math.min(wall,32.25);
  if(previousX<55.9&&shutterHeight(p.clock)<1.16)wall=Math.min(wall,55.88);
  if(previousX<62.67&&p.windlass<.99)wall=Math.min(wall,62.65);
  if(previousX<88.05&&p.beacons<3)wall=Math.min(wall,88.04);
  if(previousX<94.43&&p.lift<.98)wall=Math.min(wall,94.42);
  if(p.x>wall&&previousX<=wall+.065){p.x=wall;p.vx=0;}
}

function crossedHurdle(p) {
  const item=hurdles[p.cleared];
  if(!item||p.x<item.finish||!p.grounded)return false;
  if(item.key==='log')return p.latch;
  if(item.key==='planks')return p.crossedDeck;
  if(item.key==='swing')return p.usedSwing;
  if(item.key==='spider')return p.bellTime>0;
  if(item.key==='lift')return p.lift>=.98;
  return true;
}

export function runnerStep(p,input,dt=STEP) {
  if(input.reset){restartAtCheckpoint(p);return 'Back at this hurdle.';}
  p.clock+=dt;
  const axis=Number(Boolean(input.right))-Number(Boolean(input.left));
  p.crouch=Boolean(input.down)&&p.grounded&&!p.onSwing;
  if(axis)p.facing=axis;
  p.bellTime=Math.max(0,p.bellTime-dt);
  const event=input.interact?operate(p):'';
  advanceMechanisms(p,input,dt,axis);
  p.jumpBuffer=input.jump ? .105 :Math.max(0,p.jumpBuffer-dt);
  p.coyote=p.grounded ? .095 :Math.max(0,p.coyote-dt);

  if(p.onSwing){
    p.swingSpeed+=(axis*1.45-5.2*Math.sin(p.swingAngle))*dt;
    p.swingSpeed*=Math.exp(-dt*.12);
    p.swingAngle+=p.swingSpeed*dt;
    if(Math.abs(p.swingAngle)>1.32){p.swingAngle=Math.sign(p.swingAngle)*1.32;p.swingSpeed*= -.34;}
    const point=swingPoint(p.swingAngle);p.x=point.x;p.y=point.y;
    if(!input.jump)return event;
    p.vx=clamp(Math.cos(p.swingAngle)*SWING.length*p.swingSpeed,-7.6,7.6);
    p.vy=clamp(Math.sin(p.swingAngle)*SWING.length*p.swingSpeed+4.8,3.3,8.6);
    p.onSwing=false;p.jumpBuffer=0;
  }else if(p.jumpBuffer&&p.coyote&&!p.crouch){
    p.vy=7.9;p.grounded=false;p.coyote=0;p.jumpBuffer=0;
  }

  let goal=axis*(p.crouch?2.55:5.35);
  if(p.x>=103.8&&p.x<114){
    const force=gust(p.clock);
    goal-=force*(p.crouch?.72:6.2);
  }
  const steering=p.grounded?31:axis?11:0;
  p.vx=toward(p.vx,goal,dt*steering);
  const previousX=p.x,previousY=p.y,oldGround=groundAt(p.x,p);
  p.x=clamp(p.x+p.vx*dt,.35,END);
  blockAt(p,previousX);
  let ground=groundAt(p.x,p);
  if(p.x>=94.45&&previousX<94.45&&previousY<2.13){
    p.x=94.42;p.vx=0;ground=groundAt(p.x,p);
  }
  if(p.grounded&&Number.isFinite(ground)&&(!Number.isFinite(oldGround)||Math.abs(ground-oldGround)<.58)){
    p.y=ground;
  }else{
    p.grounded=false;
    p.vy-=18.5*dt;p.y+=p.vy*dt;
    if(p.vy<=0&&p.y<=ground&&previousY>=ground-.19){p.y=ground;p.vy=0;p.grounded=true;}
  }
  if(p.x>56.12&&p.x<57.33&&shutterHeight(p.clock)<.48&&p.cleared===INDEX.shutter){
    restartAtCheckpoint(p);
    return 'The shutter closed. Wait for it to lift before running.';
  }
  if(p.y< -3.6||(p.x>68.3&&p.x<79.3&&p.bellTime<=0)){
    const spider=p.y>=-3.6;
    restartAtCheckpoint(p);
    return spider?'The spider returned. Ring the bell and cross while it turns.':'Back at this hurdle.';
  }

  if(crossedHurdle(p)){
    p.cleared++;
    p.done=p.cleared===hurdles.length;
    p.checkpoint=p.done?hurdles.at(-1).marker:hurdles[p.cleared].start;
    return p.done?'Trail complete. All 12 milestones reached.':'Milestone unlocked.';
  }
  return event;
}

const durations=[6,6,9,8,7,10,8,8,10,11,10,10];
export const TOUR_STOPS=durations.map((_,i)=>durations.slice(0,i).reduce((a,b)=>a+b,0));
export const TOUR_LENGTH=durations.reduce((a,b)=>a+b,0);
export const TOUR_PREVIEWS=TOUR_STOPS.map((time,i)=>time+durations[i]*.215);
const approaches=[3.56,8.2,14.15,28.92,34.51,41.05,55.55,60.45,65.64,84.95,92.1,104.5];
const symbolic=t=>smooth(t);

// The guide operates the same visible mechanisms and stops at the same twelve markers.
export function guidePose(time) {
  const t=saw(time,TOUR_LENGTH);
  const i=TOUR_STOPS.findLastIndex(stop=>stop<=t);
  const u=(t-TOUR_STOPS[i])/durations[i],item=hurdles[i];
  const start=i===0?1.2:hurdles[i-1].marker;
  let x=u<.20?lerp(start,approaches[i],symbolic(u/.20)):u<.37?approaches[i]:lerp(approaches[i],item.marker,symbolic((u-.37)/.48));
  const p=createRunner({cleared:i});
  p.x=x;p.y=terrainY(x);p.vx=(u<.2||u>.37&&u<.85)?3.7:0;p.guideIndex=i;p.clock=t;
  p.grounded=true;p.crouch=(i===INDEX.roots||i===INDEX.planks||i===INDEX.wind)&&u>.34&&u<.78;
  if(i===INDEX.creek&&x>3.65&&x<6.48)p.y=Math.sin(clamp((x-3.65)/2.83,0,1)*Math.PI)*1.28;
  if(i===INDEX.log){p.latch=u>.22;p.logAngle=.58*(1-smooth((u-.22)/.19));if(x>15.7&&x<25)p.y=Math.max(0,logPivot.y+(x-logPivot.x)*Math.tan(p.logAngle));}
  if(i===INDEX.crate){p.crateX=lerp(29.7,31.43,smooth((u-.24)/.36));if(u>.24&&u<.63)p.x=Math.min(x,p.crateX-.5);}
  if(i===INDEX.swing&&u>.285&&u<.72){
    if(u<.60){
      p.swingAngle=lerp(-.94,.83,clamp((u-.285)/.315,0,1));
      p.onSwing=true;
      const point=swingPoint(p.swingAngle);p.x=point.x;p.y=point.y;
    }else{
      const release=swingPoint(.83),flight=(u-.6)/.12;
      p.x=lerp(release.x,52.2,flight);p.y=lerp(release.y,0,flight)+Math.sin(flight*Math.PI)*1.15;
    }
  }
  if(i===INDEX.swing&&u>=.72)p.x=lerp(52.2,item.marker,smooth((u-.72)/.13));
  if(i===INDEX.shutter)p.clock=lerp(.5,4.2,smooth(u/.69));
  if(i===INDEX.winch)p.windlass=smooth((u-.19)/.26);
  if(i===INDEX.spider)p.bellTime=u>=.24&&u<=.78?7.6-(u-.24)*10:0;
  if(i===INDEX.lanterns){
    // Visit the real center, left, and right lanterns in the required order.
    const path=[[.0,start],[.22,LAMPS[1]],[.39,LAMPS[0]],[.61,LAMPS[2]],[.85,item.marker],[1,item.marker]];
    const j=path.findIndex(point=>point[0]>u),a=path[j-1],b=path[j];
    p.x=lerp(a[1],b[1],smooth((u-a[0])/(b[0]-a[0])));p.facing=Math.sign(b[1]-a[1])||1;
    p.beacons=u>.61?3:u>.39?2:u>.22?1:0;
  }
  if(i===INDEX.lift){
    p.lift=smooth((u-.21)/.30);
    p.x=u<.21?lerp(start,92.15,smooth(u/.21)):u<.51?92.15:lerp(92.15,item.marker,smooth((u-.51)/.34));
    p.y=p.x>=94.45?terrainY(p.x):p.x>LIFT.start?p.lift*LIFT.rise:0;
  }
  if(i===INDEX.wind){p.x=u<.2?lerp(start,104.5,smooth(u/.2)):lerp(104.5,item.marker,smooth((u-.2)/.65));p.y=terrainY(p.x);}
  p.grounded=!p.onSwing&&(i!==INDEX.creek||p.y<.13);
  return p;
}
