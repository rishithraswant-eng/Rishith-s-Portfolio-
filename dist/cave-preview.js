import {LivingCave} from './cave-space.js';
import {openProject} from './project-reader.js';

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
window.addEventListener('message',event=>{if(!embedded||event.origin!==location.origin||event.source!==parent)return;if(event.data?.type==='cave:theme')setTheme(event.data.value);if(event.data?.type==='cave:active')active=Boolean(event.data.value);});
document.addEventListener('project-reader-state',event=>modalOpen=event.detail.open);
let pointer=0,pointerTarget=0;
root.addEventListener('pointermove',e=>{if(!e.target.closest('.photo-ribbon'))pointerTarget=(e.clientX/innerWidth-.5)*2;},{passive:true});
let target=0,progress=0,last=performance.now(),time=0,frame=0;
let cave;
const mobile=()=>innerWidth<650;
const random=(()=>{let n=69823;return()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};})();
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
let photos=[];
async function addPhotoStudy(){
  const response=await fetch('./projects.json'),projects=await response.json();
  photos=projects.map((p,i)=>{const button=document.createElement('button');button.className='photo';button.setAttribute('aria-label','Read '+p.name+' case study');button.title=p.name;const img=document.createElement('img');img.src=p.poster;img.alt='';img.loading='lazy';button.append(img);const label=document.createElement('span');label.textContent=p.name;button.append(label);button.addEventListener('click',()=>selectProject(p.slug));button.addEventListener('focus',()=>{pointerTarget=0;button.scrollIntoView({block:'nearest',inline:'nearest'});});ribbon.append(button);const tile=document.createElement('button');tile.setAttribute('aria-label','Open '+p.name+' blog');const art=img.cloneNode();const name=document.createElement('span');name.textContent=p.name;tile.append(art,name);tile.addEventListener('click',()=>selectProject(p.slug));collection.querySelector('.collection-grid').append(tile);return button;});
}
function updateLayout(p){
  const enter=1-smooth(.08,.29,p),opening=smooth(.18,.3,p)*(1-smooth(.38,.55,p)),light=smooth(.55,.7,p);
  first.style.opacity=enter;first.style.transform=`translate(-50%,-50%) scale(${1+p*1.5})`;
  second.style.opacity=opening;const advance=Math.max(0,p-.24);second.style.transform=`translate(${-advance*140}%,${-advance*125}%) scale(${1+advance*7})`;
  document.querySelector('.spatial-hint').style.opacity=light*.7;third.style.opacity=light;third.style.transform=`translateY(${(1-light)*15}px)`;cue.style.opacity=1-smooth(.025,.1,p);
  ribbon.style.opacity=smooth(.68,.8,p);ribbon.style.transform=`translateY(${(1-smooth(.68,.8,p))*35}px)`;
  ribbon.style.pointerEvents=p>.72?'auto':'none';
  const spacing=mobile()?65:91,span=photos.length*spacing,drift=Math.max(0,p-.78)*span*1.6+pointer*170*smooth(.78,.95,p);
  photos.forEach((photo,i)=>{photo.tabIndex=p>.72?0:-1;if(reduced)return;let x=(i-(photos.length-1)/2)*spacing-drift;while(x<-span/2)x+=span;const angle=x/(mobile()?950:2100),depth=-Math.pow(x/(mobile()?320:700),2)*65;photo.style.transform=`translateX(calc(-50% + ${x}px)) translateY(${Math.abs(x)*.018}px) translateZ(${depth}px) rotateY(${-angle*25}deg) rotateZ(${Math.sin(i*2.1)*3}deg)`;});
  let chapter=0;if(p>.23)chapter=1;if(p>.56)chapter=2;if(p>.85)chapter=3;
  buttons.forEach((b,i)=>{if(i===chapter)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});deeper.textContent=p>.85?'Start again':'Go deeper';root.style.setProperty('--p',p);
}
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!document.hidden&&active&&!modalOpen&&!collection.open){progress+=reduced?target-progress:(target-progress)*(1-Math.exp(-dt*6));time+=reduced?0:dt;pointer+=(pointerTarget-pointer)*(1-Math.exp(-dt*3));night+=(nightTarget-night)*(1-Math.exp(-dt*3));updateLayout(progress);
    cave?.update(progress,night,time,dt);
  }
  frame=requestAnimationFrame(loop);
}
init();addPhotoStudy().catch(()=>{});frame=requestAnimationFrame(loop);
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);cave?.dispose();});
