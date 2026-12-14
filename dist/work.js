const root=document.querySelector('#work');
const stage=root.querySelector('.cave-stage');
const host=root.querySelector('#cave-renderer');
const track=root.querySelector('.cave-track');
const rail=root.querySelector('#cave-filmstrip');
const index=root.querySelector('#cave-project-index');
const dialog=document.querySelector('#project-case');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let projects=[],scene=null,loading=null,selected=0,progress=0,scrollFrame=0,activeCase=-1,lastOpener=null;
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function scrollProgress(){return Math.max(0,Math.min(1,root.scrollTop/Math.max(1,track.offsetHeight-root.clientHeight)));}
function focusIndex(i){return Math.max(0,Math.min(projects.length-1,i));}
function update(){
  scrollFrame=0;progress=scrollProgress();root.style.setProperty('--cave-progress',progress);root.classList.toggle('has-entered',progress>.135);root.classList.toggle('at-depth',progress>.82);
  selected=focusIndex(Math.round((progress*78-15)/5));
  root.querySelector('#cave-position').textContent=progress<.14?'THE ENTRANCE':progress>.87?'THE INNER CHAMBER':'THE COLLECTION';
  if(projects.length){const project=projects[selected];root.querySelector('#cave-current-name').textContent=project.name;root.querySelector('#cave-current-count').textContent=String(selected+1).padStart(2,'0')+' / '+String(projects.length);for(const [i,button] of [...rail.querySelectorAll('button')].entries()){const current=i===selected;button.classList.toggle('is-current',current);if(current)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');}}
  scene?.setProgress(progress);
}
root.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(update);},{passive:true});
root.querySelector('#cave-enter').addEventListener('click',()=>root.scrollTo({top:(track.offsetHeight-root.clientHeight)*.22,behavior:reduced.matches?'instant':'smooth'}));
root.querySelector('#cave-restart').addEventListener('click',()=>root.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'}));
const indexToggle=root.querySelector('#cave-index-toggle');
indexToggle.addEventListener('click',()=>{index.hidden=!index.hidden;indexToggle.setAttribute('aria-expanded',String(!index.hidden));if(!index.hidden)index.querySelector('button')?.focus();});
root.querySelector('#cave-index-close').addEventListener('click',()=>{index.hidden=true;indexToggle.setAttribute('aria-expanded','false');indexToggle.focus();});
function hydrate(data){
  projects=data;
  rail.innerHTML=projects.map((p,i)=>`<button data-project="${i}" aria-label="Read ${escapeHtml(p.name)} case study" title="${escapeHtml(p.name)}"><img src="${p.poster}" alt="" loading="lazy"><span class="filmstrip-caption">${escapeHtml(p.name)}</span></button>`).join('');
  index.querySelector('.cave-index-grid').innerHTML=projects.map((p,i)=>`<button data-project="${i}"><img src="${p.poster}" alt="${escapeHtml(p.name)} project illustration" loading="lazy"><span>${escapeHtml(p.name)}</span><small>${escapeHtml(p.category)}</small></button>`).join('');
  const select=event=>{const button=event.target.closest('[data-project]');if(button){lastOpener=button;openProject(Number(button.dataset.project));}};
  rail.addEventListener('click',select);index.addEventListener('click',select);update();
}
function openProject(i){
  if(!projects.length)return;activeCase=focusIndex(i);const p=projects[activeCase];
  document.querySelector('#case-category').textContent=p.category;
  document.querySelector('#case-title').textContent=p.title;
  document.querySelector('#case-summary').textContent=p.summary;
  const cover=document.querySelector('#case-cover');cover.src=p.poster;cover.alt=p.name+' project illustration';
  document.querySelector('#case-repo').href=p.repo;
  document.querySelector('#case-position').textContent=String(activeCase+1).padStart(2,'0')+' / '+String(projects.length);
  document.querySelector('#case-stack').textContent=p.stack.join(' / ');
  document.querySelector('#case-milestone').hidden=!p.milestone;document.querySelector('#case-milestone').textContent=p.milestone||'';
  document.querySelector('#case-credit').textContent=p.credit||'';document.querySelector('#case-credit').hidden=!p.credit;
  document.querySelector('#case-body').innerHTML=p.sections.map((section,n)=>`<section><h3>${escapeHtml(section[0])}</h3>${section.slice(1).map(text=>`<p>${escapeHtml(text)}</p>`).join('')}</section>${n===2?`<figure><img src="${p.architecture}" alt="${escapeHtml(p.name)} source-grounded architecture" loading="lazy"><figcaption>Architecture illustration based on the project source. Schematic; no measured performance is implied.</figcaption></figure>`:''}`).join('');
  document.querySelector('#case-status').textContent=p.status;
  document.querySelector('#case-sources').innerHTML=p.sources.map(s=>`<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.path)}</a></li>`).join('');
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
document.querySelector('#case-close').addEventListener('click',()=>dialog.close());
document.querySelector('#case-next').addEventListener('click',()=>openProject((activeCase+1)%projects.length));
document.querySelector('#case-previous').addEventListener('click',()=>openProject((activeCase-1+projects.length)%projects.length));
dialog.addEventListener('close',()=>lastOpener?.focus({preventScroll:true}));
dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&dialog.open)event.stopImmediatePropagation();else if(event.key==='Escape'&&!index.hidden&&!root.hidden){event.preventDefault();event.stopImmediatePropagation();index.hidden=true;indexToggle.setAttribute('aria-expanded','false');indexToggle.focus();}},{capture:true});
function fallback(){root.classList.add('cave-flat');index.hidden=false;indexToggle.setAttribute('aria-expanded','true');root.querySelector('#cave-scroll-note').textContent='Explore the projects below.';}
host.addEventListener('cavefallback',fallback);
async function load(){
  if(loading)return loading;
  loading=(async()=>{
    try{
      const response=await fetch('./projects.json');if(!response.ok)throw new Error('Project collection unavailable');hydrate(await response.json());
      if(reduced.matches){fallback();return;}
      const {CaveScene}=await import('./cave-scene.js');scene=new CaveScene(host,projects,i=>{lastOpener=null;openProject(i);});scene.setProgress(progress);scene.setActive(!root.hidden);root.classList.add('cave-ready');
    }catch(error){fallback();root.querySelector('#cave-load-note').textContent=projects.length?'Explore the collection.':'The collection could not load. Please refresh.';console.warn('Cave collection fallback:',error.message);}
  })();return loading;
}
function sync(){if(!root.hidden){load();scene?.setActive(true);update();}else{scene?.setActive(false);if(dialog.open)dialog.close();index.hidden=true;indexToggle.setAttribute('aria-expanded','false');}}
new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
reduced.addEventListener('change',()=>{if(reduced.matches){scene?.setActive(false);fallback();}else if(scene){root.classList.remove('cave-flat');index.hidden=true;scene.setActive(!root.hidden);}else{loading=null;root.classList.remove('cave-flat');load();}});
sync();
