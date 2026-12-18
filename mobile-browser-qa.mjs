import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const folder=await mkdtemp(join(tmpdir(),'journey-qa-'));
const server=spawn(process.execPath,['server.mjs'],{windowsHide:true,stdio:'ignore'});
const browser=spawn(process.env.CHROME_BIN||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-first-run','--remote-debugging-port=0','--user-data-dir='+folder,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;
const errors=[];
try{
  let port;
  for(let i=0;i<70&&!port;i++)try{port=(await readFile(join(folder,'DevToolsActivePort'),'utf8')).split('\n')[0].trim();}catch{await wait(120);}
  const [tab]=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((yes,no)=>{ws.onopen=yes;ws.onerror=no;});
  let id=0;const pending=new Map();
  ws.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}
    const line=(m.params?.args||[]).map(x=>x.value||x.description).join(' ');
    if(m.method==='Runtime.exceptionThrown'||/shader error|validate_status|Journey scene:/i.test(line))errors.push(line||m.params.exceptionDetails?.exception?.description||m.params);
  };
  const send=(method,params={})=>new Promise((yes,no)=>{
    const n=++id;pending.set(n,m=>m.error?no(Error(m.error.message)):yes(m.result));
    ws.send(JSON.stringify({id:n,method,params}));
  });
  const ev=async expression=>{
    const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  };
  const until=async expr=>{
    for(let i=0;i<90;i++){if(await ev(expr))return;await wait(104);}
    console.log(await ev('({ready:document.readyState,focus:document.activeElement.id,hash:location.hash,opened:document.querySelectorAll(".skill-door.is-open").length})'));
    throw Error('Did not reach '+expr);
  };
  const shot=async name=>{
    const frame=await send('Page.captureScreenshot',{format:'png'});
    await writeFile(resolve(process.env.QA_SCREENSHOTS||folder,name),Buffer.from(frame.data,'base64'));
  };
  await send('Runtime.enable');await send('Page.enable');

  await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  const tap=async selector=>{const r=await ev(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})()`);await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[r]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:750000,uploadThroughput:250000});
  await send('Emulation.setCPUThrottlingRate',{rate:4});
  await send('Page.navigate',{url:'http://localhost:5188/#pond'});await until('document.readyState==="complete"');await wait(1200);
  const loading=await ev(`({paint:performance.getEntriesByType('paint').map(x=>({name:x.name,ms:Math.round(x.startTime)})),bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.decodedBodySize,0),portrait:performance.getEntriesByType('resource').some(r=>r.name.includes('rishith-cutout'))})`);
  assert.equal(loading.portrait,false);console.log('Throttled home',loading);
  await send('Emulation.setCPUThrottlingRate',{rate:1});await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  await shot('Phone-v2-home.png');
  assert.equal(await ev('document.documentElement.dataset.effects'),'light');
  await tap('#effects-toggle');await until('document.documentElement.dataset.effects==="full"');await tap('#effects-toggle');await until('document.documentElement.dataset.effects==="light"');
  await tap('[data-view="about"]');await until('!document.querySelector("#about").hidden');
  await until('document.querySelector(".portrait-stage").classList.contains("particles-ready")');
  await shot('Phone-v2-about.png');
  await tap('[data-chapter-target="about-skills"]');await wait(700);
  for(let i=0;i<5;i++){await ev(`document.querySelectorAll('.skill-door')[${i}].click()`);await until('document.querySelector("#skill-room").open');assert(await ev('document.querySelector("#skill-room").scrollWidth<=innerWidth'));await ev('document.querySelector("#room-close").click()');await until('!document.querySelector(".skill-door.is-open")');}
  await tap('[data-chapter-target="about-stack"]');await wait(1700);
  assert.equal(await ev('document.querySelectorAll(".stack-token").length'),18);
  await shot('Phone-after-tank.png');
  const token=await ev(`(()=>{const r=document.querySelector('.stack-token').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[token]});
  for(let i=1;i<=8;i++){await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:token.x+30,y:token.y-i*12}]});await wait(25);}
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await tap('[data-view="work"]');await until('document.querySelector("#work-cave").contentDocument?.querySelector(".ribbon-static")');
  const cave=`document.querySelector('#work-cave').contentDocument`;
  await ev(`${cave}.querySelector('#study').scrollTop=100000`);await wait(1800);
  assert.equal(await ev(`${cave}.querySelectorAll('.photo').length`),13);
  assert.equal(await ev(`${cave}.querySelectorAll('#world canvas').length`),1);
  await shot('Phone-after-work.png');
  const old=await ev(`${cave}.querySelector('.photo-ribbon').scrollLeft`);
  await ev(`${cave}.querySelector('.photo-ribbon').scrollLeft=450`);
  assert(await ev(`${cave}.querySelector('.photo-ribbon').scrollLeft`)>old);
  for(let i=0;i<13;i++){await ev(`${cave}.querySelectorAll('.photo')[${i}].click()`);await until('document.querySelector("#project-case").open');await ev('document.querySelector("#case-close").click()');}
  await tap('#theme-toggle');await wait(500);
  assert.equal(await ev(`${cave}.documentElement.dataset.theme`),await ev('document.documentElement.dataset.theme'));
  await tap('[data-view="journey"]');await until('document.querySelector("#journey-stage canvas")!==null');await wait(1000);
  assert.equal(await ev('getComputedStyle(document.querySelector("#journey-touch")).display'), 'flex');

  await until('document.querySelector("#journey-challenge").textContent==="Creek cut"');
  const point=async selector=>ev(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  const right={...await point('#journey-touch [data-key=d]'),id:1};
  const jump={...await point('#journey-touch [data-key=w]'),id:2};
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[right]});
  await until('document.querySelector("#journey-progress").value>2.55');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[right,jump]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[right]});
  await until('document.querySelector("#journey-challenge").textContent==="Under the roots"');
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  console.log('Touch movement and simultaneous jump crossed creek');
  await tap('#journey-guide');await wait(300);

  assert.equal(await ev('document.querySelector("#journey").dataset.mode'),'guide');
  await tap('#journey-guide-pause');for(let i=0;i<12;i++){await until('document.querySelector("#journey-chapter").textContent.endsWith("'+(i+1)+' / 12")');await tap('#journey-guide-next');await wait(120);}
  await tap('#journey-play');
  
  for(const [width,height] of [[320,568],[360,640],[375,667],[390,844],[430,932],[667,375],[844,390],[932,430]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true});
    for(const route of ['pond','about','journey','work']){
      await ev(`location.hash='#${route}'`);await wait(240);
      if(width===844||width===320)await shot(`Phone-v2-${width}-${route}.png`);
      const sizes=await ev(`({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,nav:[...document.querySelectorAll('.nav-item')].map(e=>{const r=e.getBoundingClientRect();return{x:r.x,right:r.right,top:r.top,bottom:r.bottom}})})`);
      assert(sizes.scroll<=sizes.w+1,route+' horizontal overflow '+JSON.stringify(sizes));
      assert(sizes.nav.every(r=>r.x>=0&&r.right<=width+1&&r.top>=0&&r.bottom<=height),route+' clipped nav');
    }

    await ev('location.hash="#journey"');await wait(150);
    const overlap=await ev(`(()=>{const a=document.querySelector('.journey-modes').getBoundingClientRect(),b=document.querySelector('.journey-controls').getBoundingClientRect();return Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;})()`);
    assert.equal(overlap,false,'Journey panels overlap at '+width);
    console.log('All routes fit',width,height);

  }
  await send('Emulation.setDeviceMetricsOverride',{width:1246,height:782,deviceScaleFactor:1,mobile:false});
  await send('Emulation.setTouchEmulationEnabled',{enabled:false});await ev('location.hash="#work"');await wait(600);await shot('Desktop-after-work.png');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await send('Page.navigate',{url:'http://localhost:5188/#work'});await until('document.querySelector("#work-cave").contentDocument?.querySelector(".ribbon-static")');
  assert.equal(errors.length,0,JSON.stringify(errors));console.log('PASS: five rooms, 18 touch capsules, 13 project dialogs, swipe gallery, theme sync, navigation at four phone sizes, desktop and reduced-motion fallback.');
}catch(e){console.log({errors});throw e;}finally{ws?.close();browser.kill();server.kill();}
