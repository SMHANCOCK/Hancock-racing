import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VEHICLE_ROSTER, vehicleInfo, rawVehicleFaces } from './vehicle-roster.js';
import { Room as LanRoom } from './garage-transport.js';
import { Room as OnlineRoom } from './online-relay/room-state.js';

const galaxy = vehicleInfo('galaxy');
assert.equal(galaxy.name, 'Ford Galaxy (2013)');
assert.equal(galaxy.color, '#45494c');
assert.ok(galaxy.thumb.startsWith('data:image/svg+xml,'));
assert.equal(VEHICLE_ROSTER.filter(v=>v.id==='galaxy').length, 1);
assert.equal(new Set(VEHICLE_ROSTER.map(v=>v.id)).size,VEHICLE_ROSTER.length);

const original = rawVehicleFaces('galaxy');
const blue = rawVehicleFaces('galaxy','#34558a');
assert.ok(original.length > 1000);
assert.equal(original.length,blue.length);
assert.ok(original.some((f,i)=>f.c!==blue[i].c));
for (let i=0;i<original.length;i++){
  assert.deepEqual(original[i].p,blue[i].p,'Traffic repaint must preserve topology');
  assert.ok(original[i].p.flat().every(Number.isFinite));
}
for(const v of VEHICLE_ROSTER.filter(v=>v.id!=='original'))assert.ok(rawVehicleFaces(v.id).length);
for (const Room of [LanRoom,OnlineRoom]){
  const room=new Room('ABCD2345',()=>1000,{track:'sunset',laps:1,maxPlayers:4});
  const host=room.register('host',{name:'Host',car:'galaxy',color:galaxy.color},true);
  assert.equal(host.players[0].car,'galaxy');
  room.register('guest',{name:'Guest',car:'fiesta',color:'#c9ad16'});
  const change=room.act('guest','loadout',{car:'galaxy',color:'#34558a'});
  assert.equal(change.players.find(p=>p.id===change.you).car,'galaxy');
  for (const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
  const race=room.act('host','start');
  assert.equal(race.phase,'race');
  assert.equal(race.players.filter(p=>p.car==='galaxy').length,2);
}
const road=readFileSync(new URL('./motorway-mayhem.html',import.meta.url),'utf8');
const pool=road.match(/const garageRoadModels=\[([^\]]+)\]/)?.[1];
assert.ok(pool?.includes("'galaxy'"));
assert.ok(pool?.includes("'synergy'"));
assert.ok(road.includes("pick(['fiesta','focus','estate','zx','galaxy','tiguan'])"));
console.log('Galaxy roster, recolour topology, existing cars, motorway traffic and LAN/online lobby tests passed.');
