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

// The red/clear lens patches must be continuous across each rear corner.
// Detect a disconnected cluster of lens polygons or lens crossing the hatch centre.
const lampCoats=new Set(['#8c1425','#cc283b','#db3849','#dce3e3','#ad2639','#c62e40','#821726']);
for(const side of [-1,1]){
 const lens=faces.filter(f=>lampCoats.has(f.c)&&f.p.every(([x,y,z])=>x< -1.45&&y>.85&&side*z>.42));
 assert.ok(lens.length>40);
 assert.ok(lens.some(f=>f.c==='#dce3e3'),'integrated clear lens pocket');
 assert.ok(lens.some(f=>f.p.some(p=>p[1]>1.24))&&lens.some(f=>f.p.some(p=>p[1]<.96)),'lens height span');
 const coords=f=>f.p.map(p=>p.map(v=>v.toFixed(5)).join(','));
 const graph=lens.map(coords),visited=new Set([0]),todo=[0];
 while(todo.length){const i=todo.pop();for(let j=0;j<graph.length;j++)if(!visited.has(j)&&graph[i].some(p=>graph[j].includes(p))){visited.add(j);todo.push(j)}}
 assert.equal(visited.size,graph.length,'corner lens is a single connected mesh');
}
assert.ok(faces.some(f=>f.c==='#d0d8db'&&f.p.every(p=>p[0]<-1.8&&p[1]>.82&&p[1]<.88)),'chrome hatch strip');
assert.ok(faces.some(f=>f.c==='#252b2e'&&f.p.every(p=>p[0]< -1.8&&p[1]<.40)),'rear lower diffuser');
console.log('Continuous swept corner lamps, chrome hatch trim and diffuser verified');
