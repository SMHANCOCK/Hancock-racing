import assert from 'node:assert/strict';
import * as V from './vehicle-roster.js';
const THREE=await import(process.env.THREE_MODULE||'./three.module.js');
const zx=V.vehicleInfo('zx'),faces=V.rawVehicleFaces('zx'),custom=V.rawVehicleFaces('zx','#1b4e63');
assert.equal(zx.color,'#c9cdd0');assert.equal(zx.length,4.07);
assert.equal(zx.name,'Citroën ZX');assert.equal(faces.length,custom.length);
assert.ok(faces.every(f=>f.p.flat().every(Number.isFinite)));
assert.ok(faces.filter(f=>f.c===zx.color).length>300);
for(let i=0;i<faces.length;i++){assert.deepEqual(faces[i].p,custom[i].p);if(faces[i].c===zx.color)assert.equal(custom[i].c,'#1b4e63')}
const centers=[...new Set(faces.filter(f=>f.group).map(f=>JSON.stringify(f.group.center)))].map(JSON.parse);assert.equal(centers.length,4);assert.deepEqual([...new Set(centers.map(c=>c[0]))].sort((a,b)=>a-b),[-1.27,1.27]);
const mesh=V.createVehicleVisual(THREE,'zx'),dims=mesh.geometry.boundingBox.getSize(new THREE.Vector3());assert.ok(dims.x>1.70*.86&&dims.x<1.88&&dims.z>4.07*.86&&dims.z<3.8&&dims.y>1.2&&dims.y<1.32);
assert.ok(mesh.userData.triangleCount>2000&&mesh.userData.triangleCount<8500);
for(const c of ['#303537','#252b2e','#455a63','#3c505a','#d4ddd9','#b5232f','#c8cfcc'])assert.ok(faces.some(f=>f.c===c),c);
console.log('ZX tests passed',{faces:faces.length,triangles:mesh.userData.triangleCount,bounds:dims.toArray(),wheelCenters:centers});

const {Room:LAN}=await import('./garage-transport.js');
const {Room:ONLINE}=await import('./online-relay/room-state.js');
const {sampleSharedTraffic}=await import('./motorway-shared.js');
for(const Room of [LAN,ONLINE]){
 const room=new Room('ABCD2345',()=>1000,{track:'sunset',laps:1,mode:Room===ONLINE?'online':'lan',maxPlayers:4});
 room.register('host',{name:'Host',car:'zx',color:zx.color},true);
 room.register('guest',{name:'Guest',car:'focus',color:'#18242f'});
 const loaded=room.act('guest','loadout',{car:'zx',color:'#1b4e63'});
 assert.equal(loaded.players.find(p=>p.id===loaded.you).car,'zx');
 for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
 assert.equal(room.act('host','start').players.filter(p=>p.car==='zx').length,2);
}
let samples=0;for(let seed=1;seed<=20;seed++)for(let i=1;i<=30;i++)samples+=sampleSharedTraffic(seed,i*10,i*320,95,470,true).filter(v=>v.modelId==='zx').length;
assert.ok(samples>10);console.log('ZX room and traffic tests passed',samples);
