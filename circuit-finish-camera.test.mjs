import test from 'node:test';import assert from 'node:assert/strict';
import {finishCameraShot,FINISH_CAMERA_PERIOD} from './circuit-finish-camera.js';
test('finish camera holds rear, faces the bonnet and sweeps alongside the moving car',()=>{
 const rear=finishCameraShot(2),front=finishCameraShot(8),quarter=finishCameraShot(12.4),side=finishCameraShot(15);
 assert.ok(rear.forward< -10&&Math.abs(rear.side)<1e-8);
 assert.ok(front.forward>8&&Math.abs(front.side)<1e-8&&front.height<rear.height);
 assert.ok(quarter.forward>0&&quarter.side>7);
 assert.ok(side.side>10);
 assert.deepEqual(finishCameraShot(21),rear);
});
test('no teleport, no path through the vehicle, cyclic continuity and reduced motion',()=>{
 let old=finishCameraShot(0);
 for(let t=.01;t<FINISH_CAMERA_PERIOD*3;t+=.01){
  const s=finishCameraShot(t);
  assert.ok(Math.hypot(s.forward,s.side)>=8.79);
  assert.ok(Math.hypot(s.forward-old.forward,s.side-old.side,s.height-old.height)<.4);
  assert.ok(s.height>=3.5&&s.height<=5.8);
  old=s;
 }
 assert.deepEqual(finishCameraShot(16,{reducedMotion:true}),finishCameraShot(0));
});
