import {milestones,stages} from './journey-data.js';
import {END,EGGS,TOUR_LENGTH,TOUR_STOPS,stageAt,createRunner,runnerStep,guidePose} from './journey-engine.js';

const root=document.querySelector('#journey');
const get=id=>document.getElementById('journey-'+id);
const stageHost=get('stage'), logbook=get('logbook');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const keyboardKeys=new Set(['w','a','s','d','e','r','arrowleft','arrowright','arrowup','arrowdown']);
const alias={arrowleft:'a',arrowright:'d',arrowdown:'s',arrowup:'w'};
const sessionKey='journey-forest-v1';
const keys=new Set(), edges=new Set();
let saved={};
try{saved=JSON.parse(sessionStorage.getItem(sessionKey)||'{}')||{};}catch{}
let runner=createRunner(saved),mode='play', tourTime=0, tourPaused=reduced.matches;
let scene, loading, audio, frame=0, prior=0, accumulator=0, visualTime=0;
let night=Number(document.documentElement.dataset.theme==='dark'), section=-1, shown=null;
let lastSaved='',peek=0,toastUntil=0,stepAge=0, stopped=false, previousGuideBell=0, previousGuideLatch=false;

function save() {
  const value=JSON.stringify({checkpoint:runner.checkpoint,eggs:[...runner.eggs],done:runner.done});
  if(value===lastSaved)return;
  lastSaved=value;
  try{sessionStorage.setItem(sessionKey,value);}catch{}
}

function fillTimeline() {
  const list=get('timeline');
  for(const entry of milestones){
    const li=document.createElement('li');
    const date=document.createElement('small');
    const name=document.createElement('h4');
    const text=document.createElement('p');
    date.textContent=entry.date;name.textContent=entry.name;text.textContent=entry.text;
    li.append(date,name,text);list.append(li);
  }
}
fillTimeline();

function announce(text) {
  get('status').textContent=text;
  get('hint').textContent=text;
  toastUntil=visualTime+3.5;
}

function unavailable() {
  stopped=true;
  halt();
  get('chapter').textContent='Journey';
  get('challenge').textContent='The timeline';
  get('hint').textContent='3D is unavailable in this browser. Open Read timeline to see the full journey.';
  get('touch').hidden=true;
  for(const id of ['play','guide','sound','restart','guide-pause','guide-next'])get(id).disabled=true;
}
root.addEventListener('journey-context-lost',unavailable);

async function load() {
  if(loading)return loading;
  loading=import('./journey-scene.js').then(({JourneyScene})=>{
    scene=new JourneyScene(stageHost);
  }).catch(error=>{
    console.warn('Journey scene:',error);
    unavailable();
  });
  return loading;
}

function clearInput() {
  keys.clear();edges.clear();
}

function halt() {
  if(frame)cancelAnimationFrame(frame);
  frame=0;prior=0;accumulator=0;
  clearInput();
  audio?.setActive(false);
}
function updateRunning() {
  if(root.hidden||document.hidden||logbook.open||stopped){
    halt();return;
  }
  audio?.setActive(true);
  if(!frame)frame=requestAnimationFrame(tick);
}

function setMode(next,focus=true) {
  if(stopped||next===mode)return;
  mode=next;
  root.dataset.mode=mode;
  clearInput();section=-1;shown=null;toastUntil=0;
  for(const [button,name] of [['play','play'],['guide','guide']])get(button).setAttribute('aria-pressed',String(name===mode));
  get('guide-pause').hidden=mode!=='guide';
  get('guide-next').hidden=mode!=='guide';
  get('touch').hidden=mode!=='play';
  if(mode==='guide'){
    tourTime=0;tourPaused=reduced.matches;previousGuideLatch=false;previousGuideBell=0;
    updateGuideButton();
  }
  if(focus)root.focus({preventScroll:true});
}
function updateGuideButton() {
  get('guide-pause').textContent=tourPaused?'Resume walk':'Pause walk';
}
get('play').addEventListener('click',()=>setMode('play'));
get('guide').addEventListener('click',()=>setMode('guide'));
get('guide-pause').addEventListener('click',()=>{
  tourPaused=!tourPaused;updateGuideButton();
});
get('guide-next').addEventListener('click',()=>{
  tourTime=TOUR_STOPS.find(time=>time>tourTime+.6)??0;
  section=-1;shown=null;
});
get('read').addEventListener('click',()=>{
  logbook.showModal();halt();
});
logbook.addEventListener('close',updateRunning);
get('restart').addEventListener('click',()=>{
  runner=createRunner();
  clearInput();save();
  if(mode!=='play')setMode('play');
  section=-1;shown=null;
  announce('Back at the trailhead.');
  root.focus({preventScroll:true});
});
get('sound').addEventListener('click',async()=>{
  try{
    if(!audio){const {ForestAudio}=await import('./journey-audio.js');audio=new ForestAudio();}
    const on=await audio.toggle();
    audio.setActive(!root.hidden&&!document.hidden&&!logbook.open);
    get('sound').setAttribute('aria-pressed',String(on));
  }catch{announce('Forest audio is unavailable.');}
});

function acceptsKeyboard(event) {
  return !root.hidden&&!document.hidden&&!logbook.open&&!stopped&&mode==='play'&&
    !event.altKey&&!event.ctrlKey&&!event.metaKey&&
    !event.target.closest?.('a,button,input,select,textarea,summary,[contenteditable]');
}
document.addEventListener('keydown',event=>{
  const value=event.key.toLowerCase();
  if(!keyboardKeys.has(value)||!acceptsKeyboard(event))return;
  const key=alias[value]||value;
  event.preventDefault();
  if(!keys.has(key))edges.add(key);
  keys.add(key);
});
document.addEventListener('keyup',event=>{
  const value=event.key.toLowerCase();
  keys.delete(alias[value]||value);
});
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',updateRunning);
window.addEventListener('pagehide',halt);
window.addEventListener('pageshow',updateRunning);
stageHost.addEventListener('pointerdown',()=>root.focus({preventScroll:true}));
stageHost.addEventListener('pointermove',event=>{
  const box=stageHost.getBoundingClientRect();
  peek=(event.clientX-box.left)/box.width*2-1;
});
stageHost.addEventListener('pointerleave',()=>{peek=0;});
for(const button of get('touch').querySelectorAll('button')){
  const key=button.dataset.key;
  button.addEventListener('pointerdown',event=>{
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keys.add(key);edges.add(key);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    button.addEventListener(type,()=>keys.delete(key));
  }
  button.addEventListener('keydown',event=>{
    if((event.key==='Enter'||event.key===' ')&&!keys.has(key)){
      event.preventDefault();keys.add(key);edges.add(key);
    }
  });
  button.addEventListener('keyup',event=>{
    if(event.key==='Enter'||event.key===' '){event.preventDefault();keys.delete(key);}
  });
  button.addEventListener('blur',()=>keys.delete(key));
}

function sync() {
  if(root.hidden){
    if(logbook.open)logbook.close();
    halt();return;
  }
  if(!scene&&!stopped){
    get('hint').textContent='Opening the trail…';
    load().then(()=>{if(!stopped){section=-1;updateRunning();}});
  }else updateRunning();
}
new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
root.dataset.mode=mode;
if(!matchMedia('(max-width: 700px)').matches)get('controls').open=true;
sync();

function showMilestone(p) {
  const nearest=milestones.findIndex(item=>Math.abs(item.x-p.x)<(mode==='guide'?2.1:1.65)&&p.y<1.2);
  const egg=mode==='play'?[...runner.eggs].find(i=>Math.abs(EGGS[i].x-p.x)<1.2):undefined;
  const index=egg===undefined?nearest:milestones.length+egg;
  if(index===shown)return;
  shown=index;
  get('milestone').hidden=index<0;
  if(index<0)return;
  const entry=milestones[index];
  get('milestone-date').textContent=entry?.date||'Hidden along the trail';
  get('milestone-title').textContent=entry?.name||EGGS[egg].name;
  get('milestone-copy').textContent=entry?.text||EGGS[egg].text;
}

function tick(now) {
  frame=0;
  if(root.hidden||document.hidden||logbook.open||!scene||stopped)return;
  const dt=prior?Math.min((now-prior)/1000,.065):1/60;
  prior=now;visualTime+=dt;
  let p=runner;
  if(mode==='play'){
    accumulator+=dt;
    while(accumulator>=1/120){
      const before=runner.grounded,oldX=runner.x;
      const event=runnerStep(runner,{left:keys.has('a'),right:keys.has('d'),down:keys.has('s'),
        jump:edges.delete('w'),interact:edges.delete('e'),reset:edges.delete('r')},1/120);
      accumulator-=1/120;
      if(event){
        announce(event);
        if(event.startsWith('The spider turns'))audio?.effect('bell');
        else if(event.startsWith('The counterweight'))audio?.effect('latch');
        else if(event.startsWith('Found')||runner.done)audio?.effect('found');
      }
      if(!before&&runner.grounded)audio?.effect('land');
      stepAge+=Math.abs(runner.x-oldX);
      if(runner.grounded&&stepAge>=1.16){stepAge=0;audio?.effect('step');}
    }
    save();
  }else{
    if(!tourPaused)tourTime=(tourTime+dt)%TOUR_LENGTH;
    p=guidePose(tourTime);
    if(p.bellTime>0&&previousGuideBell===0)audio?.effect('bell');
    if(p.latch&&!previousGuideLatch)audio?.effect('latch');
    previousGuideBell=p.bellTime;previousGuideLatch=p.latch;
  }
  const chapter=stageAt(p.x);
  if(chapter!==section){
    section=chapter;
    get('chapter').textContent=mode==='play'?'Journey · Self Explore':'Journey · Guided Walk';
    get('challenge').textContent=stages[section].name;
    if(visualTime>=toastUntil)get('hint').textContent=stages[section][mode];
  }
  if(visualTime>=toastUntil&&toastUntil){
    get('hint').textContent=stages[section][mode];toastUntil=0;
  }
  if(!toastUntil&&mode==='play'){
    const found=EGGS.some((item,i)=>!runner.eggs.has(i)&&Math.abs(item.x-p.x)<.8);
    get('hint').textContent=found?'Something is tucked here. Press E to look closer.':stages[section].play;
  }
  showMilestone(p);
  get('progress').value=100*p.x/END;
  const target=Number(document.documentElement.dataset.theme==='dark');
  night=reduced.matches?target:night+(target-night)*Math.min(dt*2.5,1);
  if(Math.abs(night-target)<.001)night=target;
  const fade=mode==='guide'&&!reduced.matches&&!tourPaused?Math.min(1,tourTime/.72,(TOUR_LENGTH-tourTime)/.72):1;
  stageHost.style.opacity=String(fade);
  scene.render(p,{t:reduced.matches?0:visualTime,night,dt,reduce:reduced.matches,peek});
  frame=requestAnimationFrame(tick);
}
