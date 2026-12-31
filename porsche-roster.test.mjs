import {vehicleWorldScale} from './vehicle-scale.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {vehicleInfo,rawVehicleFaces,createVehicleVisual,MOTORWAY_VEHICLES} from './vehicle-roster.js';
test('1973 Carrera RS longhood blueprint proportions, ducktail and working animateable wheels',()=>{
 const v=vehicleInfo('porsche911'),a=rawVehicleFaces(v.id),b=rawVehicleFaces(v.id,'#426a8f');
 assert.equal(v.name,'Porsche 911 Carrera RS 2.7 (1973)');assert.equal(v.color,'#f6f3eb');assert.equal(v.length,4.147);assert.ok(MOTORWAY_VEHICLES.some(c=>c.id===v.id));
 assert.ok(v.thumb.startsWith('data:image/svg+xml,'));
 assert.equal(a.length,b.length);for(let i=0;i<a.length;i++){assert.deepEqual(a[i].p,b[i].p);assert.ok(a[i].p.flat().every(Number.isFinite));if(a[i].c===v.color)assert.equal(b[i].c,'#426a8f')}
 const groups=[...new Set(a.filter(f=>f.group).map(f=>f.group))]; assert.equal(groups.length,4);
 const centers=[...new Set(groups.map(g=>g.center[0]))].sort((a,b)=>a-b);assert.ok(Math.abs(centers[1]-centers[0]-2.271)<1e-8);
 const m=createVehicleVisual(THREE,v.id,v.color,{}, {animateWheels:true}),sz=m.geometry.boundingBox.getSize(new THREE.Vector3());
 assert.ok(m.userData.triangleCount<8500);assert.ok(Math.abs(sz.y/vehicleWorldScale(v.id)-1.32)<.001);assert.ok(Math.abs(sz.z/vehicleWorldScale(v.id)-4.147)<.09);
 assert.ok(a.filter(f=>f.c==='#394d55').length>20);assert.ok(a.filter(f=>f.c==='#b32528').length>10);
 assert.ok(a.filter(f=>f.c===v.color&&f.p.some(p=>p[0]<-1.65&&p[1]>.9)).length>10);
});
test('Carrera lamps sit within sculpted wing and broad tapered wraparound rear lighting',()=>{
 const fs=rawVehicleFaces('porsche911'),front=fs.filter(f=>f.c==='#b1c2c5'),rear=fs.filter(f=>f.c==='#d38a28'&&f.p.every(p=>p[0]<-1.70));
 assert.ok(front.length>=48);
 const pt=front.flatMap(f=>f.p),xMin=Math.min(...pt.map(p=>p[0])),xMax=Math.max(...pt.map(p=>p[0]));
 assert.ok(xMin>1.65&&xMax<2.15);assert.ok(xMax-xMin<.43);
 assert.ok(pt.every(p=>p[1]>.60&&p[1]<.86&&Math.abs(p[2])>.48&&Math.abs(p[2])<.74));
 assert.ok(rear.length>=24);assert.ok(rear.some(f=>f.p.some(p=>Math.abs(p[2])>.75&&p[0]>-2.02)));
 // Rear marker continuity uses side-return vertices rather than a second isolated square.
 assert.ok(rear.some(f=>Math.max(...f.p.map(p=>p[0]))-Math.min(...f.p.map(p=>p[0]))>.015));
});
