import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,vehicleInfo,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
import {Room as LAN} from './garage-transport.js';
import {Room as ONLINE} from './online-relay/room-state.js';
import {sampleSharedTraffic} from './motorway-shared.js';

const car=vehicleInfo('focus'),repaint='#bfc5c9';
assert.equal(car.name,'Ford Focus Mk2 (2009)');
assert.equal(car.color,'#18242f');assert.equal(car.length,4.34);
assert.equal(VEHICLE_ROSTER.filter(v=>v.id==='focus').length,1);
const f=rawVehicleFaces('focus'),r=rawVehicleFaces('focus',repaint);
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
assert.deepEqual(centres,[-1.32,1.32]);assert.equal(f.filter(q=>q.group&&q.c==='#cbd4d7').length,60);
for(const col of ['#c5cfd3','#21416d','#a92130','#d9e1e1','#da3544','#e7bd45','#e3d5b6'])assert.ok(f.some(q=>q.c===col),'missing detail '+col);
const model=createVehicleVisual(THREE,'focus'),size=model.geometry.boundingBox.getSize(new THREE.Vector3());
assert.ok(size.x>1.65&&size.x<2.0&&size.z>3.85&&size.z<4.1&&size.y>1.28&&size.y<1.48);
assert.ok(model.userData.triangleCount<7100);
assert.equal(model.geometry.attributes.position.count,model.geometry.attributes.color.count);
for(const R of [LAN,ONLINE]){
 const room=new R('ABCD2345',()=>1000,{track:'sunset',laps:1,mode:R===ONLINE?'online':'lan',maxPlayers:4});
 room.register('host',{name:'Host',car:'focus',color:car.color},true);
 room.register('guest',{name:'Guest',car:'fiesta',color:'#c9ad16'});
 const loadout=room.act('guest','loadout',{car:'focus',color:repaint});
 assert.equal(loadout.players.find(p=>p.id===loadout.you).car,'focus');
 for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
 assert.equal(room.act('host','start').players.filter(p=>p.car==='focus').length,2);
}
const road=readFileSync('motorway-mayhem.html','utf8');assert.match(road,/const garageRoadModels=\[[^\]]*'focus'/);
let count=0;for(let seed=1;seed<=20;seed++)for(let i=1;i<=30;i++)count+=sampleSharedTraffic(seed,i*10,i*320,95,470,true).filter(v=>v.modelId==='focus').length;
assert.ok(count>10);
for(const page of ['index.html','motorway-mayhem.html'])assert.ok(readFileSync(page,'utf8').includes('vehicle-roster.js?v=37'));
// Rear pillar lights must reach above the beltline, and be mirrored.
for(const col of ['#a92130','#d9e1e1','#da3544']){
 const lights=f.filter(q=>q.c===col&&q.p.every(([x,y,z])=>x< -1.3&&y>.9));
 assert.ok(lights.length>=10);
 const keys=new Set(lights.map(q=>reflect(q.p)));
 for(const q of lights)assert.ok(keys.has(reflect(q.p,true)));
}
console.log('PASS Focus Mk2 Zetec reference proportions, mirrored paint, details, garage, LAN/online and traffic.',{triangles:model.userData.triangleCount,trafficSamples:count});
