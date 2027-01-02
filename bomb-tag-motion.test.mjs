import test from 'node:test';import assert from 'node:assert/strict';
import {createBombMotion,reconcileBombMotion,sampleBombLocal,sampleBombPeer} from './bomb-tag-motion.js';
import {createBombTag,advanceBombTag,bombTagSnapshot,bombInput,KEYS,STEP} from './bomb-tag-engine.js';
const roster=Array.from({length:4},(_,i)=>({id:'p'+i,car:'mini'}));
const clone=m=>structuredClone(bombTagSnapshot(m));
const car=(m,id='p0')=>m.cars.find(c=>c.id===id);
test('fresh fixed-step prediction responds immediately; duplicate authority cannot drag steering or speed backwards',()=>{
 const m=createBombTag(roster,0,0),c=car(m);Object.assign(c,{x:0,z:-5,yaw:0,speed:10,steer:0});
 const state=createBombMotion(),snap=clone(m);reconcileBombMotion(state,snap,'p0',0,KEYS.GAS|KEYS.LEFT);
 let prev=sampleBombLocal(state,snap,'p0',0,KEYS.GAS|KEYS.LEFT,0);
 for(let t=1000/60;t<=250;t+=1000/60){
  reconcileBombMotion(state,snap,'p0',t,KEYS.GAS|KEYS.LEFT); // identical source time repeated
  const p=sampleBombLocal(state,snap,'p0',t,KEYS.GAS|KEYS.LEFT,1/60);
  assert.ok(p.yaw>=prev.yaw-1e-8);assert.ok(p.speed>=prev.speed-1e-8);prev=p;
 }
 assert.ok(prev.yaw>.25&&prev.speed>13.3);
 assert.deepEqual(snap,clone(m),'client must never mutate authoritative car or tags');
});
test('authoritative corrections never snap the local pose and converge gradually',()=>{
 const m=createBombTag(roster,0,0);Object.assign(car(m),{x:0,z:0,yaw:0,speed:5,steer:0});
 const state=createBombMotion();reconcileBombMotion(state,clone(m),'p0',0,0);
 const a=sampleBombLocal(state,clone(m),'p0',100,0,0);
 m.at=100;Object.assign(car(m),{x:1.8,z:.4,yaw:.4,speed:2});
 reconcileBombMotion(state,clone(m),'p0',100,0);
 const b=sampleBombLocal(state,clone(m),'p0',100,0,0);
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.00001);assert.ok(Math.abs(a.yaw-b.yaw)<.00001);
 const start=Math.hypot(state.correction.x,state.correction.z);
 let last=b;
 for(let t=100+1000/60;t<=1700;t+=1000/60){
  if(Math.round((t-100)*60/1000)%6===0){advanceBombTag(m,t);reconcileBombMotion(state,clone(m),'p0',t,0)}
  const p=sampleBombLocal(state,clone(m),'p0',t,0,1/60);
  assert.ok(Math.hypot(last.x-p.x,last.z-p.z)<.35,'no snap across collision');last=p;
 }
 assert.ok(Math.hypot(state.correction.x,state.correction.z)<start*.8);
});
test('remote timestamp buffer remains monotonic under noisy three/four-racer snapshot arrivals',()=>{
 for(const humans of [3,4]){
  const m=createBombTag(roster,0,0),state=createBombMotion();let next=0,last=null,samples=0,max=0;
  const packets=Array.from({length:52},(_,i)=>({at:i*100,arrival:i*100+[35,155,50,100,70,130,40][i%7]})).sort((a,b)=>a.arrival-b.arrival);
  const dt=1000/60;
  for(let now=0;now<=5100;now+=dt){
   while(next<packets.length&&packets[next].arrival<=now){
    const {at}=packets[next++];if(at<m.at)continue;m.at=at;
    for(let i=0;i<4;i++)Object.assign(m.cars[i],{x:-15+i*3,z:-18+at*.004,yaw:0,speed:4,steer:0});reconcileBombMotion(state,clone(m),'p0',now,0);
   }
   if(now<700)continue;
   for(let i=1;i<humans;i++){
    const p=sampleBombPeer(state,m.cars[i],now);
    if(i===1){if(last){const delta=p.z-last.z;assert.ok(delta>=-.00001,'remote moved backwards');max=Math.max(max,delta);samples++}last={...p}}
   }
  }
  assert.ok(samples>200);assert.ok(max<.15,'position step '+max);
 }
});
test('three and four drivers use unchanged tag/wreck/fuse authority with delayed snapshots',()=>{
 for(const humans of [3,4]){
  const m=createBombTag(roster,0,0),clients=Array.from({length:humans},()=>createBombMotion());
  const bots=humans===3?['p3']:[],dt=1000/60;let latest=clone(m),maxStep=0,prev=null,delayed=[];
  for(let t=0;t<=12000;t+=dt){
   for(let i=0;i<humans;i++){
    const mask=KEYS.GAS|((Math.floor(t/800)+i)%3===0?KEYS.RIGHT:(Math.floor(t/800)+i)%3===1?KEYS.LEFT:0);
    // 80 ms-ish control cadence with an upstream delay.
    if(Math.round(t/dt)%5===0)delayed.push({due:t+35+(i*19)%40,id:'p'+i,mask});
    if(t>0)sampleBombLocal(clients[i],latest,'p'+i,t,mask,1/60);
   }
   advanceBombTag(m,t,bots);
   for(const q of delayed.filter(q=>q.due<=t))bombInput(m,q.id,q.mask,t);
   delayed=delayed.filter(q=>q.due>t);
   if(Math.round(t/dt)%7===0){
    latest=clone(m);
    for(let i=0;i<humans;i++)reconcileBombMotion(clients[i],latest,'p'+i,t,KEYS.GAS);
    assert.deepEqual(latest,clone(m));
   }
   const p=sampleBombLocal(clients[0],latest,'p0',t,KEYS.GAS,0);
   if(prev&&t>1000){const step=Math.hypot(p.x-prev.x,p.z-prev.z);maxStep=Math.max(maxStep,step)}
   prev={...p};assert.ok(Number.isFinite(p.x+p.z+p.yaw));
  }
  // Bounds permit ordinary sharp physical impacts but prevent huge
  // asynchronous teleports caused by stale snapshots.
  assert.ok(maxStep<2.5,'largest display jump '+maxStep);
  assert.equal(m.deadline,20000);
 }
});

test('450ms RTT: own steering stays responsive between packets and cannot reverse against a held turn',()=>{
 const m=createBombTag(roster,0,0),c=car(m);Object.assign(c,{x:0,z:-5,yaw:0,speed:7,steer:0}); 
 const motion=createBombMotion(),snap=clone(m);
 reconcileBombMotion(motion,snap,'p0',0,KEYS.GAS|KEYS.LEFT,450);
 let old=sampleBombLocal(motion,snap,'p0',0,KEYS.GAS|KEYS.LEFT,0);
 for(let i=1;i<=36;i++){
  const t=i*1000/60,p=sampleBombLocal(motion,snap,'p0',t,KEYS.GAS|KEYS.LEFT,1/60);
  assert.ok(p.yaw>old.yaw,'held steering must not pause or reverse at '+t);
  assert.ok(Math.hypot(p.x-old.x,p.z-old.z)>.04,'local car froze at '+t);
  old=p;
 }
 assert.ok(old.yaw>1 && old.speed>12);
 // A late authoritative packet still driving straight must not pull
 // that visible car backwards or undo the held steering at packet receipt.
 m.at=100;Object.assign(c,{x:0,z:-4.2,yaw:0,speed:8,steer:0});
 reconcileBombMotion(motion,clone(m),'p0',600,KEYS.GAS|KEYS.LEFT,450);
 const immediate=sampleBombLocal(motion,clone(m),'p0',600,KEYS.GAS|KEYS.LEFT,0);
 assert.deepEqual(immediate,old);
 const next=sampleBombLocal(motion,clone(m),'p0',617,KEYS.GAS|KEYS.LEFT,1/60);
 assert.ok(next.yaw>old.yaw);
});
