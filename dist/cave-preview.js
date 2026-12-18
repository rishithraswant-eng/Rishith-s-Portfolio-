import {isMobile,lowEffects,frameGap} from './device.js';
import {LivingCave} from './cave-space.js';
import {openProject} from './project-reader.js';
import {mountRibbon} from './cave-ribbon.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const root=document.querySelector('#study'),host=document.querySelector('#world');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const embedded=new URLSearchParams(location.search).has('embedded');
document.body.classList.toggle('embedded',embedded);
let active=true,modalOpen=false,night=0,nightTarget=0;
const collection=document.querySelector('#cave-collection');
document.querySelector('#collection-open').addEventListener('click',()=>collection.showModal());
document.querySelector('#collection-close').addEventListener('click',()=>collection.close());
function selectProject(slug){if(collection.open)collection.close();if(embedded)parent.postMessage({type:'cave:open-project',slug},location.origin);else openProject(slug).catch(()=>{});}
function setTheme(value){const dark=value==='dark';nightTarget=dark?1:0;document.documentElement.dataset.theme=dark?'dark':'light';document.querySelector('#theme-toggle').setAttribute('aria-checked',String(dark));}
try{setTheme(localStorage.getItem('rishith-pond-theme'));}catch{setTheme('light');}
document.querySelector('#theme-toggle').addEventListener('click',()=>{const value=nightTarget?'light':'dark';setTheme(value);try{localStorage.setItem('rishith-pond-theme',value);}catch{}});
window.addEventListener('message',event=>{if(!embedded||event.origin!==location.origin||event.source!==parent)return;if(event.data?.type==='cave:theme')setTheme(event.data.value);if(event.data?.type==='cave:effects')document.documentElement.dataset.effects=event.data.value;if(event.data?.type==='cave:active')active=Boolean(event.data.value);});
document.addEventListener('project-reader-state',event=>modalOpen=event.detail.open);
let target=0,progress=0,last=performance.now(),time=0,frame=0;
let cave,gallery;
const first=document.querySelector('.first'),second=document.querySelector('.second'),third=document.querySelector('.third'),cue=document.querySelector('.scroll-cue'),ribbon=document.querySelector('.photo-ribbon'),deeper=document.querySelector('#deeper');
const buttons=[...document.querySelectorAll('[data-depth]')];
const chapters=[0,.37,.73,1];
function travelTo(p){root.scrollTo({top:p*(root.scrollHeight-root.clientHeight),behavior:reduced?'instant':'smooth'});}
for(const button of buttons)button.addEventListener('click',()=>travelTo(Number(button.dataset.depth)));
deeper.addEventListener('click',()=>{if(progress>.85)cave?.resetView();travelTo(progress>.85?0:Math.min(1,chapters.find(p=>p>progress+.1)??1));});
root.addEventListener('scroll',()=>{target=clamp(root.scrollTop/(root.scrollHeight-root.clientHeight));},{passive:true});

async function init(){
  if(reduced){target=progress=1;document.body.classList.add('reduced');}
  try{cave=new LivingCave(host);await cave.load();document.body.classList.add('ready');}
  catch(error){document.querySelector('#loading').textContent='Static cave view';document.body.classList.add('reduced','ready');target=progress=1;console.warn('Cave fallback:',error.message);}
}
async function addPhotoStudy(){
  const response=await fetch('./projects.json');
  if(!response.ok)throw new Error('Unable to load case studies');
  const projects=await response.json();
  gallery=mountRibbon(ribbon,projects,selectProject,reduced);
  const grid=collection.querySelector('.collection-grid');
  for(const project of projects){
    const tile=document.createElement('button');
    tile.setAttribute('aria-label','Open '+project.name+' blog');
    const art=document.createElement('img');
    art.src=project.poster;
    art.alt='';
    art.loading='lazy';
    const name=document.createElement('span');
    name.textContent=project.name;
    tile.append(art,name);
    tile.addEventListener('click',()=>selectProject(project.slug));
    grid.append(tile);
  }
}
function updateLayout(p){
  const enter=1-smooth(.08,.29,p),opening=smooth(.18,.3,p)*(1-smooth(.38,.55,p)),light=smooth(.55,.7,p);
  first.style.opacity=enter;first.style.transform=`translate(-50%,-50%) scale(${1+p*1.5})`;
  second.style.opacity=opening;const advance=Math.max(0,p-.24);second.style.transform=`translate(${-advance*140}%,${-advance*125}%) scale(${1+advance*7})`;
  document.querySelector('.spatial-hint').style.opacity=light*.7;third.style.opacity=light;third.style.transform=`translateY(${(1-light)*15}px)`;cue.style.opacity=1-smooth(.025,.1,p);
  let chapter=0;if(p>.23)chapter=1;if(p>.56)chapter=2;if(p>.85)chapter=3;
  buttons.forEach((b,i)=>{if(i===chapter)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});deeper.textContent=p>.85?'Start again':'Go deeper';root.style.setProperty('--p',p);
}
let lastPaint=0;
function loop(now){
  if(now-lastPaint<frameGap()){requestAnimationFrame(loop);return;}lastPaint=now;
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!document.hidden&&active&&!modalOpen&&!collection.open){progress+=reduced?target-progress:(target-progress)*(1-Math.exp(-dt*6));time+=reduced?0:dt;night+=(nightTarget-night)*(1-Math.exp(-dt*3));updateLayout(progress);
    cave?.update(progress,night,time,dt);
    gallery?.update(progress,dt,night,time);
  }
  frame=requestAnimationFrame(loop);
}
init();addPhotoStudy().catch(()=>{});frame=requestAnimationFrame(loop);
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);cave?.dispose();gallery?.dispose();});
