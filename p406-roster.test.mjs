import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,vehicleInfo,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
import {Room as LAN} from './garage-transport.js';
import {Room as ONLINE} from './online-relay/room-state.js';
import {sampleSharedTraffic} from './motorway-shared.js';

const car=vehicleInfo('p406'),repaint='#bfc5c9';
assert.equal(car.name,'Peugeot 406 Coupé');
assert.equal(car.color,'#4d8eaf');assert.equal(car.length,4.615);
assert.equal(VEHICLE_ROSTER.filter(v=>v.id==='p406').length,1);
const f=rawVehicleFaces('p406'),r=rawVehicleFaces('p406',repaint);
assert.ok(f.length>2500);assert.equal(f.length,r.length);
for(let i=0;i<f.length;i++){
 assert.deepEqual(f[i].p,r[i].p);assert.ok(f[i].p.flat().every(Number.isFinite));
 if(f[i].c===car.color)assert.equal(r[i].c,repaint);
}
assert.ok(f.filter(q=>q.c===car.color).length>400);
const reflect=(p,m=false)=>p.map(([x,y,z])=>[x,y,m?-z:z].map(n=>Math.abs(n)<1e-8?'0.00000000':n.toFixed(8)).join(',')).sort().join(';');
for(const [faces,colour] of [[f,car.color],[r,repaint]]){
 const mids=faces.filter(q=>q.c===colour&&q.p.every(([x,y,z])=>Math.abs(x)<.95&&y>.25&&y<1.05&&Math.abs(z)>.72));
 assert.ok(mids.length>30);
 const keys=new Set(faces.map(q=>q.c+'|'+reflect(q.p)));
 for(const q of mids)assert.ok(keys.has(colour+'|'+reflect(q.p,true)));
}
const centres=[...new Set(f.filter(q=>q.group).map(q=>q.group.center[0]))].sort((a,b)=>a-b);
assert.deepEqual(centres,[-1.35,1.35]);assert.equal(f.filter(q=>q.group&&q.c==='#cdd6da').length,24);
for(const col of ['#ccd6d9','#455e69','#324a56','#d4e1e5','#c6273e','#e5be48','#e6b267'])assert.ok(f.some(q=>q.c===col),'missing detail '+col);
const model=createVehicleVisual(THREE,'p406'),size=model.geometry.boundingBox.getSize(new THREE.Vector3());
assert.ok(size.x>1.65&&size.x<2.0&&size.z>4.0&&size.z<4.4&&size.y>1.13&&size.y<1.3);
assert.ok(model.userData.triangleCount<8300);
assert.equal(model.geometry.attributes.position.count,model.geometry.attributes.color.count);
for(const R of [LAN,ONLINE]){
 const room=new R('ABCD2345',()=>1000,{track:'sunset',laps:1,mode:R===ONLINE?'online':'lan',maxPlayers:4});
 room.register('host',{name:'Host',car:'p406',color:car.color},true);
 room.register('guest',{name:'Guest',car:'fiesta',color:'#c9ad16'});
 const loadout=room.act('guest','loadout',{car:'p406',color:repaint});
 assert.equal(loadout.players.find(p=>p.id===loadout.you).car,'p406');
 for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
 assert.equal(room.act('host','start').players.filter(p=>p.car==='p406').length,2);
}
const road=readFileSync('motorway-mayhem.html','utf8');assert.match(road,/const garageRoadModels=\[[^\]]*'p406'/);
let count=0;for(let seed=1;seed<=20;seed++)for(let i=1;i<=30;i++)count+=sampleSharedTraffic(seed,i*10,i*320,95,470,true).filter(v=>v.modelId==='p406').length;
assert.ok(count>10);
// Integration import pins are checked in the main regression suite.
console.log('PASS Peugeot 406 Coupé reference proportions, mirrored paint, details, garage, LAN/online and traffic.',{triangles:model.userData.triangleCount,trafficSamples:count});
