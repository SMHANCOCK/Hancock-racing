import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {vehicleInfo,rawVehicleFaces,createVehicleVisual,MOTORWAY_VEHICLES} from './vehicle-roster.js';
test('1985 Countach QV retains original low wedge proportions, white default, and wheel animation',()=>{
 const car=vehicleInfo('countach');assert.equal(car.id,'countach');assert.match(car.name,/Countach LP5000 Quattrovalvole/);assert.equal(car.color,'#f4f3ed');assert.ok(MOTORWAY_VEHICLES.some(v=>v.id==='countach'));assert.match(car.thumb,/^data:image\/svg\+xml,/);
 const f=rawVehicleFaces('countach',car.color),p=f.flatMap(q=>q.p);
 const bounds=[0,1,2].map(i=>[Math.min(...p.map(v=>v[i])),Math.max(...p.map(v=>v[i]))]);
 assert.ok(Math.abs(bounds[0][1]-bounds[0][0]-4.14)<.05);
 assert.ok(Math.abs(bounds[2][1]-bounds[2][0]-2)<.05);
 assert.ok(Math.abs(bounds[1][1]-1.07)<.02);assert.ok(bounds[1][0]>=0);
 const groups=new Set(f.filter(q=>q.group).map(q=>q.group));
 assert.equal(groups.size,4);assert.deepEqual([...new Set([...groups].map(g=>g.center[0]))].sort(),[-1.225,1.225]);
 assert.ok([...groups].filter(g=>g.center[0]<0).every(g=>Math.abs(g.center[2])===.985));
 assert.ok([...groups].filter(g=>g.center[0]>0).every(g=>Math.abs(g.center[2])===.935));
 const model=createVehicleVisual(THREE,'countach',car.color,{}, {animateWheels:true});
 assert.ok(model.isMesh&&model.geometry.attributes.position.count/3<8500);
 assert.ok(model.geometry.attributes.wheelIndex||Object.keys(model.geometry.attributes).some(k=>/wheel/i.test(k)));
});
test('repaint covers wedge/wing while glass, tail lamps, louvers and wheels remain their own material colours',()=>{
 const a=rawVehicleFaces('countach','#f4f3ed'),b=rawVehicleFaces('countach','#1266aa');
 assert.deepEqual(a.map(q=>q.p),b.map(q=>q.p));assert.ok(b.filter(q=>q.c==='#1266aa').length>500);
 assert.ok(a.filter(q=>q.c==='#273b48').length>10);
 assert.ok(a.some(q=>q.c==='#b42332'&&q.p.every(p=>p[0]<-1.99)));
 assert.ok(a.some(q=>q.c==='#dfe6e5'&&q.p.every(p=>p[0]>1.75)));
 assert.ok(a.some(q=>q.c==='#171b20'&&q.p.every(p=>p[0]<-.65&&p[1]>.80)));
 assert.deepEqual(a.filter(q=>q.group).map(q=>q.c),b.filter(q=>q.group).map(q=>q.c));
});
