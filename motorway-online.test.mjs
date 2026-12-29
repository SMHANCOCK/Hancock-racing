import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Room} from './online-relay/room-state.js';

// Four different racers, including the Galaxy, join an internet survival room.
let now=1000;
const room=new Room('ABCD2345',()=>now,{mode:'online',track:'motorway',laps:1,maxPlayers:4});
for(const [i,name] of ['Host','Guest 1','Guest 2','Guest 3'].entries()){
  const r=room.register(String(i),{name,motorwayProtocol:2,car:i===0?'galaxy':'fiesta',color:i===0?'#45494c':'#c9ad16'},i===0);
  assert.equal(r.track,'motorway');
  assert.equal(r.laps,1);
}
for(let i=0;i<4;i++)room.act(String(i),'ready',{ready:true,track:'motorway',laps:1});
let snapshot=room.act('0','start');
const round=snapshot.round;
assert.equal(snapshot.startAt,13000);
assert.ok(Number.isInteger(snapshot.seed));
const send=(key,score,elapsed,finished=false)=>room.act(String(key),'poll',{round,state:{score,elapsed,finished,distance:elapsed*.045,offset:key-1,speed:45,steer:0}});
assert.equal(send(0,100,0,true).players[0].finish,null,'No early finish/count before synchronized start');
now=snapshot.startAt+12000;
assert.equal(send(0,12,12000,true).players[0].finish,12000);
assert.equal(room.returnAt,0,'Host crash must not end the room');
assert.equal(room.phase,'race');
send(1,9,12000);
send(2,12,12000);
now+=8000;
send(1,10,20000,true);
assert.equal(room.returnAt,0);
send(2,12,20000,true);
assert.equal(room.returnAt,0);
room.drop('3');
snapshot=room.snapshot('0');
assert.ok(snapshot.returnAt);
assert.deepEqual(snapshot.players.map(p=>p.finishPlace),[2,3,1,null], 'Passed count is primary; survival breaks ties; disconnect is DNF');
assert.equal(snapshot.players[0].state.score,12);
now+=1;
for(const i of [0,1,2])snapshot=room.act(String(i),'continue');
assert.equal(snapshot.phase,'lobby');
assert.equal(snapshot.players.length,3);
assert.ok(snapshot.players.every(p=>!p.ready&&p.state===null&&p.finish===null));
room.act('0','config',{track:'sunset',laps:2,maxPlayers:4});
assert.equal(room.track,'sunset');
assert.equal(room.laps,2);
assert.equal(room.snapshot('0').players[0].car,'galaxy');
// Ensure gameplay transition does not accidentally target a physical circuit load.
const lobby=readFileSync(new URL('./garage-client.js',import.meta.url),'utf8');
const road=readFileSync(new URL('./motorway-mayhem.html',import.meta.url),'utf8');
assert.ok(lobby.includes("r.track==='motorway'&&shared"));
assert.ok(lobby.includes("sessionStorage.setItem('hancockMotorwayRoom'"));
assert.ok(lobby.includes("!specialTrack(r.track)&&game.track()!==r.track"));
assert.ok(road.includes("if(online){finishOnline(reason);return}"));
assert.ok(road.includes("onlineTransport.request('poll',payload)"));
assert.ok(road.includes("onlineTransport.request(automatic&&onlineRoom.host?'reset':'continue')"));
assert.ok(road.includes("sessionStorage.setItem('hancockLanPendingRace'"));
console.log('Online survival: four racers, crash elimination, live scores, score-first/tie-break standings, DNF, return to lobby, regular race restored.');
