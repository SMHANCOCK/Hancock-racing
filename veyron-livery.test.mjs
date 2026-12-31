import test from 'node:test';
import assert from 'node:assert/strict';
import {rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
import * as THREE from './three.module.js';
const stock=()=>rawVehicleFaces('veyron','#c62033',{});
const spans=f=>{const p=f.flatMap(q=>q.p);return [0,1,2].map(i=>[Math.min(...p.map(v=>v[i])),Math.max(...p.map(v=>v[i]))])};
const raw=skin=>rawVehicleFaces('veyron','#c62033',{skin});
test('custom Veyron paint uses reference colours within exact stock collision bounds',()=>{
 const baseline=stock(),orange=raw('veyron-black-orange'),blue=raw('veyron-blue-black');
 assert.deepEqual(spans(orange),spans(baseline));assert.deepEqual(spans(blue),spans(baseline));
 for(const [f,c,b] of [[orange,'#f0640b','#202b2e'],[blue,'#08a9e5','#12171e']]){
  assert.ok(f.filter(q=>q.c===c&&!q.group).length>100);
  assert.ok(f.filter(q=>q.c===b&&!q.group).length>500);
  assert.equal(new Set(f.filter(q=>q.group&&q.c===c).map(q=>q.group)).size,4);
  assert.ok(f.some(q=>q.group&&q.c==='#171c21'));
 }
 assert.ok(orange.some(q=>q.c==='#f0640b'&&q.p.every(p=>p[0]<-1.8&&p[1]>1.10)));
 assert.ok(blue.some(q=>q.c==='#08a9e5'&&q.p.every(p=>p[0]>1.3&&p[1]>.5)));
 assert.ok(orange.some(q=>q.c==='#f0640b'&&q.p.every(p=>p[0]<-1.3&&p[1]<.55)));
});
test('team kits still override the custom Veyron skin and other cars are unaffected',()=>{
 const kit={teamLivery:true,teamKitId:'england',teamSkin:true,number:2};
 for(const skin of ['veyron-black-orange','veyron-blue-black']){
  assert.deepEqual(rawVehicleFaces('veyron','#ffffff',{...kit,skin}),rawVehicleFaces('veyron','#ffffff',kit));
  assert.deepEqual(rawVehicleFaces('countach','#f4f3ed',{skin}),rawVehicleFaces('countach','#f4f3ed',{}));
  const visual=createVehicleVisual(THREE,'veyron','#c62033',{skin},{animateWheels:true});
  assert.ok(visual.isMesh&&visual.userData.triangleCount<8500);
 }
});
