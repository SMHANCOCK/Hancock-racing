import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBowlingMatch,takeBowlingRoll,bowlingTurn,bowlingScore,resolveBowlingRoll,dropBowler} from './bowling-engine.js';
import {advanceBowlingBots} from './bowling-ai.js';

const names=['Club AI','Ace AI','Pin AI'];
function fixture(humans=2,startAt=1500){
 const people=Array.from({length:humans},(_,i)=>({id:'real-'+i,slot:i,name:'Player '+i,car:'fiesta'}));
 const bots=Array.from({length:4-humans},(_,i)=>({id:'bot-'+i,slot:i+humans,name:names[i],car:['mini','focus','mx5'][i],bot:true}));
 return {people,bots,m:createBowlingMatch([...people,...bots],startAt)};
}

test('shared bowling AI publishes setup and real launch poses for each empty online lane, without driving any human',()=>{
 for(const size of [1,2,3,4]){
  const {m,bots,people}=fixture(size);
  assert.equal(advanceBowlingBots(m,bots,1499),0);
  assert.ok(bots.every(p=>m.lanes[p.id].drive===null));
  let scored=0,setup=false,moving=false;
  for(let t=1500;t<7500;t+=50){
   scored+=advanceBowlingBots(m,bots,t);
   for(const p of bots){const d=m.lanes[p.id].drive;if(d){assert.equal(d.player,p.id);assert.equal(d.shot,1);if(d.steps===0&&Math.abs(d.ballX)>0)setup=true;if(d.speed>.1)moving=true}}
  }
  assert.equal(scored,bots.length);
  assert.equal(setup,!!bots.length);assert.equal(moving,!!bots.length);
  for(const p of people){const l=m.lanes[p.id];assert.equal(l.serial,0);assert.equal(l.drive,null);assert.deepEqual(m.frames[p.id],Array.from({length:10},()=>[]))}
  for(const p of bots){const l=m.lanes[p.id],s=l.lastRoll;assert.equal(l.serial,1);assert.ok(s.carImpact.speed>0);assert.ok(s.carImpact.steps>0);
   assert.equal(resolveBowlingRoll(s.before,s).knocked,s.knocked);
   assert.equal(m.frames[p.id][0][0],s.knocked)}
  assert.equal(m.finished,false);
 }
});

test('bot physics uses same fixed-tick trajectory at fast offline and slower online update cadences',()=>{
 const fast=fixture(2),slow=fixture(2);
 for(let t=1500;t<7000;t+=16)advanceBowlingBots(fast.m,fast.bots,t);
 for(let t=1500;t<7000;t+=200)advanceBowlingBots(slow.m,slow.bots,t);
 for(const p of fast.bots){
  const a=fast.m.lanes[p.id].lastRoll,b=slow.m.lanes[p.id].lastRoll;
  assert.deepEqual(a.carImpact,b.carImpact);for(const k of ['aim','power','spin','startX','knocked'])assert.equal(a[k],b[k],k)
  assert.ok(Math.abs(a.at-b.at)<=200);
 }
});

test('ten-frame game with bots completes, counts all lanes in final scores, and disconnected bots stay stopped',()=>{
 const {m,bots,people}=fixture(2);
 for(let t=1500;t<360000&&!m.finished;t+=200){
  advanceBowlingBots(m,bots,t);
  for(const p of people){const l=m.lanes[p.id],turn=bowlingTurn(m,p.id);
   if(turn&&!l.next&&t>=l.readyAt)takeBowlingRoll(m,p.id,{shot:turn.shot,aim:-.15,power:.84,spin:-.195,startX:.2},t)
  }
 }
 assert.equal(m.finished,true);assert.deepEqual(m.winners,people.map(p=>p.id));
 assert.ok(bots.every(p=>m.lanes[p.id].finished&&bowlingScore(m.frames[p.id]).total>0));
 assert.ok(bots.every(p=>bowlingScore(m.frames[p.id]).total<300));
 const dropped=fixture(3);dropBowler(dropped.m,dropped.bots[0].id,1500);
 for(let t=1600;t<10000;t+=400)advanceBowlingBots(dropped.m,dropped.bots,t);
 assert.equal(dropped.m.lanes[dropped.bots[0].id].serial,0);
});
test('bowling renders names for other cars only and clears them between matches, including joined bot profiles',()=>{
 const ui=readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');
 assert.match(ui,/players=online\?\[\.\.\.room\.players,\.\.\.\(room\.partyBots\|\|\[\]\)\]/);
 assert.match(ui,/players=\[\.\.\.r\.players,\.\.\.\(r\.partyBots\|\|\[\]\)\]/);
 assert.match(ui,/SIDE_X\[match\.order\.filter\(v=>v!==you\)\.indexOf\(id\)\]/);
 assert.match(ui,/makePartyNameTag\(THREE,p\.name\|\|'Racer'\)/);
 assert.match(ui,/if\(tag\)tag\.visible=v\.showCar&&!replaying/);
 assert.match(ui,/for\(const tag of sideTags\.values\(\)\)disposePartyNameTag\(tag\)/);
 assert.match(ui,/advanceBowlingBots\(match,players\.filter\(p=>p\.id!==you\),now\(\)\)/);
});
