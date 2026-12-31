import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,MOTORWAY_VEHICLES,vehicleInfo,rawVehicleFaces,createVehicleVisual,motorwaySelection} from './vehicle-roster.js';
import {canSelectVehicle} from './secret-vehicle.js';
import {CIRCUIT_DIMS} from './circuit-contact.js';
import {MOTORWAY_COLLISION_DIMS} from './online-relay/motorway-room-contact.js';
import {FOOTBALL_CARS,createMatch,makeTeams} from './online-relay/football-engine.js';
import {Room} from './online-relay/room-state.js';
import {FootballRoom} from './online-relay/football-room.js';
import {permittedCar} from './online-relay/account-membership.js';
const ids=['mclarenf1','veyron','porsche911','countach','etype','db9'];
const brands=['mclaren','bugatti','porsche','lamborghini','jaguar','aston'];
test('six new cars are ordinary selectable road models with unique roster entries',()=>{
 assert.equal(VEHICLE_ROSTER.length,31);assert.equal(MOTORWAY_VEHICLES.length,30);
 assert.equal(new Set(VEHICLE_ROSTER.map(v=>v.id)).size,31);
 for(const id of ids){
  assert.equal(vehicleInfo(id).id,id);assert.ok(vehicleInfo(id).thumb);
  assert.ok(MOTORWAY_VEHICLES.some(v=>v.id===id));assert.ok(FOOTBALL_CARS.includes(id));
  assert.equal(permittedCar(id,null),id);assert.equal(motorwaySelection(id,'#315268').id,id);
  assert.equal(canSelectVehicle(id),true);
 }
});
test('all six vehicle meshes are finite, repaintable, animated and share measured collision dimensions',()=>{
 for(const id of ids){
  const stock=rawVehicleFaces(id),paint='#13d5b9',repaint=rawVehicleFaces(id,paint);
  assert.ok(stock.length>0&&stock.every(f=>f.p.every(p=>p.every(Number.isFinite))));
  assert.ok(repaint.some(f=>f.c===paint),id+' accepts repaint');
  const g=createVehicleVisual(THREE,id,paint,{}, {animateWheels:true});
  assert.ok(g.userData.triangleCount<11000 && g.userData.triangleCount>2000,id+' mesh size '+g.userData.triangleCount);
  assert.equal(new Set(g.geometry.getAttribute('hrcWheelIndex').array).size,5);
  const size=g.geometry.boundingBox.getSize(new THREE.Vector3());
  for(const table of [CIRCUIT_DIMS,MOTORWAY_COLLISION_DIMS]){
   assert.ok(Math.abs(table[id][0]-size.x)<.003,id+' width');
   assert.ok(Math.abs(table[id][1]-size.z)<.003,id+' length');
  }
  const team=rawVehicleFaces(id,'#dc254d',{teamLivery:true,teamKitId:'england',number:2});
  assert.ok(team.some(f=>f.footballNumber),id+' kit number');assert.ok(team.every(f=>!f.metallicPaint));
  g.geometry.dispose();g.material.dispose();
 }
});
function lobby(id,track,guestVersion=12){
 const r=new Room('EXOTIC12',()=>1000,{track,laps:1,mode:'online',maxPlayers:2});
 const d={name:'Host',car:id,color:vehicleInfo(id).color,rosterVersion:12,motorwayProtocol:2,footballHandoff:1};
 r.register('h',d,true);r.register('g',{...d,name:'Guest',car:'mini',rosterVersion:guestVersion});
 for(const k of ['h','g'])r.act(k,'ready',{ready:true,track,laps:1});return r;
}
test('each model races in circuit and motorway and older clients are blocked only when necessary',()=>{
 for(const id of ids)for(const track of ['sunset','london','cliff','motorway']){
  assert.throws(()=>lobby(id,track,11).act('h','start'),/latest game link/);
  const s=lobby(id,track).act('h','start');assert.equal(s.players[0].car,id);
 }
 assert.equal(lobby('mini','sunset',11).act('h','start').phase,'race');
});
test('all six models work in football, with relay compatibility and team collisions',()=>{
 for(const id of ids){
  for(const version of [11,12]){
   const r=FootballRoom.fromRacing(lobby(id,'football',version));
   for(const k of ['h','g'])r.act(k,'ready',{ready:true});
   if(version===11)assert.throws(()=>r.act('h','start'),/latest game link/);else{r.act('h','start');assert.equal(r.match.cars[0].car,id)}
  }
  const m=createMatch(makeTeams([{id:'a',car:id,team:'red'}],1),{teamSize:1});assert.ok(m.cars.some(c=>c.car===id&&c.hl>0&&c.hw>0))
 }
});
test('all three garage badge maps share six genuine transparent local assets',()=>{
 for(const [i,id] of ids.entries()){
  const brand=brands[i],asset='garage-'+brand+'-badge.'+(brand==='lamborghini'?'png':'svg');
  const bytes=readFileSync(asset);if(brand==='lamborghini')assert.equal(bytes.subarray(1,4).toString(),'PNG');else assert.match(bytes.toString(),/<svg\b/);
  for(const page of ['index.html','motorway-mayhem.html','football-garage-badges.js']){
   const s=readFileSync(page,'utf8');assert.ok(s.includes(id+':'));assert.ok(s.includes('./'+asset));
  }
 }
});
