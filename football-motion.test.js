import test from 'node:test';import assert from 'node:assert/strict';
import {captureMatchPose,interpolateMatchPose,SnapshotInterpolator} from './football-motion.js';
const state=(tick,phase='play',yaw=3.1)=>({tick,phase,phaseTime:3,ball:{x:tick,z:0,rollX:tick/10,netBack:tick/100},cars:[{id:'a',x:tick,z:0,yaw,charge:tick}]});
test('solo interpolation smooths between simulation ticks, wraps angle, never mutates state',()=>{
 const a=state(10),b=state(11,'play',-3.1),snap=captureMatchPose(a),original=JSON.stringify(b),r=interpolateMatchPose(snap,b,.5,b);
 assert.equal(r.cars[0].x,10.5);assert.equal(r.tick,10.5);assert.ok(Math.abs(r.cars[0].yaw-Math.PI)<.01);assert.equal(JSON.stringify(b),original);assert.equal(interpolateMatchPose(b,state(12,'countdown'),.1).phase,'countdown')
});
test('network rendering does not jump backwards across irregular packet arrivals or interpolate a kickoff reset',()=>{
 const i=new SnapshotInterpolator();let last=0,packets=0;
 const arrivals=[0,51,111,166,210,290,350,390,455,500,550,623,650,715,780];
 for(let now=0;now<780;now+=7){
  while(packets<arrivals.length&&arrivals[packets]<=now){i.push(state(100+packets*3),arrivals[packets]);packets++}
  const s=i.sample(now);assert.ok(s.tick>=last);assert.ok(s.tick<=100+(packets-1)*3);assert.ok(Number.isFinite(s.ball.x));last=s.tick;
 }
 i.push(state(150,'countdown'),780);assert.equal(i.sample(781).tick,150);assert.equal(i.sample(781).phase,'countdown');
});

import {createMatch,stepMatch,setInput,matchSnapshot} from './online-relay/football-engine.js';
test('adaptive jitter buffer keeps authoritative moving cars and ball smooth on delayed/bunched relay snapshots',()=>{
 const sim=createMatch([{id:'r',name:'Red',team:'red',car:'focus'},{id:'b',name:'Blue',team:'blue',car:'fiesta'}],{duration:60,teamSize:1});
 while(sim.phase!=='play')stepMatch(sim);
 const queue=[],jitter=[0,7,29,0,9,88,2,34,0,16,40,5],motion=new SnapshotInterpolator();
 for(let frame=0;frame<600;frame++){
  setInput(sim,'r',{throttle:1,steer:Math.sin(frame/120)*.5});setInput(sim,'b',{throttle:1,steer:-Math.sin(frame/100)*.4});
  stepMatch(sim);
  if(frame%3===0){const s=matchSnapshot(sim);queue.push({s,at:frame*1000/60+jitter[(frame/3)%jitter.length]});}
 }
 queue.sort((a,b)=>a.at-b.at);
 let prev=-Infinity,latest=null,n=0,frozen=0,steps=0,sum=0;
 for(let now=0;now<9600;now+=1000/60){
  while(queue[n]&&queue[n].at<=now){const {s,at}=queue[n++];motion.push(s,at);if(!latest||s.tick>=latest.tick)latest=s;}
  const r=motion.sample(now);if(!r)continue;
  assert.ok(r.tick>=prev&&r.tick<=latest.tick);assert.equal(r.phase,latest.phase);assert.deepEqual(r.score,latest.score);
  assert.ok([r.ball,...r.cars].every(c=>Number.isFinite(c.x)&&Number.isFinite(c.z)));
  if(now>500&&r.phase==='play'&&Number.isFinite(prev)){if(r.tick===prev)frozen++;sum+=(r.tick-prev-1)**2;steps++;}
  prev=r.tick;
 }
 assert.ok(steps>300);assert.ok(frozen<steps*.025,'Fewer than 2.5% of render frames are stalled');assert.ok(Math.sqrt(sum/steps)<.4,'Bounded frame pacing deviation');
 const end=latest.tick,motionPhase=latest.phase;motion.push({...latest,tick:end-4,phase:'countdown'},10000);assert.equal(motion.sample(10000).phase,motionPhase);
 motion.push({...latest,tick:end+1,phase:'countdown'},10001);assert.equal(motion.sample(10001).tick,end+1);assert.equal(motion.sample(10001).phase,'countdown');
 motion.clear();motion.push({...latest,tick:0,phase:'countdown'},11000);assert.equal(motion.sample(11001).tick,0);
});

test('bursty reliable mobile packets retain continuous authoritative playback at two- and four-player cadence',()=>{
 const traces=[
  [40,[35,45,75,30,40,220,35,41,80,36,130,31,48,28,35,170,45,36]],
  [85,[45,65,40,130,43,240,51,75,43,130,55,43,170,34]],
  [85,[40,45,40,50,45,40,390,42,45,40,48,43,40,42,40,45,40,40]]
 ];
 for(const [interval,jitter] of traces){
  let packets=[],at=0,lastArrival=0;
  for(let t=0;t<30000;t+=interval){
   // WebSocket is ordered: a delayed packet can cause a burst of subsequent
   // packets to arrive together instead of pristine regular frame spacing.
   lastArrival=Math.max(lastArrival,t+jitter[packets.length%jitter.length]);
   packets.push({at:lastArrival,state:state(Math.round(t*.06))});
  }
  const motion=new SnapshotInterpolator();let prev=null,latest=null,held=0,count=0,maxGap=0,run=0;
  for(let now=0;now<29500;now+=1000/60){
   while(packets[at]?.at<=now){latest=packets[at].state;motion.push(latest,packets[at++].at)}
   const render=motion.sample(now);if(!render)continue;
   assert.ok(render.tick<=latest.tick+1e-8);
   if(prev!==null&&now>1000){
    const d=render.tick-prev;assert.ok(d>=-1e-8&&d<=1.161);
    count++;if(d<.01){held++;run++}else run=0;maxGap=Math.max(maxGap,run);
   }
   prev=render.tick;
  }
  assert.ok(count>1500);assert.ok(held/count<.01,`excess held frames at ${interval}ms: ${held}/${count}`);
  assert.ok(maxGap<=2,`visible freeze at ${interval}ms: ${maxGap} frames`);
 }
});
