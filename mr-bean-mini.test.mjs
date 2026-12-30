import test from 'node:test';import assert from 'node:assert/strict';
import {rawVehicleFaces,VEHICLE_ROSTER,miniLivery,vehicleLiveryKey} from './vehicle-roster.js';
import {MR_BEAN_SKIN,MR_BEAN_YELLOW,MR_BEAN_BONNET,validSkin,skinUnlockFor} from './champion-livery.js';
const skin=MR_BEAN_SKIN,colour='#d4c4a0',opts={skin,roofColor:'#aa3344',stripeColor:'#1111cc'},same=(a,b)=>assert.deepEqual(a,b);
const bounds=faces=>[0,1,2].map(k=>[Math.min(...faces.flatMap(f=>f.p.map(p=>p[k]))),Math.max(...faces.flatMap(f=>f.p.map(p=>p[k])))]);
const groups=faces=>[...new Set(faces.filter(f=>f.group).map(f=>JSON.stringify(f.group)))].sort();
const triangles=faces=>faces.reduce((n,f)=>n+f.p.length-2,0);
test('Bean Mini registry and mini-only effective paint; actual shell, black bonnet, yellow roof, steel caps, padlocks',()=>{
 assert.equal(validSkin(skin),skin);assert.equal(skinUnlockFor(skin),skin);assert.equal(miniLivery('mini',opts).skin,skin);assert.notEqual(vehicleLiveryKey('mini',opts),vehicleLiveryKey('mini',{}));
 const normal=rawVehicleFaces('mini',colour,{}),bean=rawVehicleFaces('mini',colour,opts);
 assert.ok(bean.length&&bean.flatMap(f=>f.p.flat()).every(Number.isFinite));
 same(bean,rawVehicleFaces('mini','#ff0000',{skin,roofColor:'#000000',stripeColor:'#ffffff'}));
 assert.ok(bean.some(f=>f.c===MR_BEAN_YELLOW));assert.ok(bean.filter(f=>f.c===MR_BEAN_YELLOW&&f.p.every(p=>p[1]>1.29)).length>20,'yellow roof');
 const bonnet=bean.filter(f=>f.c===MR_BEAN_BONNET);assert.ok(bonnet.length>25&&bonnet.every(f=>f.p.every(p=>p[0]>.65&&p[1]>.56&&p[1]<.89)),'black only on front bonnet and lip');
 assert.ok(bean.filter(f=>f.c==='#625d46'&&f.p.every(p=>p[1]>.45&&p[1]<.7)).length===2,'door padlocks, both sides');
 same(groups(bean),groups(normal));assert.equal(groups(bean).length,4);
 assert.ok(bean.filter(f=>f.group&&f.c==='#bec7c6').length===4,'four plain hub centre caps');
 assert.ok(triangles(bean)<=8500&&triangles(bean)-triangles(normal)<150,'bounded mobile mesh cost');
 const A=bounds(bean),B=bounds(normal);for(let k=0;k<3;k++)assert.ok(A[k].every((n,j)=>Math.abs(n-B[k][j])<.13),'same vehicle envelope within removed lamp geometry');
});
test('Bean is no-op on every other vehicle and explicit football team kits override it',()=>{
 for(const v of VEHICLE_ROSTER.filter(v=>v.id!=='mini')){
  assert.equal(miniLivery(v.id,{skin}).skin,undefined);
  same(rawVehicleFaces(v.id,v.color,{skin}),rawVehicleFaces(v.id,v.color,{}));
 }
 for(const teamKitId of [undefined,'england','argentina']){const football={teamLivery:true,teamKitId,number:4,roofColor:'#ccddff',stripeColor:'#ccddff',paintFinish:'metallic'};
  same(rawVehicleFaces('mini','#e82032',{...football,skin}),rawVehicleFaces('mini','#e82032',football));
 }
});
test('metallic finish tags only yellow paint, never black bonnet, steel caps or padlocks',()=>{
 const plain=rawVehicleFaces('mini',colour,{skin}),metal=rawVehicleFaces('mini',colour,{skin,paintFinish:'metallic'});
 same(metal.map(({metallicPaint,...f})=>f),plain);
 assert.ok(metal.some(f=>f.c===MR_BEAN_YELLOW&&f.metallicPaint));
 for(const f of metal.filter(f=>f.c===MR_BEAN_BONNET||f.c==='#625d46'||f.c==='#bec7c6'||f.group))assert.ok(!f.metallicPaint);
});
