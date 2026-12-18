import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {webkit,devices}=await import(process.env.PLAYWRIGHT_MODULE||'./outputs/phone-qa/node_modules/playwright/index.mjs');
const base=process.env.QA_URL||'http://localhost:5188';
const server=process.env.QA_URL?null:spawn(process.execPath,['server.mjs'],{windowsHide:true,stdio:'ignore'});
const browser=await webkit.launch();
const context=await browser.newContext({...devices['iPhone 13'],locale:'en-US'});
const page=await context.newPage();const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await mkdir('outputs/phone-screens',{recursive:true});
const shot=name=>page.screenshot({path:'outputs/phone-screens/'+name+'.png'});
const rectsOverlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
async function layout(){
 const state=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,nav:[...document.querySelectorAll('.nav-item')].map(e=>e.getBoundingClientRect().toJSON()),top:[...document.querySelectorAll('.site-header>.identity,#effects-toggle,.theme-toggle')].filter(e=>e.getBoundingClientRect().width).map(e=>e.getBoundingClientRect().toJSON())}));
 assert(state.scroll<=state.width+1,'Document overflows');
 assert(state.nav.every(r=>r.left>=0&&r.right<=state.width+1),'Navigation is clipped');
 for(let i=0;i<state.top.length;i++)for(let j=i+1;j<state.top.length;j++)assert(!rectsOverlap(state.top[i],state.top[j]),'Header overlaps');
}
try{
 await page.goto(base,{waitUntil:'networkidle'});await layout();await shot('webkit-home');
 assert.equal(await page.locator('html').getAttribute('data-effects'),'light');
 await page.locator('#effects-toggle').tap();await page.waitForFunction(()=>document.documentElement.dataset.effects==='full');await page.locator('#effects-toggle').tap();
 await page.locator('[data-view=about]').tap();await page.locator('.portrait-stage.particles-ready').waitFor({timeout:20000});await shot('webkit-about');
 await page.locator('[data-chapter-target=about-skills]').tap();
 for(let i=0;i<5;i++){
  await page.locator('.skill-door').nth(i).tap();await page.locator('#skill-room').waitFor({state:'visible'});if(i===0)await shot('webkit-skill');await page.locator('#room-close').click();await page.waitForFunction(()=>!document.querySelector('.skill-door.is-open'));
 }
 await page.locator('[data-chapter-target=about-stack]').tap();await page.waitForFunction(()=>Math.abs(document.querySelector('#about-stack').getBoundingClientRect().top)<4);await page.waitForTimeout(1200);await shot('webkit-tank');
 const capsule=page.locator('.stack-token').first();await capsule.scrollIntoViewIfNeeded();await capsule.tap();assert.equal(await capsule.getAttribute('aria-pressed'),'true');
 await page.locator('[data-view=work]').tap();const cave=page.frameLocator('#work-cave');await cave.locator('.ribbon-static').waitFor({state:'attached',timeout:30000});
 await cave.locator('#study').evaluate(e=>e.scrollTop=e.scrollHeight);await page.waitForTimeout(1500);await shot('webkit-cave');
 for(let i=0;i<13;i++){console.log('Case',i+1);await cave.locator('.photo').nth(i).evaluate(e=>e.click());await page.locator('#project-case').waitFor({state:'visible'});await page.locator('#case-close').click();}
 await page.locator('[data-view=journey]').tap();await page.locator('#journey-stage canvas').waitFor({timeout:30000});await page.waitForTimeout(800);await shot('webkit-journey');
 await page.locator('#journey-guide').tap();await page.waitForFunction(()=>document.querySelector('#journey').dataset.mode==='guide');await page.locator('#journey-guide-pause').tap();
 for(let i=0;i<12;i++){await page.waitForFunction(n=>document.querySelector('#journey-chapter').textContent.endsWith(n+' / 12'),i+1);await page.locator('#journey-guide-next').tap();}
 for(const [width,height] of [[320,568],[375,667],[390,664],[430,740],[667,375],[844,390],[932,430],[390,664]]){
  await page.setViewportSize({width,height});
  for(const route of ['pond','about','work','journey']){
   await page.evaluate(x=>location.hash='#'+x,route);await page.waitForTimeout(250);await layout();
   if(route==='journey'){
    const a=await page.locator('.journey-modes').boundingBox(),b=await page.locator('.journey-controls').boundingBox();
    assert(!rectsOverlap({left:a.x,right:a.x+a.width,top:a.y,bottom:a.y+a.height},{left:b.x,right:b.x+b.width,top:b.y,bottom:b.y+b.height}),'Game UI overlaps at '+width);
   }
   if(width===844||width===320)await shot('webkit-'+width+'-'+route);
  }
  console.log('WebKit routes fit',width,height);
 }
 await page.locator('#theme-toggle').tap();await shot('webkit-dark-journey');
 assert.deepEqual(errors,[]);console.log('PASS WebKit: five rooms, capsules, 13 case studies, 12 guided stops, themes, effects and rotation across eight viewport changes.');
}finally{await browser.close();server?.kill();}
