import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {VEHICLE_ROSTER,MOTORWAY_VEHICLES,vehicleInfo,createVehicleVisual,rawVehicleFaces,motorwaySelection} from './vehicle-roster.js';
import {CIRCUIT_DIMS} from './circuit-contact.js';
import {MOTORWAY_COLLISION_DIMS} from './online-relay/motorway-room-contact.js';
import {FOOTBALL_CARS,makeTeams,createMatch} from './online-relay/football-engine.js';
import {Room} from './online-relay/room-state.js';
import {FootballRoom} from './online-relay/football-room.js';
import {permittedCar} from './online-relay/account-membership.js';
const ids=['gt40','shelbygt500','enzo','chiron'];
const base={name:'Host',car:'gt40',color:'#aaccbb',rosterVersion:13,motorwayProtocol:2,footballHandoff:1};
function lobby(id,track,guestVersion=13,skin=''){
 const r=new Room('CLASSICS',()=>1000,{track,laps:1,mode:'online',maxPlayers:2});
 r.register('h',{...base,car:id,skin},true);
 r.register('g',{...base,name:'Guest',car:'mini',rosterVersion:guestVersion});
 for(const k of ['h','g'])r.act(k,'ready',{ready:true,track,laps:1});
 return r;
}
test('four extra classic/exotic models are selectable, animated, repaintable and exactly match collision dimensions',()=>{
 assert.equal(VEHICLE_ROSTER.length,31);assert.equal(MOTORWAY_VEHICLES.length,30);
 for(const id of ids){
  assert.equal(vehicleInfo(id).id,id);assert.equal(permittedCar(id,null),id);assert.ok(FOOTBALL_CARS.includes(id));
  assert.equal(motorwaySelection(id,'#145879').id,id);
  const mesh=createVehicleVisual(THREE,id,'#145879',{}, {animateWheels:true});
  assert.ok(mesh.userData.triangleCount<=9000&&mesh.userData.triangleCount>2000);
  assert.equal(new Set(mesh.geometry.getAttribute('hrcWheelIndex').array).size,5);
  const size=mesh.geometry.boundingBox.getSize(new THREE.Vector3());
  for(const dims of [CIRCUIT_DIMS,MOTORWAY_COLLISION_DIMS]){
   assert.ok(Math.abs(dims[id][0]-size.x)<.003,id+' width');
   assert.ok(Math.abs(dims[id][1]-size.z)<.003,id+' length');
  }
  const kit=rawVehicleFaces(id,'#ffffff',{teamLivery:true,teamKitId:'england',number:2});
  assert.ok(kit.some(f=>f.footballNumber===2),id+' number');
 }
});
test('new roster v13 compatibility, circuit/motorway/football, prior v12 cars still run with v12 peers',()=>{
 for(const id of ids){
  for(const track of ['sunset','london','cliff','motorway']){
   assert.throws(()=>lobby(id,track,12).act('h','start'),/latest game link/);
   assert.equal(lobby(id,track).act('h','start').players[0].car,id);
  }
  const r=FootballRoom.fromRacing(lobby(id,'football'));
  for(const k of ['h','g'])r.act(k,'ready',{ready:true});r.act('h','start');assert.equal(r.match.cars[0].car,id);
 }
 assert.equal(lobby('veyron','sunset',12).act('h','start').players[0].car,'veyron');
 assert.throws(()=>lobby('veyron','sunset',12,'veyron-black-orange').act('h','start'),/latest game link/);
 assert.equal(lobby('veyron','sunset',13,'veyron-black-orange').act('h','start').players[0].skin,'veyron-black-orange');
});
