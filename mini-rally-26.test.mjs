import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from './three.module.js';
import {createVehicleVisual,rawVehicleFaces,miniLivery} from './vehicle-roster.js';
const skin='mini-rally-26';
test('Rally 26 is a Mini-only complete period cosmetic with distinct groups and unchanged footprint',()=>{
 const f=rawVehicleFaces('mini','#32619d',{skin,roofColor:'#000000',stripeColor:'#111111',paintFinish:'gold'});
 assert.ok(f.filter(q=>q.c==='#c7212b').length>500);assert.ok(f.filter(q=>q.c==='#eee8d7').length>100);
 assert.ok(f.filter(q=>q.c==='#d9b85a'&&q.group).length>40);assert.ok(f.filter(q=>q.p.some(p=>p[1]>1.44)&&!q.group).length>50);
 assert.equal([...new Set(f.filter(q=>q.group).map(q=>q.group))].length,4);
 const normal=createVehicleVisual(THREE,'mini'),rally=createVehicleVisual(THREE,'mini','#32619d',{skin,paintFinish:'gold'},{animateWheels:true});
 const a=normal.geometry.boundingBox,b=rally.geometry.boundingBox;
 for(const axis of ['x','z']){assert.ok(Math.abs(a.min[axis]-b.min[axis])<.001);assert.ok(Math.abs(a.max[axis]-b.max[axis])<.001)}
 assert.equal(a.min.y,b.min.y);assert.ok(b.max.y>a.max.y);assert.ok(rally.userData.triangleCount<10000);assert.equal(rally.userData.paintFinish,'standard');
 assert.equal(miniLivery('mini',{skin}).skin,skin);assert.equal(miniLivery('mx5',{skin}).skin,undefined);
 assert.deepEqual(rawVehicleFaces('mx5','#c32124',{skin}),rawVehicleFaces('mx5','#c32124',{}));
});
test('Football teams supersede Rally 26 exactly; no rack, gold rims or personal door plate in football',()=>{
 const team={teamLivery:true,teamKitId:'england',number:2};
 const a=rawVehicleFaces('mini','#ffffff',team),b=rawVehicleFaces('mini','#ffffff',{...team,skin});
 assert.deepEqual(a,b);
 assert.ok(!a.some(q=>q.p.some(p=>p[1]>1.46)));
 const plain=rawVehicleFaces('mini','#cc2222',{}),bean=rawVehicleFaces('mini','#cc2222',{skin:'mr-bean-mini'});
 assert.ok(!plain.some(q=>q.p.some(p=>p[1]>1.46)));assert.ok(!bean.some(q=>q.p.some(p=>p[1]>1.46)));
 assert.ok(bean.some(q=>q.c==='#e7f000'));assert.ok(!plain.some(q=>q.c==='#d9b85a'));
});
