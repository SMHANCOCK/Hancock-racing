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
const id='a1',color=vehicleInfo(id).color;
test('2016 five-door A1 reference-model bounds, wheelbase, body headlights and real mesh',()=>{
 const v=vehicleInfo(id);
 assert.equal(v.name,'Audi A1 Sportback (2016)');assert.equal(v.length,3.973);assert.equal(v.color,'#aeb8c0');assert.ok(v.thumb?.startsWith('data:image/svg+xml'));
 assert.ok(VEHICLE_ROSTER.includes(v)&&MOTORWAY_VEHICLES.includes(v));
 assert.deepEqual(VEHICLE_ROSTER.slice(-2).map(v=>v.id),['aygo','impreza'],'secret cards remain last');
 const faces=rawVehicleFaces(id),p=faces.flatMap(f=>f.p);
 const ext=i=>Math.max(...p.map(q=>q[i]))-Math.min(...p.map(q=>q[i]));
 assert.ok(faces.length>4000&&faces.length<7000);
 assert.ok(Math.abs(ext(0)-4.08)<.045&&Math.abs(ext(1)-1.422)<.015&&Math.abs(ext(2)-1.924)<.015);
 const wheels=[...new Set(faces.filter(f=>f.group).map(f=>JSON.stringify(f.group.center)))].map(JSON.parse);
 assert.equal(wheels.length,4);assert.ok(Math.abs(Math.max(...wheels.map(w=>w[0]))-Math.min(...wheels.map(w=>w[0]))-2.469)<.001);
 const mesh=createVehicleVisual(THREE,id);assert.ok(mesh.userData.triangleCount>7000&&mesh.userData.triangleCount<14000);
 const size=mesh.geometry.boundingBox.getSize(new THREE.Vector3());
 for(const table of [CIRCUIT_DIMS,MOTORWAY_COLLISION_DIMS]){
  assert.ok(Math.abs(table[id][0]-size.x)<.003);assert.ok(Math.abs(table[id][1]-size.z)<.003);
 }
});
test('factory metallic silver is cosmetic stock paint; rewards and team colours unaffected',()=>{
 const stock=rawVehicleFaces(id),red=rawVehicleFaces(id,'#c42128');
 assert.ok(factorySilverFinish(id)&&factorySilverFinish(id,color,{paintFinish:'standard'}));
 assert.ok(!factorySilverFinish(id,'#c42128')&&!factorySilverFinish('fiesta',color));
 assert.ok(stock.filter(f=>f.metallicPaint).length>1000&&stock.every(f=>!f.group||!f.metallicPaint));
 assert.ok(!red.some(f=>f.metallicPaint));
 assert.ok(rawVehicleFaces(id,'#c42128',{paintFinish:'metallic'}).some(f=>f.metallicPaint));
 const kit=rawVehicleFaces(id,color,{teamLivery:true,number:2,teamKitId:'england',paintFinish:'metallic'});
 assert.ok(!kit.some(f=>f.metallicPaint),'football overrides factory finish');
 assert.ok(kit.some(f=>f.footballNumber));
 assert.equal(createVehicleVisual(THREE,id,color).userData.paintFinish,'metallic');
 assert.equal(createVehicleVisual(THREE,id,'#c42128').userData.paintFinish,'standard');
 assert.equal(permittedCar(id,null),id,'not a secret reward');
});
function lobby(track,secondVersion=9){
 const r=new Room('AUDI1234',()=>1000,{track,laps:1,mode:'online',maxPlayers:2});
 const d={name:'Host',car:id,color,rosterVersion:9,motorwayProtocol:2,footballHandoff:1};
 r.register('h',d,true);r.register('g',{...d,name:'Guest',car:'mini',rosterVersion:secondVersion});
 for(const k of ['h','g'])r.act(k,'ready',{ready:true,track,laps:1});
 return r;
}
test('all online modes accept A1 and block starting with obsolete clients',()=>{
 for(const track of ['sunset','london','cliff','motorway']){
  assert.throws(()=>lobby(track,8).act('h','start'),/latest game link.*Audi A1/);
  const r=lobby(track),s=r.act('h','start');assert.equal(s.players[0].car,id);assert.equal(s.players[0].rosterVersion,9);
 }
 assert.ok(FOOTBALL_CARS.includes(id));
 const soccer=version=>FootballRoom.fromRacing(lobby('football',version));
 for(const version of [8,9]){
  const r=soccer(version);for(const k of ['h','g'])r.act(k,'ready',{ready:true});
  if(version===8)assert.throws(()=>r.act('h','start'),/latest game link.*Audi A1/);
  else{r.act('h','start');assert.equal(r.match.cars[0].car,id);assert.equal(r.match.cars[0].hl,MOTORWAY_COLLISION_DIMS[id][1]/2)}
 }
 assert.ok(createMatch(makeTeams([{id:'a',car:id,team:'red'}],1),{teamSize:1}).cars.some(c=>c.car===id));
 for(const page of ['index.html','motorway-mayhem.html','football-garage-badges.js']){
  const s=readFileSync(page,'utf8');assert.match(s,/a1:\['AUDI','A1 SPORTBACK \(2016\)','audi'\]/);assert.ok(s.includes('./garage-audi-badge.svg'));
 }
});
test('continuous side window opening, correct dark trim and factory silver when choosing a different football car',()=>{
 const faces=rawVehicleFaces(id);
 const side=faces.filter(f=>['#3b5059','#30424e'].includes(f.c)&&f.p.every(p=>Math.abs(p[2])>.50&&p[1]>.882)&&f.p.every(p=>p[0]>=-1.65&&p[0]<=.89));
 assert.ok(side.length>180);
 for(const sign of [-1,1]){
  const q=side.filter(f=>Math.sign(f.p[0][2])===sign).flatMap(f=>f.p);
  assert.ok(Math.min(...q.map(p=>p[0]))<-1.52&&Math.max(...q.map(p=>p[0]))>.76);
  assert.ok(Math.max(...q.map(p=>p[1]))<1.402,'roof remains painted');
 }
 const html=readFileSync('vehicle-roster.js','utf8');
 assert.match(html,/const Bpost=v=>-\.276-\.046\*v,Cpost=v=>-1\.235\+\.145\*v/);
 const football=readFileSync('car-football.js','utf8');
 assert.match(football,/prior\?\.id===id\?prior\?\.color\|\|vehicleInfo\(id\)\.color:vehicleInfo\(id\)\.color/);
});

test('Audi headlamp chambers, shoulder and side-skirt relief are model geometry',()=>{
 const text=readFileSync('vehicle-roster.js','utf8'),a=text.slice(text.indexOf('function buildAudiA1(){'),text.indexOf('// GC8 two-door WRC:'));
 assert.match(a,/const innerChamber=/);assert.match(a,/const outerChamber=/);assert.match(a,/const drl=/);
 assert.match(a,/const shoulder=/);assert.match(a,/const skirtCrease=/);assert.match(a,/const doorSculpt=/);
 const faces=rawVehicleFaces(id);const p=faces.filter(f=>f.metallicPaint).flatMap(f=>f.p).filter(q=>Math.abs(q[0])<.13&&q[1]>.30&&q[1]<.48&&q[2]>.65);
 assert.ok(p.length>25);
 assert.ok(Math.max(...p.map(q=>q[2]))-Math.min(...p.map(q=>q[2]))>.052,'physically sculpted rocker return');
 assert.ok(faces.filter(f=>f.c==='#eff4f4'&&f.p.every(p=>p[0]>1.65)).length>12,'lower DRL at front nose');
});

test('rear lamp side wedge, shaped hatch and connected twin exhausts',()=>{
 const text=readFileSync('vehicle-roster.js','utf8'),a=text.slice(text.indexOf('function buildAudiA1(){'),text.indexOf('// GC8 two-door WRC:'));
 assert.match(a,/const lampRearRows=/);assert.match(a,/const lampSideRows=/);assert.match(a,/function lampPoint\(/);
 assert.match(a,/const recess=\.043\*Math\.exp/);
 assert.match(a,/const back=ring\(-L\+\.145,ry\*\.87\),outer=ring\(outlet,ry\)/);
 const faces=rawVehicleFaces(id),p=faces.filter(f=>f.c==='#c4c9c4').flatMap(f=>f.p);
 assert.ok(p.length>30&&p.every(q=>q[0]<-1.68));
 const tails=faces.filter(f=>f.c==='#89969a'&&f.p.every(q=>q[0]<-1.80&&q[1]<.26));
 assert.ok(tails.length>=40,'two actual exhaust tubes');
 assert.ok(Math.max(...tails.flatMap(f=>f.p).map(q=>q[0]))-Math.min(...tails.flatMap(f=>f.p).map(q=>q[0]))>.15);
});

test('rear photo details are integrated in the rear fascia geometry',()=>{
 const text=readFileSync('vehicle-roster.js','utf8'),a=text.slice(text.indexOf('function buildAudiA1(){'),text.indexOf('// GC8 two-door WRC:'));
 assert.match(a,/rearBadge\('A1'/);assert.match(a,/rearBadge\('TFSI'/);
 assert.match(a,/rearFascia\(diffuser/);assert.match(a,/rearLine\(\[\[\.558,0\]/);
 const faces=rawVehicleFaces(id);
 assert.ok(faces.some(f=>f.c==='#e8c441'&&f.p.every(p=>p[0]<-1.8)), 'rear yellow registration plate');
 const red=faces.filter(f=>['#8c202d','#932438','#ed4353','#d03444','#bf2635'].includes(f.c)&&f.p.every(p=>p[0]<-1.8));
 assert.ok(red.length>10);
 const vertices=red.flatMap(f=>f.p);assert.ok(Math.max(...vertices.map(p=>p[1]))-Math.min(...vertices.map(p=>p[1]))>.17);
});

test('tail lamp corner uses continuous surface; wheel arch is a real circular cutout',()=>{
 const text=readFileSync('vehicle-roster.js','utf8'),a=text.slice(text.indexOf('function buildAudiA1(){'),text.indexOf('// GC8 two-door WRC:'));
 assert.match(a,/const lampRows=\[\.\.\.lampRearRows,\.\.\.lampSideRows.slice\(1\)\]/);
 assert.match(a,/p\[2\]\+=s\*\.021\*turn/);
 assert.match(a,/archDistance/);assert.doesNotMatch(a,/for\(const a of axles\)line\(/);
});
