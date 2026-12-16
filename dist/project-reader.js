let projects=[],activeCase=-1,lastOpener=null,loading;
const dialog=document.querySelector('#project-case')||(()=>{const t=document.createElement('template');t.innerHTML="<dialog id=\"project-case\" class=\"project-case\" aria-labelledby=\"case-title\" aria-describedby=\"case-summary\">\n      <header class=\"case-controls\"><span id=\"case-position\">01 / 13</span><div><button id=\"case-previous\">Previous project</button><button id=\"case-next\">Next project</button><button id=\"case-close\" aria-label=\"Close project case study\">×</button></div></header>\n      <div class=\"case-lead-grid\"><div><p id=\"case-category\" class=\"case-category\"></p><h2 id=\"case-title\"></h2><p id=\"case-summary\" class=\"case-summary\"></p><p id=\"case-milestone\" class=\"case-milestone\" hidden></p><p id=\"case-credit\" class=\"case-credit\" hidden></p></div><figure><img id=\"case-cover\" class=\"case-poster\" alt=\"\"><figcaption class=\"case-image-caption\">Product visualisation — illustrative interface.</figcaption></figure></div>\n      <article class=\"case-article\"><p id=\"case-stack\" class=\"case-stack\"></p><div id=\"case-body\" class=\"case-body\"></div><details class=\"case-details\"><summary>Project context and source code</summary><p id=\"case-status\"></p><ul id=\"case-sources\"></ul></details><a id=\"case-repo\" class=\"case-repo\" target=\"_blank\" rel=\"noopener noreferrer\">Explore source repository ↗</a></article>\n    </dialog>";document.body.append(t.content);return document.querySelector('#project-case');})();
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const focusIndex=i=>Math.max(0,Math.min(projects.length-1,i));
export async function openProject(value){
 loading??=fetch('./projects.json').then(r=>{if(!r.ok)throw new Error('Unable to load projects');return r.json();});projects=await loading;
 const i=typeof value==='number'?value:projects.findIndex(p=>p.slug===value);if(i<0)return;
 lastOpener=document.activeElement;renderProject(i);
}
function renderProject(i){
  if(!projects.length)return;activeCase=focusIndex(i);const p=projects[activeCase];dialog.style.setProperty('--case-accent',({"learn-skit":"#b6a4fb","willio":"#ffa18e","signal-eve":"#85d4eb","aarthi-ai":"#c1db8a","procurelink":"#a0baff","phantasm-forensics":"#91d3e9","bilio":"#c3b0ff","crn":"#78ddd7","phantasm-cyber-deception":"#edbd7a","vit-mess":"#c1dc9d","incident-assistant":"#b8c4ff","glasswall":"#7bded9","skitly":"#efb0cf"}[p.slug]||"#9fd8e0"));
  document.querySelector('#case-category').textContent=p.category;
  document.querySelector('#case-title').textContent=p.title;
  document.querySelector('#case-summary').textContent=p.summary;
  const cover=document.querySelector('#case-cover');cover.src=p.poster;cover.alt=p.name+' project cover';
  dialog.querySelector('.case-image-caption').textContent=p.visualKind;
  document.querySelector('#case-repo').href=p.repo;
  document.querySelector('#case-position').textContent=String(activeCase+1).padStart(2,'0')+' / '+String(projects.length);
  document.querySelector('#case-stack').innerHTML=p.stack.map(s=>'<span>'+escapeHtml(s)+'</span>').join('');
  document.querySelector('#case-milestone').hidden=!p.milestone;document.querySelector('#case-milestone').textContent=p.milestone||'';
  document.querySelector('#case-credit').textContent=p.credit||'';document.querySelector('#case-credit').hidden=!p.credit;
  document.querySelector('#case-body').innerHTML=p.sections.map((section,n)=>`<section><h3>${escapeHtml(section[0])}</h3>${section.slice(1).map(text=>`<p>${escapeHtml(text)}</p>`).join('')}</section>${n===2?`<figure><img src="${p.architecture}" alt="${escapeHtml(p.name)} source-grounded architecture" loading="lazy"><figcaption>Architecture illustration based on the project source. Schematic; no measured performance is implied.</figcaption></figure>`:''}`).join('');
  document.querySelector('#case-status').textContent=p.status;
  document.querySelector('#case-sources').innerHTML=p.sources.map(s=>`<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.path)}</a></li>`).join('');
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;document.dispatchEvent(new CustomEvent('project-reader-state',{detail:{open:true}}));
}
document.querySelector('#case-close').addEventListener('click',()=>dialog.close());
document.querySelector('#case-next').addEventListener('click',()=>renderProject((activeCase+1)%projects.length));
document.querySelector('#case-previous').addEventListener('click',()=>renderProject((activeCase-1+projects.length)%projects.length));
dialog.addEventListener('close',()=>{lastOpener?.focus({preventScroll:true});document.dispatchEvent(new CustomEvent('project-reader-state',{detail:{open:false}}));});
dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});

document.addEventListener('keydown',event=>{if(event.key==='Escape'&&dialog.open)event.stopImmediatePropagation();},{capture:true});
