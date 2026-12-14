import {openProject} from './project-reader.js';
const root=document.querySelector('#work'),frame=document.querySelector('#work-cave');
const send=(type,value)=>frame.contentWindow?.postMessage({type,value},location.origin);
function sync(){if(!root.hidden&&!frame.getAttribute('src'))frame.src=frame.dataset.src;send('cave:active',!root.hidden);send('cave:theme',document.documentElement.dataset.theme);if(root.hidden&&document.querySelector('#project-case').open)document.querySelector('#project-case').close();}
frame.addEventListener('load',sync);
new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==frame.contentWindow)return;if(event.data?.type==='cave:open-project'&&typeof event.data.slug==='string')openProject(event.data.slug).catch(()=>{});});
document.addEventListener('project-reader-state',event=>send('cave:active',!event.detail.open&&!root.hidden));
sync();
