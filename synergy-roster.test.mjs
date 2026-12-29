import assert from 'node:assert/strict';
import * as V from './vehicle-roster.js';
const THREE=await import(process.env.THREE_MODULE||'./three.module.js');
const d=V.vehicleInfo('synergy'),faces=V.rawVehicleFaces('synergy'),custom=V.rawVehicleFaces('synergy','#1b4e63');
assert.equal(d.color,'#2858a6');assert.equal(d.length,4.45);assert.equal(d.name,'Citroën Synergie');assert.equal(faces.length,custom.length);
assert.ok(faces.every(f=>f.p.flat().every(Number.isFinite)));assert.ok(faces.filter(f=>f.c===d.color).length>300);
for(let i=0;i<faces.length;i++){assert.deepEqual(faces[i].p,custom[i].p);if(faces[i].c===d.color)assert.equal(custom[i].c,'#1b4e63')}
const centers=[...new Set(faces.filter(f=>f.group).map(f=>JSON.stringify(f.group.center)))].map(JSON.parse);assert.equal(centers.length,4);assert.deepEqual([...new Set(centers.map(c=>c[0]))].sort((a,b)=>a-b),[-1.41,1.41]);
const mesh=V.createVehicleVisual(THREE,'synergy'),dims=mesh.geometry.boundingBox.getSize(new THREE.Vector3());assert.ok(dims.x>1.83*.86&&dims.x<2&&dims.z>4.45*.86&&dims.z<4.2&&dims.y>1.45&&dims.y<1.60);
assert.ok(mesh.userData.triangleCount>2000&&mesh.userData.triangleCount<9000);
for(const c of ['#c8d0d2','#445c69','#3c505e','#d9e1dd','#b13c2f','#e6e9df'])assert.ok(faces.some(f=>f.c===c),c);
console.log('Synergie tests passed',{faces:faces.length,triangles:mesh.userData.triangleCount,bounds:dims.toArray(),wheelCenters:centers});
const {Room:LAN}=await import('./garage-transport.js'),{Room:ONLINE}=await import('./online-relay/room-state.js');
const {sampleSharedTraffic}=await import('./motorway-shared.js');
for(const Room of [LAN,ONLINE]){
 const room=new Room('ABCD2345',()=>1000,{track:'sunset',laps:1,mode:Room===ONLINE?'online':'lan',maxPlayers:4});
 room.register('host',{name:'Host',car:'synergy',color:d.color},true);
 room.register('guest',{name:'Guest',car:'focus',color:'#18242f'});
 const loaded=room.act('guest','loadout',{car:'synergy',color:'#1b4e63'});assert.equal(loaded.players.find(p=>p.id===loaded.you).car,'synergy');
 for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
 assert.equal(room.act('host','start').players.filter(p=>p.car==='synergy').length,2);
}
let samples=0;for(let seed=1;seed<=20;seed++)for(let i=1;i<=30;i++)samples+=sampleSharedTraffic(seed,i*10,i*320,95,470,true).filter(v=>v.modelId==='synergy').length;
assert.ok(samples>10);console.log('Synergie room and traffic tests passed',samples);
// New raised, squared bonnet checked at front shoulder on orthographic geometry.
const nose=faces.filter(f=>f.c===d.color).flatMap(f=>f.p).filter(([x,y,z])=>x>d.length*.475&&Math.abs(z)<.35);
assert.ok(Math.max(...nose.map(p=>p[1]))>.86,'boxier front nose should remain high');
