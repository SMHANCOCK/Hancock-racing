import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
import {bakeVehicleLightProbe,vehicleLightProbe,vehicleReflectionSurface,setVehicleReflectionProfile} from './vehicle-reflections.js?v=1';

test('baked daylight probe is deterministic, shared and tiny; zenith brighter than ground',()=>{
 const a=bakeVehicleLightProbe(),b=bakeVehicleLightProbe();assert.equal(a.length,64*64*4);assert.deepEqual(a,b);
 const c=(x,y)=>(y*64+x)*4,sky=c(32,32),ground=c(0,0);
 assert.ok(a[sky+2]>a[ground+2]+80);assert.ok(a[sky+2]>a[sky]);assert.equal(vehicleLightProbe(THREE),vehicleLightProbe(THREE));
 assert.equal(vehicleLightProbe(THREE).generateMipmaps,false);
});
test('night scene reuses the same texture and has cooler, darker sky with warm lights',()=>{
 const daylight=bakeVehicleLightProbe(),night=bakeVehicleLightProbe(64,'night'),c=(x,y)=>(y*64+x)*4;
 assert.ok(night[c(32,32)+2]<daylight[c(32,32)+2]*.4);
 assert.ok(night.some((v,i)=>i%4===0&&v>night[i+2]+30),'warm distant lights');
 const tex=vehicleLightProbe(THREE);setVehicleReflectionProfile(THREE,'night');
 assert.equal(vehicleLightProbe(THREE),tex);assert.deepEqual(tex.image.data,night);
 setVehicleReflectionProfile(THREE,'daylight');assert.deepEqual(tex.image.data,daylight)
});
test('each road car gains a normalized one-byte coating attribute; body and windows reflect, wheels and lamps remain matte',()=>{
 for(const v of VEHICLE_ROSTER){
  const model=createVehicleVisual(THREE,v.id,v.color,{}, {animateWheels:true});
  if(!model)continue;
  const p=model.geometry.getAttribute('position'),mask=model.geometry.getAttribute('hrcReflectionSurface');
  assert.ok(mask.array instanceof Uint8Array&&mask.normalized,v.id);
  assert.equal(mask.count,p.count);assert.equal(model.children.length,0);
  const values=new Set(mask.array);assert.ok(values.has(0)&&values.has(170)&&(values.has(85)||values.has(255)),v.id+' missing body/glass coating');
  const wheel=model.geometry.getAttribute('hrcWheelIndex');assert.ok(wheel);for(let i=0;i<wheel.count;i++)if(wheel.array[i]!==0)assert.equal(mask.array[i],0,v.id+' wheel coating');
  const a=rawVehicleFaces(v.id,v.color,{}),b=rawVehicleFaces(v.id,v.color,{},true);
  assert.deepEqual(b.map(({hrcReflectPaint,...f})=>f),a,v.id+' unchanged original geometry and colours');
  model.geometry.dispose();model.material.dispose();
 }
});
test('standard, metallic and gold shaders are distinct, all sample the same probe once and preserve optional wheel animation',()=>{
 const finishes=['standard','metallic','gold'],programs=[];
 for(const paintFinish of finishes){
  const model=createVehicleVisual(THREE,'fiesta','#2266aa',{paintFinish},{animateWheels:true}),shader={uniforms:{},vertexShader:'#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <opaque_fragment>'};
  model.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.hrcLightProbe.value,vehicleLightProbe(THREE));assert.equal((shader.fragmentShader.match(/texture2D\(hrcLightProbe/g)||[]).length,1);
  assert.match(shader.fragmentShader,/inverseTransformDirection/);assert.match(shader.vertexShader,/hrcRotateWheel/);programs.push(model.material.customProgramCacheKey());
  model.geometry.dispose();model.material.dispose()
 }
 assert.equal(new Set(programs).size,3);
 const f={p:[[0,1,0],[0,1,1],[1,1,0]],c:'#435b65',unlit:false};
 assert.equal(vehicleReflectionSurface(f,{h:.8},false),170);
 assert.equal(vehicleReflectionSurface({...f,group:{i:1}},{h:.8},true),0);
 assert.equal(vehicleReflectionSurface({...f,unlit:true},{h:.8},true),0);
 assert.equal(vehicleReflectionSurface({...f,p:f.p.map(([x,y,z])=>[x,.3,z])},{h:.8},false),0);
});
