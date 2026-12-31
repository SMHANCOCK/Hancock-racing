import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Room} from './online-relay/room-state.js';
import {raceVfxFlags} from './circuit-vfx.js';

// Exercise the exact pose serializer used by the game, against the online relay validator.
const source=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const line=source.split('\n').find(line=>line.trim().startsWith('pose:finished=>'));
assert.ok(line,'Game pose serializer not found');
const player={group:{position:{x:15,y:0,z:25},rotation:{y:1,z:0}},t:.37,exhaust:{visible:false},runBestLap:Infinity};
const pose=new Function('player','lanRaceLaps','completedLaps','clamp','raceVfxFlags','launchStall','launchWire','return ('+line.trim().replace(/^pose:/,'').replace(/,$/,'')+')');
const sample=(finished=false,laps=1)=>pose(player,3,laps,(v,a,b)=>Math.max(a,Math.min(b,v)),raceVfxFlags,0,()=>({}))(finished);
let now=1000;
const room=new Room('ABCD2345',()=>now,{track:'cliff',laps:3,mode:'online',maxPlayers:4});
room.register('host',{name:'Host',car:'mx5',color:'#dd2222'},true);
room.register('guest',{name:'Guest',car:'fiesta',color:'#ffcc00'});
for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'cliff',laps:3});
room.act('host','start');now=room.startAt;
let count=0;
for(let fall=0;fall<3;fall++){
 for(let n=0;n<=75;n++){
  const elapsed=n/60;
  player.group.position.y=-(2*elapsed+11*elapsed*elapsed);
  player.group.rotation.y=1+elapsed*2.2;
  player.group.rotation.z=elapsed*2.8;now+=17;
  const p=sample();
  assert.ok(p.roll>=-2&&p.roll<=2);
  assert.equal(p.finished,false);
  const snap=room.act('guest','poll',{round:room.round,state:p});
  assert.equal(snap.players.length,2);
  assert.equal(snap.phase,'race');
  assert.equal(snap.players.find(p=>p.id===snap.you).disconnected,false);count++;
 }
 assert.ok(player.group.rotation.z>2,'Local tumble must remain unchanged');
 player.group.rotation.z=0;player.group.position.y=0;now+=17;
 const snap=room.act('guest','poll',{round:room.round,state:sample()});
 assert.equal(snap.players.find(p=>p.id===snap.you).state.y,0);
}
player.group.rotation.z=-4;assert.equal(sample().roll,-2);
player.group.rotation.z=.3;assert.equal(sample().roll,.3);
now+=5000;
const finish=room.act('guest','poll',{round:room.round,state:sample(true,3)});
assert.notEqual(finish.players.find(p=>p.id===finish.you).finish,null);
console.log('Cliff fall network regression passed: '+count+' fall packets, three respawns, race finish.');
