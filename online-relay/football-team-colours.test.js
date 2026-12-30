import test from 'node:test';
import assert from 'node:assert/strict';
import {FootballRoom} from './football-room.js';
import {FOOTBALL_TEAM_PALETTE,teamColour,makeTeams,createMatch,matchSnapshot,stepMatch,sampleGoalReplay,FIELD} from './football-engine.js';
const player=(name,skin='')=>({name,skin,car:'focus',footballProtocol:1,footballTeamColourVersion:1});
test('only captain changes own side colour, distinct selections, precise ready reset, stable numbers and rematch',()=>{
 let now=1000;const r=new FootballRoom('TESTCOLO',()=>now,{duration:60});
 for(const [k,skin] of [['a','sunset-cup'],['b',''],['c','football-10'],['d','']])r.register(k,player(k,skin),k==='a');
 assert.deepEqual(r.snapshot('a').teamColours,{red:'red',blue:'blue'});
 assert.equal(r.players.get('a').captain,true);assert.equal(r.players.get('b').captain,true);
 for(const k of ['a','b','c','d'])r.act(k,'ready',{ready:true});
 assert.throws(()=>r.act('c','team-colour',{color:'yellow'}),/captain/);
 assert.throws(()=>r.act('a','team-colour',{color:'blue'}),/already/);
 assert.throws(()=>r.act('a','team-colour',{color:'constructor'}),/Choose/);
 assert.throws(()=>r.act('a','team-colour',{color:['yellow']}),/Choose/);
 assert.ok(r.snapshot('a').players.every(p=>p.ready));
 r.act('a','team-colour',{color:'red'});assert.ok(r.snapshot('a').players.every(p=>p.ready));
 const lobby=r.act('a','team-colour',{color:'yellow',team:'blue',number:2});
 assert.deepEqual(lobby.teamColours,{red:'yellow',blue:'blue'});assert.ok(lobby.players.every(p=>!p.ready));
 assert.equal(lobby.players[0].color,FOOTBALL_TEAM_PALETTE.yellow);assert.equal(lobby.players[0].number,1);assert.equal(lobby.players[2].number,2);
 r.act('b','team-colour',{color:'red'});assert.deepEqual(r.snapshot('a').teamColours,{red:'yellow',blue:'red'});
 for(const k of ['a','b','c','d'])r.act(k,'ready',{ready:true});
 const started=r.act('a','start');
 assert.deepEqual(started.match.teamColours,{red:'yellow',blue:'red'});
 for(const p of started.players){const c=started.match.cars.find(c=>c.id===p.id);assert.equal(c.number,p.number);assert.equal(c.color,p.color);assert.equal(c.skin,'')}
 assert.equal(r.players.get('a').skin,'sunset-cup');
 assert.throws(()=>r.act('a','team-colour',{color:'blue'}),/locked/);
 r.match.phase='finished';now+=100;r.advance(now);now+=14001;r.advance(now);
 const rematch=r.snapshot('a');assert.deepEqual(rematch.teamColours,started.teamColours);assert.ok(rematch.players.every(p=>!p.ready));assert.equal(rematch.players[0].number,1);
 r.drop('a');assert.equal(r.players.get('c').captain,true);assert.equal(r.snapshot('b').players.find(p=>p.name==='c').number,1);
});
test('offline and old clients default colours, bot fill and replay keeps side numbers and scorer colour',()=>{
 const old=makeTeams([{id:'h',name:'H',car:'focus',team:'red'}],2);
 assert.deepEqual(old.filter(p=>p.team==='red').map(p=>p.number),[1,2]);
 assert.equal(old.find(p=>p.id==='h').color,TEAM_RED());
 const choices={red:'yellow',blue:'red'},players=makeTeams([{id:'h',name:'H',car:'focus',team:'red',skin:'football-10'}],2,choices);
 const s=createMatch(players,{teamColours:choices,teamSize:2});
 assert.equal(s.cars.find(c=>c.id==='h').number,1);
 assert.equal(s.cars.find(c=>c.team==='red'&&c.bot).number,2);
 assert.deepEqual(s.cars.filter(c=>c.team==='blue').map(c=>c.number),[1,2]);
 assert.equal(s.cars.find(c=>c.id==='h').color,FOOTBALL_TEAM_PALETTE.yellow);
 for(let i=0;i<185;i++)stepMatch(s);
 s.lastTouch={id:'h',team:'red',tick:s.tick};s.ball.x=0;s.ball.z=FIELD.halfLength+FIELD.ballRadius-.02;s.ball.vz=20;stepMatch(s);
 const snap=matchSnapshot(s);assert.equal(snap.goal.scorerColor,FOOTBALL_TEAM_PALETTE.yellow);assert.equal(snap.goal.scorerNumber,1);assert.equal(snap.goal.scorerSkin,'');assert.equal(snap.score.red,1);
 const replay=sampleGoalReplay(snap,snap.replay,.5);assert.equal(replay.cars.find(c=>c.id==='h').number,1);assert.equal(replay.cars.find(c=>c.id==='h').color,FOOTBALL_TEAM_PALETTE.yellow);
 assert.deepEqual(replay.teamColours,choices);
});
const TEAM_RED=()=>teamColour('red');

test('legacy join disables custom team colours and returns to compatible defaults; upgraded rejoin restores selector',()=>{
 const r=new FootballRoom('TESTOLD1',()=>1000);
 r.register('a',player('A'),true);r.register('b',player('B'));
 assert.equal(r.snapshot('a').teamColourSelection,true);
 r.act('a','team-colour',{color:'yellow'});r.act('a','ready',{ready:true});
 const joined=r.register('old',{name:'Legacy',car:'focus',footballProtocol:1});
 assert.equal(joined.teamColourSelection,false);assert.deepEqual(joined.teamColours,{red:'red',blue:'blue'});
 assert.ok(joined.players.every(p=>!p.ready));assert.throws(()=>r.act('a','team-colour',{color:'yellow'}),/latest game/);
 r.drop('old');assert.equal(r.snapshot('a').teamColourSelection,true);
 r.act('a','team-colour',{color:'yellow'});assert.equal(r.snapshot('b').teamColours.red,'yellow');
});

test('country kits require every player to support version 2 and remain unique in the match',()=>{
 const r=new FootballRoom('TESTKIT2',()=>1000),modern=n=>({...player(n),footballTeamColourVersion:2});
 r.register('a',modern('A'),true);r.register('b',modern('B'));
 assert.equal(r.snapshot('a').countryTeamKits,true);
 r.act('a','team-colour',{color:'england'});r.act('b','team-colour',{color:'argentina'});
 assert.equal(r.snapshot('a').players[0].color,'#ffffff');assert.equal(r.snapshot('a').players[1].color,'#69b9e9');
 assert.throws(()=>r.act('b','team-colour',{color:'england'}),/already/);
 r.register('old',player('Old'));assert.equal(r.snapshot('a').countryTeamKits,false);
 assert.deepEqual(r.snapshot('a').teamColours,{red:'red',blue:'blue'});assert.throws(()=>r.act('a','team-colour',{color:'england'}),/latest game/);
 r.drop('old');r.act('a','team-colour',{color:'england'});r.act('b','team-colour',{color:'argentina'});
 r.act('a','ready',{ready:true});r.act('b','ready',{ready:true});const started=r.act('a','start');
 assert.deepEqual(started.match.teamColours,{red:'england',blue:'argentina'});
 assert.ok(started.match.cars.every(c=>c.color===(c.team==='red'?'#ffffff':'#69b9e9')));
});
