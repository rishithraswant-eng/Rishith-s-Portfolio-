import {isMobile} from './device.js';
import {mountStack} from './about-stack.js';
import {sketchRoom} from './room-sketch.js';

const rooms=[
  {id:'ai',name:'AI & Machine Learning',short:'AI & Machine<br>Learning',color:'#ae85a3',mark:'✳',title:'Intelligence, with context.',lead:'Making AI useful starts with asking what it needs to understand.',paragraphs:['My AI interests connect the foundations of machine learning with the behaviour of modern language models. Neural networks are a way to reason about patterns; LLMs add a different question: how do we turn those patterns into something a person can use?','Retrieval-Augmented Generation is where those ideas meet information. I’m interested in connecting retrieval, context and generation so that a system can work with relevant knowledge. That same curiosity extends to neural architectures and the decisions behind an AI pipeline.'],skills:'Artificial Intelligence (AI) · AI/ML · Artificial Neural Networks · Large Language Models (LLMs) · Retrieval-Augmented Generation (RAG) · AI Foundations'},
  {id:'development',name:'Development & Programming',short:'Development &<br>Programming',color:'#9894b7',mark:'⌘',title:'Ideas need working systems.',lead:'The interesting part is the distance between a concept and a product someone can actually use.',paragraphs:['Python and C++ give me different ways to approach a problem: fast experimentation on one side, closer control over systems on the other. Web and app development bring that thinking into interfaces, services and the connections between them.','I like looking at the whole path: what the user is trying to do, what the application needs to remember, and what happens when something goes wrong. The aim is a functional product whose complexity is handled behind a clear experience.'],skills:'Python · C++ · Web Development · App Development'},
  {id:'design',name:'Design & Motion',short:'Design &<br>Motion',color:'#cb91a5',mark:'⌁',title:'An interface should feel considered.',lead:'Structure, typography and movement are all part of the same conversation.',paragraphs:['UI and UX design shape how an idea becomes understandable. I work across Figma, web design and graphic design to explore hierarchy, interaction and visual character, from the broad structure down to the details of a screen.','Animation is another design material. A transition can explain a change; a scroll animation can reveal a relationship. This portfolio is a place to explore that connection between function and expression, with motion that responds to the person using it.'],skills:'UI Design · UX Design (UED) · Web Design · Figma · Graphic Design · Animation · Motion Design · Scroll Animation'},
  {id:'hardware',name:'Hardware & Networking',short:'Hardware &<br>Networking',color:'#c39a92',mark:'⌑',title:'Beyond the screen.',lead:'Software gets more interesting when it has to talk to the physical world.',paragraphs:['IoT and Arduino bring code into contact with devices, signals and real constraints. They invite a different kind of prototyping: thinking about inputs, outputs and the path between a physical event and a software response.','Networking provides the other half of that connection. IPv4 addressing, wireless access, application layer services and protocol standards help explain how information travels. I’m interested in understanding the infrastructure beneath the interface, rather than treating connectivity as a given.'],skills:'Internet of Things (IoT) · Arduino IDE · Wireless Access · IPv4 Addressing · Application Layer Services · Network Types · Protocol Standards'},
  {id:'finance',name:'FinTech, Finance & Strategy',short:'FinTech, Finance<br>& Strategy',color:'#9d657e',mark:'◇',title:'Technology, with an economic lens.',lead:'A product also needs a reason to exist in the world around it.',paragraphs:['My interests in blockchain, cryptocurrency, finance and trade finance connect technical systems with the movement of value. I’m curious about how workflows, information and incentives shape a financial product.','Strategy adds another layer: deciding what matters, managing the work and communicating an idea clearly. Project management, management and marketing help connect the engineering of a product with the people and organisations it is meant to serve.'],skills:'Blockchain · Cryptocurrency · Finance · Trade Finance · Project Management · Management · Marketing'}
];

const about=document.querySelector('#about');
const roomScenes={
  ai:'<g stroke="#bed1bf" stroke-width="1.5"><path d="M160 90 270 55 340 130 450 65 535 145 640 90M160 90 230 195 340 130 420 220 535 145 600 235M270 55 230 195M450 65 420 220M640 90 600 235M230 195 420 220 600 235"/>'+[[160,90],[270,55],[340,130],[450,65],[535,145],[640,90],[230,195],[420,220],[600,235]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i===2?24:10}" fill="${i===2?'#d7dfbf':'#7e9d93'}"/>`).join('')+'</g>',
  development:'<g stroke="#c2d3d5" stroke-width="1.5"><rect x="180" y="45" width="430" height="210" rx="12" fill="#1c3037"/><path d="M180 80h430M207 63h2m12 0h2m12 0h2M215 110h70m-70 25h125m-125 25h90m-90 25h155m-155 25h110"/><path d="m462 115-35 32 35 32m65-64 35 32-35 32m-22-80-30 105" stroke="#ddc591" stroke-width="3"/></g>',
  design:'<g stroke="#d7dbca" stroke-width="1.5"><rect x="170" y="62" width="315" height="185" rx="8" fill="#57766c"/><rect x="354" y="40" width="245" height="178" rx="8" fill="#b6bfa2"/><path d="M190 86h90M190 111h220M190 131h140M190 153h200"/><circle cx="474" cy="120" r="47" fill="#d7c493" stroke="none"/><path d="M305 237C350 95 540 273 619 81" stroke="#efe5c8" stroke-width="3"/><rect x="300" y="232" width="10" height="10"/><rect x="614" y="76" width="10" height="10"/></g>',
  hardware:'<g stroke="#bdc9b8" stroke-width="2"><rect x="312" y="65" width="160" height="160" rx="12" fill="#324b43"/><rect x="346" y="99" width="92" height="92" rx="5"/><path d="M312 95h-95V55M312 125H170M312 155H215v90M312 185H140M472 95h110V55M472 125h155M472 155h100v90M472 185h170M342 65V30m35 35V20m35 45V30m35 35V20M342 225v40m35-40v50m35-50v40m35-40v50"/>'+[[170,125],[140,185],[627,125],[642,185],[217,55],[582,55],[215,245],[572,245]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" fill="#dfc58f"/>`).join('')+'</g>',
  finance:'<g stroke="#c4cabb" stroke-width="1.5"><path d="m190 235 200 42 230-58-200-42Z" fill="#344d45"/><path d="M255 215v-72l53-12v95m47 10V106l53-12v153m47-11V65l53-12v172m47-11V32l35-8v181" fill="#91a394"/><path d="M210 142 328 93 435 115 573 39" stroke="#e2c48c" stroke-width="3"/><circle cx="210" cy="142" r="5" fill="#e2c48c"/><circle cx="328" cy="93" r="5" fill="#e2c48c"/><circle cx="435" cy="115" r="5" fill="#e2c48c"/><circle cx="573" cy="39" r="5" fill="#e2c48c"/></g>'
};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const gallery=document.querySelector('#door-gallery');
const dialog=document.querySelector('#skill-room');
let openedDoor=null,openTimer=null,stopSketch=()=>{};
gallery.innerHTML=rooms.map(room=>`<button class="skill-door" data-room="${room.id}" style="--door-paint:${room.color}" aria-label="Open ${room.name} room" aria-haspopup="dialog" aria-expanded="false"><span class="door-architecture" aria-hidden="true"><span class="door-frame"><span class="room-beyond"><span>${room.mark}</span></span><span class="door-leaf"><span class="door-plaque">${room.short}</span><span class="door-handle"></span><span class="door-keyhole"></span></span></span><span class="door-floor"></span></span><span class="door-caption">${room.short}</span><span class="door-invite">Open room <span aria-hidden="true">＋</span></span></button>`).join('');
function closeDoor(){clearTimeout(openTimer);stopSketch();stopSketch=()=>{};if(openedDoor){openedDoor.classList.remove('is-open');openedDoor.setAttribute('aria-expanded','false');openedDoor.focus({preventScroll:true});openedDoor=null;}}
gallery.addEventListener('click',event=>{
  const button=event.target.closest('[data-room]');if(!button||openedDoor)return;
  const room=rooms.find(r=>r.id===button.dataset.room);openedDoor=button;button.classList.add('is-open');button.setAttribute('aria-expanded','true');
  document.querySelector('#room-category').textContent=room.name;
  document.querySelector('#room-scene').innerHTML=`<svg viewBox="0 0 800 300" fill="none" aria-hidden="true">${roomScenes[room.id]}</svg>`;
  document.querySelector('#room-title').textContent=room.title;
  document.querySelector('#room-lead').textContent=room.lead;
  document.querySelector('#room-body').innerHTML=room.paragraphs.map(p=>`<p>${p}</p>`).join('');
  document.querySelector('#room-skills').textContent=room.skills;
  dialog.style.setProperty('--room-accent',room.color);
  const bounds=button.getBoundingClientRect();
  const origin=event.detail?{x:event.clientX,y:event.clientY}:{x:bounds.left+bounds.width/2,y:bounds.top};
  openTimer=setTimeout(()=>{
    if(about.hidden){closeDoor();return;}
    dialog.scrollTop=0;
    dialog.showModal();
    if(!reduced.matches)stopSketch=sketchRoom(document.querySelector('#room-scene'),origin);
  },reduced.matches?0:760);
});
document.querySelector('#room-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',closeDoor);
dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
dialog.addEventListener('cancel',event=>event.stopPropagation());
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&dialog.open)event.stopImmediatePropagation();},true);
addEventListener('hashchange',()=>{if(location.hash!=='#about'){clearTimeout(openTimer);if(dialog.open)dialog.close();else closeDoor();}});

if(isMobile)document.querySelector('#about-stack .chapter-heading>p').textContent='Drag, toss, and tap a tool.';
mountStack(document.querySelector('#stack-workbench'),about,reduced);

const chapters=[...about.querySelectorAll('[data-chapter]')];
const chapterButtons=[...about.querySelectorAll('[data-chapter-target]')];
for(const button of chapterButtons){
  button.addEventListener('pointerdown',event=>{if(isMobile)event.preventDefault();});
  button.addEventListener('click',event=>{
    event.preventDefault();button.focus({preventScroll:true});
    const target=document.getElementById(button.dataset.chapterTarget);
    const top=about.scrollTop+target.getBoundingClientRect().top-about.getBoundingClientRect().top;
    about.scrollTo({top,behavior:reduced.matches||isMobile?'instant':'smooth'});
  });
}
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){for(const button of chapterButtons){const active=button.dataset.chapterTarget===entry.target.id;button.classList.toggle('is-current',active);if(active)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');}}},{root:about,rootMargin:'-20% 0px -45% 0px',threshold:0});
  chapters.forEach(chapter=>observer.observe(chapter));
  const portrait=document.querySelector('.portrait-stage');
  const portraitVisibility=new IntersectionObserver(entries=>{portrait.dispatchEvent(new CustomEvent('portraitvisibility',{detail:entries[0].isIntersecting}));},{root:about,threshold:0});
  portraitVisibility.observe(document.querySelector('#about-introduction'));
}
