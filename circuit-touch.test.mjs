import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {circuitTouchHit,createCircuitTouchState} from './circuit-touch.js';
const rects=[{control:'left',left:10,right:65,top:270,bottom:330},{control:'right',left:90,right:145,top:270,bottom:330},{control:'brake',left:420,right:475,top:270,bottom:330},{control:'gas',left:490,right:550,top:270,bottom:330}];
test('expanded edge and small cluster gap accept thumbs; center stays neutral',()=>{
 assert.equal(circuitTouchHit(rects,5,300),'left');
 assert.equal(circuitTouchHit(rects,557,303),'gas');
 assert.equal(circuitTouchHit(rects,78,300,'steer'),'right');
 assert.equal(circuitTouchHit(rects,275,300),null);
 assert.equal(circuitTouchHit(rects,500,300,'steer'),null);
 assert.equal(circuitTouchHit(rects,37,180,'steer'),null);
});
test('separate fingers steer and accelerate, slide between same-cluster controls, release independently',()=>{
 let now=0;const changes=[];const s=createCircuitTouchState((k,v)=>changes.push([k,v]),()=>now);
 s.down(1,'left');s.down(2,'gas');assert.deepEqual(s.sample(),{left:true,right:false,brake:false,gas:true});
 s.move(1,'right');assert.deepEqual(s.sample(),{left:false,right:true,brake:false,gas:true});
 s.move(2,'brake');assert.deepEqual(s.sample(),{left:false,right:true,brake:true,gas:false});
 s.release(1);assert.deepEqual(s.sample(),{left:false,right:false,brake:true,gas:false});
 s.release(2,true);assert.deepEqual(s.sample(),{left:false,right:false,brake:false,gas:false});
 assert.ok(changes.some(([k,v])=>k==='right'&&!v));
});
test('one-shot brief tap, no sticky held input, stale taps expire, cancelled touches never accelerate',()=>{
 let now=0;const s=createCircuitTouchState(()=>{},()=>now);
 s.down(1,'left');s.release(1);assert.equal(s.sample().left,true);assert.equal(s.sample().left,false);
 s.down(2,'gas');assert.equal(s.sample().gas,true);s.release(2);assert.equal(s.sample().gas,false);
 s.down(3,'gas');s.release(3,true);assert.equal(s.sample().gas,false);
 s.down(4,'right');s.release(4);now=350;assert.equal(s.sample().right,false);
 s.down(7,'gas');now+=400;s.release(7);assert.equal(s.sample().gas,true);assert.equal(s.sample().gas,false);
 s.down(5,'left');s.down(6,'left');s.sample();s.release(5);assert.equal(s.sample().left,true);s.clear();assert.equal(s.sample().left,false);
});
test('circuit binds router, clears transitions and no orientation locking during driving',()=>{
 const h=readFileSync('index.html','utf8');
 assert.match(h,/installCircuitTouch\(\$\('touch'\)/);
 assert.match(h,/const pressed=circuitTouchRouter.sample\(\)/);
 assert.match(h,/function start\(m\)\{finishCelebration\.hide\(\);clearTouchControls\(\)/);
 assert.match(h,/function finish\(\)\{if\(player\.finished\)return;clearTouchControls\(\)/);
 assert.match(h,/paused=!paused;clearTouchControls\(\)/);
 assert.match(h,/!running\|\|!starting\|\|countdownFullscreenAttempt/);
 assert.doesNotMatch(h,/activeControlPointers=new Map/);
});
