import assert from 'node:assert/strict';
import {createRunner,runnerStep,guidePose,TOUR_LENGTH,EGGS,STEP,shutterHeight} from './dist/journey-engine.js';
import {hurdles,INDEX} from './dist/journey-route.js';
import {milestones} from './dist/journey-data.js';

const runner=createRunner();
const step=(input={},p=runner)=>runnerStep(p,input,STEP);
function until(predicate,input,p=runner,max=600) {
  for(let i=0;i<max&&!predicate(p);i++)step(input,p);
  assert.ok(predicate(p),'Could not advance at x='+p.x+' hurdle='+p.cleared);
}
const forward=(x,controls={})=>until(p=>p.x>=x,{right:true,...controls});
const clear=(index)=>assert.equal(runner.cleared,index+1,hurdles[index].name);

forward(3.55);step({right:true,jump:true});forward(8.5);clear(INDEX.creek);
for(let i=0;i<75;i++)step({right:true});
assert.ok(runner.x<8.62,'Standing runner is blocked by roots');
forward(11.55,{down:true});clear(INDEX.roots);
assert.match(step({interact:true}),/first note/i);
forward(14.0);assert.match(step({interact:true}),/counterweight/i);
until(p=>Math.abs(p.logAngle)<.10,{});
forward(27.15);clear(INDEX.log);
for(let i=0;i<80;i++)step({right:true});
assert.ok(runner.x<29.4,'Crate blocks the route before it is pushed');
forward(33.1,{use:true});clear(INDEX.crate);
assert.ok(runner.crateX>=31.42);
forward(34.38);
const deckAttempt=createRunner({cleared:INDEX.planks});
for(let i=0;i<150;i++)step({right:true},deckAttempt);
assert.equal(deckAttempt.cleared,INDEX.planks,'Cannot run straight over the loose deck');
forward(38.28,{down:true});clear(INDEX.planks);

forward(41.0);assert.match(step({interact:true}),/swing/i);
until(p=>p.onSwing&&p.x>=48&&p.swingSpeed>0,{right:true});
step({right:true,jump:true});
forward(53.15);clear(INDEX.swing);

forward(55.65);
until(p=>p.clock%5.4>1.78&&p.clock%5.4<2.20,{});
assert.ok(shutterHeight(runner.clock)>1.16);
forward(59.1);clear(INDEX.shutter);

forward(60.55);until(p=>p.windlass>=.99,{use:true});
forward(63.62);clear(INDEX.winch);

const missed=createRunner({cleared:INDEX.spider});
for(let i=0;i<150;i++)step({right:true},missed);
assert.equal(missed.cleared,INDEX.spider);
forward(65.72);assert.match(step({interact:true}),/bell/i);
forward(81.6);clear(INDEX.spider);

forward(83.45);assert.match(step({interact:true}),/resets/i);
forward(85.15);assert.match(step({interact:true}),/go left/i);
until(p=>p.x<=83.45,{left:true});assert.match(step({interact:true}),/right/i);
forward(86.85);assert.match(step({interact:true}),/opens/i);
forward(89.19);clear(INDEX.lanterns);

forward(91.9);assert.match(step({interact:true}),/platform/i);
until(p=>p.lift>=.99,{});
forward(100);clear(INDEX.lift);
assert.ok(runner.y>2);
forward(115.7,{down:true});clear(INDEX.wind);
assert.equal(runner.done,true);

const restored=createRunner({cleared:11,eggs:[0,987]});
assert.equal(restored.cleared,11);
assert.equal(restored.eggs.size,1);
assert.ok(runner.eggs.has(0));
assert.equal(EGGS.length,3);
assert.equal(milestones.length,hurdles.length);
assert.equal(new Set(hurdles.map(h=>h.key)).size,12);
assert.ok(milestones.slice(0,2).every(m=>m.text===''));
const demonstrated=new Set();
for(let t=0;t<TOUR_LENGTH;t+=.075){
  const pose=guidePose(t);
  assert.ok(Number.isFinite(pose.x)&&Number.isFinite(pose.y));
  demonstrated.add(pose.guideIndex);
}
assert.equal(demonstrated.size,12);
assert.deepEqual(guidePose(TOUR_LENGTH),guidePose(0));
console.log('Passed: 12 distinct hurdles in sequence, blocked shortcuts, all guided stops, checkpoints and keepsakes.');
