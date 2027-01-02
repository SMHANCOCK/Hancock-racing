import test from 'node:test';import assert from 'node:assert/strict';
import {createBombCueTracker,playTntBeep,playGhostFlight,renderGhostFlight,GHOST_WING_RATE,GHOST_FLIGHT_END} from './bomb-tag-audio.js';
import {createBombTag,advanceBombTag,ELIMINATION_MS} from './bomb-tag-engine.js';
const roster=Array.from({length:4},(_,i)=>({id:'p'+i}));
test('fuse beeps follow the accelerating bounce, survive handovers, and never replay a missed batch',()=>{
 const m=createBombTag(roster,1000,0),tracker=createBombCueTracker(),times=[];
 assert.deepEqual(tracker.sample(m,999),[]);
 for(let t=1000;t<21000;t+=16){if(t===9000)m.carrier='p1';if(tracker.sample(m,t).some(c=>c.kind==='beep'))times.push(t)}
 const gaps=times.slice(1).map((t,i)=>t-times[i]);assert.ok(times.length>20);assert.ok(gaps[0]>gaps.at(-1)*2);assert.ok(gaps.at(-1)>350);
 assert.deepEqual(tracker.sample(m,20999),[]);assert.deepEqual(tracker.sample(m,20000),[]);
 const lag=createBombCueTracker();assert.ok(lag.sample(m,18000).length<=1);assert.deepEqual(lag.sample(m,18000),[]);
});
test('each actual elimination produces exactly one delayed flight cue, never on a tag or disconnect',()=>{
 const m=createBombTag(roster,1000,0),tracker=createBombCueTracker();m.at=20980;advanceBombTag(m,21001);
 assert.equal(m.event.kind,'out');assert.equal(tracker.sample(m,21001)[0]?.kind,'explosion');assert.deepEqual(tracker.sample(m,21002),[]);
 assert.equal(tracker.sample(m,21165)[0]?.kind,'ghost');assert.deepEqual(tracker.sample(m,21200),[]);
 assert.deepEqual(tracker.sample(m,23300),[]);
 advanceBombTag(m,21000+ELIMINATION_MS+1);assert.equal(m.event.kind,'new');assert.deepEqual(tracker.sample(m,21000+ELIMINATION_MS+1),[]);
 tracker.reset();const fresh=createBombTag(roster,1000,0);assert.deepEqual(tracker.sample(fresh,1000),[]);
});
test('audio is silent until an unlocked running audio context exists',()=>{
 assert.equal(playTntBeep(null,.5),false);assert.equal(playTntBeep({state:'suspended'},1),false);assert.equal(playGhostFlight({state:'closed'}),false);
});

test('ghost wing downstrokes are audible and the heavenly shimmer fades out with the ghost',()=>{
 const rate=24000,n=Math.ceil(rate*GHOST_FLIGHT_END),samples=renderGhostFlight(new Float32Array(n),rate);
 assert.ok(samples[0]===0);assert.ok(Math.abs(samples.at(-1))<.00001);
 assert.ok(samples.every(s=>Number.isFinite(s)&&Math.abs(s)<.8));
 const rms=(t,w=.08)=>Math.sqrt(samples.slice(Math.floor((t-w/2)*rate),Math.floor((t+w/2)*rate)).reduce((sum,s)=>sum+s*s,0)/(w*rate));
 for(let k=0;k<4;k++){
  const down=(Math.PI+2*Math.PI*k)/GHOST_WING_RATE;
  assert.ok(rms(down)>rms(down+Math.PI/(2*GHOST_WING_RATE))*1.8);
 }
 assert.ok(rms(2.86)<rms(.99)*.2);
 assert.deepEqual(samples,renderGhostFlight(new Float32Array(n),rate));
});
test('flight audio caches one buffer and starts from the current shared elimination age',()=>{
 let creates=0,starts=[],disconnected=0;
 const ctx={state:'running',currentTime:8,sampleRate:24000,destination:{},createBuffer(c,n){creates++;const data=new Float32Array(n);return {getChannelData:()=>data}},createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){disconnected++}}},createBufferSource(){return {connect(){},disconnect(){disconnected++},start(t,offset){starts.push([t,offset]);this.onended()}}}};
 assert.equal(playGhostFlight(ctx,.87,.39),true);
 assert.equal(playGhostFlight(ctx,.87,.86),true);
 assert.deepEqual(starts,[[8,.39],[8,.86]]);
 assert.equal(creates,1);assert.equal(disconnected,4);
 assert.equal(playGhostFlight(ctx,.87,3),false);
});

test('trolley collision cues are shared, replayable on next hit, not triggered by cones or old snapshots',async()=>{
 const m=createBombTag(roster,0,0),tracker=createBombCueTracker();
 m.knocks=[{id:'trolley1',at:100,x:2,z:3,hits:1},{id:'cone00',at:100,x:1,z:0,hits:1}];
 assert.deepEqual(tracker.sample(m,110).filter(c=>c.kind==='trolley'),[{kind:'trolley',id:'trolley1',x:2,z:3,age:.01,hits:1}]);
 assert.equal(tracker.sample(m,120).filter(c=>c.kind==='trolley').length,0);
 m.knocks[0]={...m.knocks[0],at:500,hits:2};assert.equal(tracker.sample(m,510).filter(c=>c.kind==='trolley').length,1);
 tracker.reset();assert.equal(tracker.sample(m,1100).filter(c=>c.kind==='trolley').length,0);
});
test('metal crash has a bounded natural clatter tail and parked cars have three different voices',async()=>{
 const {renderTrolleyCrash,TROLLEY_CRASH_END,parkedAlarmVoice}=await import('./bomb-tag-audio.js');
 const rate=24000,s=renderTrolleyCrash(new Float32Array(Math.ceil(rate*TROLLEY_CRASH_END)),rate);
 assert.ok(s.every(v=>Number.isFinite(v)&&Math.abs(v)<=.85));assert.ok(Math.max(...s)>.2);assert.ok(Math.abs(s.at(-1))<.001);
 assert.equal(new Set(['park00','park01','park02','park03','park10','park11','park12','park13'].map(id=>JSON.stringify(parkedAlarmVoice(id)))).size,3);
});

test('recordings decode once and play both clips at the shared event age',async()=>{
 const {prepareBombRecordings,playBombExplosion,playTrolleyCrash}=await import('./bomb-tag-audio.js');
 const loaded=[],played=[];let decodes=0;
 const ctx={state:'running',currentTime:4,destination:{},decodeAudioData:async()=>({duration:2}),createGain:()=>({gain:{},connect(){},disconnect(){}}),createBufferSource:()=>({playbackRate:{},connect(){},disconnect(){},start(t,offset){played.push([this.buffer.duration,t,offset,this.playbackRate.value])}})};
 ctx.decodeAudioData=async()=>{decodes++;return {duration:2}};
 const fetcher=async url=>{loaded.push(url.pathname.split('/').at(-1));return {ok:true,arrayBuffer:async()=>new ArrayBuffer(10)}};
 await prepareBombRecordings(ctx,fetcher);await prepareBombRecordings(ctx,fetcher);
 assert.deepEqual(loaded,['bomb-trolley-crash.mp3','bomb-explosion.mp3']);assert.equal(decodes,2);
 assert.equal(playTrolleyCrash(ctx,1,.3,2),true);assert.equal(playBombExplosion(ctx,1,.2),true);
 assert.equal(played.length,2);assert.ok(Math.abs(played[0][2]-.303)<1e-6);assert.equal(played[1][2],.2);
 assert.equal(playBombExplosion(ctx,1,3),false);
});
test('late explosion snapshots trigger once; stale and non-explosion events never play',()=>{
 const tracker=createBombCueTracker(),m=createBombTag(roster,1000,0);
 m.event={kind:'out',id:'p1',x:4,z:8,at:1000,serial:1};
 assert.deepEqual(tracker.sample(m,1200).filter(x=>x.kind==='explosion'),[{kind:'explosion',id:'p1',x:4,z:8,age:.2}]);
 assert.equal(tracker.sample(m,1250).filter(x=>x.kind==='explosion').length,0);
 m.event={...m.event,serial:2};assert.equal(tracker.sample(m,2000).filter(x=>x.kind==='explosion').length,0);
 m.event={...m.event,kind:'disconnect',serial:3,at:2000};assert.equal(tracker.sample(m,2010).filter(x=>x.kind==='explosion').length,0);
});
