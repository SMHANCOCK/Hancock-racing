import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {vehicleInfo,VEHICLE_ROSTER,MOTORWAY_VEHICLES,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
const id='mclarenf1',paint='#ef7715';
test('measured McLaren F1 road car and four animation wheels remain native',()=>{
 const v=vehicleInfo(id);assert.equal(v.name,'McLaren F1 (1994)');assert.equal(v.color,paint);assert.equal(v.length,4.287);assert.ok(v.thumb.startsWith('data:image/svg+xml,')&&VEHICLE_ROSTER.includes(v)&&MOTORWAY_VEHICLES.includes(v));
 const faces=rawVehicleFaces(id),pts=faces.flatMap(f=>f.p);assert.ok(pts.every(p=>p.every(Number.isFinite)));
 const groups=[...new Set(faces.filter(f=>f.group).map(f=>JSON.stringify(f.group.center)))].map(JSON.parse);
 assert.equal(groups.length,4);assert.ok(Math.abs(Math.max(...groups.map(g=>g[0]))-Math.min(...groups.map(g=>g[0]))-2.718)<.001);
 assert.ok(groups.filter(g=>g[0]<0).every(g=>Math.abs(g[0]+1.5445)<.001));assert.ok(groups.filter(g=>g[0]>0).every(g=>Math.abs(g[0]-1.1735)<.001));
 assert.ok(Math.abs(Math.max(...pts.map(p=>p[1]))-1.14)<.001);
 const m=createVehicleVisual(THREE,id,paint,{}, {animateWheels:true});assert.ok(m.userData.triangleCount<=8500);
 assert.equal(new Set(m.geometry.getAttribute('hrcWheelIndex').array).size,5);assert.equal(m.userData.paintFinish,'standard');
 // Rear light clusters are individual round red/amber discs; both sides.
 for(const c of ['#ba2730','#cf7623']){let p=faces.filter(f=>f.c===c).flatMap(f=>f.p);assert.ok(p.length>=80);assert.ok(p.every(q=>q[0]<-2)&&Math.min(...p.map(q=>q[2]))<-.4&&Math.max(...p.map(q=>q[2]))>.4)}
 assert.ok(faces.filter(f=>f.c==='#dce6dc').length>=64,'four optical headlamps');
 assert.ok(faces.filter(f=>f.c==='#42575e').length>=40,'split rear and quarter glass');
 const recolor=rawVehicleFaces(id,'#336699');assert.ok(recolor.filter(f=>f.c==='#336699').length>800);assert.ok(recolor.some(f=>f.c==='#ba2730'));assert.ok(!recolor.some(f=>f.c===paint));
 let metal=createVehicleVisual(THREE,id,'#336699',{paintFinish:'metallic'},{animateWheels:true});assert.equal(metal.userData.paintFinish,'metallic');
 let kit=rawVehicleFaces(id,paint,{teamLivery:true,teamKitId:'england',number:2});assert.ok(kit.some(f=>f.footballNumber));
});
