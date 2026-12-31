import {ROAD_WORLD_SCALE,vehicleWorldScale} from './vehicle-scale.js';
import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,MOTORWAY_VEHICLES,vehicleInfo,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
import {FOOTBALL_TEN_SKIN} from './champion-livery.js?v=6';
const id='shelbygt500',v=vehicleInfo(id);
test('1967 Shelby dimensions, original striped mesh and independent four wheels',()=>{
 assert.equal(v.name,'Shelby GT500 Mustang (1967)');assert.equal(v.length,4.740);assert.equal(v.color,'#315743');assert.ok(v.thumb.startsWith('data:image/svg+xml'));
 assert.ok(VEHICLE_ROSTER.includes(v)&&MOTORWAY_VEHICLES.includes(v));
 const f=rawVehicleFaces(id),p=f.flatMap(f=>f.p);assert.ok(p.every(p=>p.every(Number.isFinite)));
 const group=[...new Set(f.filter(f=>f.group).map(f=>JSON.stringify(f.group.center)))].map(JSON.parse);
 assert.equal(group.length,4);assert.ok(Math.abs(Math.max(...group.map(w=>w[0]))-Math.min(...group.map(w=>w[0]))-2.7432)<1e-6);
 assert.ok(f.some(f=>f.c==='#eeeade')&&f.some(f=>f.c===v.color));
 assert.ok(f.filter(f=>f.c==='#b72a2d').length>=12);
 const car=createVehicleVisual(THREE,id,v.color,{}, {animateWheels:true});const size=car.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(ROAD_WORLD_SCALE/vehicleWorldScale(id));assert.ok(car.userData.triangleCount<8500&&car.userData.triangleCount>6000);
 assert.ok(Math.abs(size.x-1.618690)<.002&&Math.abs(size.y-1.166790)<.002&&Math.abs(size.z-4.284353)<.002);assert.equal(new Set(car.geometry.getAttribute('hrcWheelIndex').array).size,5)
});
test('repaint, stripes preserved on Number Ten, overridden for football and gold',()=>{
 const colour='#1387a1',a=rawVehicleFaces(id,colour,{paintFinish:'metallic'}),b=rawVehicleFaces(id,colour,{teamLivery:true,teamKitId:'argentina',number:2});
 assert.ok(a.some(f=>f.c===colour&&f.metallicPaint));assert.ok(a.some(f=>f.c==='#eeeade'&&f.metallicPaint));
 assert.ok(!b.some(f=>f.c==='#eeeade'));assert.ok(b.some(f=>f.footballNumber===2));assert.ok(b.some(f=>f.c==='#37494e'));
 assert.ok(rawVehicleFaces(id,colour,{skin:FOOTBALL_TEN_SKIN}).some(f=>f.c==='#eeeade'));
 assert.ok(!rawVehicleFaces(id,colour,{paintFinish:'gold'}).some(f=>f.c==='#eeeade'));
 const sig=f=>JSON.stringify([f.c,f.p,f.group]);assert.deepEqual(a.filter(f=>f.group).map(sig),b.filter(f=>f.group).map(sig))
});
