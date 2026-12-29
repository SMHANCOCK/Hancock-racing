import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,vehicleInfo,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
import {Room as LAN} from './garage-transport.js';
import {Room as ONLINE} from './online-relay/room-state.js';
import {sampleSharedTraffic} from './motorway-shared.js';

const car=vehicleInfo('galaxy'),repaint='#bfc5c9';
assert.equal(car.name,'Ford Galaxy (2013)');
assert.equal(car.color,'#45494c');assert.equal(car.length,4.82);
assert.equal(VEHICLE_ROSTER.filter(v=>v.id==='galaxy').length,1);
const f=rawVehicleFaces('galaxy'),r=rawVehicleFaces('galaxy',repaint);
assert.ok(f.length>2500);assert.equal(f.length,r.length);
for(let i=0;i<f.length;i++){
 assert.deepEqual(f[i].p,r[i].p);assert.ok(f[i].p.flat().every(Number.isFinite));
 if(f[i].c===car.color)assert.equal(r[i].c,repaint);
}
assert.ok(f.filter(q=>q.c===car.color).length>400);
// Side blueprint ground line is ~310px/metre at 2.85 m wheelbase.
 // Keep the higher, more distinct bonnet silhouette through regressions.
const paintPts=f.filter(q=>q.c===car.color).flatMap(q=>q.p);
const bonnetHeight=(lo,hi)=>Math.max(...paintPts.filter(([x,y,z])=>x>=lo&&x<=hi&&Math.abs(z)<.14).map(([,y])=>y));
assert.ok(bonnetHeight(1.65,1.72)>1.00&&bonnetHeight(1.65,1.72)<1.09);
assert.ok(bonnetHeight(1.89,1.94)>.94&&bonnetHeight(1.89,1.94)<1.01);
assert.ok(bonnetHeight(2.06,2.12)>.88&&bonnetHeight(2.06,2.12)<.96);
assert.ok(bonnetHeight(2.30,2.41)>.78&&bonnetHeight(2.30,2.41)<.86);

// A genuine raked front quarter pane, rather than a narrowing slit.
const projectedArea=p=>p.slice(1,-1).reduce((area,v,i)=>area+Math.abs((v[0]-p[0][0])*(p[i+2][1]-p[0][1])-(v[1]-p[0][1])*(p[i+2][0]-p[0][0]))*.5,0);
for(const side of [-1,1]){
 const quarter=f.filter(q=>q.c==='#415663'&&q.p.every(([x,y,z])=>x>=.81&&x<=1.26&&z*side>.73));
 assert.ok(quarter.reduce((area,q)=>area+projectedArea(q.p),0)>.055,'ample triangular quarter glass');
 const divider=f.filter(q=>q.c==='#161e24'&&q.p.every(([x,y,z])=>x>=.3369&&x<=.8101&&z*side>.70&&y>1.05));
 const pts=divider.flatMap(q=>q.p);
 assert.ok(pts.some(([x,y])=>x<.40&&y>1.58),'raked pillar reaches roof');
 assert.ok(pts.some(([x,y])=>x>.75&&y<1.12),'raked pillar reaches beltline');
}
const reflect=(p,m=false)=>p.map(([x,y,z])=>[x,y,m?-z:z].map(n=>Math.abs(n)<1e-8?'0.00000000':n.toFixed(8)).join(',')).sort().join(';');
for(const [faces,colour] of [[f,car.color],[r,repaint]]){
 const mids=faces.filter(q=>q.c===colour&&q.p.every(([x,y,z])=>Math.abs(x)<.95&&y>.25&&y<1.05&&Math.abs(z)>.72));
 assert.ok(mids.length>30);
 const keys=new Set(faces.map(q=>q.c+'|'+reflect(q.p)));
 for(const q of mids)assert.ok(keys.has(colour+'|'+reflect(q.p,true)));
}
const centres=[...new Set(f.filter(q=>q.group).map(q=>q.group.center[0]))].sort((a,b)=>a-b);
assert.deepEqual(centres,[-1.425,1.425]);assert.equal(f.filter(q=>q.group&&q.c==='#d2d9db').length,40);
for(const col of ['#c6ced2','#b4c1c7','#21416d','#d4dfe2','#c62e3d','#e7bd45','#ecaa57','#bdc6c9','#e65345'])assert.ok(f.some(q=>q.c===col),'missing detail '+col);
const model=createVehicleVisual(THREE,'galaxy'),size=model.geometry.boundingBox.getSize(new THREE.Vector3());
assert.ok(size.x>1.65&&size.x<2.0&&size.z>4.2&&size.z<4.45&&size.y>1.54&&size.y<1.70);
assert.ok(model.userData.triangleCount<8300);
assert.equal(model.geometry.attributes.position.count,model.geometry.attributes.color.count);
for(const R of [LAN,ONLINE]){
 const room=new R('ABCD2345',()=>1000,{track:'sunset',laps:1,mode:R===ONLINE?'online':'lan',maxPlayers:4});
 room.register('host',{name:'Host',car:'galaxy',color:car.color},true);
 room.register('guest',{name:'Guest',car:'fiesta',color:'#c9ad16'});
 const loadout=room.act('guest','loadout',{car:'galaxy',color:repaint});
 assert.equal(loadout.players.find(p=>p.id===loadout.you).car,'galaxy');
 for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
 assert.equal(room.act('host','start').players.filter(p=>p.car==='galaxy').length,2);
}
const road=readFileSync('motorway-mayhem.html','utf8');assert.match(road,/const garageRoadModels=\[[^\]]*'galaxy'/);
let count=0;for(let seed=1;seed<=20;seed++)for(let i=1;i<=30;i++)count+=sampleSharedTraffic(seed,i*10,i*320,95,470,true).filter(v=>v.modelId==='galaxy').length;
assert.ok(count>10);
// Integration import pins are checked in the main regression suite.
console.log('PASS Ford Galaxy reference proportions, mirrored paint, details, garage, LAN/online and traffic.',{triangles:model.userData.triangleCount,trafficSamples:count});
