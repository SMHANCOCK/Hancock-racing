import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {VEHICLE_ROSTER,MOTORWAY_VEHICLES,vehicleInfo,motorwaySelection,rawVehicleFaces} from './vehicle-roster.js';
import {Room as LAN} from './garage-transport.js';
import {Room as ONLINE} from './online-relay/room-state.js';
import {sampleSharedTraffic} from './motorway-shared.js';
const mg=vehicleInfo('midget');assert.equal(mg.id,'midget');assert.equal(mg.color,'#e84b16');assert.ok(mg.thumb.startsWith('data:image/svg+xml,'));
assert.ok(MOTORWAY_VEHICLES.some(v=>v.id==='midget'));assert.deepEqual(motorwaySelection('midget',mg.color),{id:'midget',color:mg.color});
assert.equal(VEHICLE_ROSTER.filter(v=>v.id==='midget').length,1);assert.ok(rawVehicleFaces('midget').length>1000);
for(const page of ['index.html','motorway-mayhem.html']){
 const s=readFileSync(page,'utf8');assert.ok(s.includes("midget:['MG','MIDGET 1500','mg']"));assert.ok(s.includes('./garage-mg-badge.png'));assert.ok(s.includes('vehicle-roster.js?v=42'));
}
assert.match(readFileSync('motorway-mayhem.html','utf8'),/const garageRoadModels=\[[^\]]*'midget'/);
let traffic=0;
for(let seed=1;seed<=20;seed++)for(let i=1;i<=50;i++){
 const args=[seed,i*10,i*320,95,470,true];const old=sampleSharedTraffic(...args,false);assert.ok(old.every(v=>v.modelId!=='midget'));
 const next=sampleSharedTraffic(...args,true);traffic+=next.filter(v=>v.modelId==='midget').length;
 assert.deepEqual(old.map(({modelId,color,...v})=>v),next.map(({modelId,color,...v})=>v),'positions and traffic schedule preserved');
}
assert.ok(traffic>30);
for(const [R,track] of [[LAN,'sunset'],[ONLINE,'sunset'],[ONLINE,'motorway']]){
 const data={name:'Host',car:'midget',color:mg.color,rosterVersion:8,motorwayProtocol:2};
 const config={track,laps:1,mode:R===ONLINE?'online':'lan',maxPlayers:4};
 const room=new R('ABCD2345',()=>1000,config);
 const host=room.register('h',data,true);assert.equal(host.players[0].car,'midget');assert.equal(host.players[0].rosterVersion,8);
 room.register('g',{...data,name:'Guest',car:'fiesta'});
 const load=room.act('g','loadout',{car:'midget',color:'#69aacc'});assert.equal(load.players[1].car,'midget');assert.equal(load.players[1].color,'#69aacc');
 for(const k of ['h','g'])room.act(k,'ready',{ready:true,track,laps:1});
 assert.ok(room.act('h','start').players.every(p=>p.car==='midget'));
 const mixed=new R('ABCD2345',()=>1000,config);
 mixed.register('h',data,true);mixed.register('g',{...data,name:'Guest',car:'fiesta',rosterVersion:7});
 for(const k of ['h','g'])mixed.act(k,'ready',{ready:true,track,laps:1});
 assert.throws(()=>mixed.act('h','start'),/latest game link to race the MG Midget/);
 // Old and new clients can still race compatible cars.
 mixed.act('h','loadout',{car:'tiguan',color:'#bfc5c9'});
 mixed.act('h','ready',{ready:true,track,laps:1});assert.equal(mixed.act('h','start').phase,'race');
}
console.log('MG orange default, garage badge, both multiplayer protocols, compatibility gate and deterministic traffic pass.',{traffic});
