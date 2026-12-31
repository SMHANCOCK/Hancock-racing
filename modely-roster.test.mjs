import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,MOTORWAY_VEHICLES,vehicleInfo,rawVehicleFaces,createVehicleVisual,factorySilverFinish} from './vehicle-roster.js';
import {CIRCUIT_DIMS} from './circuit-contact.js';
import {MOTORWAY_COLLISION_DIMS} from './online-relay/motorway-room-contact.js';
import {FOOTBALL_CARS,createMatch,makeTeams} from './online-relay/football-engine.js';
import {Room} from './online-relay/room-state.js';
import {FootballRoom} from './online-relay/football-room.js';
import {permittedCar} from './online-relay/account-membership.js';
const id='modely',color=vehicleInfo(id).color;
test('Juniper correctly sized, complete body with single white front + red rear bar and animated wheels',()=>{
 const v=vehicleInfo(id);assert.equal(v.name,'Tesla Model Y (2025)');assert.equal(v.length,4.79);assert.equal(v.color,'#9eafbd');
 assert.ok(VEHICLE_ROSTER.includes(v)&&MOTORWAY_VEHICLES.includes(v));assert.equal(permittedCar(id,null),'mx5');assert.equal(permittedCar(id,{unlocks:[]}),'mx5');assert.equal(permittedCar(id,{unlocks:['circuit-launch-boosts-20']}),id);
 const faces=rawVehicleFaces(id),points=faces.flatMap(f=>f.p);assert.ok(points.every(p=>p.every(Number.isFinite)));
 const groups=[...new Set(faces.filter(f=>f.group).map(f=>JSON.stringify(f.group.center)))].map(JSON.parse);
 assert.equal(groups.length,4);assert.ok(Math.abs(Math.max(...groups.map(w=>w[0]))-Math.min(...groups.map(w=>w[0]))-2.89)<.001);
 const model=createVehicleVisual(THREE,id,color,{}, {animateWheels:true});
 assert.ok(model.userData.triangleCount>6000&&model.userData.triangleCount<=8500);
 const wheel=model.geometry.getAttribute('hrcWheelIndex');assert.ok(wheel);assert.equal(new Set(wheel.array).size,5);
 const size=model.geometry.boundingBox.getSize(new THREE.Vector3());
 for(const table of [CIRCUIT_DIMS,MOTORWAY_COLLISION_DIMS]){assert.ok(Math.abs(table[id][0]-size.x)<.003);assert.ok(Math.abs(table[id][1]-size.z)<.003)}
 for(const lamp of ['#edf5f7','#f13b44']){const q=faces.filter(f=>f.c===lamp).flatMap(f=>f.p);assert.ok(q.length>100);assert.ok(Math.min(...q.map(p=>p[2]))<-.74&&Math.max(...q.map(p=>p[2]))>.74)}
 assert.ok(faces.some(f=>f.c==='#1d303b'),'panoramic roof');
});
test('factory cool silver is metallic, non-stock colour remains standard, football overrides',()=>{
 assert.ok(factorySilverFinish(id));assert.ok(!factorySilverFinish(id,'#cc2020'));const stock=rawVehicleFaces(id),red=rawVehicleFaces(id,'#cc2020');
 assert.ok(stock.filter(f=>f.metallicPaint).length>1000&&stock.every(f=>!f.group||!f.metallicPaint));
 assert.ok(!red.some(f=>f.metallicPaint));assert.equal(createVehicleVisual(THREE,id,color).userData.paintFinish,'metallic');
 const kit=rawVehicleFaces(id,color,{teamLivery:true,number:2,teamKitId:'england',paintFinish:'metallic'});assert.ok(!kit.some(f=>f.metallicPaint));assert.ok(kit.some(f=>f.footballNumber));
});
function lobby(track,secondVersion=11){
 const r=new Room('TESLA123',()=>1000,{track,laps:1,mode:'online',maxPlayers:2});
 const d={name:'Host',car:id,color,rosterVersion:11,motorwayProtocol:2,footballHandoff:1};
 r.register('h',d,true);r.register('g',{...d,name:'Guest',car:'mini',rosterVersion:secondVersion});
 for(const k of ['h','g'])r.act(k,'ready',{ready:true,track,laps:1});return r;
}
test('online all race modes accept earned Tesla; outdated clients cannot start',()=>{
 for(const track of ['sunset','london','cliff','motorway']){
  assert.throws(()=>lobby(track,10).act('h','start'),/latest game link.*Tesla Model Y/);
  const s=lobby(track).act('h','start');assert.equal(s.players[0].car,id);assert.equal(s.players[0].rosterVersion,11);
 }
 assert.ok(FOOTBALL_CARS.includes(id));
 for(const version of [10,11]){const r=FootballRoom.fromRacing(lobby('football',version));for(const k of ['h','g'])r.act(k,'ready',{ready:true});if(version===10)assert.throws(()=>r.act('h','start'),/latest game link.*Tesla Model Y/);else{r.act('h','start');assert.equal(r.match.cars[0].car,id)}}
 assert.ok(createMatch(makeTeams([{id:'a',car:id,team:'red'}],1),{teamSize:1}).cars.some(c=>c.car===id));
 for(const page of ['index.html','motorway-mayhem.html','football-garage-badges.js']){const s=readFileSync(page,'utf8');assert.ok(s.includes("modely:['TESLA','MODEL Y (2025)','tesla']"));assert.ok(s.includes('./garage-tesla-badge.svg'))}
});
test('side glass stays continuous with narrow swept black pillars and graphite alloys; rear badge and trim are actual mesh',()=>{
 const faces=rawVehicleFaces(id);
 const sideGlass=faces.filter(f=>f.c==='#263c49'&&f.p.every(p=>Math.abs(p[2])>.60&&p[1]>.96));
 for(const s of [-1,1]){
  const q=sideGlass.filter(f=>Math.sign(f.p[0][2])===s).flatMap(f=>f.p);
  assert.ok(q.length>100);assert.ok(Math.min(...q.map(p=>p[1]))>=1.07,'measured front glass edge');assert.ok(Math.abs(Math.min(...q.map(p=>p[0]))+1.66)<.02&&Math.abs(Math.max(...q.map(p=>p[0]))-.955)<.02,'blueprint registered glass tips');const rear=q.filter(p=>p[0]<-1.40);assert.ok(Math.min(...rear.map(p=>p[1]))>1.25,'rear quarter lower edge curves up');
 }
 assert.ok(faces.filter(f=>f.c==='#697782').length>15,'TESLA glyph strokes');
 assert.ok(faces.filter(f=>f.c==='#5d6c78').length>25,'DUAL MOTOR glyph strokes');
 const wheels=faces.filter(f=>f.group);assert.ok(wheels.some(f=>f.c==='#333a41'));assert.ok(!wheels.some(f=>f.c==='#89939b'||f.c==='#59636b'),'no silver wheel faces');
});

test('rocker stays straight, wheel trim is a concentric band with tucked tyres',()=>{
 const faces=rawVehicleFaces(id),wheels=faces.filter(f=>f.group);
 assert.ok(wheels.every(f=>Math.abs(f.group.center[2])<.925),'tyres sit under wheel arches');
 for(const s of [-1,1]){
  const rocker=faces.filter(f=>f.c==='#2a3037'&&f.p.every(p=>Math.abs(p[0])<1.025&&p[1]>.17&&p[1]<.24&&Math.sign(p[2])===s&&Math.abs(p[2])>.72));
  const x=rocker.flatMap(f=>f.p.map(p=>p[0]));assert.ok(Math.max(...x)-Math.min(...x)>1.6,'continuous level central rocker');
  for(const a of [-1.445,1.445]){
   const lip=faces.filter(f=>f.c==='#2a3037'&&f.p.every(p=>p[1]>=.37-1e-5&&Math.sign(p[2])===s&&Math.abs(p[2])>.79&&Math.hypot(p[0]-a,p[1]-.37)>=.407&&Math.hypot(p[0]-a,p[1]-.37)<.455));
   assert.ok(lip.length>=20,'concentric circular wheel-arch trim');
  }
 }
});
test('Juniper rear lamp forms a connected wraparound lens and bonnet has a broad raised crown',()=>{
 const faces=rawVehicleFaces(id),red=faces.filter(f=>f.c==='#f13b44');
 const key=p=>p.map(v=>v.toFixed(4)).join(',');
 const points=red.map(f=>new Set(f.p.map(key))),seen=new Set([0]),queue=[0];
 while(queue.length){const i=queue.pop();for(let j=0;j<points.length;j++)if(!seen.has(j)&&[...points[i]].some(p=>points[j].has(p))){seen.add(j);queue.push(j)}}
 assert.equal(seen.size,red.length,'red bar and quarter wedges share patch vertices');
 for(const s of [-1,1])assert.ok(red.some(f=>f.p.every(p=>Math.sign(p[2])===s&&Math.abs(p[2])>.75)&&f.p.some(p=>p[0]>-2.10)),'red lens wraps round quarter');
 const painted=faces.filter(f=>f.c===color).flatMap(f=>f.p).filter(p=>p[0]>1.77&&p[0]<1.95);
 const height=(a,b)=>Math.max(...painted.filter(p=>Math.abs(p[2])>=a&&Math.abs(p[2])<b).map(p=>p[1]));
 assert.ok(height(0,.1)-height(.65,.92)>.09,'broad centre hood crown above shoulders');
});
