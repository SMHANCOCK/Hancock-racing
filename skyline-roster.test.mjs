import {ROAD_WORLD_SCALE,vehicleWorldScale} from './vehicle-scale.js';
import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from './three.module.js';
import {MOTORWAY_VEHICLES,vehicleInfo,rawVehicleFaces,createVehicleVisual,factorySilverFinish} from './vehicle-roster.js';
import {readFileSync} from 'node:fs';
test('R34 is a compact true native coupe with film-inspired stock paint graphics and animated wheels',()=>{
 const v=vehicleInfo('skyline'),stock=rawVehicleFaces(v.id),custom=rawVehicleFaces(v.id,'#ac240f');
 assert.equal(v.name,'Nissan Skyline R34 GT-R (1999)');assert.equal(v.color,'#aebbc3');assert.equal(v.length,4.60);assert.equal(MOTORWAY_VEHICLES.filter(c=>c.id==='skyline').length,1);assert.ok(factorySilverFinish(v.id));assert.ok(!factorySilverFinish(v.id,'#ac240f'));
 assert.equal(stock.length,custom.length);for(let i=0;i<stock.length;i++){assert.deepEqual(stock[i].p,custom[i].p);assert.ok(stock[i].p.flat().every(Number.isFinite));if(stock[i].c===v.color)assert.equal(custom[i].c,'#ac240f')}
 const mesh=createVehicleVisual(THREE,v.id,v.color,{}, {animateWheels:true}),b=mesh.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(ROAD_WORLD_SCALE/vehicleWorldScale(v.id));
 assert.ok(mesh.userData.triangleCount<8500);assert.ok(b.z>4.05&&b.z<4.25);assert.ok(b.x>1.65&&b.x<1.80);assert.ok(b.y>1.20&&b.y<1.24);
 const groups=[...new Set(stock.filter(f=>f.group).map(f=>f.group))];assert.equal(groups.length,4);assert.deepEqual([...new Set(groups.map(g=>g.center[0]))].sort((a,b)=>a-b),[-1.3325,1.3325]);
 const blue=stock.filter(f=>f.c==='#1764bd');assert.ok(blue.length>120);
 assert.ok(blue.some(f=>f.p.every(p=>p[0]>.9&&p[1]>.79)),'blue bonnet stripes');
 assert.ok(blue.some(f=>f.p.every(p=>p[0]<-.9&&Math.abs(p[2])>.7)),'blue rear-quarter graphic');
 assert.ok(blue.some(f=>f.p.every(p=>p[0]<-1.6&&p[1]>1.10)),'blue rear wing');
 for(const [paint,livery] of [['#bc0712',{teamLivery:true,number:2}],['#da2841',{skin:'sunset-cup'}]])assert.ok(!rawVehicleFaces(v.id,paint,livery).some(f=>f.c==='#1764bd'),'genuine team/reward paint replaces stock graphics');
 assert.ok(stock.some(f=>f.c==='#bb292f'&&f.p.every(p=>p[0]<-2.2)));assert.ok(stock.some(f=>f.c==='#dce8e8'&&f.p.every(p=>p[0]>2.1)));
});
test('Skyline mystery and transparent unlocked preview artwork and badge metadata present',()=>{
 for(const p of ['menu-assets/mystery-car-04.webp','menu-assets/skyline-unlock.webp'])assert.equal(readFileSync(p).toString('ascii',8,12),'WEBP');
 for(const p of ['index.html','motorway-mayhem.html','football-garage-badges.js'])assert.match(readFileSync(p,'utf8'),/skyline:\['NISSAN','SKYLINE R34 GT-R','nissan'\]/);
});
