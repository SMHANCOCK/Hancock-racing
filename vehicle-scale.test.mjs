import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {ROAD_VEHICLE_SPECS,ROAD_WORLD_SCALE,ROAD_COLLISION_DIMS,vehicleWorldScale} from './vehicle-scale.js';
import {MOTORWAY_VEHICLES,createVehicleVisual,rawVehicleFaces,vehicleInfo} from './vehicle-roster.js';
import {CIRCUIT_DIMS} from './circuit-contact.js';
import {MOTORWAY_COLLISION_DIMS} from './online-relay/motorway-room-contact.js';
import {createMatch,makeTeams} from './online-relay/football-engine.js';
import {createMotorwayBots} from './motorway-bots.js';
import {readFileSync} from 'node:fs';
const near=(x,y,t=.0002)=>assert.ok(Math.abs(x-y)<t,`${x} != ${y}`);
test('all 30 road cars use one real-length scale; animation, stock livery and contact agree',()=>{
 assert.equal(Object.keys(ROAD_VEHICLE_SPECS).length,MOTORWAY_VEHICLES.length);
 for(const v of MOTORWAY_VEHICLES){
  const ref=ROAD_VEHICLE_SPECS[v.id],factor=vehicleWorldScale(v.id);
  assert.ok(ref,v.id);near(v.length,ref[0]);
  const model=createVehicleVisual(T,v.id,v.color,{}, {animateWheels:true});
  const size=model.geometry.boundingBox.getSize(new T.Vector3());
  near(size.z,ref[0]*ROAD_WORLD_SCALE);
  near(size.x,ref[5]*factor);near(size.y,ref[4]*factor);
  assert.equal(new Set(model.geometry.getAttribute('hrcWheelIndex').array).size,5,v.id);
  for(const dims of [ROAD_COLLISION_DIMS,CIRCUIT_DIMS,MOTORWAY_COLLISION_DIMS]){
   near(dims[v.id][0],size.x);near(dims[v.id][1],size.z);
  }
  const kit=createVehicleVisual(T,v.id,v.color,{teamLivery:true,teamKitId:'england',number:1});
  near(kit.geometry.boundingBox.getSize(new T.Vector3()).z,size.z,.02);
  model.geometry.dispose();model.material.dispose();kit.geometry.dispose();kit.material.dispose();
 }
 const mini=ROAD_COLLISION_DIMS.mini,veyron=ROAD_COLLISION_DIMS.veyron;
 near(mini[1]/veyron[1],3.05/4.462);
 assert.ok(mini[0]<veyron[0]);assert.ok(ROAD_COLLISION_DIMS.galaxy[1]>veyron[1]);
});
test('football uses actual vehicle half-extents instead of one approximate hatchback footprint',()=>{
 // The football engine initializes these dimensions on kickoff, in both
 // online and offline matches. Each real car is tested as the human driver.
 for(const {id} of MOTORWAY_VEHICLES){
  const humans=[{id:'me',name:'Me',car:id,team:'red'}];
  const s=createMatch(makeTeams(humans,1),{duration:60,teamSize:1});
  const car=s.cars.find(v=>v.id==='me');
  assert.ok(car,id);
  if(id==='fiesta'||id==='clio'){
   const [hl,hw]=id==='fiesta'?[1.85,.80]:[1.82,.84];
   near(car.hl,hl);near(car.hw,hw);
  }else{near(car.hl*2,ROAD_COLLISION_DIMS[id][1]);near(car.hw*2,ROAD_COLLISION_DIMS[id][0]);}
 }
});
test('motorway opponents have the same size as their mesh and shared relay dimensions',()=>{
 for(const b of createMotorwayBots()){
  near(b.width,ROAD_COLLISION_DIMS[b.car][0]);near(b.length,ROAD_COLLISION_DIMS[b.car][1]);
 }
});
test('comparative podium and lineups use a common scale; individual garage details still fit',()=>{
 assert.match(readFileSync('cup-podium.js','utf8'),/factor=4\.0\/\(ROAD_MAX_LENGTH\*ROAD_WORLD_SCALE\)/);
 for(const path of ['world-cup-ui.js','football-presentation.js'])assert.match(readFileSync(path,'utf8'),/relativeScale:true/);
});
