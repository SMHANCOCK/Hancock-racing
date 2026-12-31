import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {VEHICLE_ROSTER,MOTORWAY_VEHICLES,motorwaySelection,vehicleInfo,rawVehicleFaces} from './vehicle-roster.js';
import {Room as LAN} from './garage-transport.js';
import {Room as ONLINE} from './online-relay/room-state.js';
import {sampleSharedTraffic} from './motorway-shared.js';
assert.equal(VEHICLE_ROSTER.length,19);assert.equal(MOTORWAY_VEHICLES.length,18);
assert.equal(VEHICLE_ROSTER.some(v=>v.id==='alfa'),false);
assert.equal(rawVehicleFaces('alfa').length,0);
assert.equal(vehicleInfo('alfa').id,'original');
assert.deepEqual(motorwaySelection('alfa','#a82329'),{id:'fiesta',color:'#c9ad16'});
for(const page of ['index.html','motorway-mayhem.html'])assert.ok(!/alfa|giulia/i.test(readFileSync(page,'utf8')));
for(let seed=1;seed<=40;seed++)for(let time=1;time<=35;time++)for(const flag of [false,true])assert.ok(sampleSharedTraffic(seed,time*10,time*320,95,470,flag).every(v=>v.modelId!=='alfa'));
for(const [R,track] of [[LAN,'sunset'],[ONLINE,'sunset'],[ONLINE,'motorway']]){
 const room=new R('ABCD2345',()=>1000,{track,laps:1,mode:R===ONLINE?'online':'lan',maxPlayers:4});
 const profile={name:'Steve',car:'alfa',color:'#a82329',motorwayProtocol:2,rosterVersion:7};
 assert.equal(room.register('host',profile,true).players[0].car,'mx5');
 assert.throws(()=>room.act('host','loadout',{car:'alfa',color:'#a82329'}),/Invalid vehicle/);
 room.register('guest',{...profile,name:'Guest',car:'fiesta'});
 for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track,laps:1});
 assert.ok(room.act('host','start').players.every(p=>p.car!=='alfa'));
}
console.log('Retired Alfa absent from all garage choices, both race protocols and shared/solo traffic; saved Alfa has a valid fallback.');
