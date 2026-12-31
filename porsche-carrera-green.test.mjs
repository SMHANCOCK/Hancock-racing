import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from './three.module.js';
import {createVehicleVisual,rawVehicleFaces,miniLivery} from './vehicle-roster.js';
const skin='porsche-carrera-green',green='#18a52b';
test('Carrera green is Porsche-only with white body, native stripe, green Fuchs centres and unchanged animated wheel footprint',()=>{
 const f=rawVehicleFaces('porsche911','#b12345',{skin,paintFinish:'gold'}),stock=rawVehicleFaces('porsche911','#f6f3eb');
 assert.ok(f.filter(q=>q.c==='#f6f3eb').length>500);
 const stripe=f.filter(q=>q.c===green&&!q.group&&q.p.every(p=>p[0]>-.72&&p[0]<.87&&p[1]>.34&&p[1]<.57));
 assert.ok(stripe.length>450);assert.ok(stripe.some(q=>q.p.every(p=>p[2]>0)));assert.ok(stripe.some(q=>q.p.every(p=>p[2]<0)));
 const rim=f.filter(q=>q.c===green&&q.group),groups=[...new Set(rim.map(q=>q.group))];assert.equal(groups.length,4);
 for(const g of groups){assert.ok(f.some(q=>q.group===g&&q.c==='#bbc3c5'&&q.p.length===28));assert.ok(f.some(q=>q.group===g&&q.c==='#1e2427'))}
 assert.ok(f.some(q=>q.c===green&&!q.group&&q.p.every(p=>p[0]>1.8&&p[1]>.39&&p[1]<.425)));
 assert.ok(f.some(q=>q.c===green&&!q.group&&q.p.every(p=>p[0]<-1.8&&p[1]>.38&&p[1]<.42)));
 assert.ok(!stock.some(q=>q.c===green));
 const a=createVehicleVisual(THREE,'porsche911','#f6f3eb'),b=createVehicleVisual(THREE,'porsche911','#112233',{skin,paintFinish:'gold'},{animateWheels:true});
 assert.deepEqual(a.geometry.boundingBox,b.geometry.boundingBox);assert.ok(b.userData.triangleCount<9000);assert.equal(b.userData.paintFinish,'standard');
 assert.equal(miniLivery('porsche911',{skin}).skin,skin);assert.equal(miniLivery('mini',{skin}).skin,undefined);
 assert.deepEqual(rawVehicleFaces('mini','#c7212b',{skin}),rawVehicleFaces('mini','#c7212b',{}));
});
test('Actual football tournament colours override personal Carrera livery',()=>{
 const team={teamLivery:true,teamKitId:'england',number:2};
 assert.deepEqual(rawVehicleFaces('porsche911','#ffffff',{...team,skin}),rawVehicleFaces('porsche911','#ffffff',team));
});
