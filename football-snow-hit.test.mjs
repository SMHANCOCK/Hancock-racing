import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,stepMatch,matchSnapshot,sampleGoalReplay,FIELD,STEP} from './online-relay/football-engine.js';
import {snowHitParticles} from './football-snow-hit.js';
import {SnapshotInterpolator} from './football-motion.js';
const init=()=>{const state=createMatch([{id:'r',team:'red',car:'fiesta'},{id:'b',team:'blue',car:'fiesta'}],{teamSize:1});state.phase='play';state.cars[1].z=35;return state};
const hit=s=>{Object.assign(s.cars[0],{x:0,z:-3.2,yaw:0,vx:0,vz:20});Object.assign(s.ball,{x:0,z:0,vx:0,vz:0});stepMatch(s)};
const particles=(s,mode='chase')=>{const result=[];snowHitParticles(s,mode,(...p)=>result.push(p));return result};
test('one actual collision creates deterministic bounded event and same remote snow',()=>{
 const s=init();hit(s);assert.equal(s.ballHits.length,1);let h=s.ballHits[0];assert.equal(h[0],s.tick);assert.ok(Math.abs(h[2]-(s.cars[0].z+s.cars[0].hl))<.15);assert.equal(h[4],1);
 for(let i=0;i<5;i++)hit(s);assert.equal(s.ballHits.length,1);
 const snap=JSON.parse(JSON.stringify(matchSnapshot(s)));assert.deepEqual(particles(s),particles(snap));assert.equal(particles(snap).length,8);
 assert.ok(particles(snap).every(p=>p[1]>0&&p[4]>0&&p[4]<1));
 assert.deepEqual(particles(snap),particles(snap));assert.ok(particles({...snap,tick:h[0]-1}).length===0);
 assert.ok(particles({...snap,tick:h[0]+30}).length===0);
 assert.ok(particles({...snap,phase:'countdown'}).length===0);
 const interp=new SnapshotInterpolator();interp.push({...snap,tick:h[0]+3},1);interp.push({...snap,tick:h[0]+8},85);assert.equal(particles(interp.sample(85)).length,8);
 for(let i=0;i<60;i++)stepMatch(s);assert.equal(matchSnapshot(s).ballHits.length,0);
});
test('goal clip stores hit once and replays it at historical time, old clients compatible',()=>{
 const s=init();hit(s);for(let i=0;i<20;i++)stepMatch(s);
 Object.assign(s.ball,{x:0,z:FIELD.halfLength+FIELD.ballRadius-.1,vx:0,vz:25});stepMatch(s);assert.equal(s.phase,'goal');
 const replay=s.replay;assert.equal(replay.ballHits.length,1);const tick=replay.ballHits[0][0];
 const first=replay.frames[0].tick,last=replay.frames.at(-1).tick,p=Math.max(0,(tick+5-first)/(last-first));
 assert.equal(particles(sampleGoalReplay(s,replay,p),'replay').length,8);
 assert.equal(particles(sampleGoalReplay(s,replay,1),'replay').length,0);
 assert.equal(particles(sampleGoalReplay(s,{...replay,ballHits:undefined},p),'replay').length,0);
 assert.equal(matchSnapshot(s,replay.tick).replay,undefined);
});

test('early replay impact is not displaced by later events',()=>{
 const early=[10,0,0,1,0,.5],later=Array.from({length:12},(_,i)=>[60+i*12,0,0,1,0,.5]);
 assert.equal(particles({phase:'goal',tick:15,ballHits:[early,...later]},'replay').length,8);
});
