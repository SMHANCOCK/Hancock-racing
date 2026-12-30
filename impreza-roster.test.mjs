import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
const id='impreza',paint='#2054b5',mesh=rawVehicleFaces(id,paint),team=rawVehicleFaces(id,'#e82032',{teamLivery:true,number:2}),kit=rawVehicleFaces(id,paint,{skin:'football-england-kit'});
assert(mesh.length>1000); assert(mesh.some(f=>f.c==='#f1ed22'));assert(!team.some(f=>f.c==='#f1ed22'));assert(!kit.some(f=>f.c==='#f1ed22'));assert.equal(new Set(mesh.filter(f=>f.group).map(f=>f.group.center.join())).size,4);
const car=createVehicleVisual(THREE,id,paint),box=car.geometry.boundingBox,size=box.getSize(new THREE.Vector3());assert(size.z>3.8&&size.z<4); assert(size.y>1.2&&size.y<1.3);assert(car.userData.triangleCount<9500);assert(mesh.every(f=>f.p.every(p=>p.every(Number.isFinite))));
const metallic=createVehicleVisual(THREE,id,paint,{paintFinish:'metallic'});assert(metallic.geometry.getAttribute('metallicPaint').array.includes(1));console.log('Impreza:',mesh.length,'faces',car.userData.triangleCount,'triangles',size.toArray());
