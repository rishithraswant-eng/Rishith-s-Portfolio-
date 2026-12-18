import {webkit,devices} from './outputs/phone-qa/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';import assert from 'node:assert/strict';
const server=spawn(process.execPath,['server.mjs'],{windowsHide:true,stdio:'ignore'});const browser=await webkit.launch();
try{const p=await browser.newPage(devices['iPhone 13']);
for(const suffix of ['','/#journey','/?from=share#work']){await p.goto('about:blank');await p.goto('http://localhost:5188'+suffix);await p.locator('#effects-toggle').waitFor();assert.equal(await p.locator('.hero').isVisible(),true);assert.equal(new URL(p.url()).hash,'');}
for(const section of ['about','work','journey','pond']){await p.locator('[data-view='+section+']').tap();await p.waitForFunction(s=>s==='pond'?!document.querySelector('.hero').hidden:!document.getElementById(s).hidden,section);}
await p.locator('[data-view=journey]').tap();await p.reload();await p.locator('#effects-toggle').waitFor();assert.equal(await p.locator('.hero').isVisible(),true);
await p.locator('[data-view=about]').tap();await p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));assert.equal(await p.locator('.hero').isVisible(),true);assert.equal(new URL(p.url()).hash,'');
console.log('PASS WebKit: root/shared/stale section links open Home, normal navigation works, reload and cached-page restore return Home.');
}finally{await browser.close();server.kill();}
