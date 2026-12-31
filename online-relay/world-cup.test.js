import test from 'node:test';import assert from 'node:assert/strict';
import {WorldCupSeries,WORLD_CUP_NATIONS,WORLD_CUP_COLOURS} from './world-cup.js';
import {FOOTBALL_TEAM_PALETTE,normaliseTeamColours,makeTeams,createMatch} from './football-engine.js';
const result=(red,blue,winner=red===blue?null:red>blue?'red':'blue')=>({phase:'finished',score:{red,blue},winner});
test('each selected nation draws seven unique opponents, picks three winners, and outputs coherent simulated bracket',()=>{
 for(const nation of WORLD_CUP_NATIONS){
  const w=new WorldCupSeries(nation,'test');const initial=w.snapshot();assert.equal(new Set(initial.rounds[0].flatMap(f=>[f.home,f.away])).size,8);
  assert.equal(initial.nation,nation);assert.equal(initial.started,false);assert.equal(w.record(result(2,0)),false);
  const opponents=[];for(let i=0;i<3;i++){opponents.push(w.opponent);w.start();assert.equal(w.started,true);assert.equal(w.snapshot({compact:true}).rounds,undefined);assert.equal(w.record(result(2,1)),true);assert.equal(w.record(result(2,1)),false)}
  assert.equal(w.complete,true);assert.equal(w.champion,nation);assert.equal(w.phase,'champion');assert.equal(w.played,3);assert.equal(new Set(opponents).size,3);
  const bracket=w.snapshot().rounds;assert.deepEqual(bracket.map(r=>r.length),[4,2,1]);assert.ok(bracket.flat().every(f=>f.winner===f.home||f.winner===f.away));
  assert.ok(bracket[2][0].winner===nation);
  assert.deepEqual(FOOTBALL_TEAM_PALETTE[nation],WORLD_CUP_COLOURS[nation]);
  const teams={red:nation,blue:opponents[0]},sim=createMatch(makeTeams([{id:'p',team:'red',car:'fiesta'}],2,teams),{duration:60,teamSize:2,teamColours:teams,difficulty:'world-cup'});
  assert.deepEqual(normaliseTeamColours(sim.teamColours),teams);assert.equal(sim.cars.filter(c=>c.bot).length,3);assert.equal(sim.difficulty,'world-cup');
 }
});
test('draw replays same round, loss ends and fully simulates the rest; repeat completion cannot mutate',()=>{
 const w=new WorldCupSeries('england','draw');const first=w.opponent;w.start();w.record(result(1,1));assert.equal(w.replay,true);assert.equal(w.index,0);assert.equal(w.opponent,first);assert.equal(w.played,0);
 w.start();w.record(result(2,1));assert.equal(w.index,1);w.start();w.record(result(0,3));assert.equal(w.phase,'eliminated');assert.notEqual(w.champion,w.nation);assert.equal(w.played,2);assert.ok(w.snapshot().rounds.flat().every(f=>f.winner));assert.throws(()=>w.start(),/not ready/);
});
