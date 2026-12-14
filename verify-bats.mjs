import assert from 'node:assert/strict';
import * as THREE from './dist/vendor/three.module.js';
import {BatColony} from './dist/cave-bats.js';
class Element{constructor(){this.style={};this.children=[];this.hidden=false;this.handlers={};}append(x){this.children.push(x);}setAttribute(k,v){this[k]=v;}addEventListener(k,v){this.handlers[k]=v;}}
globalThis.document={createElement:()=>new Element()};
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(48,1.6,.1,100);
camera.position.set(0,.1,-9);camera.lookAt(0,.1,-45);
const host={clientWidth:1195,clientHeight:774,parentElement:new Element()};
const colony=new BatColony(scene,camera,host);
assert.equal(colony.bats.length,6);colony.update(10,1,1);
const bat=colony.bats[2];assert.equal(bat.state,'hanging');assert.equal(bat.button.hidden,false);
bat.button.handlers.click();assert.equal(bat.state,'flying');assert.equal(bat.button.disabled,true);
const before=bat.group.position.clone();colony.update(10.8,1,1);
assert.ok(before.distanceTo(bat.group.position)>.2,'Bat leaves its perch');
assert.ok(Math.abs(bat.group.userData.wings[0].rotation.z)>.01,'Wings animate');
for(let i=0;i<50;i++){colony.update(10.8+i*.1,1,1);for(const b of colony.bats)assert.ok([b.group.position.x,b.group.position.y,b.group.position.z,b.group.scale.x].every(Number.isFinite));}
assert.equal(bat.state,'gone');assert.equal(bat.group.visible,false);assert.equal(bat.button.hidden,true);
colony.update(25,1,0);assert.equal(bat.state,'gone');assert.ok(colony.bats.filter(b=>b.state==='hanging').length===5);
console.log('Passed: six bat perches, click wake, moving/flapping flight, finite transforms, disappearance and persistent departure.');
