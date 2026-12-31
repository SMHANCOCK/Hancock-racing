import {ROAD_WORLD_SCALE,vehicleWorldScale} from './vehicle-scale.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {vehicleInfo,rawVehicleFaces,createVehicleVisual,VEHICLE_ROSTER,MOTORWAY_VEHICLES} from './vehicle-roster.js';
import {readFileSync} from 'node:fs';

test('1961 E-Type 3.8 FHC is an original period body with registered wheelbase and 3D geometry budget',()=>{
 const info=vehicleInfo('etype');
 assert.equal(info.name,'Jaguar E-Type Series 1 FHC (1961)');assert.equal(info.color,'#1d513e');
 assert.ok(VEHICLE_ROSTER.includes(info));assert.ok(MOTORWAY_VEHICLES.includes(info));assert.ok(info.thumb.startsWith('data:image/svg+xml,'));
 const f=rawVehicleFaces('etype');let groups=[...new Set(f.flatMap(p=>p.group?[p.group]:[]))];
 assert.equal(groups.length,4);const axles=[...new Set(groups.map(p=>p.center[0]))].sort((a,b)=>a-b);
 assert.ok(Math.abs(axles[1]-axles[0]-2.438)<.0001);assert.ok(Math.abs(groups[0].center[1]-.339)<.0001);
 const maxY=Math.max(...f.flatMap(p=>p.p.map(a=>a[1])));assert.equal(maxY,1.227);
 const visual=createVehicleVisual(THREE,'etype',undefined,{}, {animateWheels:true});
 assert.ok(visual.userData.triangleCount>=7000&&visual.userData.triangleCount<=8500);
 const box=visual.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(ROAD_WORLD_SCALE/vehicleWorldScale('etype')).toArray();
 assert.ok(Math.abs(box[0]-1.47384)<.002);assert.ok(Math.abs(box[2]-4.04718)<.002);
 assert.ok(visual.geometry.attributes.hrcWheelIndex||visual.geometry.attributes.wheelIndex||Object.keys(visual.geometry.attributes).some(k=>/wheel/i.test(k)));
});
test('E-type retains window glass, moulded lips, grille, red lamps, chrome body and tyre details across paint changes',()=>{
 const f=rawVehicleFaces('etype','#b36542'),base=rawVehicleFaces('etype');assert.equal(f.length,base.length);
 assert.ok(f.filter(a=>a.c==='#b36542').length>1000);
 for(const color of ['#455d66','#3c4f57','#11181b','#a71c28','#c2cbd0','#182326'])assert.ok(f.some(a=>a.c===color),color);
 assert.ok(f.filter(a=>a.group).length>500);
 const logo=readFileSync(new URL('./garage-jaguar-badge.svg',import.meta.url),'utf-8');
 assert.ok(logo.includes('viewBox="10 15 820 427"'));assert.ok(logo.includes('CC0'));assert.ok(!/<rect\b/.test(logo));
});
