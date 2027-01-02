import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {partyBotRoster} from './online-relay/party-bots.js';
test('virtual bot profiles are unique, stable by slot and only used for bowling and bomb tag',()=>{
 for(const track of ['bowling','bombtag']){
  const p=[{id:'p1',slot:0},{id:'p2',slot:2}];const bots=partyBotRoster(track,p);
  assert.deepEqual(bots.map(b=>b.slot),[1,3]);assert.deepEqual(partyBotRoster(track,p),bots);
  assert.equal(new Set([...p,...bots].map(p=>p.id)).size,4);
  assert.ok(bots.every(b=>b.ready&&b.bot&&!b.host&&!b.registered&&!b.disconnected&&b.name.endsWith(' AI')));
 }
 for(const track of ['sunset','football','shuffleboard','motorway'])assert.deepEqual(partyBotRoster(track,[]),[]);
});
test('lobby renders bot slots but ready and start only count human users',()=>{
 const code=fs.readFileSync(new URL('./garage-client.js',import.meta.url),'utf8');
 assert.match(code,/roster=\[\.\.\.r\.players,\.\.\.\(r\.partyBots\|\|\[\]\)\]/);
 assert.match(code,/p\.bot\?'AI READY'/);assert.match(code,/r\.players\.length<2\|\|!r\.players\.every\(p=>p\.ready\)/);
 const bomb=fs.readFileSync(new URL('./bomb-tag.js',import.meta.url),'utf8');
 assert.match(bomb,/if\(p\.id!==you\)\{const tag=makePartyNameTag/);assert.match(bomb,/if\(tag\)tag\.visible=false/);
});

import {Room} from './online-relay/room-state.js';
import {bowlingScore,bowlingTurn,resolveBowlingRoll} from './bowling-engine.js';
test('two and three real bowlers share authoritative AI lanes through ten frames and need only real people to continue',()=>{
 for(const humans of [2,3]){
  let t=1000;const room=new Room('ABCDEFGH',()=>t,{track:'bowling',laps:1,maxPlayers:4,mode:'online'});
  for(let i=0;i<humans;i++)room.register('k'+i,{name:'Human '+i,car:'fiesta',color:'#bb2233',bowlingVersion:16},i===0);
  for(let i=0;i<humans;i++)room.act('k'+i,'ready',{ready:true,track:'bowling',laps:1});
  let r=room.act('k0','start');const m=room.bowlingMatch,bots=r.partyBots;
  assert.equal(m.order.length,4);assert.equal(r.players.length,humans);assert.equal(bots.length,4-humans);
  for(t=r.startAt;t<r.startAt+360000&&!m.finished;t+=200){
   r=room.act('k0','poll',{round:r.round});
   for(let i=0;i<humans;i++){
    const id=room.players.get('k'+i).id,l=m.lanes[id],turn=bowlingTurn(m,id);
    if(turn&&t>=l.readyAt+1400)room.act('k'+i,'poll',{round:r.round,bowlingDrive:{shot:turn.shot,from:0,runs:[[4,1],[0,1],[2,10],[4,54],[0,42]]}});
   }
  }
  assert.ok(m.finished);assert.equal(room.players.size,humans);
  for(const b of bots){const l=m.lanes[b.id],s=l.lastRoll;assert.ok(l.finished&&bowlingScore(m.frames[b.id]).total>0);assert.equal(resolveBowlingRoll(s.before,s).knocked,s.knocked);assert.ok(s.carImpact.steps>0)}
  r=room.act('k0','poll');assert.ok(r.returnAt);for(let i=1;i<humans;i++)assert.deepEqual(room.act('k'+i,'poll').bowling,r.bowling);
  for(let i=0;i<humans;i++)room.act('k'+i,'continue');assert.equal(room.phase,'lobby');assert.equal(room.snapshot('k0').partyBots.length,4-humans);
 }
});
