import {isMobile,lowEffects,frameGap} from './device.js';
import {milestones} from './journey-data.js';
import {END,STEP,EGGS,TOUR_LENGTH,TOUR_PREVIEWS,createRunner,runnerStep,guidePose} from './journey-engine.js';

import {hurdles,INDEX} from './journey-route.js';

const root=document.querySelector('#journey');
const get=id=>document.getElementById('journey-'+id);
const stageHost=get('stage'), logbook=get('logbook'), soundButton=get('sound');
const status=get('status'), hint=get('hint'), chapterName=get('chapter'), challengeName=get('challenge'), progress=get('progress');
const milestoneCard=get('milestone'), milestoneDate=get('milestone-date'), milestoneTitle=get('milestone-title'), milestoneCopy=get('milestone-copy');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const keyboardKeys=new Set(['w','a','s','d','e','r','arrowleft','arrowright','arrowup','arrowdown']);
const alias={arrowleft:'a',arrowright:'d',arrowdown:'s',arrowup:'w'};
const sessionKey='journey-forest-v2';
const keys=new Set(), edges=new Set();
let saved={};
try{saved=JSON.parse(sessionStorage.getItem(sessionKey)||'{}')||{};}catch{}
let runner=createRunner(saved),mode='play', tourTime=0, tourPaused=reduced.matches;
let scene, loading, audio, frame=0, prior=0, accumulator=0, visualTime=0;
let night=Number(document.documentElement.dataset.theme==='dark'), section=-1, shown=null;
let lastSaved='',peek=0,toastUntil=0,stepAge=0, stopped=false, previousGuideBell=0, previousGuideLatch=false;

let lastHint='',lastProgress=-1,lastFade=-1,readSteps=0,lastRope=0,lastGate=false;

function save() {
  const stamp=runner.cleared+':'+runner.eggs.size;
  if(stamp===lastSaved)return;
  lastSaved=stamp;
  const value=JSON.stringify({cleared:runner.cleared,eggs:[...runner.eggs]});
  try{sessionStorage.setItem(sessionKey,value);}catch{}
}

function fillTimeline() {
  const list=get('timeline');
  for(const entry of milestones){
    const li=document.createElement('li');
    const name=document.createElement('h4');
    name.textContent=entry.name;
    if(entry.text){
      const date=document.createElement('small');
      date.textContent=entry.date;li.append(date);
    }
    li.append(name);
    if(entry.text){
      const text=document.createElement('p');
      text.textContent=entry.text;li.append(text);
    }
    list.append(li);
  }
}
fillTimeline();

function writeHint(value){if(lastHint!==value){hint.textContent=value;lastHint=value;}}

function announce(text) {
  status.textContent=text;
  writeHint(text);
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
  const next=(guidePose(tourTime).guideIndex+1)%hurdles.length;
  tourTime=TOUR_PREVIEWS[next];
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
    soundButton.setAttribute('aria-pressed',String(on));
    soundButton.classList.toggle('is-muted',!on);
    soundButton.title=on?'Mute forest audio':'Play forest audio';
    root.focus({preventScroll:true});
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
  soundButton.hidden=root.hidden;
  if(root.hidden){
    if(logbook.open)logbook.close();
    halt();return;
  }
  if(!scene&&!stopped){
    get('hint').textContent='Opening the trailÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦';
    load().then(()=>{if(!stopped){section=-1;updateRunning();}});
  }else updateRunning();
}
new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
root.dataset.mode=mode;
if(!matchMedia('(max-width: 700px)').matches)get('controls').open=true;
sync();

function showMilestone(p) {
  const nearest=milestones.findIndex((item,i)=>(mode==='guide'?i===p.guideIndex:runner.cleared>i)&&Math.abs(item.x-p.x)<1.75);
  const egg=mode==='play'?[...runner.eggs].find(i=>Math.abs(EGGS[i].x-p.x)<1.2):undefined;
  const index=egg===undefined?nearest:milestones.length+egg;
  if(index===shown)return;
  shown=index;
  milestoneCard.hidden=index<0;
  if(index<0)return;
  const entry=milestones[index];
  const school=entry&&!entry.text;
  milestoneDate.hidden=Boolean(school);
  milestoneCopy.hidden=Boolean(school);
  milestoneDate.textContent=entry?.date||'Hidden along the trail';
  milestoneTitle.textContent=entry?.name||EGGS[egg].name;
  milestoneCopy.textContent=entry?entry.text:EGGS[egg].text;
}

function tick(now) {
  frame=0;
  if(root.hidden||document.hidden||logbook.open||!scene||stopped)return;
  if(prior&&now-prior<frameGap()){frame=requestAnimationFrame(tick);return;}
  const dt=prior?Math.min((now-prior)/1000,.075):STEP;
  prior=now;visualTime+=dt;
  let p=runner;
  if(mode==='play'){
    accumulator+=dt;
    while(accumulator>=STEP){
      const before=runner.grounded,oldX=runner.x,oldY=runner.y;
      const event=runnerStep(runner,{left:keys.has('a'),right:keys.has('d'),down:keys.has('s'),
        jump:edges.delete('w'),interact:edges.delete('e'),use:keys.has('e'),reset:edges.delete('r')},STEP);
      accumulator-=STEP;
      if(event){
        announce(event);
        if(event.startsWith('Back at')&&oldY<-.7)audio?.effect('splash');
        if(event.startsWith('The spider turns'))audio?.effect('bell');
        else if(event.startsWith('The counterweight'))audio?.effect('latch');
        else if(event.startsWith('Found')||event.startsWith('Milestone')||runner.done)audio?.effect('found');
      }
      if(!before&&runner.grounded)audio?.effect('land');
      stepAge+=Math.abs(runner.x-oldX);
      if(runner.grounded&&stepAge>=1.08){stepAge=0;audio?.effect('step',runner.x>15.7&&runner.x<25||runner.x>34.85&&runner.x<37.1?'wood':'soil');}
    }
    save();
  }else{
    if(!tourPaused)tourTime=(tourTime+dt)%TOUR_LENGTH;
    p=guidePose(tourTime);
    if(p.bellTime>0&&previousGuideBell===0)audio?.effect('bell');
    if(p.latch&&!previousGuideLatch)audio?.effect('latch');
    previousGuideBell=p.bellTime;previousGuideLatch=p.latch;
  }
  const chapter=mode==='guide'?p.guideIndex:Math.min(p.cleared,hurdles.length-1);
  const current=hurdles[chapter];
  if(chapter!==section){
    section=chapter;
    chapterName.textContent=(mode==='play'?'Self Explore':'Guided Walk')+' \u00b7 '+(chapter+1)+' / '+hurdles.length;
    challengeName.textContent=mode==='play'&&p.done?'The overlook':current.name;
  }
  if(visualTime>=toastUntil) {
    toastUntil=0;
    const found=mode==='play'&&EGGS.some((item,i)=>!runner.eggs.has(i)&&Math.abs(item.x-p.x)<.8);
    const line=mode==='guide'?current.guide:p.done?'All milestones reached. Open Read timeline to revisit them.':found?'Something is tucked here. Press E to look closer.':current.play;
    writeHint(line);
    if(mode==='play'&&p.done&&challengeName.textContent!=='The overlook')challengeName.textContent='The overlook';
  }
  if(++readSteps%4===0||shown===null)showMilestone(p);
  const percent=Math.round(1000*p.x/END)/10;
  if(lastProgress!==percent){progress.value=percent;lastProgress=percent;}
  const target=Number(document.documentElement.dataset.theme==='dark');
  night=reduced.matches?target:night+(target-night)*Math.min(dt*2.5,1);
  if(Math.abs(night-target)<.001)night=target;
  const fade=mode==='guide'&&!reduced.matches&&!tourPaused?Math.min(1,tourTime/.72,(TOUR_LENGTH-tourTime)/.72):1;
  if(fade!==lastFade){stageHost.style.opacity=String(fade);lastFade=fade;}
  audio?.environment({chapter,night,wind:chapter===INDEX.wind,pace:Math.abs(p.vx),clock:visualTime});
  if(p.onSwing&&visualTime-lastRope>.59){audio?.effect('rope');lastRope=visualTime;}
  const gateRaised=chapter===INDEX.winch&&p.windlass>.98;
  if(gateRaised&&!lastGate)audio?.effect('gate');
  lastGate=gateRaised;
  scene.render(p,{t:reduced.matches?0:visualTime,night,dt,reduce:reduced.matches,peek});
  frame=requestAnimationFrame(tick);
}
