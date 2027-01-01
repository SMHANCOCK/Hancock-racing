import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from './three.module.js';import {VEHICLE_ROSTER,createVehicleVisual} from './vehicle-roster.js';import {measureCockpitCar,createCockpitBonnetView,bonnetCutFraction} from './circuit-bonnet.js';
test('all road cars use their actual scaled bonnet coordinates, a right seat and a bounded driver-eye pitch',()=>{
 for(const {id,color} of VEHICLE_ROSTER.filter(v=>v.id!=='original')){
  const model=createVehicleVisual(THREE,id,color,{stripeColor:'#ffffff'}),g=new THREE.Group();g.add(model);g.scale.setScalar(1.155);
  const {bounds,pose}=measureCockpitCar(THREE,g,id);
  assert.ok(pose.eyeX<(bounds.min.x+bounds.max.x)*.5,id+' right-hand seat');
  assert.ok(pose.eyeZ<pose.cutZ&&pose.cutZ<bounds.max.z,id+' clear crop ahead of eye');
  assert.ok(pose.eyeY>pose.hoodY&&pose.eyeY<bounds.max.y+.8,id+' realistic eye above bonnet');
  assert.ok(pose.lookY<pose.eyeY&&pose.lookY>pose.eyeY-7,id+' bounded pitch');
  assert.ok(bonnetCutFraction(id)>=.57&&bonnetCutFraction(id)<=.81);
 }
});
test('bonnet uses one real-player material clip in world coordinates, restores materials, no second render',()=>{
 const g=new THREE.Group(),m=createVehicleVisual(THREE,'mini','#aa1717',{stripeColor:'#fff'});g.add(m);g.position.set(7,2,-3);g.rotation.y=.8;g.scale.setScalar(1.155);
 const originalScale=g.scale.clone(),originalPos=g.position.clone(),renderer={},v=createCockpitBonnetView(THREE,renderer),target=new THREE.Vector3(),look=new THREE.Vector3(),old=m.material.clippingPlanes;
 assert.ok(v.camera(g,'mini',null,target,look));
 assert.equal(renderer.localClippingEnabled,true);
 let n=0;
 v.draw(g,'mini',null,()=>{n++;assert.ok(g.scale.x>originalScale.x);assert.equal(m.material.clippingPlanes.length,1);let plane=m.material.clippingPlanes[0];
 const {bounds,pose}=v.get(g,'mini');
 const behind=g.localToWorld(new THREE.Vector3(0,0,pose.cutZ-.2)),ahead=g.localToWorld(new THREE.Vector3(0,0,bounds.max.z));
 assert.ok(plane.distanceToPoint(behind)<0&&plane.distanceToPoint(ahead)>0);
 });
 assert.equal(n,1);assert.equal(m.material.clippingPlanes,old);assert.ok(g.scale.equals(originalScale)&&g.position.equals(originalPos),'render-only widening restored');
 assert.throws(()=>v.draw(g,'mini',null,()=>{throw Error('mock render')}));assert.equal(m.material.clippingPlanes,old);
});

test('right pillar plane keeps front bonnet but removes any spill into right side glass',()=>{
 const g=new THREE.Group(),m=createVehicleVisual(THREE,'focus','#174e9d',{});g.add(m);g.scale.setScalar(1.155);
 const camera=new THREE.PerspectiveCamera(76,844/390,.1,100),v=createCockpitBonnetView(THREE,{}),eye=new THREE.Vector3(),look=new THREE.Vector3();
 v.camera(g,'focus',null,eye,look);camera.position.copy(eye);camera.lookAt(look);camera.updateMatrixWorld(true);
 v.draw(g,'focus',null,()=>{
  assert.equal(m.material.clippingPlanes.length,2);
  const plane=m.material.clippingPlanes[1];
  assert.ok(plane.distanceToPoint(new THREE.Vector3(.60,-.35,0).unproject(camera))>0);
  assert.ok(plane.distanceToPoint(new THREE.Vector3(.96,-.35,0).unproject(camera))<0);
 },camera);
 assert.equal(m.material.clippingPlanes,null);
});

test('driver eye is rigidly attached through acceleration, turning, roll and hill pitch',()=>{
 const g=new THREE.Group(),m=createVehicleVisual(THREE,'focus','#174e9d',{});g.add(m);g.scale.setScalar(1.155);
 const camera=new THREE.PerspectiveCamera(76,844/390,.1,100),v=createCockpitBonnetView(THREE,{domElement:{width:844,height:390}});
 const {bounds,pose}=v.get(g,'focus');
 const reference=new THREE.Vector3(bounds.min.x*.8,pose.hoodY,bounds.max.z-.12);
 let fixed;
 for(let i=0;i<20;i++){
  g.rotation.set(Math.sin(i*.5)*.2,i*.35,Math.cos(i*.3)*.12,'YXZ');g.position.set(i*8,Math.cos(i*.4)*7,i*i*.9);
  assert.ok(v.attachCamera(g,'focus',null,camera));camera.updateMatrixWorld(true);
  v.draw(g,'focus',null,()=>{
   const projected=g.localToWorld(reference.clone()).project(camera);
   if(!fixed)fixed=projected.clone();
   assert.ok(projected.distanceTo(fixed)<1e-8,'bonnet remains fixed in screen coordinates');
   assert.ok(g.scale.x/g.scale.z<1.34,'moderately narrowed bonnet');
  },camera);
 }
});

test('football and circuit use the exact same driver-eye bonnet projection at different world scales',()=>{
 const model=createVehicleVisual(THREE,'fiesta','#bb2020',{}),g=new THREE.Group();g.add(model);
 const renderer={domElement:{width:844,height:390}},view=createCockpitBonnetView(THREE,renderer),camera=new THREE.PerspectiveCamera(76,844/390,.1,100);
 const {bounds,pose}=view.get(g,'fiesta');let expected;
 for(const scale of [1,1.155,.9,1.5]){
  g.scale.setScalar(scale);g.position.set(12,2,8);g.rotation.y=.8;
  assert.ok(view.attachCamera(g,'fiesta',null,camera));camera.updateMatrixWorld(true);
  view.draw(g,'fiesta',null,()=>{
   const projected=g.localToWorld(new THREE.Vector3(bounds.min.x*.75,pose.hoodY,bounds.max.z-.12)).project(camera);
   if(!expected)expected=projected.clone();
   assert.ok(Math.hypot(projected.x-expected.x,projected.y-expected.y)<1e-8);
   assert.ok(g.scale.x/g.scale.z>1.22&&g.scale.x/g.scale.z<1.24);
  },camera);
  assert.equal(g.scale.x,scale);
 }
});

test('ball-focus yaw keeps bonnet exactly in its standard camera coordinates, preserving world transform',()=>{
 const model=createVehicleVisual(THREE,'fiesta','#bb2020',{}),g=new THREE.Group();g.add(model);g.position.set(12,2,8);g.rotation.set(.12,.8,-.12,'YXZ');
 const pos=g.position.clone(),rot=g.quaternion.clone(),view=createCockpitBonnetView(THREE,{domElement:{width:844,height:390}}),camera=new THREE.PerspectiveCamera(76,844/390,.1,100);
 const {bounds,pose}=view.get(g,'fiesta');let reference;
 for(const yaw of [0,.1,.4,-.4,-.1,0]){
  view.attachCamera(g,'fiesta',null,camera,yaw);camera.updateMatrixWorld(true);
  view.draw(g,'fiesta',null,()=>{
   const p=g.localToWorld(new THREE.Vector3(bounds.min.x*.75,pose.hoodY,bounds.max.z-.12)).project(camera);
   if(!reference)reference=p.clone();
   assert.ok(p.distanceTo(reference)<1e-8);
  },camera,yaw);
  assert.ok(g.position.distanceTo(pos)<1e-9);assert.ok(g.quaternion.angleTo(rot)<1e-7);
 }
});
