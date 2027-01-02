import test from 'node:test';import assert from 'node:assert/strict';
import {bowlingResultRows,bowlingSpectatorCandidates,bowlingSpectatorTarget,nextBowlingSpectator} from './bowling-presentation.js';
import {createBowlingMatch} from './bowling-engine.js';
const players=[{id:'me',slot:0,car:'mini'},{id:'rival',slot:1,car:'focus'},{id:'bot',slot:2,car:'clio',bot:true},{id:'other',slot:3,car:'mx5'}];
const completed=score=>Array.from({length:10},()=>[score,0]);
test('official winners tied first, competition ranking, own score, bot and DNF are distinct',()=>{
 const m=createBowlingMatch(players,0);m.finished=true;m.winners=['me','rival'];m.frames.me=completed(8);m.frames.rival=completed(8);m.frames.bot=completed(7);m.frames.other=Array.from({length:10},()=>[10,10,10]);m.disconnected=['other'];
 const rows=bowlingResultRows(m,players,'me');
 assert.deepEqual(rows.map(r=>[r.id,r.rank,r.score,r.winner,r.bot,r.own]),[['me',1,80,true,false,true],['rival',1,80,true,false,false],['bot',3,70,false,true,false],['other',null,300,false,false,false]]);
});
test('actual winner is highlighted when local driver loses; ties retained at every rank',()=>{
 const m=createBowlingMatch(players,0);m.finished=true;m.winners=['bot'];m.frames.me=completed(6);m.frames.rival=completed(6);m.frames.bot=completed(9);m.frames.other=completed(5);
 assert.deepEqual(bowlingResultRows(m,players,'me').map(r=>[r.id,r.rank,r.winner]),[['bot',1,true],['me',2,false],['rival',2,false],['other',4,false]]);
});
test('spectate starts only on completion, prefers rolling rival, cycles and skips finish/disconnect',()=>{
 const m=createBowlingMatch(players,0);assert.deepEqual(bowlingSpectatorCandidates(m,'me'),[]);
 m.lanes.me.finished=true;m.lanes.bot.next='frame';m.lanes.bot.lastRoll={at:100};
 assert.equal(bowlingSpectatorTarget(m,'me',null,200),'bot');
 assert.equal(bowlingSpectatorTarget(m,'me','other',220),'other');
 assert.equal(nextBowlingSpectator(m,'me','bot'),'other');
 m.lanes.other.finished=true;assert.equal(bowlingSpectatorTarget(m,'me','other',300),'bot');
 m.disconnected.push('bot');assert.equal(nextBowlingSpectator(m,'me','rival'),'rival');
 m.finished=true;assert.equal(bowlingSpectatorTarget(m,'me','rival',300),null);
});
