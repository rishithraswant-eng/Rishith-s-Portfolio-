import assert from 'node:assert/strict';
import {createRunner,runnerStep,guidePose,TOUR_LENGTH,EGGS} from './dist/journey-engine.js';
import {milestones} from './dist/journey-data.js';

const dt=1/120;
function walkTo(runner,x) {
  for(let i=0;i<1800&&runner.x<x;i++)runnerStep(runner,{right:true},dt);
  assert.ok(runner.x>=x,'Able to reach '+x);
}
function settle(runner,seconds=1) {
  for(let i=0;i<seconds*120;i++)runnerStep(runner,{},dt);
}

const runner=createRunner();
walkTo(runner,11.8);
assert.match(runnerStep(runner,{interact:true},dt),/first note/i);
walkTo(runner,14.3);
assert.match(runnerStep(runner,{interact:true},dt),/counterweight/i);
settle(runner,1.5);
assert.ok(Math.abs(runner.logAngle)<.15);
walkTo(runner,40.8);
assert.equal(runner.checkpoint,40.6);
assert.match(runnerStep(runner,{interact:true},dt),/momentum/i);
for(let i=0;i<400&&runner.onSwing&&runner.x<48;i++)runnerStep(runner,{right:true},dt);
assert.ok(runner.onSwing&&runner.x>=48);
runnerStep(runner,{right:true,jump:true},dt);
assert.ok(!runner.onSwing&&runner.vy>3);
walkTo(runner,65.5);

const missed=createRunner({checkpoint:runner.checkpoint});
for(let i=0;i<120;i++)runnerStep(missed,{right:true},dt);
assert.equal(missed.checkpoint,64.6);
assert.ok(missed.x<68.3,'Spider returns the explorer to the hollow checkpoint');
assert.match(runnerStep(runner,{interact:true},dt),/bell/i);
walkTo(runner,94);
assert.ok(runner.done);
assert.equal(runner.checkpoint,81.4);
assert.ok(runner.eggs.has(0));
assert.ok(createRunner({checkpoint:81.4,eggs:[0,987],done:true}).done);
assert.equal(EGGS.length,3);
assert.equal(milestones.length,12);
assert.ok(milestones.every((item,i)=>!i||milestones[i-1].x<item.x));
for(let t=0;t<TOUR_LENGTH;t+=.045){
  const pose=guidePose(t);
  assert.ok(Number.isFinite(pose.x)&&Number.isFinite(pose.y));
}
assert.deepEqual(guidePose(TOUR_LENGTH),guidePose(0));
console.log('Passed: all three challenges in sequence, spider reset, checkpoint reload, hidden keepsake, 12 ordered milestones, and guided loop.');
