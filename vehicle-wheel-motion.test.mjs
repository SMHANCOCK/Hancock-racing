import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {MOTORWAY_VEHICLES,createVehicleVisual,rawVehicleFaces} from './vehicle-roster.js';
import {wheelBlueprintGroups,updateVehicleWheels,resetVehicleWheels,registerRigidWheels,readVehicleWheelMotion} from './vehicle-wheel-motion.js?v=1';
test('all road models have four full wheel groups, a single mesh and one-byte wheel mask only for gameplay',()=>{
 for(const v of MOTORWAY_VEHICLES){
  const faces=rawVehicleFaces(v.id,v.color),groups=wheelBlueprintGroups(faces);
  assert.equal(groups.wheels.length,4,v.id);assert.equal(groups.wheels.filter(w=>w.center[3]===1).length,2);
  const a=createVehicleVisual(THREE,v.id,v.color,{paintFinish:'metallic'},{animateWheels:true}),b=createVehicleVisual(THREE,v.id,v.color,{paintFinish:'metallic'});
  assert.ok(a.isMesh&&!a.children.length&&b.isMesh);assert.equal(a.userData.triangleCount,b.userData.triangleCount);
  const indices=a.geometry.getAttribute('hrcWheelIndex');assert.ok(indices.array instanceof Uint8Array);assert.equal(indices.count,a.geometry.attributes.position.count);assert.equal(new Set(indices.array).size,5);assert.ok(!b.geometry.hasAttribute('hrcWheelIndex'));
  assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array);assert.deepEqual(a.geometry.attributes.metallicPaint.array,b.geometry.attributes.metallicPaint.array);
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <opaque_fragment>'};
  a.material.onBeforeCompile(shader);assert.match(shader.vertexShader,/hrcRotateWheel/);assert.match(shader.vertexShader,/metallicPaint/);assert.match(shader.fragmentShader,/roughnessFactor=mix/);
  const depth={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:''};a.customDepthMaterial.onBeforeCompile(depth);assert.match(depth.vertexShader,/hrcRotateWheel/);assert.equal(depth.uniforms.hrcWheelRotation,shader.uniforms.hrcWheelRotation);
  a.geometry.dispose();a.material.dispose();b.geometry.dispose();b.material.dispose();
 }
});
test('rolling speed decreases proportionally, stops, reverses; neutral and front steering settle',()=>{
 const model=createVehicleVisual(THREE,'mini','#ffffff',{}, {animateWheels:true});const root=new THREE.Group();root.add(model);resetVehicleWheels(root);
 const rad=readVehicleWheelMotion(root)[0].radius;
 updateVehicleWheels(root,.02,{speed:10,steer:1});const fast=readVehicleWheelMotion(root)[0];assert.ok(Math.abs(fast.phase-.2/rad)<1e-8);assert.ok(fast.steer>0);
 updateVehicleWheels(root,.02,{speed:5,steer:1});const slow=readVehicleWheelMotion(root)[0];assert.ok(Math.abs(slow.phase-fast.phase-.1/rad)<1e-8);
 updateVehicleWheels(root,.02,{speed:0,steer:0});const stop=readVehicleWheelMotion(root)[0];assert.equal(stop.phase,slow.phase);assert.ok(stop.steer<slow.steer);
 updateVehicleWheels(root,.02,{speed:-5,steer:0});assert.ok(Math.abs(readVehicleWheelMotion(root)[0].phase-fast.phase)<1e-8);
 resetVehicleWheels(root);assert.equal(readVehicleWheelMotion(root)[0].phase,0);
 // Network interpolation can supply position/yaw alone; teleport adds no spin.
 updateVehicleWheels(root,.05);root.position.z=.1;updateVehicleWheels(root,.05);assert.ok(readVehicleWheelMotion(root)[0].phase>0);const before=readVehicleWheelMotion(root)[0].phase;root.position.z=200;updateVehicleWheels(root,.05);assert.equal(readVehicleWheelMotion(root)[0].phase,before);
});
test('original kart cylinder spins on its axle; only front steers, base orientation preserved on reset',()=>{
 const root=new THREE.Group(),wheels=[true,false].map(front=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.3));m.rotation.z=Math.PI/2;root.add(m);return {mesh:m,front,radius:.48}});
 const base=wheels[0].mesh.quaternion.clone();registerRigidWheels(root,wheels);resetVehicleWheels(root);
 updateVehicleWheels(root,.03,{speed:4,steer:1});assert.ok(wheels[0].mesh.quaternion.angleTo(wheels[1].mesh.quaternion)>0);assert.ok(wheels[1].mesh.quaternion.angleTo(base)>0);resetVehicleWheels(root);assert.ok(wheels.every(w=>w.mesh.quaternion.angleTo(base)<1e-7));
});
