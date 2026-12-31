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
 assert.ok(m.userData.triangleCount<8500);assert.ok(Math.abs(sz.y/.89-1.32)<.001);assert.ok(Math.abs(sz.z/.89-4.147)<.09);
 assert.ok(a.filter(f=>f.c==='#394d55').length>20);assert.ok(a.filter(f=>f.c==='#b32528').length>10);
 assert.ok(a.filter(f=>f.c===v.color&&f.p.some(p=>p[0]<-1.65&&p[1]>.9)).length>10);
});
