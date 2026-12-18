import {openProject} from './project-reader.js';
const root=document.querySelector('#work'),frame=document.querySelector('#work-cave');
const send=(type,value)=>frame.contentWindow?.postMessage({type,value},location.origin);
function sync(){if(!root.hidden&&!frame.getAttribute('src'))frame.src=frame.dataset.src;send('cave:active',!root.hidden);send('cave:theme',document.documentElement.dataset.theme);send('cave:effects',document.documentElement.dataset.effects);if(root.hidden&&document.querySelector('#project-case').open)document.querySelector('#project-case').close();}
frame.addEventListener('load',sync);
new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==frame.contentWindow)return;if(event.data?.type==='cave:open-project'&&typeof event.data.slug==='string')openProject(event.data.slug).catch(()=>{});});
document.addEventListener('project-reader-state',event=>send('cave:active',!event.detail.open&&!root.hidden));
const musicButton=document.querySelector('#cave-music-toggle');
const music=new Audio();
music.preload='none';
music.loop=true;
let musicEnabled=false;

function updateMusicButton() {
  musicButton.hidden=root.hidden;
  musicButton.classList.toggle('is-muted',!musicEnabled);
  musicButton.setAttribute('aria-pressed',String(musicEnabled));
  musicButton.title=musicEnabled?'Mute cave music':'Play cave music';
}

async function syncMusic() {
  updateMusicButton();
  if(root.hidden||document.hidden||!musicEnabled){
    music.pause();
    return;
  }
  if(!music.src)music.src='./assets/cave-music-boosted.mp3';
  try{
    await music.play();
  }catch(error){
    if(error.name==='AbortError')return;
    musicEnabled=false;
    updateMusicButton();
    musicButton.title='Cave music could not play. Click to retry.';
  }
}

musicButton.addEventListener('click',()=>{
  if(root.hidden)return;
  musicEnabled=!musicEnabled;
  syncMusic();
});
new MutationObserver(syncMusic).observe(root,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',syncMusic);
window.addEventListener('pagehide',()=>music.pause());
window.addEventListener('pageshow',syncMusic);
syncMusic();
sync();

document.addEventListener("effectschange",sync);
