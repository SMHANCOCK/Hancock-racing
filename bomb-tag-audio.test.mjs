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
 assert.equal(m.event.kind,'out');assert.deepEqual(tracker.sample(m,21001),[]);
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
