import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,vehicleInfo,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
import {readFileSync} from 'node:fs';
test('Ferrari F40 original compact model, correct dimensions, 4 tail lamps, triple exhaust, 4 animateable wheels',()=>{
 const v=vehicleInfo('f40'),stock=rawVehicleFaces(v.id),custom=rawVehicleFaces(v.id,'#4e6bce');
 assert.equal(v.name,'Ferrari F40 (1987)');assert.equal(v.color,'#dc202b');assert.equal(v.length,4.358);assert.equal(VEHICLE_ROSTER.length,19);
 assert.ok(stock.length>2000);assert.equal(stock.length,custom.length);
 for(let i=0;i<stock.length;i++){assert.deepEqual(stock[i].p,custom[i].p);assert.ok(stock[i].p.flat().every(Number.isFinite));if(stock[i].c===v.color)assert.equal(custom[i].c,'#4e6bce')}
 const mesh=createVehicleVisual(THREE,v.id,v.color,{}, {animateWheels:true}),b=mesh.geometry.boundingBox.getSize(new THREE.Vector3());
 assert.ok(mesh.userData.triangleCount<8500);assert.ok(b.z>3.8&&b.z<4.05);assert.ok(b.x>1.7&&b.x<1.9);assert.ok(b.y>.98&&b.y<1.05);
 const groups=[...new Set(stock.filter(f=>f.group).map(f=>f.group))];assert.equal(groups.length,4);assert.deepEqual([...new Set(groups.map(g=>g.center[0]))].sort((a,b)=>a-b),[-1.225,1.225]);
 // Actual four circular lens meshes on flat rear fascia; no painted decal.
 const lenses=stock.filter(f=>f.p.length===22&&['#c62e34','#cb6030'].includes(f.c)&&f.p.every(p=>p[0]<-2.20));assert.equal(lenses.length,4);
 const glass=stock.filter(f=>f.c==='#26363e');assert.ok(glass.length>10);
 assert.ok(stock.filter(f=>f.c==='#d89122').length>15);assert.ok(stock.filter(f=>f.c==='#cbd1d5'&&f.group).length>10);
});
test('locked and unlocked preview artwork present, Ferrari badge in three selectors',()=>{
 for(const p of ['menu-assets/mystery-car-03.webp','menu-assets/f40-unlock.webp'])assert.equal(readFileSync(p).toString('ascii',8,12),'WEBP');
 for(const p of ['index.html','motorway-mayhem.html','football-garage-badges.js'])assert.match(readFileSync(p,'utf8'),/f40:\['FERRARI','F40 \(1987\)','ferrari'\]/);
});
