import test from 'node:test';import assert from 'node:assert/strict';
import {createShufflePoseSmoother,blendShuffleImpact,sampleShuffleSand,SAND_COUNT,SAND_MS} from './shuffleboard-visual.js';
test('buffered remote pose stays monotone and bounded between irregular snapshots; impact blends without mutating state',()=>{
 const s=createShufflePoseSmoother(),arrivals=[0,80,176,264,424,512,608,784,880,1120,1216,1312],a={x:0,z:-10,yaw:0,puckX:0,speed:4,steer:0,steps:0};
 let previous=-10,max=0,holds=0,n=0;
 for(let t=0;t<=2000;t+=16){
  if(arrivals.includes(t))s.push({...a,z:a.z+t*.004,puckX:t*.0005,steps:Math.round(t*.06)},t);
  const next=s.sample(t);assert.ok(next.z>=previous-1e-8);const delta=next.z-previous;
  if(t>300&&t<1300){n++;if(delta<.001)holds++}assert.ok(delta<.25,'bounded '+delta);max=Math.max(max,delta);previous=next.z;
 }
 assert.ok(holds<n/3);assert.equal(a.z,-10);assert.equal(previous,a.z+1312*.004);
 s.reset();s.push(a,2100);assert.deepEqual(s.sample(2100),a);
 s.push({...a,z:-8,steps:12},2300);s.push({...a,z:-9,steps:6},2350);assert.equal(s.sample(3000).z,-8);
 const b={...a,z:-2};assert.equal(blendShuffleImpact(a,b,0).z,-10);assert.equal(blendShuffleImpact(a,b,70).z,-6);assert.equal(blendShuffleImpact(a,b,140),b);
});
test('sand cloud is deterministic from shot data, bounded, centered on the real puck and fades',()=>{
 const a=new Float32Array(SAND_COUNT*3),b=new Float32Array(SAND_COUNT*3);
 assert.equal(sampleShuffleSand(-1,3,1.3,-2.4,a),0);
 const opacity=sampleShuffleSand(300,3,1.3,-2.4,a);
 assert.equal(opacity,sampleShuffleSand(300,3,1.3,-2.4,b));assert.deepEqual(a,b);assert.ok(opacity>0);
 for(let i=0;i<a.length;i+=3){assert.ok(Math.abs(a[i]-1.3)<1.4);assert.ok(a[i+1]>.4);assert.ok(Math.abs(a[i+2]+2.4)<1.2)}
 assert.ok(sampleShuffleSand(700,3,1.3,-2.4,b)<opacity);assert.equal(sampleShuffleSand(SAND_MS,3,1.3,-2.4,b),0);
});
test('remaining puck icons allocate four shots across solo and paired players',async()=>{
 const {hudPuckAllocation}=await import('./shuffleboard-visual.js');
 for(let used=0;used<=4;used++){
  assert.deepEqual(hudPuckAllocation(1,0,used),{total:4,remaining:4-used});
  const a=hudPuckAllocation(2,0,used),b=hudPuckAllocation(2,1,used);
  assert.equal(a.total,2);assert.equal(b.total,2);assert.equal(a.remaining+b.remaining,4-used);
 }
 assert.deepEqual(hudPuckAllocation(2,0,1),{total:2,remaining:1});
 assert.deepEqual(hudPuckAllocation(2,1,1),{total:2,remaining:2});
});
