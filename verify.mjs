import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// Exercise the actual animation module against a small DOM/canvas harness.
// Visual rendering and WebGL compilation are checked separately in the browser.
const gradient={addColorStop(){}};
const context=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>k in o?o[k]:()=>{}});
const elements=new Map();
function element(){return {style:{},dataset:{},hidden:false,inert:false,open:false,className:'',textContent:'',innerHTML:'',classList:{add(){},remove(){},toggle(){}},querySelector:()=>element(),getContext:()=>context,getBoundingClientRect:()=>({width:1280,height:800}),append(){},addEventListener(){},setAttribute(){},focus(){},showModal(){this.open=true;},close(){this.open=false;}};}
const sandbox={isMobile:false,lowEffects:()=>false,frameGap:()=>0,console,Math,Float32Array,Image:class{},Path2D:class{moveTo(){}bezierCurveTo(){}quadraticCurveTo(){}},innerWidth:1280,innerHeight:800,devicePixelRatio:1,matchMedia:q=>({matches:!q.includes('reduced'),addEventListener(){}}),requestAnimationFrame(){},addEventListener(){},setTimeout:()=>1,clearTimeout(){},window:{},location:{hash:""},localStorage:{setItem(){}},document:{documentElement:{dataset:{theme:"light"}},hidden:false,body:element(),querySelector:s=>{if(!elements.has(s))elements.set(s,element());return elements.get(s);},querySelectorAll:()=>[],createElement:()=>element(),addEventListener(){}},WaterSurface:class{resize(){}ripple(){}render(){}setTheme(){}}};
vm.createContext(sandbox);
sandbox.PondAudio=class{};
sandbox.PortraitParticles=class{setActive(){}};
const source=fs.readFileSync(new URL('./dist/pond.js',import.meta.url),'utf8').replace(/^import .*?;\s*/gm,'');
vm.runInContext(source,sandbox);
const api=vm.runInContext('({fish,axolotls,jellies,mouse,addRipple,ripples,setPaused,setView,setTheme,render})',sandbox);
assert.equal(api.fish.length,5,'Five koi must be present');
assert.equal(api.axolotls.length,3,'Three axolotls must be present');
assert.equal(api.jellies.length,5,'Five jellyfish must be present');
api.mouse.x=640;api.mouse.y=400;api.mouse.active=true;
for(let step=0;step<3600;step++){const t=step/60;for(const f of api.fish)f.update(1/60,t);}
for(const f of api.fish){assert.ok(Number.isFinite(f.x)&&Number.isFinite(f.y),'Koi positions stay finite');assert.ok(Math.hypot(f.x-640,f.y-400)<240,'Koi pursue the pointer rather than fleeing');for(const b of f.bones)assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y),'Flexible spine remains finite');}
for(let step=0;step<1200;step++)for(const a of api.axolotls){a.update(1/60,step/60);for(const index of [3,8])for(const side of [-1,1]){const limb=a.limbPose(index,side,step/60);assert.equal(limb.anchor,a.spine[index],'Limbs stay attached to their body segment while turning');assert.ok(Math.hypot(limb.wrist.x-limb.root.x,limb.wrist.y-limb.root.y)<28,'Limbs stay compact');assert.equal(limb.digits,index===3?4:5);}}
const j=api.jellies[0];j.x=680;j.y=400;j.vx=0;j.vy=0;for(let i=0;i<60;i++)j.update(1/60,i/60);assert.ok(j.x>690,'Jellyfish moves away from a nearby pointer');
for(let i=0;i<30;i++)api.addRipple(200,300);assert.equal(api.ripples.length,20,'Ripple queue has a bounded size');
api.setPaused(true);api.render(0);
const html=fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8');for(const removed of ['worm-cursor','hero-actions','pond-note','axo-marker','sound-toggle','explore-top','pond-controls','pond-footer','return-button'])assert.ok(!html.includes(removed),`${removed} removed from the page`);
console.log('Passed: creature counts, koi pursuit, attached axolotl limbs, finite spines, jellyfish avoidance, bounded ripples, paused rendering and requested UI removals.');
const credits=JSON.parse(fs.readFileSync(new URL('./dist/assets/audio/credits.json',import.meta.url),'utf8'));
assert.equal(credits.external_audio_assets.length,0);
const audioSource=fs.readFileSync(new URL('./dist/audio.js',import.meta.url),'utf8');
assert.ok(!audioSource.includes('fetch('),'Audio uses no third-party recordings');
assert.ok(!fs.readdirSync(new URL('./dist/assets/audio/',import.meta.url)).some(name=>name.endsWith('.ogg')),'Retired Minecraft audio is not packaged');
assert.ok(!html.includes('name-period'),'Name has no decorative full stop');
assert.ok(html.includes('class="pond-corner-line"'),'Corner line is present');
console.log('Passed: no external audio recordings, no retired samples, and updated heading structure.');

api.setView('work',false);assert.equal(elements.get('#work').hidden,false);assert.equal(elements.get('#about').hidden,true);assert.equal(elements.get('.hero').hidden,true);
api.setView('pond',false);assert.equal(elements.get('.hero').hidden,false);assert.equal(elements.get('#work').hidden,true);
api.setTheme(true);assert.equal(sandbox.document.documentElement.dataset.theme,'dark');api.setTheme(false);assert.equal(sandbox.document.documentElement.dataset.theme,'light');
console.log('Passed: working section navigation, return home, and light/dark state.');

// Route changes must silence the audio context, while preserving the visitor's music choice.
const music=vm.runInContext('audio',sandbox);let audioState='running';
music.started=true;music.enabled=true;
music.setEnabled=value=>{music.enabled=value;};
music.context={resume(){audioState='running';return Promise.resolve();},suspend(){audioState='suspended';return Promise.resolve();}};
for(const view of ['about','work','journey']){api.setView(view,false);assert.equal(music.enabled,false);assert.equal(audioState,'suspended');assert.equal(elements.get('#ambient-toggle').hidden,true);}
api.setView('pond',false);assert.equal(music.enabled,true);assert.equal(audioState,'running');assert.equal(elements.get('#ambient-toggle').hidden,false);
vm.runInContext('musicWanted=false',sandbox);api.setView('about',false);api.setView('pond',false);assert.equal(music.enabled,false);assert.equal(audioState,'suspended');
console.log('Passed: audio and music control stay on the pond; returning Home preserves mute preference.');
