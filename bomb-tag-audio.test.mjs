import test from 'node:test';import assert from 'node:assert/strict';
import {createBombCueTracker,playTntBeep,playGhostWhoosh} from './bomb-tag-audio.js';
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
 assert.equal(tracker.sample(m,21145)[0]?.kind,'ghost');assert.deepEqual(tracker.sample(m,21200),[]);
 assert.deepEqual(tracker.sample(m,23300),[]);
 advanceBombTag(m,21000+ELIMINATION_MS+1);assert.equal(m.event.kind,'new');assert.deepEqual(tracker.sample(m,21000+ELIMINATION_MS+1),[]);
 tracker.reset();const fresh=createBombTag(roster,1000,0);assert.deepEqual(tracker.sample(fresh,1000),[]);
});
test('audio is silent until an unlocked running audio context exists',()=>{
 assert.equal(playTntBeep(null,.5),false);assert.equal(playTntBeep({state:'suspended'},1),false);assert.equal(playGhostWhoosh({state:'closed'}),false);
});
