import assert from 'node:assert/strict';
import * as V from './vehicle-roster.js';
const THREE=await import(process.env.THREE_MODULE||'./three.module.js');
const meta=V.vehicleInfo('fiesta'),faces=V.rawVehicleFaces('fiesta'),custom=V.rawVehicleFaces('fiesta','#365775');
assert.equal(meta.color,'#c9ad16');assert.equal(meta.length,3.97);
assert.equal(meta.name,'Ford Fiesta Mk7 (2013)');assert.equal(faces.length,custom.length);
assert.ok(faces.every(f=>f.p.flat().every(Number.isFinite)));
assert.ok(faces.filter(f=>f.c===meta.color).length>300);
for(let i=0;i<faces.length;i++){assert.deepEqual(faces[i].p,custom[i].p);if(faces[i].c===meta.color)assert.equal(custom[i].c,'#365775')}
const centers=[...new Set(faces.filter(f=>f.group).map(f=>JSON.stringify(f.group.center)))].map(JSON.parse);
assert.equal(centers.length,4);
assert.deepEqual([...new Set(centers.map(c=>c[0]))].sort((a,b)=>a-b),[-1.245,1.245]);
const mesh=V.createVehicleVisual(THREE,'fiesta'),dims=mesh.geometry.boundingBox.getSize(new THREE.Vector3());
assert.ok(dims.x>1.50&&dims.x<1.82&&dims.z>3.45&&dims.z<3.75&&dims.y>1.28&&dims.y<1.45);
assert.ok(mesh.userData.triangleCount>5500&&mesh.userData.triangleCount<8500);
for(const c of ['#141d24','#21416d','#dbe5e8','#c62e40','#e7bd45','#cbd4d7'])assert.ok(faces.some(f=>f.c===c),c);
const {Room:LAN}=await import('./garage-transport.js');
const {Room:ONLINE}=await import('./online-relay/room-state.js');
const {sampleSharedTraffic}=await import('./motorway-shared.js');
for(const Room of [LAN,ONLINE]){
 const room=new Room('ABCD2345',()=>1000,{track:'sunset',laps:1,mode:Room===ONLINE?'online':'lan',maxPlayers:4});
 room.register('host',{name:'Host',car:'fiesta',color:meta.color},true);room.register('guest',{name:'Guest',car:'focus',color:'#18242f'});
 const loaded=room.act('guest','loadout',{car:'fiesta',color:'#365775'});
 assert.equal(loaded.players.find(p=>p.id===loaded.you).car,'fiesta');
 for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
 assert.equal(room.act('host','start').players.filter(p=>p.car==='fiesta').length,2);
}
let samples=0;for(let seed=1;seed<=20;seed++)for(let i=1;i<=30;i++)samples+=sampleSharedTraffic(seed,i*10,i*320,95,470,true).filter(v=>v.modelId==='fiesta').length;
assert.ok(samples>10);
console.log('Fiesta geometry, recolouring, LAN/online and traffic passed',{faces:faces.length,triangles:mesh.userData.triangleCount,bounds:dims.toArray(),wheelCenters:centers,samples});
