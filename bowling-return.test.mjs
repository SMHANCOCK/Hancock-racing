import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,createVehicleVisual} from './vehicle-roster.js';
import {newLaunchCar} from './bowling-drive.js';
import {bowlingReturnPose,BOWLING_RETURN_MS,reverseActive,bowlingReturnElapsed,bowlingBotSetupPose} from './bowling-return.js';
import {installReverseLights,setReverseLights,reverseLampPositions} from './bowling-reverse-lights.js';
import {BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_RESET_MS} from './bowling-engine.js';
import {disposePartyCar} from './party-render-cache.js';
test('automatic reverse begins at actual impact, stays within lane, finishes at exactly the ready pose before pin reset',()=>{
 assert.ok(BOWLING_RETURN_MS<BOWLING_ROLL_MS);
 for(const v of VEHICLE_ROSTER.filter(v=>v.id!=='original')){
  const home=newLaunchCar(v.id,true),maxX=3-home.width*.5-.06;
  for(const x of [-maxX,0,maxX]){
   const shot={x,z:home.z+4.35,speed:10.88,yaw:0};
   const a=bowlingReturnPose(shot,home,0);assert.equal(a.x,shot.x);assert.equal(a.z,shot.z);assert.ok(a.speed>=0);
   let prev=a;for(let ms=10;ms<BOWLING_RETURN_MS;ms+=10){
    const p=bowlingReturnPose(shot,home,ms);assert.ok(Math.abs(p.x)<=maxX+1e-8);
    assert.ok(Math.abs(p.x)+Math.abs(Math.cos(p.yaw))*home.width/2+Math.abs(Math.sin(p.yaw))*home.length/2<=2.94+1e-8);
    assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<.15);
    if(ms>250)assert.ok(p.speed<0);
    prev=p;
   }
   assert.equal(reverseActive(bowlingReturnPose(shot,home,1000)),true);
   assert.deepEqual(bowlingReturnPose(shot,home,BOWLING_RETURN_MS),home);
   assert.equal(reverseActive(home),false);
  }
 }
});
test('rear reversing lamps fit every real garage vehicle and only light while reversing',()=>{
 for(const v of VEHICLE_ROSTER.filter(v=>v.id!=='original')){
  const m=createVehicleVisual(THREE,v.id,v.color,{}, {animateWheels:true}),bb=m.geometry.boundingBox,points=reverseLampPositions(m.geometry);
  assert.equal(points.length,2);assert.ok(points[0].x<0&&points[1].x>0);
  for(const p of points){assert.ok(p.x>bb.min.x&&p.x<bb.max.x);assert.ok(p.y>=.18&&p.y<=bb.max.y);assert.ok(p.z<=bb.min.z+(bb.max.z-bb.min.z)*.18)}
  const group=installReverseLights(THREE,m);assert.equal(group.visible,false);
  assert.equal(group.children.length,4);assert.equal(installReverseLights(THREE,m),group);
  setReverseLights(m,true);assert.equal(group.visible,true);setReverseLights(m,false);assert.equal(group.visible,false);
  disposePartyCar(m);
 }
});

test('every lane reverses during the original ball video and remains at the exact start through replay and pin reset',()=>{
 assert.ok(BOWLING_RETURN_MS<BOWLING_ROLL_MS);
 for(const replay of [false,true])for(const car of ['fiesta','mini','focus','mx5','veyron']){
  const home=newLaunchCar(car,true),at=12345,readyAt=at+BOWLING_ROLL_MS+(replay?BOWLING_REPLAY_MS:0)+BOWLING_RESET_MS,lane={readyAt},shot={at,carImpact:{x:.65,z:home.z+4.35,speed:10.88,yaw:0}};
  const start=shot.at,pose=t=>bowlingReturnPose(shot.carImpact,home,bowlingReturnElapsed(shot,t));
  assert.equal(start,at);
  assert.deepEqual(pose(start-1),pose(start));assert.equal(reverseActive(pose(start-1)),false);
  let prev=pose(start);
  for(let t=start+10;t<start+BOWLING_RETURN_MS;t+=10){const next=pose(t);if(t>start+240)assert.ok(next.z<=prev.z+1e-8);assert.ok(Math.hypot(next.x-prev.x,next.z-prev.z)<.15);prev=next}
  assert.equal(reverseActive(pose(start+1000)),true);
  assert.deepEqual(pose(at+BOWLING_RETURN_MS),home);assert.deepEqual(pose(at+BOWLING_ROLL_MS),home);assert.deepEqual(pose(readyAt),home);assert.ok(Math.hypot(prev.x-home.x,prev.z-home.z)<.001);
  const target={...home,x:-.7,z:home.z+.6,ballX:1};
  assert.equal(bowlingBotSetupPose(home,target,0).x,home.x);
  assert.equal(bowlingBotSetupPose(home,target,0).z,home.z);
  assert.deepEqual(bowlingBotSetupPose(home,target,1),target);
 }
});
