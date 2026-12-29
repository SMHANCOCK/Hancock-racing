import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,MOTORWAY_VEHICLES,vehicleInfo,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
const car=vehicleInfo('midget'),repaint='#3e7298';
assert.equal(car.name,'MG Midget 1500');assert.equal(car.color,'#e84b16');assert.equal(car.length,3.48);
assert.equal(VEHICLE_ROSTER.filter(v=>v.id==='midget').length,1);assert.equal(MOTORWAY_VEHICLES.filter(v=>v.id==='midget').length,1);
assert.match(car.thumb,/^data:image\/svg\+xml,/);
const f=rawVehicleFaces('midget'),r=rawVehicleFaces('midget',repaint);
assert.ok(f.length>2500&&f.length<4300);assert.equal(f.length,r.length);
assert.ok(f.every(q=>q.p.flat().every(Number.isFinite)));assert.ok(f.filter(q=>q.c===car.color).length>500);
for(let i=0;i<f.length;i++){assert.deepEqual(f[i].p,r[i].p);if(f[i].c===car.color)assert.equal(r[i].c,repaint);if(f[i].c==='#3d4347'||f[i].c==='#bdc6ca')assert.equal(f[i].c,r[i].c)}
for(const c of ['#3d4347','#bdc6ca','#486775','#dc8c29','#ba2037','#20272a','#9ca9af'])assert.ok(f.some(q=>q.c===c),'missing detail '+c)
const groups=[...new Set(f.filter(q=>q.group).map(q=>JSON.stringify(q.group.center)))].map(JSON.parse);
assert.equal(groups.length,4);assert.deepEqual([...new Set(groups.map(q=>q[0]))].sort((a,b)=>a-b),[-1.016,1.016]);
assert.equal(f.filter(q=>q.group&&q.c==='#9ca9af').length,20,'five silver-grey spokes per wheel');
assert.ok(!f.some(q=>q.c===car.color&&q.p.every(([x,y,z])=>x<.05&&x>-.69&&y>.86&&Math.abs(z)<.42)),'roofless cockpit must remain open');
const model=createVehicleVisual(THREE,'midget'),size=model.geometry.boundingBox.getSize(new THREE.Vector3());
assert.ok(size.x>1.20&&size.x<1.45&&size.y>.99&&size.y<1.11&&size.z>3.05&&size.z<3.22);
assert.ok(model.userData.triangleCount>5000&&model.userData.triangleCount<8500);assert.equal(model.geometry.attributes.position.count,model.geometry.attributes.color.count);
console.log('PASS MG Midget 1500 reference proportions, open-top cockpit, orange/custom paint, grey impact trim, wheel centers and original-style five-spoke alloys.',{triangles:model.userData.triangleCount,dimensions:size.toArray()});
