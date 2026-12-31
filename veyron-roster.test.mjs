import {ROAD_WORLD_SCALE,vehicleWorldScale} from './vehicle-scale.js';
import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,MOTORWAY_VEHICLES,vehicleInfo,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
const id='veyron',v=vehicleInfo(id);
test('manufacturer 2005 Veyron proportions, original two-tone mesh and four animated wheels',()=>{
 assert.equal(v.name,'Bugatti Veyron 16.4 (2005)');assert.equal(v.length,4.462);assert.equal(v.color,'#c51f2e');assert.ok(v.thumb?.startsWith('data:image/svg+xml'));
 assert.ok(VEHICLE_ROSTER.includes(v)&&MOTORWAY_VEHICLES.includes(v));
 const f=rawVehicleFaces(id),p=f.flatMap(f=>f.p);assert.ok(p.every(p=>p.every(Number.isFinite)));
 const group=[...new Set(f.filter(f=>f.group).map(f=>JSON.stringify(f.group.center)))].map(JSON.parse);
 assert.equal(group.length,4);assert.ok(Math.abs(Math.max(...group.map(w=>w[0]))-Math.min(...group.map(w=>w[0]))-2.710)<1e-6);
 assert.ok(f.some(f=>f.c==='#121419')&&f.some(f=>f.c===v.color));assert.ok(f.filter(f=>f.c==='#c92235').length>=60,'four tail lamps');
 assert.ok(f.filter(f=>f.c==='#c9d0d4').length>20,'chrome horseshoe grille');assert.ok(f.filter(f=>f.c==='#d4d9db').length>5,'paired engine scoops');
 const car=createVehicleVisual(THREE,id,v.color,{}, {animateWheels:true}),size=car.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(ROAD_WORLD_SCALE/vehicleWorldScale(id));
 assert.ok(car.userData.triangleCount<8500&&car.userData.triangleCount>6500);assert.ok(Math.abs(size.x-1.812040)<.002&&Math.abs(size.y-1.069829)<.002&&Math.abs(size.z-4.065399)<.002);
 assert.equal(new Set(car.geometry.getAttribute('hrcWheelIndex').array).size,5);
});
test('custom primary colour, paint provenance on both stock painted colours, league livery override',()=>{
 const colour='#1387a1',a=rawVehicleFaces(id,colour,{paintFinish:'metallic'}),b=rawVehicleFaces(id,colour,{teamLivery:true,teamKitId:'argentina',number:2});
 assert.ok(a.some(f=>f.c===colour&&f.metallicPaint));assert.ok(a.some(f=>f.c==='#121419'&&f.metallicPaint));
 assert.ok(!b.some(f=>f.c==='#121419'),'team overrides both primary and secondary paint');
 assert.ok(b.some(f=>f.footballNumber===2));assert.ok(b.some(f=>f.c==='#344751'),'glass preserved');
 const gold=rawVehicleFaces(id,colour,{paintFinish:'gold'});assert.ok(!gold.some(f=>f.c==='#121419'));
 const wheelSig=f=>JSON.stringify([f.c,f.p,f.group]);assert.deepEqual(a.filter(f=>f.group).map(wheelSig),b.filter(f=>f.group).map(wheelSig));
});
