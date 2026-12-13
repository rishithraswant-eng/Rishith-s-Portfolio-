import {WaterSurface} from './water.js';

import {PondAudio} from './audio.js';



const canvas=document.querySelector('#creatures'),ctx=canvas.getContext('2d',{alpha:true});

const pond=document.querySelector('#pond'),water=new WaterSurface(document.querySelector('#water'));

const dialog=document.querySelector('#pond-dialog');

const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');

const finePointer=matchMedia('(hover: hover) and (pointer: fine)');

const TAU=Math.PI*2;

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

const lerp=(a,b,t)=>a+(b-a)*t;

const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

function rng(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

let W=innerWidth,H=innerHeight,DPR=1,time=0,last=0,paused=reducedMotion.matches,exploring=false;

let mouse={x:W*.65,y:H*.4,active:false,lastMove:0},lastBite=-20,lastTrail=-2;

const ripples=[],motes=[],bubbles=[],fish=[],jellies=[],axolotls=[];



function ellipse(c,x,y,rx,ry,angle=0){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),angle,0,TAU);}

function organicPatch(c,x,y,rx,ry,r,rotation=0){c.save();c.translate(x,y);c.rotate(rotation);c.beginPath();for(let i=0;i<=22;i++){const a=i/22*TAU;const n=.82+r()*.32;const px=Math.cos(a)*rx*n,py=Math.sin(a)*ry*n;if(!i)c.moveTo(px,py);else c.lineTo(px,py);}c.closePath();c.fill();c.restore();}



// Each koi has a unique, detailed skin. It is mapped in strips onto a flexible spine at runtime.

function koiSkin(style,seed){

  const c=document.createElement('canvas');c.width=512;c.height=200;const g=c.getContext('2d'),r=rng(seed);

  const shape=new Path2D();shape.moveTo(505,100);shape.bezierCurveTo(506,63,452,47,398,44);shape.bezierCurveTo(299,25,157,67,26,89);shape.quadraticCurveTo(10,100,26,111);shape.bezierCurveTo(157,133,299,175,398,156);shape.bezierCurveTo(452,153,506,137,505,100);

  g.save();g.clip(shape);let base=g.createLinearGradient(0,28,0,172);base.addColorStop(0,style.dark);base.addColorStop(.19,style.base);base.addColorStop(.43,style.light);base.addColorStop(.65,style.base);base.addColorStop(1,style.dark);g.fillStyle=base;g.fillRect(0,0,512,200);

  if(style.patch){g.fillStyle=style.patch;for(const p of style.pattern)organicPatch(g,p[0],p[1],p[2],p[3],r,p[4]||0);g.fillStyle=style.patch2||style.patch;for(let i=0;i<11;i++)organicPatch(g,70+r()*340,60+r()*80,6+r()*19,5+r()*14,r);}

  // Overlapping translucent scales follow the direction of the body.

  for(let row=0;row<17;row++){for(let col=0;col<37;col++){const x=35+col*12+(row%2)*6,y=26+row*9;g.beginPath();g.ellipse(x,y,8,5,.04,Math.PI*.45,Math.PI*1.55);g.strokeStyle=`rgba(26,52,47,${.07+r()*.12})`;g.lineWidth=.7;g.stroke();g.beginPath();g.ellipse(x+1,y-.6,6,3,0,Math.PI,Math.PI*1.5);g.strokeStyle=`rgba(255,255,221,${.06+r()*.2})`;g.lineWidth=.7;g.stroke();}}

  const shine=g.createLinearGradient(0,60,0,125);shine.addColorStop(0,'rgba(255,255,240,0)');shine.addColorStop(.44,'rgba(255,255,240,.24)');shine.addColorStop(1,'rgba(255,255,240,0)');g.fillStyle=shine;g.fillRect(0,0,512,200);

  // Rounded head, opercula, small reflective eyes and barbels.

  for(const side of [-1,1]){g.beginPath();g.moveTo(426,100+side*17);g.bezierCurveTo(445,100+side*26,446,100+side*39,432,100+side*46);g.strokeStyle='rgba(48,58,43,.25)';g.lineWidth=1.5;g.stroke();ellipse(g,473,100+side*22,5.5,4.3,-side*.4);g.fillStyle='#263326';g.fill();ellipse(g,474,99+side*22,2.3,2,0);g.fillStyle='#070e10';g.fill();ellipse(g,475,98+side*22,1.3,1,0);g.fillStyle='#fffce8';g.fill();}

  g.beginPath();g.moveTo(498,92);g.quadraticCurveTo(489,100,498,108);g.strokeStyle='rgba(70,63,45,.25)';g.lineWidth=1.5;g.stroke();g.restore();

  return c;

}

const koiStyles=[

  {base:'#f0dfb6',light:'#fff7db',dark:'#a2a995',patch:'#dc4c20',patch2:'#ac3018',pattern:[[452,101,43,33],[329,80,46,25],[251,118,48,29],[126,93,32,22]]},

  {base:'#e7d9b9',light:'#fffae7',dark:'#a4b0a0',patch:'#eb5b28',patch2:'#b84122',pattern:[[450,83,24,18],[354,112,54,31],[254,73,44,27],[148,105,28,25]]},

  {base:'#e7bd55',light:'#fff0a0',dark:'#a4782f',patch:'#c88d28',patch2:'#f8d966',pattern:[[335,90,60,32],[230,105,40,25],[450,93,32,20]]},

  {base:'#e3e8da',light:'#fffce8',dark:'#99b5ac',patch:'#284d59',patch2:'#233b45',pattern:[[373,95,67,40],[267,107,55,36],[143,95,30,23]]},

  {base:'#ebe5c9',light:'#fffbe7',dark:'#a3b7a6',patch:'#e24928',pattern:[[452,100,27,25],[225,85,37,26],[152,112,22,20]]}

];



class Koi{

  constructor(index){this.id=index;this.r=rng(60+index*143);this.style=koiStyles[index%koiStyles.length];this.skin=koiSkin(this.style,20+index*97);this.phase=this.r()*TAU;this.angle=this.r()*TAU;this.turn=0;this.speed=25+this.r()*12;this.pauseUntil=0;this.bones=[];this.reset();}

  reset(){const positions=[[.18,.32],[.82,.69],[.65,.17],[.25,.8],[.89,.32]];this.x=W*positions[this.id][0];this.y=H*positions[this.id][1];this.length=clamp(W*.14,110,210)*(this.id===2?.9:1);this.width=this.length*.24;this.bones=[];for(let i=0;i<=30;i++)this.bones.push({x:this.x-Math.cos(this.angle)*this.length*i/30,y:this.y-Math.sin(this.angle)*this.length*i/30,a:this.angle});}

  update(dt,t){

    let tx,ty,desiredSpeed=26+this.id*3;const pursue=mouse.active&&t>this.pauseUntil;

    if(pursue){const dist=Math.hypot(mouse.x-this.x,mouse.y-this.y);const near=dist<75;const a=this.id*TAU/fish.length+t*.13;const orbit=near?20+this.id*10:10;tx=mouse.x+Math.cos(a)*orbit;ty=mouse.y+Math.sin(a)*orbit;desiredSpeed=clamp(dist*.28+20,25,115);if(near)desiredSpeed=24+this.id*4;

      if(dist<19&&t-lastBite>6&&!paused){lastBite=t;addRipple(mouse.x,mouse.y,.55);for(let i=0;i<5;i++)bubbles.push({x:mouse.x+(Math.random()-.5)*20,y:mouse.y,r:1+Math.random()*2,life:0});}

    }else{const a=t*.07+this.phase;tx=W*(.5+.34*Math.cos(a*.78+this.id));ty=H*(.5+.32*Math.sin(a+this.id));}

    // Gentle separation keeps a group of pursuing fish from collapsing into one sprite.

    let avoidX=0,avoidY=0;for(const f of fish){if(f===this)continue;const dx=this.x-f.x,dy=this.y-f.y,d=Math.hypot(dx,dy);if(d<75&&d>0){avoidX+=dx/d*(75-d)*.8;avoidY+=dy/d*(75-d)*.8;}}

    let desired=Math.atan2(ty-this.y+avoidY,tx-this.x+avoidX);if(this.x<35||this.x>W-35||this.y<30||this.y>H-25)desired=Math.atan2(H*.5-this.y,W*.5-this.x);

    const delta=angleDelta(this.angle,desired);this.turn=lerp(this.turn,delta,Math.min(1,dt*2));const turnRate=Math.min(.85,this.speed/(this.length*.7));this.angle+=clamp(delta,-dt*turnRate,dt*turnRate);this.speed=lerp(this.speed,desiredSpeed,dt*1.5);this.x+=Math.cos(this.angle)*this.speed*dt;this.y+=Math.sin(this.angle)*this.speed*dt;

    this.bones[0]={x:this.x,y:this.y,a:this.angle};const gap=this.length/30;

    for(let i=1;i<this.bones.length;i++){const prev=this.bones[i-1],b=this.bones[i];let a=Math.atan2(prev.y-b.y,prev.x-b.x);a=prev.a+clamp(angleDelta(prev.a,a),-.18,.18);b.a=a;b.x=prev.x-Math.cos(a)*gap;b.y=prev.y-Math.sin(a)*gap;}

  }

  point(s,t){const i=clamp(s*30,0,29.99),a=this.bones[Math.floor(i)],b=this.bones[Math.floor(i)+1],f=i%1;const angle=a.a+angleDelta(a.a,b.a)*f;const sway=Math.sin(s*8-t*(2.6+this.speed*.018)+this.phase)*Math.pow(s,1.6)*this.length*.035;return{x:lerp(a.x,b.x,f)-Math.sin(angle)*sway,y:lerp(a.y,b.y,f)+Math.cos(angle)*sway,a:angle};}

  fin(p,side,t,tail=false){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);const L=this.length,beat=Math.sin(t*3.5+this.phase)*.12;if(tail){ctx.rotate(Math.sin(t*(3+this.speed*.015)+this.phase)*.22);const grad=ctx.createLinearGradient(0,0,-L*.3,0);grad.addColorStop(0,'rgba(217,226,197,.6)');grad.addColorStop(1,'rgba(236,246,224,.12)');ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(4,-L*.026);ctx.bezierCurveTo(-L*.15,-L*.05,-L*.25,-L*.2,-L*.3,-L*.16);ctx.quadraticCurveTo(-L*.2,0,-L*.3,L*.16);ctx.bezierCurveTo(-L*.24,L*.19,-L*.13,L*.05,4,L*.026);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(237,244,216,.29)';ctx.lineWidth=.6;for(let i=0;i<15;i++){const a=(i/14-.5)*1.35;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-L*.13,Math.sin(a)*L*.14,-Math.cos(a)*L*.29,Math.sin(a)*L*.25);ctx.stroke();}}

    else{ctx.rotate(side*beat);const y=side*this.width*.4;const grad=ctx.createLinearGradient(0,y,-L*.16,side*L*.23);grad.addColorStop(0,'rgba(243,233,186,.57)');grad.addColorStop(1,'rgba(230,246,219,.08)');ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(7,y);ctx.bezierCurveTo(-L*.02,side*L*.18,-L*.2,side*L*.26,-L*.19,side*L*.13);ctx.quadraticCurveTo(-L*.12,side*L*.06,7,y);ctx.fill();ctx.strokeStyle='rgba(250,249,215,.23)';ctx.lineWidth=.6;for(let i=0;i<8;i++){ctx.beginPath();ctx.moveTo(3,y);ctx.quadraticCurveTo(-L*.06,side*L*.12,-L*(.08+i*.014),side*L*(.14+i*.008));ctx.stroke();}}ctx.restore();}

  draw(t){

    // Soft submerged shadow, separate from the scales, provides depth without a heavy blur per frame.

    ctx.save();ctx.globalAlpha=.17;ctx.translate(13,18);ctx.strokeStyle='#062e2c';ctx.lineWidth=this.width*.82;ctx.lineCap='round';ctx.beginPath();this.bones.forEach((b,i)=>i?ctx.lineTo(b.x,b.y):ctx.moveTo(b.x,b.y));ctx.stroke();ctx.restore();

    this.fin(this.point(.97,t),1,t,true);this.fin(this.point(.22,t),-1,t);this.fin(this.point(.22,t),1,t);

    const count=42,sw=480/count,dh=this.width*1.65;

    for(let i=count-1;i>=0;i--){const s=(i+.5)/count,p=this.point(s,t);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);const dx=this.length/count;ctx.drawImage(this.skin,505-(i+1)*sw,0,sw+1,200,-dx*.6,-dh/2,dx+1.8,dh);ctx.restore();}

    // A fine translucent dorsal fin catches the sun along the spine.

    ctx.beginPath();for(let i=5;i<20;i++){const p=this.point(i/30,t);i===5?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y);}ctx.strokeStyle='rgba(255,249,213,.35)';ctx.lineWidth=1.4;ctx.stroke();

  }

}



class Axolotl{

  constructor(id){this.id=id;this.angle=-2.3+id*2.1;this.phase=1+id*2.8;this.spine=[];this.reset();}

  reset(){const positions=[[.84,.4],[.18,.69],[.7,.8]],p=positions[this.id];this.x=W*p[0];this.y=H*p[1];this.size=clamp(W*.115,85,165)*[1,.89,.8][this.id];this.spine=Array.from({length:19},(_,i)=>({x:this.x-Math.cos(this.angle)*this.size*i/18,y:this.y-Math.sin(this.angle)*this.size*i/18,a:this.angle}));}

  update(dt,t){let tx=W*(.5+.31*Math.sin(t*.045+this.phase)),ty=H*(.5+.27*Math.cos(t*.06+this.phase));if(mouse.active&&Math.hypot(mouse.x-this.x,mouse.y-this.y)<320){const a=this.id*TAU/3;tx=mouse.x+Math.cos(a)*65;ty=mouse.y+Math.sin(a)*65;}let sx=0,sy=0;for(const a of axolotls){if(a===this)continue;const dx=this.x-a.x,dy=this.y-a.y,d=Math.hypot(dx,dy);if(d<95&&d>0){sx+=dx/d*(95-d);sy+=dy/d*(95-d);}}if(this.x<35||this.x>W-35||this.y<45||this.y>H-35){tx=W*.5;ty=H*.5;}const desired=Math.atan2(ty-this.y+sy,tx-this.x+sx);this.angle+=clamp(angleDelta(this.angle,desired),-dt*.35,dt*.35);this.x+=Math.cos(this.angle)*(14+this.id)*dt;this.y+=Math.sin(this.angle)*(14+this.id)*dt;this.spine[0]={x:this.x,y:this.y,a:this.angle};for(let i=1;i<this.spine.length;i++){const p=this.spine[i-1],b=this.spine[i];const a=p.a+clamp(angleDelta(p.a,Math.atan2(p.y-b.y,p.x-b.x)),-.14,.14);b.a=a;b.x=p.x-Math.cos(a)*this.size/18;b.y=p.y-Math.sin(a)*this.size/18;}}

  limbPose(index,side,t){const b=this.spine[index],s=index/18,scale=this.size/160;const width=Math.sin(Math.PI*(.23+s*.75))*17.28*(1-s*.58);const beat=Math.sin(t*1.8+this.phase+side*1.5+(index>5?Math.PI:0));return {anchor:b,scale,root:{x:0,y:side*(width-2)},elbow:{x:-6+beat*2,y:side*(width+7)},wrist:{x:-14+beat*3,y:side*(width+11)},digits:index>5?5:4};}

  drawLimbs(t){for(const index of [3,8])for(const side of [-1,1]){const p=this.limbPose(index,side,t),{root,elbow,wrist}=p;ctx.save();ctx.translate(p.anchor.x,p.anchor.y);ctx.rotate(p.anchor.a);ctx.scale(p.scale,p.scale);ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(root.x,root.y);ctx.quadraticCurveTo(elbow.x+4,elbow.y,elbow.x,elbow.y);ctx.quadraticCurveTo(wrist.x+4,wrist.y,wrist.x,wrist.y);ctx.strokeStyle='#b98d89';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#efd0b9';ctx.lineWidth=3.4;ctx.stroke();ellipse(ctx,wrist.x,wrist.y,3.2,2.1,side*.3);ctx.fillStyle='#f0cfba';ctx.fill();for(let i=0;i<p.digits;i++){const fan=(i/(p.digits-1)-.5);ctx.beginPath();ctx.moveTo(wrist.x-1,wrist.y);ctx.quadraticCurveTo(wrist.x-4+fan*3,wrist.y+side*(3+fan*3),wrist.x-5+fan*7,wrist.y+side*(5-Math.abs(fan)*3));ctx.strokeStyle='#efc8b5';ctx.lineWidth=1.25;ctx.stroke();}ctx.restore();}}

  draw(t){

    const S=this.size/160;

    // Limbs attach to their own moving spine segment, so they never detach during turns.

    this.drawLimbs(t);

    // Translucent membranous tail follows its own spine.

    ctx.beginPath();for(let i=7;i<19;i++){const b=this.spine[i],s=i/18,w=Math.sin((s-.38)/.62*Math.PI)*this.size*.12;const sway=Math.sin(t*2+i*.3)*this.size*.018;const x=b.x-Math.sin(b.a)*(w+sway),y=b.y+Math.cos(b.a)*(w+sway);i===7?ctx.moveTo(x,y):ctx.lineTo(x,y);}for(let i=18;i>=7;i--){const b=this.spine[i],s=i/18,w=Math.sin((s-.38)/.62*Math.PI)*this.size*.12;ctx.lineTo(b.x+Math.sin(b.a)*w,b.y-Math.cos(b.a)*w);}ctx.closePath();ctx.fillStyle='rgba(238,181,185,.48)';ctx.fill();ctx.strokeStyle='rgba(255,222,208,.32)';ctx.lineWidth=1;ctx.stroke();

    const outline=[];for(const side of [-1,1]){for(let j=0;j<17;j++){const i=side===-1?j:16-j,b=this.spine[i],s=i/18,w=Math.sin(Math.PI*(.23+s*.75))*this.size*.108*(1-s*.58);outline.push({x:b.x+Math.sin(b.a)*w*side,y:b.y-Math.cos(b.a)*w*side});}}ctx.beginPath();outline.forEach((p,i)=>{const next=outline[(i+1)%outline.length];if(!i)ctx.moveTo((p.x+next.x)/2,(p.y+next.y)/2);else ctx.quadraticCurveTo(p.x,p.y,(p.x+next.x)/2,(p.y+next.y)/2);});ctx.closePath();const bodyShade=ctx.createLinearGradient(this.x-Math.sin(this.angle)*this.size*.13,this.y+Math.cos(this.angle)*this.size*.13,this.x+Math.sin(this.angle)*this.size*.13,this.y-Math.cos(this.angle)*this.size*.13);bodyShade.addColorStop(0,'#bd9392');bodyShade.addColorStop(.35,'#ebc9b1');bodyShade.addColorStop(.6,'#f6dfc4');bodyShade.addColorStop(1,'#c7a095');ctx.fillStyle=bodyShade;ctx.fill();

    ctx.save();ctx.translate(this.x,this.y);ctx.rotate(this.angle);ctx.scale(S,S);

    // Six feathery external gills, shaped to the reference photograph.

    for(const side of [-1,1])for(let j=0;j<3;j++){const rootX=-13-j*6,rootY=side*(17-j);const length=25+j*3;const sway=Math.sin(t*2.2+j*.8)*3;const tipX=rootX-18-j*7+sway,tipY=rootY+side*length;ctx.beginPath();ctx.moveTo(rootX,rootY);ctx.quadraticCurveTo(rootX-12,rootY+side*14,tipX,tipY);ctx.strokeStyle='#cc7287';ctx.lineWidth=3;ctx.lineCap='round';ctx.stroke();for(let f=0;f<11;f++){const s=f/11,px=lerp(rootX,tipX,s),py=lerp(rootY,tipY,s),hair=Math.sin(s*Math.PI)*8+2;ctx.strokeStyle=f%2?'rgba(239,141,165,.85)':'rgba(178,73,107,.8)';ctx.lineWidth=1.2;for(const dir of [-1,1]){ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo(px+dir*hair,py-side*2,px+dir*hair-3,py+side*4);ctx.stroke();}}}

    const g=ctx.createRadialGradient(10,-9,1,-3,0,38);g.addColorStop(0,'#fff0d7');g.addColorStop(.55,'#f0d4b8');g.addColorStop(1,'#bc9391');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-21,-18);ctx.bezierCurveTo(-7,-29,25,-28,30,-9);ctx.bezierCurveTo(39,11,14,28,-12,23);ctx.bezierCurveTo(-25,20,-28,-7,-21,-18);ctx.fill();

    for(const side of [-1,1]){ellipse(ctx,12,side*13,3,3.4);ctx.fillStyle='#172d2b';ctx.fill();ellipse(ctx,13,side*13-1,1,1);ctx.fillStyle='#fffae6';ctx.fill();ellipse(ctx,24,side*8,1.1,.8);ctx.fillStyle='#b9988c';ctx.fill();}

    ctx.beginPath();ctx.moveTo(28,-8);ctx.quadraticCurveTo(34,0,28,9);ctx.strokeStyle='#b68e80';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='rgba(255,204,185,.35)';ellipse(ctx,8,-19,8,3);ctx.fill();ellipse(ctx,8,19,8,3);ctx.fill();ctx.restore();

  }

}



class Jellyfish{

  constructor(id){this.id=id;this.vx=0;this.vy=0;this.phase=id*4.8;this.reset();}

  reset(){const positions=[[.86,.77],[.17,.69],[.23,.23],[.78,.24],[.51,.86]],p=positions[this.id];this.x=W*p[0];this.y=H*p[1];this.radius=clamp(W*.029,22,40)*[1,.84,.9,.78,.85][this.id];}

  update(dt,t){let ax=Math.sin(t*.3+this.phase)*3,ay=Math.cos(t*.22+this.phase)*3;const dx=this.x-mouse.x,dy=this.y-mouse.y,d=Math.hypot(dx,dy);if(mouse.active&&d<200&&d>0){ax+=dx/d*(200-d)*.8;ay+=dy/d*(200-d)*.8;}this.vx=(this.vx+ax*dt)*Math.pow(.6,dt);this.vy=(this.vy+ay*dt)*Math.pow(.6,dt);this.x+=this.vx*dt;this.y+=this.vy*dt;if(this.x<30)this.vx+=4;if(this.x>W-30)this.vx-=4;if(this.y<50)this.vy+=4;if(this.y>H-50)this.vy-=4;this.x=clamp(this.x,10,W-10);this.y=clamp(this.y,10,H-10);}

  draw(t){ctx.save();ctx.translate(this.x,this.y);const R=this.radius*(.94+Math.sin(t*2.1+this.phase)*.06);ctx.rotate(Math.sin(t*.3+this.phase)*.3);const hue=this.id%2?'184,231,250':'230,205,250';

    for(let i=0;i<12;i++){const a=i/12*TAU;ctx.beginPath();for(let k=0;k<=18;k++){const s=k/18,r=R*(.5+s*1.5),aa=a+Math.sin(t*1.4+s*6+i)*.15*s;const x=Math.cos(aa)*r,y=Math.sin(aa)*r+s*R*.4;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.strokeStyle=`rgba(${hue},.47)`;ctx.lineWidth=i%2?1.3:.85;ctx.stroke();}

    const glow=ctx.createRadialGradient(0,0,R*.65,0,0,R*1.45);glow.addColorStop(0,`rgba(${hue},.12)`);glow.addColorStop(1,`rgba(${hue},0)`);ctx.fillStyle=glow;ellipse(ctx,0,0,R*1.45,R*1.45);ctx.fill();

    const g=ctx.createRadialGradient(-R*.23,-R*.25,0,0,0,R);g.addColorStop(0,`rgba(${hue},.56)`);g.addColorStop(.55,`rgba(${hue},.28)`);g.addColorStop(.86,`rgba(${hue},.38)`);g.addColorStop(.95,`rgba(${hue},.82)`);g.addColorStop(1,`rgba(${hue},.14)`);ctx.fillStyle=g;ctx.beginPath();for(let i=0;i<=64;i++){const a=i/64*TAU,r=R*(1+Math.sin(a*12+t*.5)*.022);i?ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r):ctx.moveTo(r,0);}ctx.fill();ctx.strokeStyle=`rgba(${hue},.75)`;ctx.lineWidth=1.15;ctx.stroke();

    for(let i=0;i<4;i++){const a=i/4*TAU+t*.08;ellipse(ctx,Math.cos(a)*R*.23,Math.sin(a)*R*.23,R*.24,R*.16,a);ctx.fillStyle=`rgba(${hue},.15)`;ctx.fill();ctx.strokeStyle=`rgba(${hue},.88)`;ctx.lineWidth=1.3;ctx.stroke();}

    for(let i=0;i<16;i++){const a=i/16*TAU;ctx.beginPath();ctx.moveTo(Math.cos(a)*R*.4,Math.sin(a)*R*.4);ctx.quadraticCurveTo(Math.cos(a+.1)*R*.65,Math.sin(a+.1)*R*.65,Math.cos(a)*R*.95,Math.sin(a)*R*.95);ctx.strokeStyle=`rgba(${hue},.27)`;ctx.lineWidth=.7;ctx.stroke();}ctx.beginPath();ctx.ellipse(-R*.12,-R*.12,R*.66,R*.66,0,Math.PI*1.05,Math.PI*1.6);ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1.1;ctx.stroke();ctx.restore();}

}



function resize(){

  const rect=pond.getBoundingClientRect();W=rect.width;H=rect.height;DPR=Math.min(devicePixelRatio||1,1.8);canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);water.resize(W,H);fish.forEach(f=>f.reset());axolotls.forEach(a=>a.reset());jellies.forEach(j=>j.reset());

  if(paused)render(0);

}

for(let i=0;i<5;i++)fish.push(new Koi(i));

for(let i=0;i<3;i++)axolotls.push(new Axolotl(i));for(let i=0;i<5;i++)jellies.push(new Jellyfish(i));

const random=rng(983);for(let i=0;i<45;i++)motes.push({x:random(),y:random(),r:.4+random()*1.2,phase:random()*TAU,depth:random()});

resize();let resizeTimer;addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,150);});



function addRipple(x,y,strength=1){ripples.push({x,y,birth:time,strength});water.ripple(x,y,time,W,H);if(ripples.length>20)ripples.shift();}

function drawRipples(){for(let i=ripples.length-1;i>=0;i--){const r=ripples[i],age=time-r.birth;if(age>3.4){ripples.splice(i,1);continue;}for(let k=0;k<3;k++){const a=age-k*.12;if(a<0)continue;const radius=a*69*r.strength+5;ctx.beginPath();ctx.ellipse(r.x,r.y,radius,radius*.7,0,0,TAU);ctx.strokeStyle=`rgba(220,253,235,${Math.max(0,(1-a/3.4)*.2*r.strength)})`;ctx.lineWidth=1.1;ctx.stroke();ctx.beginPath();ctx.ellipse(r.x+1,r.y+2,radius+2,radius*.7+2,0,0,TAU);ctx.strokeStyle=`rgba(4,45,43,${Math.max(0,(1-a/3.4)*.15)})`;ctx.stroke();}}}

function drawAtmosphere(){for(const p of motes){const x=((p.x*W+Math.sin(time*.08+p.phase)*22)%W+W)%W,y=((p.y*H-time*(1+p.depth))%H+H)%H;ctx.fillStyle=`rgba(239,254,215,${.12+Math.sin(time*.5+p.phase)*.08})`;ellipse(ctx,x,y,p.r,p.r);ctx.fill();}for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];b.life+=.016;b.y-=.2;if(b.life>2){bubbles.splice(i,1);continue;}ctx.strokeStyle=`rgba(235,255,245,${(1-b.life/2)*.55})`;ctx.lineWidth=.7;ellipse(ctx,b.x,b.y,b.r,b.r);ctx.stroke();}}

function render(dt){ctx.clearRect(0,0,W,H);for(const j of jellies){if(dt)j.update(dt,time);j.draw(time);}for(const a of axolotls){if(dt)a.update(dt,time);a.draw(time);}for(const f of fish){if(dt)f.update(dt,time);f.draw(time);}drawRipples();drawAtmosphere();water.render(time);}

function loop(now){const dt=clamp((now-last)/1000,0,.04);last=now;if(!paused&&!document.hidden){time+=dt;render(dt);}requestAnimationFrame(loop);}

requestAnimationFrame(loop);



// Koi follow the normal pointer; jellyfish use the opposite steering force.

pond.addEventListener('pointermove',e=>{

  if(e.target.closest('button,a,dialog')){mouse.active=false;return;}

  mouse.x=e.clientX;mouse.y=e.clientY;mouse.lastMove=time;mouse.active=!paused&&!dialog.open;

  if(mouse.active&&time-lastTrail>.22){addRipple(mouse.x,mouse.y,.25);lastTrail=time;}

});

pond.addEventListener('pointerleave',()=>{mouse.active=false;});

pond.addEventListener('pointerdown',e=>{if(e.target.closest('button,a'))return;mouse.x=e.clientX;mouse.y=e.clientY;mouse.active=!paused;if(!paused){addRipple(mouse.x,mouse.y,1);audio.drop();}if(e.pointerType==='touch'){mouse.lastMove=time;setTimeout(()=>{mouse.active=false;},6500);}});



let toastTimer;function showToast(message){const t=document.querySelector('#toast');t.textContent=message;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),3500);}

function setExploring(value){exploring=value;pond.classList.toggle('exploring',value);document.querySelector('.hero').inert=value;document.querySelector('.nav-shell').inert=value;document.querySelector('#return-button').hidden=!value;document.querySelector('#explore-top span').textContent=value?'Back to Rishith':'Take a breath';if(value){document.querySelector('#return-button').focus({preventScroll:true});showToast(finePointer.matches?'Move your pointer. The koi are curious.':'Touch the water. The koi will come to you.');}else{mouse.active=false;document.querySelector('#explore-top').focus({preventScroll:true});}}

document.querySelectorAll('[data-action="explore"]').forEach(b=>b.addEventListener('click',()=>setExploring(!exploring)));

document.querySelector('[data-action="home"]').addEventListener('click',()=>setExploring(false));



const dialogViews={

  inhabitants:`<div class="dialog-kicker">A SMALL, LIVING WORLD</div><h2 id="dialog-title">Meet the little locals.</h2><p>A few unlikely friends, sharing a little corner of my imagination.</p><div class="inhabitant"><span class="animal-symbol" aria-hidden="true">魚</span><div><h3>The curious koi</h3><p>Five individually patterned swimmers. Move your mouse slowly and watch them follow your pointer.</p></div></div><div class="inhabitant"><span class="animal-symbol" aria-hidden="true">✿</span><div><h3>The rosy axolotls</h3><p>Three gentle explorers with feathery pink gills, tiny paddling feet, and a rather unhurried approach to life. Come closer and they may investigate.</p></div></div><div class="inhabitant"><span class="animal-symbol" aria-hidden="true">◌</span><div><h3>The shy moon jellies</h3><p>Five luminous little daydreams. They drift quietly until your cursor comes close, then gently swim away.</p></div></div><p class="dialog-bottom">An imagined ecosystem. These creatures don’t share a habitat in the wild—here, imagination makes the rules.</p>`,

  story:`<div class="dialog-kicker">A LITTLE CONTEXT</div><h2 id="dialog-title">Imagination,<br>with a pulse.</h2><p>I’m Rishith Raswant. I Make imagination come to life.</p><p>This pond is the beginning of my portfolio: a small world built to be explored, with details that reward a moment of curiosity.</p><p>Move through the water. Let a koi catch up. Find the axolotls. Take your time.</p><p class="dialog-bottom">You’re exploring the first chapter. The rest of the portfolio will grow from here.</p>`,

  guide:`<div class="dialog-kicker">A MOMENT OF DISCOVERY</div><h2 id="dialog-title">Make yourself at home.</h2><ul class="guide-list"><li><strong>Move your pointer</strong> and the curious koi will follow. On a touch screen, tap a spot for them to investigate.</li><li><strong>Click or tap the water</strong> to make ripples.</li><li><strong>Get close to a jellyfish</strong> and watch it drift away.</li><li><strong>Take a breath</strong> hides the introduction so you can enjoy the whole pond.</li><li><strong>Pond ambience</strong> begins with your first click or key press. You can mute it using the small speaker in the navigation. Use pause whenever you prefer a still pond.</li></ul>`

};

let lastFocus;document.querySelectorAll('[data-dialog]').forEach(b=>b.addEventListener('click',()=>{lastFocus=b;document.querySelector('#dialog-content').innerHTML=dialogViews[b.dataset.dialog];dialog.showModal();mouse.active=false;}));

document.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});dialog.addEventListener('close',()=>lastFocus?.focus());



function setPaused(value){paused=value;const b=document.querySelector('#motion-toggle');b.setAttribute('aria-pressed',String(value));b.setAttribute('aria-label',value?'Resume pond animation':'Pause pond animation');b.title=value?'Resume animation':'Pause animation';document.querySelector('#motion-icon').innerHTML=value?'<path d="m9 6 9 6-9 6V6Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>':'<path d="M9 6v12M15 6v12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';if(value){mouse.active=false;}showToast(value?'The pond is resting.':'The pond is alive again.');}

document.querySelector('#motion-toggle').addEventListener('click',()=>setPaused(!paused));

if(reducedMotion.matches){setPaused(true);document.querySelector('#toast').classList.remove('show');}

reducedMotion.addEventListener('change',e=>setPaused(e.matches));





const audio=new PondAudio();

const ambientButton=document.querySelector('#ambient-toggle');

function syncAmbient(){ambientButton.classList.toggle('is-muted',!audio.enabled);ambientButton.setAttribute('aria-pressed',String(!audio.enabled));ambientButton.setAttribute('aria-label',audio.enabled?'Mute pond ambience':'Unmute pond ambience');ambientButton.title=audio.enabled?'Mute pond ambience':'Unmute pond ambience';}

async function startAmbience(e){if(audio.started||e.target.closest?.('#ambient-toggle'))return;try{if(await audio.start()){syncAmbient();document.removeEventListener('pointerdown',startAmbience);document.removeEventListener('keydown',startAmbience);}}catch{/* Retry on the next genuine interaction if a browser blocks audio. */}}

document.addEventListener('pointerdown',startAmbience);

document.addEventListener('keydown',startAmbience);

ambientButton.addEventListener('click',async()=>{try{await audio.toggle();syncAmbient();}catch{showToast('Pond audio isn’t available in this browser.');}});

document.addEventListener('visibilitychange',()=>{if(audio.context){if(document.hidden)audio.context.suspend();else if(audio.enabled)audio.context.resume().catch(()=>{});}});

