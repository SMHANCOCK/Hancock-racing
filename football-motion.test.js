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

test('steady playout clock avoids packet-by-packet speed pulses on ordinary jitter',()=>{
 const packets=[],interval=40,jitter=[35,45,75,30,40,90,35,41,80,36,60,31,48,28,35,70,45,36];
 let lastArrival=0;
 for(let t=0;t<30000;t+=interval){
  lastArrival=Math.max(lastArrival,t+jitter[packets.length%jitter.length]);
  packets.push({at:lastArrival,state:state(Math.round(t*.06))});
 }
 const motion=new SnapshotInterpolator();let i=0,prev=null,previousStep=null,n=0,squared=0,lag=0;
 for(let now=0;now<29500;now+=1000/60){
  while(packets[i]?.at<=now){const p=packets[i++];motion.push(p.state,p.at)}
  const s=motion.sample(now);if(!s)continue;
  if(now>1000&&prev!==null){const step=s.tick-prev;if(previousStep!==null){squared+=(step-previousStep)**2;n++;lag+=now-s.tick*1000/60}previousStep=step}
  prev=s.tick;
 }
 assert.ok(n>1500);assert.ok(Math.sqrt(squared/n)<.065,'packet-to-packet speed variation');assert.ok(lag/n<170,'bounded average playout lag');
});

test('network velocity interpolation follows a curve without changing offline poses or overshooting impacts',()=>{
 const span=6,seconds=span/60,omega=3,radius=12,pose=at=>({x:radius*Math.sin(at*omega),z:radius*(1-Math.cos(at*omega)),vx:radius*omega*Math.cos(at*omega),vz:radius*omega*Math.sin(at*omega),yaw:at*omega});
 const a={...state(0),ball:pose(0),cars:[{id:'a',...pose(0)}]},b={...state(span),ball:pose(seconds),cars:[{id:'a',...pose(seconds)}]};
 const expected=pose(seconds/2),linear=interpolateMatchPose(a,b,.5,b),curved=interpolateMatchPose(a,b,.5,b,true);
 for(const k of ['ball','cars']){const x=k==='cars'?curved[k][0]:curved[k],y=k==='cars'?linear[k][0]:linear[k];assert.ok(Math.hypot(x.x-expected.x,x.z-expected.z)<Math.hypot(y.x-expected.x,y.z-expected.z)*.08)}
 const impact={...b,ball:{...b.ball,vx:-15,vz:-3},cars:[{...b.cars[0],vx:-15,vz:-3}]};
 const safe=interpolateMatchPose(a,impact,.5,impact,true);assert.deepEqual(safe,interpolateMatchPose(a,impact,.5,impact));
 assert.deepEqual(interpolateMatchPose(a,b,0,b,true).ball,{...b.ball,x:a.ball.x,z:a.ball.z,rollX:0,rollZ:0,netBack:0,netSide:0,netX:0,netZ:0});
});

test('online ball follows precise relay substeps through a bounce instead of cutting across it',()=>{
 const players=[{id:'r',name:'Red',team:'red',car:'focus'},{id:'b',name:'Blue',team:'blue',car:'fiesta'}];
 const sim=createMatch(players,{duration:60,teamSize:1});sim.trackBallPath=true;while(sim.phase!=='play')stepMatch(sim);
 // Make a fast ball rebound in the middle of an 8-tick (congested) poll gap.
 Object.assign(sim.ball,{x:25,z:1,vx:39,vz:1});
 const a=matchSnapshot(sim),truth=new Map([[sim.tick,{...sim.ball}]]);
 for(let k=0;k<8;k++){stepMatch(sim);truth.set(sim.tick,{...sim.ball})}
 const b=matchSnapshot(sim,null,{compact:true,ballPathSince:a.tick});
 assert.equal(b.ballPath.length,7);assert.equal(matchSnapshot(sim).ballPath,undefined);
 const original=JSON.stringify(b),m=new SnapshotInterpolator();m.push(a,0);m.push(b,134);
 let oldError=0,newError=0;
 for(let tick=a.tick+1;tick<b.tick;tick++){
  m.tick=tick;m.lastTime=134;
  const actual=truth.get(tick),old=interpolateMatchPose(a,b,(tick-a.tick)/(b.tick-a.tick),b,true).ball,now=m.sample(134).ball;
  oldError+=Math.hypot(actual.x-old.x,actual.z-old.z);newError+=Math.hypot(actual.x-now.x,actual.z-now.z);
 }
 assert.ok(oldError>1,`baseline interpolation error ${oldError}`);assert.ok(newError<.01,`new exact path error ${newError}`);
 assert.equal(JSON.stringify(b),original);assert.ok(b.ballPath.length<=24);console.log('Ball rebound total position error:',oldError.toFixed(3),'→',newError.toFixed(3));
 // A kickoff reset must not carry any previous trajectory into the next play.
 sim.phase='countdown';sim.phaseTime=0;stepMatch(sim);assert.equal(matchSnapshot(sim).ballPath,undefined);
});

test('experimental ball smoothing is opt-in for the current launch only',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const shell=readFileSync('play.html','utf8'),client=readFileSync('car-football.js','utf8');
 const setup=shell.split('\n').find(l=>l.startsWith('try{if(new URLSearchParams(location.search).get(\'ballSmooth\')'));
 const choice=client.split('\n').find(l=>l.startsWith('let ballSmooth='));
 const poll=client.slice(client.indexOf('function pollFootball(){'),client.indexOf('\npollFootball();'));
 const entries=new Map(),sessionStorage={getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
 for(const [search,expected] of [['',false],['?ballSmooth=1',true],['',false]]){
  runInNewContext(setup,{URLSearchParams,location:{search},sessionStorage});
  const calls=[],ctx={URLSearchParams,entryParams:new URLSearchParams(''),sessionStorage,performance:{now:()=>100},mode:'online',screen:'match',transport:{},room:{round:1,players:[{},{}]},transitioning:false,returnRequested:false,multiplayerCadence:()=>({interval:40,maxInFlight:5}),roundTrip:50,integrated:true,errorCount:0,pending:0,lastPoll:0,latest:{tick:123},cachedReplay:null,control:()=>({}),request:(a,d)=>calls.push(d),setTimeout:()=>1,footballPollTimer:0};
  runInNewContext(choice+'\n'+poll+'\npollFootball();',ctx);
  assert.equal(calls.length,1);assert.equal(Object.hasOwn(calls[0],'ballPathSince'),expected);if(expected)assert.equal(calls[0].ballPathSince,123);
 }
});
