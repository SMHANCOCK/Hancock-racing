import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD,SHOT_MS,END_MS,createShuffleMatch,shuffleTurn,takeShuffleShot,advanceShuffle,resolveShot,scoreEnd,puckPoints,chooseShuffleAI,dropShufflePlayer,shotReaction} from './shuffleboard-engine.js';
import {Room} from './online-relay/room-state.js';
import {completedOnlineEntries,completedRaceParticipations} from './online-relay/account-membership.js';
const players=n=>Array.from({length:n},(_,slot)=>({id:'p'+slot,slot,name:'Player '+slot}));
test('2, 3 and 4 players alternate evenly; a solo teammate takes every turn for their side',()=>{
 for(const n of [2,3,4]){
  const m=createShuffleMatch(players(n));let now=0,turns=[];
  for(let i=0;i<8;i++){const t=shuffleTurn(m);turns.push(t.id);takeShuffleShot(m,t.id,{aim:i%2?.55:-.55,power:.85,spin:0,shot:t.shot},now);now=m.readyAt}
  assert.deepEqual(turns,n===2?['p0','p1','p0','p1','p0','p1','p0','p1']:n===3?['p0','p1','p2','p1','p0','p1','p2','p1']:['p0','p1','p2','p3','p0','p1','p2','p3']);
  advanceShuffle(m,now);assert.equal(m.end,2);assert.equal(m.shot,0);
 }
});
test('table zones, line rules, hanger, invalid offboard and only leading team counts before rival',()=>{
 const red=(id,z,x=0)=>({id,team:'red',z,x}),blue=(id,z)=>({id,team:'blue',z,x:0});
 assert.equal(puckPoints(red('a',30)),1);assert.equal(puckPoints(red('a',33)),2);assert.equal(puckPoints(red('a',38)),3);assert.equal(puckPoints(red('a',39.8)),4);assert.equal(puckPoints(red('a',36.2)),2);assert.equal(puckPoints(red('a',41)),0);assert.equal(puckPoints(red('a',37,4)),0);
 assert.deepEqual(scoreEnd([red('a',39.8),blue('b',33),red('c',36.7),red('d',30)]),{red:7,blue:0,winner:'red',scoring:['a','c']});
 assert.deepEqual(scoreEnd([red('a',37),blue('b',37)]),{red:0,blue:0,winner:null,scoring:[]});
});
test('power and spin are easy to place; collision can push rival from board and visual replay is exact',()=>{
 const shot={id:'p1',team:'red',aim:0,power:.9,spin:0},a=resolveShot([],shot,true),b=resolveShot([],shot);
 assert.equal(puckPoints(b.board[0]),3);assert.deepEqual(a.board,b.board);assert.deepEqual(a.frames.at(-1),b.board);
 const left=resolveShot([],{...shot,spin:-1}).board[0],right=resolveShot([],{...shot,spin:1}).board[0];assert.ok(left.x<-.15&&right.x>.15);
 const victim={id:'v',team:'blue',x:0,z:39,out:false},hard={...shot,power:1,serial:3,before:[victim]},knock=resolveShot([victim],hard).board;
 assert.ok(knock.find(p=>p.id==='v').out);assert.equal(shotReaction(hard,knock),'PUCK OFF!');
});
test('relay gates capabilities, rejects out-of-turn or duplicate/stale intent, no account results',()=>{
 let time=0;const room=new Room('ABCD2345',()=>time,{track:'shuffleboard',mode:'online',laps:3,maxPlayers:4});
 assert.throws(()=>room.register('legacy',{name:'Old'}),/latest/);
 for(const p of players(4)){room.register(p.id,{...p,car:'mini',shuffleboardVersion:1},p.slot===0);room.act(p.id,'ready',{track:'shuffleboard',laps:1,ready:true})}
 const start=room.act('p0','start');time=start.startAt;
 const s={round:start.round,shuffleShot:{aim:0,power:.88,spin:.3,shot:1}};
 assert.throws(()=>room.act('p1','poll',s),/turn/);assert.throws(()=>room.act('p0','poll',{...s,round:0}),/Invalid/);
 const snap=room.act('p0','poll',s);assert.equal(snap.shuffleboard.serial,1);assert.deepEqual(room.act('p1','poll',{round:start.round}).shuffleboard.pucks,snap.shuffleboard.pucks);
 assert.throws(()=>room.act('p0','poll',s),/turn/);
 time=room.shuffleMatch.readyAt;assert.throws(()=>room.act('p1','poll',{...s,shuffleShot:{...s.shuffleShot,shot:2,spin:2}}),/Invalid/);
 assert.equal(room.act('p1','poll',{...s,shuffleShot:{...s.shuffleShot,shot:2}}).shuffleboard.serial,2);
 assert.deepEqual(completedOnlineEntries(room),[]);assert.deepEqual(completedRaceParticipations(room),[]);
});
test('first to fifteen and disconnect resolve correctly; AI picks a legal competitive shot',()=>{
 const m=createShuffleMatch(players(2));const ai=chooseShuffleAI(m);assert.ok(ai.power>=.05&&ai.power<=1);
 m.scores.red=12;m.pucks=[{id:'a',team:'red',x:0,z:38,out:false}];m.shot=8;m.readyAt=0;advanceShuffle(m,0);assert.equal(m.finished,true);assert.equal(m.winner,'red');assert.equal(m.scores.red,15);
 const d=createShuffleMatch(players(3));dropShufflePlayer(d,'p2',0);assert.deepEqual(d.teams.red,['p0']);dropShufflePlayer(d,'p1',0);assert.equal(d.finished,true);assert.equal(d.winner,'red');
});
test('live preview only accepts active player and correct turn; spectacular shot replay locks next turn',()=>{
 let time=0;const r=new Room('ABCD2345',()=>time,{track:'shuffleboard',mode:'online',laps:1,maxPlayers:2});
 for(const p of players(2)){r.register(p.id,{...p,car:'mini',shuffleboardVersion:1},p.slot===0);r.act(p.id,'ready',{track:'shuffleboard',laps:1,ready:true})}
 const start=r.act('p0','start');time=start.startAt;
 const q={round:start.round,shufflePreview:{aim:.3,power:.9,spin:-.5,shot:1}};
 assert.equal(r.act('p1','poll',q).shuffleboard.preview,null);
 const preview=r.act('p0','poll',q).shuffleboard.preview;
 assert.equal(preview.spin,-.5);assert.deepEqual(r.act('p1','poll',{round:start.round}).shuffleboard.preview,preview);
 const result=r.act('p0','poll',{round:start.round,shuffleShot:{aim:0,power:.9,spin:0,shot:1}}).shuffleboard;
 assert.equal(result.lastShot.replay,true);assert.equal(result.preview,null);time+=SHOT_MS;
 assert.throws(()=>r.act('p1','poll',{round:start.round,shuffleShot:{aim:0,power:.88,spin:0,shot:2}}),/settle/);
 time=result.readyAt;assert.equal(r.act('p1','poll',{round:start.round,shuffleShot:{aim:0,power:.88,spin:0,shot:2}}).shuffleboard.serial,2);
});
