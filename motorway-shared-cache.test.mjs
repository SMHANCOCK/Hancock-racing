import test from 'node:test';import assert from 'node:assert/strict';
import {sampleSharedTraffic} from './motorway-shared.js';
test('static traffic spec cache does not change shared-world determinism, roster gating, or expose mutable state',()=>{
 const seed=123456;
 for(const [tiguan,midget] of [[false,false],[true,false],[true,true],[false,true]])for(const [t,s] of [[0,0],[28.3,1443],[100,5097],[530,27113]]){
  const cold=sampleSharedTraffic(seed,t,s,95,470,tiguan,midget);const snapshot=structuredClone(cold);
  assert.deepEqual(sampleSharedTraffic(seed,t,s,95,470,tiguan,midget),snapshot);
  if(cold.length){cold[0].color=999;cold[0].speed=999;cold[0].x=999;cold[0].id='mutated'}
  assert.deepEqual(sampleSharedTraffic(seed,t,s,95,470,tiguan,midget),snapshot);
  // Alternating the room seed and legacy roster options must invalidate static specs.
  sampleSharedTraffic(seed+1,t,s,95,470,!tiguan,!midget);
  assert.deepEqual(sampleSharedTraffic(seed,t,s,95,470,tiguan,midget),snapshot);
  // A far-forward spectator jump exceeds the bounded cache, then revisiting
  // the same old point produces the original result, not stale state.
  for(let i=0;i<20;i++)sampleSharedTraffic(seed,t+i*30,s+5000+i*1000,95,470,tiguan,midget);
  assert.deepEqual(sampleSharedTraffic(seed,t,s,95,470,tiguan,midget),snapshot);
 }
});
