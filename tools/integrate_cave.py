from pathlib import Path
import re,json

dist=Path(__file__).resolve().parents[1]/'dist'
index=(dist/'index.html').read_text(encoding='utf-8')
old=(dist/'work.js').read_text(encoding='utf-8')
dialog=re.search(r'    <dialog id="project-case".*?</dialog>',index,re.S).group().strip()
reader='''let projects=[],activeCase=-1,lastOpener=null,loading;
const dialog=document.querySelector('#project-case')||(()=>{const t=document.createElement('template');t.innerHTML=DIALOG_HTML;document.body.append(t.content);return document.querySelector('#project-case');})();
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const focusIndex=i=>Math.max(0,Math.min(projects.length-1,i));
export async function openProject(value){
 loading??=fetch('./projects.json').then(r=>{if(!r.ok)throw new Error('Unable to load projects');return r.json();});projects=await loading;
 const i=typeof value==='number'?value:projects.findIndex(p=>p.slug===value);if(i<0)return;
 lastOpener=document.activeElement;renderProject(i);
}
'''.replace('DIALOG_HTML',json.dumps(dialog,ensure_ascii=False))
body=old[old.index('function openProject(i){'):old.index("document.addEventListener('keydown'")]
body=body.replace('function openProject(i){','function renderProject(i){').replace('()=>openProject(','()=>renderProject(')
body=body.replace('dialog.showModal();dialog.scrollTop=0;',"dialog.showModal();dialog.scrollTop=0;document.dispatchEvent(new CustomEvent('project-reader-state',{detail:{open:true}}));")
body=body.replace("dialog.addEventListener('close',()=>lastOpener?.focus({preventScroll:true}));", "dialog.addEventListener('close',()=>{lastOpener?.focus({preventScroll:true});document.dispatchEvent(new CustomEvent('project-reader-state',{detail:{open:false}}));});")
reader+=body+"\ndocument.addEventListener('keydown',event=>{if(event.key==='Escape'&&dialog.open)event.stopImmediatePropagation();},{capture:true});\n"
(dist/'project-reader.js').write_text(reader,encoding='utf-8')
work='''    <section class="cave-work cave-integrated" id="work" hidden aria-label="Work — beneath the surface" tabindex="-1">
      <iframe id="work-cave" title="Explore Rishith's project cave" data-src="./cave-preview.html?embedded=1" loading="lazy"></iframe>
    </section>'''
index=re.sub(r'    <section class="cave-work" id="work".*?</section>',lambda _:work,index,count=1,flags=re.S)
(dist/'index.html').write_text(index,encoding='utf-8')
preview=(dist/'cave-preview.html').read_text(encoding='utf-8')
preview=preview.replace('<html lang="en">','<html lang="en" data-theme="light">').replace('<title>Cave — movement study</title>','<title>Work — Rishith Raswant</title>')
preview=preview.replace('<link rel="stylesheet" href="./cave-preview.css">','<link rel="stylesheet" href="./styles.css"><link rel="stylesheet" href="./work.css"><link rel="stylesheet" href="./cave-preview.css">')
header=re.search(r'    <header class="site-header entrance">.*?</header>',index,re.S).group().strip()
header=header.replace('site-header entrance','site-header preview-site-header').replace('href="#','href="./#').replace('href="./"','href="./#pond"')
header=re.sub(r'        <button class="ambient-toggle.*?</button>','',header,flags=re.S)
header=header.replace('data-view="work"','data-view="work" aria-current="page"')
preview=re.sub(r'<header>.*?</header>',lambda _:header,preview,flags=re.S)
preview=preview.replace('<div class="photo-ribbon" aria-label="Project imagery layout preview"></div>', '''<div class="photo-ribbon" aria-label="Project case studies"></div>
<footer class="cave-bottom"><nav class="cave-chapters" aria-label="Cave chapters"><button data-depth="0">Entrance</button><button data-depth="0.37">Chamber</button><button data-depth="0.73">Pool</button><button data-depth="1">Light</button></nav><button id="deeper">Go deeper</button></footer>''')
preview=preview.replace('aria-label="Cave motion preview"','aria-label="Interactive project cave"')
(dist/'cave-preview.html').write_text(preview,encoding='utf-8')
css=(dist/'cave-preview.css').read_text(encoding='utf-8').replace('header','.preview-site-header')
(dist/'cave-preview.css').write_text(css,encoding='utf-8')
print('Integrated cave frame, shared article reader, original identity and navigation.')
