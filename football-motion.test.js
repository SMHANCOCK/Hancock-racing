import test from 'node:test';import assert from 'node:assert/strict';
import {captureMatchPose,interpolateMatchPose,SnapshotInterpolator,LocalFootballFeedback,footballTrialPacing,footballInputChanged,footballBoostGauge,footballBoostDispatchDelay} from './football-motion.js';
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

import {createMatch,stepMatch,setInput,matchSnapshot,FOOTBALL_DRIVE} from './online-relay/football-engine.js';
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

test('approved ball smoothing is default, with an explicit temporary legacy override',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const shell=readFileSync('play.html','utf8'),client=readFileSync('car-football.js','utf8');
 const setup=shell.split('\n').find(l=>l.startsWith('try{if(new URLSearchParams(location.search).get(\'ballSmooth\')'));
 const choice=client.split('\n').filter(l=>l.startsWith('function footballSmoothEnabled(')||l.startsWith('let ballSmooth=')).join('\n');
 const poll=client.slice(client.indexOf('function pollFootball(){'),client.indexOf('\npollFootball();'));
 const entries=new Map(),sessionStorage={getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
 for(const [search,expected] of [['',true],['?ballSmooth=0',false],['',true],['?ballSmooth=1',true]]){
  runInNewContext(setup,{URLSearchParams,location:{search},sessionStorage});
  const calls=[],ctx={URLSearchParams,location:{search:''},entryParams:new URLSearchParams(''),sessionStorage,performance:{now:()=>100},mode:'online',screen:'match',transport:{},room:{round:1,players:[{},{}]},transitioning:false,returnRequested:false,multiplayerCadence:()=>({interval:40,maxInFlight:5}),footballTrialPacing,lastTrialInput:null,roundTrip:50,integrated:true,errorCount:0,pending:0,lastPoll:0,latest:{tick:123},cachedReplay:null,control:()=>({}),request:(a,d)=>calls.push(d),setTimeout:()=>1,footballPollTimer:0};
  runInNewContext(choice+'\n'+poll+'\npollFootball();',ctx);
  assert.equal(calls.length,1);assert.equal(Object.hasOwn(calls[0],'ballPathSince'),expected);assert.equal(Object.hasOwn(calls[0],'localPrediction'),false);if(expected)assert.equal(calls[0].ballPathSince,123);
 }
});

test('trial recovers from the 2.7 second playback backlog seen on a healthy connection',()=>{
 const normal=new SnapshotInterpolator(),trial=new SnapshotInterpolator({boundedPlayback:true});
 // A suspended/delayed renderer receives healthy new packets again while
 // still showing a very old pose. Reproduce the captured 2693 ms buffer.
 for(let t=0;t<=180;t+=4){const now=t*1000/60+18;normal.push(state(100+t),now);trial.push(state(100+t),now)}
 for(const m of [normal,trial]){m.tick=118.4;m.lastTime=3018-1000/60;m.offset=18-100*1000/60+2500;m.rate=.84}
 const before=normal.sample(3018),after=trial.sample(3018);
 const old=(280-before.tick)*1000/60,newBuf=(280-after.tick)*1000/60;
 assert.ok(old>2400,`old ${old}`);assert.ok(newBuf<240,`trial ${newBuf}`);assert.ok(trial.peakBuffer>=2693-1);assert.equal(trial.recoveries,1);assert.equal(trial.playRecoveries,1);assert.equal(trial.lastRecovery.phase,'play');
 let prev=after.tick,peak=0;
 for(let t=181;t<900;t++){
  const now=t*1000/60+18;if(t%4===0)trial.push(state(100+t),now);
  const out=trial.sample(now);assert.ok(out.tick>=prev);assert.ok(out.tick<=trial.samples.at(-1).tick);prev=out.tick;
  peak=Math.max(peak,(trial.samples.at(-1).tick-out.tick)*1000/60);
 }
 assert.ok(peak<350);assert.equal(trial.recoveries,1);console.log('Captured backlog recovered:',Math.round(old),'ms →',Math.round(newBuf),'ms; subsequent peak',Math.round(peak),'ms');
 trial.push(state(1000,'countdown'),16000);assert.equal(trial.sample(16000).phase,'countdown');assert.equal(trial.recoveries,1);trial.clear();assert.equal(trial.recoveries,0);
});

test('normal and experimental playback match exactly on ordinary packet jitter without triggering recovery',()=>{
 const a=new SnapshotInterpolator(),b=new SnapshotInterpolator({boundedPlayback:true});
 const jitter=[18,24,36,18,25,18,55,20,30,22];let next=0;
 for(let now=0;now<20000;now+=1000/120){while(next*50+jitter[next%jitter.length]<=now){let at=next*50+jitter[next%jitter.length],s=state(100+3*next++);a.push(s,at);b.push(s,at)}const x=a.sample(now),y=b.sample(now);assert.deepEqual(x,y)}
 assert.equal(b.recoveries,0);assert.ok(b.peakBuffer<350);
});

test('phone display pause with live incoming snapshots resumes immediately without old frame debt',()=>{
 const a=new SnapshotInterpolator(),b=new SnapshotInterpolator({boundedPlayback:true});let now=0;
 for(let tick=100;tick<800;tick++){
  now=(tick-100)*1000/60;
  if(tick%3===1){a.push(state(tick),now);b.push(state(tick),now)}
  if(tick>=250&&tick<410)continue;
  const x=a.sample(now),y=b.sample(now),newest=b.samples.at(-1).tick;
  if(tick===410){assert.ok(newest-x.tick>125);assert.ok(newest-y.tick<=14);assert.equal(b.recoveries,1)}
  if(tick>=410)assert.ok(newest-y.tick<=21);
 }
 assert.equal(b.recoveries,1);
});

test('trial retains ordinary adaptive buffering during repeated 390ms network bursts',()=>{
 const a=new SnapshotInterpolator(),b=new SnapshotInterpolator({boundedPlayback:true});const jitter=[40,45,40,50,45,40,390,42,45,40,48,43,40,42,40,45,40,40];
 const packets=[];let last=0,i=0;for(let t=0;t<30000;t+=85){last=Math.max(last,t+jitter[packets.length%jitter.length]);packets.push({at:last,state:state(Math.round(t*.06))})}
 for(let now=0;now<29500;now+=1000/60){while(packets[i]?.at<=now){const p=packets[i++];a.push(p.state,p.at);b.push(p.state,p.at)}assert.deepEqual(a.sample(now),b.sample(now))}
 assert.equal(b.recoveries,0);
});

test('trial prevents accumulated frame debt and avoids fallback during repeated 400ms display pauses',()=>{
 const m=new SnapshotInterpolator({boundedPlayback:true});let max=0,prev=-1;
 for(let tick=0;tick<1800;tick++){
  const now=tick*1000/60;if(tick%3===0)m.push(state(tick),now);
  // The network remains healthy while the phone occasionally cannot paint.
  if(now>2000&&now<18000&&(now-2000)%1000<400)continue;
  const s=m.sample(now),newest=m.samples.at(-1).tick;
  assert.ok(s.tick>=prev&&s.tick<=newest);prev=s.tick;max=Math.max(max,(newest-s.tick)*1000/60);
 }
 assert.equal(m.recoveries,0);assert.ok(max<160,`maximum visible backlog ${max}ms`);
 console.log('Repeated display stalls: zero hard recoveries; visible buffer peak',Math.round(max),'ms');
});

test('trial detects recovered low latency instead of retaining the stale clock epoch',()=>{
 const m=new SnapshotInterpolator({boundedPlayback:true}),packets=[];let last=0,i=0,total=0,n=0;
 for(let t=0;t<20000;t+=50){last=Math.max(last,t+(t<6000?240:18));packets.push({at:last,state:state(Math.round(t*.06))})}
 for(let t=0;t<19900;t+=1000/60){while(packets[i]?.at<=t){const p=packets[i++];m.push(p.state,p.at)}const s=m.sample(t);if(!s||t<8000)continue;total+=(m.samples.at(-1).tick-s.tick)*1000/60;n++}
 assert.equal(m.recoveries,0);assert.ok(total/n<90,`average recovered buffer ${total/n}ms`);
});

test('optional steering feedback reacts before any network packet and preserves all authoritative positions',()=>{
 const f=new LocalFootballFeedback(),me={id:'me',x:0,z:0,yaw:0,vx:0,vz:14},other={id:'other',x:18,z:10,yaw:0,vx:0,vz:0},s={tick:10,phase:'play',ball:{x:15,z:0},cars:[me,other],score:{red:0,blue:0}};
 const base=JSON.stringify(s),r=f.sample(s,s,'me',{steer:1,throttle:1},1000,66);
 assert.ok(r.cars[0].yaw<-.025,'first frame responds to held turn');assert.equal(r.cars[0].x,me.x);assert.equal(r.cars[0].z,me.z);assert.equal(r.cars[1],other);assert.equal(r.ball,s.ball);assert.equal(JSON.stringify(s),base);
 const near={...s,ball:{x:2,z:0}};for(let i=0;i<20;i++)assert.ok(Math.abs(f.sample(near,near,'me',{steer:1,throttle:1},1020+i*16,66).cars[0].yaw)<=.085);
 assert.equal(f.sample({...s,phase:'goal'},s,'me',{steer:1},2000,66).cars[0].yaw,0);
 f.clear();assert.ok(f.sample(s,s,'me',{steer:1,throttle:-1},3000,66).cars[0].yaw<0,'forward momentum controls turn until actually reversing');
 const rev={...s,cars:[{...me,vz:-6},other]};f.clear();assert.ok(f.sample(rev,rev,'me',{steer:1,throttle:-1},3000,66).cars[0].yaw>0);
});

test('trial uses quicker bounded full-room poll pace and sends steering changes ahead of normal timers',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 assert.deepEqual(footballTrialPacing(4,66),{interval:50,maxInFlight:3});assert.equal(footballTrialPacing(4,300).interval,120);
 const source=readFileSync('car-football.js','utf8');const urgent=source.slice(source.indexOf('function sendTrialInput('),source.indexOf('function loop(now)'));
 const calls=[],ctx={ballSmooth:true,mode:'online',screen:'match',latest:{phase:'play',tick:100},transport:{},room:{round:1},transitioning:false,returnRequested:false,pending:0,lastPoll:100,lastTrialInput:{steer:0,throttle:0},footballInputChanged,control:()=>({steer:1,throttle:1}),cachedReplay:null,request:(a,d)=>calls.push([a,d])};
 runInNewContext(urgent,ctx);ctx.sendTrialInput(131,{steer:1,throttle:1});assert.equal(calls.length,1);assert.equal(calls[0][1].input.steer,1);ctx.sendTrialInput(150,{steer:-1,throttle:1});assert.equal(calls.length,1,'rate limit');ctx.pending=3;ctx.sendTrialInput(170,{steer:-1,throttle:1});assert.equal(calls.length,1,'inflight limit');ctx.pending=0;ctx.ballSmooth=false;ctx.sendTrialInput(200,{steer:-1,throttle:1});assert.equal(calls.length,1,'never alters ordinary player input');
});

test('trial boost gauge anticipates the actual accelerator arrival without awarding a boost',()=>{
 const d=FOOTBALL_DRIVE,rate=d.chargeRate+d.steerCharge,at=t=>Math.min(100,Math.max(0,t)*rate/1000),gas={steer:1,throttle:0,brake:false};
 for(const rtt of [40,66,99,120]){
  let proposed=null,old=null;
  for(let now=0;now<600;now+=1000/60){
   const tickMs=Math.floor((now-rtt/2)/50)*50;if(tickMs<0)continue;
   const car={id:'me',drifting:true,charge:at(tickMs),boost:0,overheat:0,vx:0,vz:14},latest={phase:'play',cars:[car]},copy=JSON.stringify(latest);
   const gauge=footballBoostGauge(latest,'me',gas,now,tickMs+rtt/2,rtt,d);
   assert.equal(JSON.stringify(latest),copy);assert.equal(gauge.boost,0);assert.equal(gauge.overheat,0);
   if(proposed===null&&gauge.charge>=d.blueMin&&gauge.charge<=d.blueMax)proposed=at(now+rtt/2);
   const delayed=at(now-rtt/2-106);if(old===null&&delayed>=d.blueMin&&delayed<=d.blueMax)old=at(now+rtt/2);
  }
  assert.ok(proposed>=d.blueMin&&proposed<=d.blueMax,`RTT ${rtt}: actual arrival charge ${proposed}`);assert.ok(old>d.blueMax,`old meter charge ${old}`);
  console.log('RTT',rtt,'ms, previous arrival charge',Math.round(old),'→ forecast',Math.round(proposed),'(blue 68–84)');
 }
 const car={id:'me',drifting:true,charge:45,boost:0,overheat:0,vx:0,vz:14},latest={phase:'play',cars:[car]};
 assert.equal(footballBoostGauge(latest,'me',{...gas,throttle:1},500,450,99,d),car);assert.equal(footballBoostGauge(latest,'me',{...gas,steer:0},500,450,99,d),car);assert.equal(footballBoostGauge({...latest,phase:'goal'},'me',gas,500,450,99,d),null);
});


test('trial meter accounts for packet-specific travel and the next eligible accelerator send',()=>{
 const d=FOOTBALL_DRIVE,rate=d.chargeRate+d.steerCharge,car={id:'me',drifting:true,charge:51,boost:0,overheat:0,vx:0,vz:14,yaw:0};
 const latest={phase:'play',cars:[car]},input={steer:1,throttle:0,brake:false};
 // Snapshot travelled 35ms, the next send takes 25ms one way, and a fresh
 // poll just sent means a 16ms gate. The player sees exactly the charge
 // predicted for the real release tick instead of the earlier charge.
 const wait=footballBoostDispatchDelay(1000,1000,1,50);
 assert.equal(wait,16);
 const actual=51+(35+25+16+15)*rate/1000;
 const gauge=footballBoostGauge(latest,'me',input,1000,985,50,d,{snapshotRtt:70,dispatchDelay:wait});
 assert.ok(Math.abs(gauge.charge-actual)<1e-8);
 assert.equal(gauge.boost,0);
 assert.equal(footballBoostDispatchDelay(1030,1000,3,100),50);
 assert.equal(footballBoostDispatchDelay(1030,1000,1,100),0);
 assert.equal(footballBoostGauge({...latest,cars:[{...car,vx:14,vz:0}]},'me',input,1000,985,50,d).charge,51,'lateral speed does not imply a valid forward drift');
});

test('only a confirmed drift accelerator rising edge uses the shorter dispatch gate',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const source=readFileSync('car-football.js','utf8'),urgent=source.slice(source.indexOf('function sendTrialInput('),source.indexOf('function loop(now)'));
 const calls=[],ctx={you:'me',ballSmooth:true,mode:'online',screen:'match',latest:{phase:'play',tick:100,cars:[{id:'me',drifting:true}]},transport:{},room:{round:1},transitioning:false,returnRequested:false,pending:0,lastPoll:100,lastTrialInput:{steer:1,throttle:0},footballInputChanged,control:()=>({steer:1,throttle:1}),cachedReplay:null,request:(a,d)=>calls.push([a,d])};
 runInNewContext(urgent,ctx);
 ctx.sendTrialInput(115,{steer:1,throttle:1});assert.equal(calls.length,0);
 ctx.sendTrialInput(116,{steer:1,throttle:1});assert.equal(calls.length,1);
 ctx.sendTrialInput(133,{steer:-1,throttle:1});assert.equal(calls.length,1);
 ctx.sendTrialInput(149,{steer:-1,throttle:1});assert.equal(calls.length,2);
 ctx.lastTrialInput={steer:1,throttle:0};ctx.latest.cars[0].drifting=false;
 ctx.sendTrialInput(165,{steer:1,throttle:1});assert.equal(calls.length,2,'no shorter gate outside the drift');
});
