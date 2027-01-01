import test from 'node:test';import assert from 'node:assert/strict';
import {createShufflePoseSmoother,sampleShuffleSand,SAND_COUNT,SAND_MS} from './shuffleboard-visual.js';
test('remote spectator pose and puck travel smoothly between irregular snapshots, without changing target or local state',()=>{
 const s=createShufflePoseSmoother(),a={x:0,z:-10,yaw:0,puckX:0,speed:0,steer:0,steps:0};
 assert.deepEqual(s.sample(a,0),a);
 const b={...a,x:1,puckX:1,steps:12};assert.equal(s.sample(b,200).x,0);
 assert.equal(s.sample(b,300).x,.5);assert.equal(s.sample(b,300).puckX,.5);
 const c={...b,z:-8,speed:5,steps:24};const at=s.sample(c,400);assert.equal(at.x,1);assert.equal(at.z,-10);
 assert.equal(s.sample(c,500).z,-9);
 const d={...c,z:-6,steps:36};assert.equal(s.sample(d,520).z,-8.8);assert.ok(s.sample(d,580).z> -8.8);
 assert.equal(s.sample(d,1000).z,-6);assert.equal(a.z,-10);assert.equal(c.z,-8);
 s.reset();assert.deepEqual(s.sample(d,1100),d);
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
