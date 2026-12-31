import test from 'node:test';
import assert from 'node:assert/strict';
import {createOnlineMotion,pushOnlinePose,sampleOnlinePose,circuitContactView} from './online-motion.js';
const mix=(a,b,k)=>a+(b-a)*k;
function networkTrace(n,i){
 const spacing=n===2?60:85;let seed=7189+i*115+n;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const poses=[];for(let t=0;t<25000;t+=spacing){
  const upstream=24+rand()*82+(rand()<.08?105:0),downstream=28+rand()*75+(rand()<.08?130:0),poll=rand()*spacing;
  poses.push({arrival:t+upstream+downstream+poll,p:{x:t*.04,z:i*3,y:0,yaw:Math.PI/2,roll:0,boost:false,vx:40,vz:0,circuitAt:t,sampleAt:t+upstream}})
 }
 return poses.sort((a,b)=>a.arrival-b.arrival);
}
function simulate(n,i,near){
 const poses=networkTrace(n,i),m=createOnlineMotion(),state={},out={};
 let latest,x=null,peak=0,reverse=0,holds=0,min=Infinity;
 for(let now=0;now<24500;now+=1000/60){
  while(poses.length&&poses[0].arrival<=now){
   const {p,arrival}=poses.shift();if(pushOnlinePose(m,p,arrival))latest=p;
  }
  const base=sampleOnlinePose(m,now);if(!base)continue;
  const local={x:now*.04-7,z:i*3+2.5},s=near?circuitContactView(state,base,latest,local,now,1/60,out):base;
  if(x===null)x=s.x;
  const before=x;x=mix(x,s.x,1-Math.exp(-32/60));
  if(now>3500){const step=x-before;if(step<0)reverse++;if(Math.abs(step)<.07)holds++;peak=Math.max(peak,Math.abs(step));min=Math.min(min,step)}
 }
 return {peak,reverse,holds,min};
}
for(const n of [2,4])for(const near of [false,true])test(n+' players, '+(near?'near contact':'distant')+', fixed jitter and out-of-order poses stay smooth',()=>{
 for(let i=0;i<n-1;i++){const r=simulate(n,i,near);assert.equal(r.reverse,0);assert.equal(r.holds,0);assert.ok(r.peak<(near?1.2:.85),JSON.stringify(r))}
});
test('sender clock rejects delayed packets and missing timestamps once known, while legacy peer remains supported',()=>{
 const m=createOnlineMotion(),p=(t,x)=>({x,z:0,y:0,yaw:0,roll:0,vx:25,vz:0,circuitAt:t,sampleAt:t+80});
 assert.ok(pushOnlinePose(m,p(100,0),155));
 assert.ok(pushOnlinePose(m,p(160,1.5),235));
 assert.equal(pushOnlinePose(m,{...p(130,.75),sampleAt:280},300),false);
 const lost={...p(120,.5)};delete lost.circuitAt;delete lost.vx;delete lost.vz;
 assert.equal(pushOnlinePose(m,{...lost,sampleAt:310},320),false);assert.equal(m.history.at(-1).x,1.5);
 const legacy=createOnlineMotion();assert.ok(pushOnlinePose(legacy,{...lost,sampleAt:100},120));assert.ok(pushOnlinePose(legacy,{...lost,x:2,sampleAt:160},190));
});
test('velocity-aware interpolation follows a bend and bounded extrapolation stops after prolonged loss',()=>{
 const m=createOnlineMotion(),radius=30,speed=30;
 for(let t=0;t<=600;t+=100){const a=t*.001*speed/radius;pushOnlinePose(m,{x:radius*Math.sin(a),z:radius*(1-Math.cos(a)),y:0,yaw:Math.PI/2-a,roll:0,vx:speed*Math.cos(a),vz:speed*Math.sin(a),sampleAt:t+60,circuitAt:t},t+80)}
 m.delay=100;m.cursor=550;m.lastNow=650;
 const p=sampleOnlinePose(m,650);assert.ok(Math.abs(p.x-radius*Math.sin(.55))<.005);assert.ok(Math.abs(p.z-radius*(1-Math.cos(.55)))<.005);
 let q;for(let t=660;t<1800;t+=1000/60)q={...sampleOnlinePose(m,t)};
 const endpoint=m.history.at(-1);assert.ok(Math.hypot(q.x-endpoint.x,q.z-endpoint.z)<=6.01);
 const held={...sampleOnlinePose(m,1900)};assert.equal(held.x,q.x);assert.equal(held.z,q.z);
});
test('near-contact correction velocity stays bounded when freshness is lost or restored',()=>{
 const state={},base={x:0,y:0,z:0,yaw:0,roll:0},latest={x:10,z:0,y:0,yaw:0,vx:40,vz:0,circuitAt:1000};
 let before=0;for(let i=0;i<60;i++){
  const p=circuitContactView(state,base,i<30?latest:null,{x:10,z:1},1000+i*16,1/60);
  assert.ok(Math.abs(p.x-before)<=.301);
  before=p.x;
 }
});
