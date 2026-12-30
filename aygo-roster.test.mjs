import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,vehicleInfo,rawVehicleFaces,createVehicleVisual,motorwaySelection} from './vehicle-roster.js';
const info=vehicleInfo('aygo');assert.equal(info.name,'Toyota Aygo Mk1 (2005)');assert.equal(info.color,'#4284c5');assert.ok(info.thumb);assert.equal(info.length,3.405);
assert.ok(VEHICLE_ROSTER.some(v=>v.id==='aygo'));
const body=rawVehicleFaces('aygo',info.color),tris=body.reduce((n,f)=>n+f.p.length-2,0);
assert.ok(tris>4000&&tris<8500);assert.ok(body.every(f=>f.p.every(p=>p.length===3&&p.every(Number.isFinite))));
const bounds=[0,1,2].map(i=>[Math.min(...body.flatMap(f=>f.p.map(p=>p[i]))),Math.max(...body.flatMap(f=>f.p.map(p=>p[i])))]);
assert.ok(bounds[0][1]-bounds[0][0]>3.40&&bounds[0][1]-bounds[0][0]<3.60);
assert.ok(bounds[1][0]>=-.001&&bounds[1][1]>1.46&&bounds[1][1]<1.60);
const wheels=new Set(body.filter(f=>f.group).map(f=>JSON.stringify(f.group.center)));assert.equal(wheels.size,4);
for(const color of ['#e82032','#196de3','#f1c42b'])for(const number of [1,2]){
 const f=rawVehicleFaces('aygo',color,{teamLivery:true,number});assert.ok(f.some(x=>x.footballNumber));assert.ok(f.some(x=>x.footballPanel));
 const mesh=createVehicleVisual(THREE,'aygo',color,{teamLivery:true,number});assert.ok(mesh?.geometry?.attributes?.position?.count>10000);
}
const metal=createVehicleVisual(THREE,'aygo','#4284c5',{paintFinish:'metallic'});assert.ok(metal.geometry.getAttribute('metallicPaint'));assert.ok(metal.geometry.getAttribute('metallicPaint').array.some(x=>x===1));
assert.equal(motorwaySelection('aygo',info.color).id,'aygo');
console.log('PASS Aygo dimensions, wheel groups, valid mesh, '+tris+' triangles, metallic paint, red/blue/yellow football number kits, fallback thumbnail, road selector.');
