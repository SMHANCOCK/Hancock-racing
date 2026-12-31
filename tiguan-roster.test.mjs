import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from './three.module.js';
import { VEHICLE_ROSTER, vehicleInfo, rawVehicleFaces, createVehicleVisual, factorySilverFinish } from './vehicle-roster.js';
import {Room as LAN} from './garage-transport.js';
import {Room as Online} from './online-relay/room-state.js';
import {sampleSharedTraffic} from './motorway-shared.js';
const t=vehicleInfo('tiguan');
assert.equal(t.name,'Volkswagen Tiguan Mk1');
assert.equal(t.color,'#bfc5c9');
assert.equal(VEHICLE_ROSTER.length,21);
assert.equal(new Set(VEHICLE_ROSTER.map(v=>v.id)).size,VEHICLE_ROSTER.length);
assert.ok(t.thumb.startsWith('data:image/svg+xml,'));
const f=rawVehicleFaces(t.id),p=rawVehicleFaces(t.id,'#a51b25');
assert.ok(factorySilverFinish(t.id)&&factorySilverFinish(t.id,t.color,{paintFinish:'standard'}));
assert.ok(!factorySilverFinish(t.id,'#a51b25')&&!factorySilverFinish(t.id,t.color,{teamLivery:true}));
assert.ok(f.filter(face=>face.metallicPaint).length>100);
assert.ok(!p.some(face=>face.metallicPaint));
assert.ok(!f.some(face=>face.metallicPaint&&(face.group||face.unlit)));
assert.ok(!rawVehicleFaces(t.id,t.color,{teamLivery:true}).some(face=>face.metallicPaint));
assert.ok(f.length>1500);assert.equal(f.length,p.length);
assert.ok(f.some((q,i)=>q.c!==p[i].c));
for(let i=0;i<f.length;i++){assert.deepEqual(f[i].p,p[i].p);assert.ok(f[i].p.flat().every(Number.isFinite))}
// Confirm the dedicated body shell is symmetrical and recolours both sides.
for(const [faces,colour] of [[f,t.color],[p,'#a51b25']]){
 const points=(face,reflect=false)=>face.p.map(([x,y,z])=>[x,y,reflect?-z:z].map(v=>Math.abs(v)<1e-8?'0.00000000':v.toFixed(8)).join(',')).sort().join(';');
 const sideShell=faces.filter(face=>face.p.length===4&&face.p.every(([x,y,z])=>x>-.85&&x<.85&&y>.23&&y<1.10&&Math.abs(z)>.70)&&[colour,'#303438'].includes(face.c));
 const all=new Set(faces.map(face=>face.c+'|'+points(face)));
 assert.ok(sideShell.filter(face=>face.c===colour).length>10);
 assert.ok(sideShell.filter(face=>face.c==='#303438').length>10);
 for(const face of sideShell)assert.ok(all.has(face.c+'|'+points(face,true)), 'unmatched side shell '+face.c);
}
assert.ok(f.some(face=>face.c==='#22292d'));
assert.ok(f.some(face=>face.c==='#c62c3b'));
assert.ok(f.some(face=>face.c==='#1c2429'));
const model=createVehicleVisual(THREE,t.id,t.color),box=model.geometry.boundingBox;
assert.equal(model.userData.paintFinish,'metallic');
assert.equal(createVehicleVisual(THREE,t.id,'#a51b25').userData.paintFinish,'standard');
const size=box.getSize(new THREE.Vector3());assert.ok(size.x>1.5&&size.x<2.2&&size.y>1.4&&size.y<1.7&&size.z>3.8&&size.z<4.1);
assert.equal(model.geometry.attributes.position.count,model.geometry.attributes.color.count);
assert.ok(model.userData.triangleCount<7000);
for(const R of [LAN,Online]){
 const room=new R('ABCD2345',()=>1000,{track:'sunset',laps:1,mode:R===Online?'online':'lan',maxPlayers:4});
 room.register('h',{name:'Host',car:'tiguan',color:t.color,motorwayProtocol:2,rosterVersion:7},true);
 room.register('g',{name:'Guest',car:'fiesta',color:'#c9ad16',motorwayProtocol:2,rosterVersion:7});
 const r=room.act('g','loadout',{car:'tiguan',color:'#123456'});assert.equal(r.players.find(p=>p.id===r.you).car,'tiguan');
 for(const key of ['h','g'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
 assert.equal(room.act('h','start').players.filter(p=>p.car==='tiguan').length,2);
}
let tig=0,old=0;for(let seed=1;seed<20;seed++)for(let i=1;i<30;i++){
 const a=sampleSharedTraffic(seed,i*10,i*320), b=sampleSharedTraffic(seed,i*10,i*320,95,470,true);
 assert.deepEqual(a.map(v=>[v.id,v.s,v.x,v.speed,v.indicator]),b.map(v=>[v.id,v.s,v.x,v.speed,v.indicator]));
 assert.deepEqual(b,sampleSharedTraffic(seed,i*10,i*320,95,470,true));
 tig+=b.filter(v=>v.modelId==='tiguan').length;old+=a.filter(v=>v.modelId==='tiguan').length;
}
assert.ok(tig>10);assert.equal(old,0);
for(const page of ['index.html','motorway-mayhem.html']){const s=readFileSync(page,'utf8');assert.ok(s.includes("tiguan:['VOLKSWAGEN','TIGUAN MK1','volkswagen']"));assert.ok(s.includes('garage-volkswagen-badge.webp'));assert.ok(s.includes('vehicle-roster.js?v=39'));assert.match(s,/#garageBrandLogo\[data-brand=volkswagen\]\{[^}]*clip-path:circle\(47\.6%/)}
assert.ok(readFileSync('motorway-mayhem.html','utf8').match(/const garageRoadModels=\[[^\]]*'tiguan'/));
assert.match(readFileSync('index.html','utf8'),/\.lanResultBrand\[alt=VOLKSWAGEN\]\{[^}]*clip-path:circle/);
assert.ok(readFileSync('garage-client.js','utf8').includes('rosterVersion:11'));
let r=new Online('ABCD2345',()=>1000,{track:'motorway',laps:1,mode:'online',maxPlayers:4});
r.register('h',{name:'Host',car:'tiguan',color:t.color,motorwayProtocol:2,rosterVersion:7},true);
r.register('g',{name:'Old client',car:'fiesta',color:'#c9ad16',motorwayProtocol:2});
for(const k of ['h','g'])r.act(k,'ready',{ready:true,track:'motorway',laps:1});
assert.throws(()=>r.act('h','start'),/latest game link/);
console.log('Tiguan: geometry, paint, garage, LAN/online rooms, deterministic traffic and old-client compatibility passed.',{triangles:model.userData.triangleCount,trafficSamples:tig});
