import test from 'node:test';import assert from 'node:assert/strict';
import {newPins,bowlingScore,bowlingMark,resolveBowlingRoll,createBowlingMatch,bowlingTurn,takeBowlingRoll,advanceBowling,dropBowler,BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_LANE,BOWLING_REVEAL_MS,bowlingDisplayFrames,bowlingRollUnrevealed} from './bowling-engine.js';
import {newLaunchCar,stepLaunchCar,launchIntent,packDrive} from './bowling-drive.js';
import {Room} from './online-relay/room-state.js';
import {completedOnlineEntries,completedRaceParticipations} from './online-relay/account-membership.js';
const players=n=>Array.from({length:n},(_,slot)=>({id:'p'+slot,slot,name:'Player '+slot}));
test('official ten-pin scoring: perfect game 300, all spares 150, open 90, pending bonus, tenth marks',()=>{
 assert.equal(bowlingScore([...Array.from({length:9},()=>[10]),[10,10,10]]).total,300);
 assert.equal(bowlingScore([...Array.from({length:9},()=>[5,5]),[5,5,5]]).total,150);
 assert.equal(bowlingScore(Array.from({length:10},()=>[4,5])).total,90);
 const f=Array.from({length:10},()=>[]);f[0]=[10];assert.equal(bowlingScore(f).totals[0],null);f[1]=[3,4];assert.equal(bowlingScore(f).totals[0],17);
 assert.deepEqual(bowlingMark([10,5,5],9),['X','5','/']);assert.deepEqual(bowlingMark([5,5,10],9),['5','/','X']);
});
test('rolling ball can strike via pin chain, partial impact leaves standing pins, extreme angle gutters; deterministic replay',()=>{
 const impact={aim:0,power:.88,spin:0},a=resolveBowlingRoll(newPins(),impact,true),b=resolveBowlingRoll(newPins(),impact);
 assert.equal(a.knocked,10);assert.ok(BOWLING_LANE.length>=48&&BOWLING_LANE.head>=43);assert.ok(BOWLING_ROLL_MS>=6200);assert.deepEqual(a.after,b.after);assert.deepEqual(a.frames.at(-1),b.after);
 const partial=resolveBowlingRoll(newPins(),{aim:.4,power:.88,spin:0});assert.ok(partial.knocked>0&&partial.knocked<10);assert.equal(partial.standing.length,10-partial.knocked);
 const gutter=resolveBowlingRoll(newPins(),{aim:1,power:.88,spin:0});assert.equal(gutter.knocked,0);assert.equal(gutter.after.ball.gutter,true);
});
test('individual order 2–4 racers, strike skips second ball, replay locks next turn, 10th strike adds two rolls',()=>{
 for(const n of [2,3,4]){const m=createBowlingMatch(players(n));let now=0;
  for(let i=0;i<n;i++){const t=bowlingTurn(m);assert.equal(t.id,'p'+i);takeBowlingRoll(m,t.id,{shot:t.shot,aim:0,power:.88,spin:0},now);assert.equal(m.lastRoll.strike,true);assert.throws(()=>takeBowlingRoll(m,t.id,{shot:t.shot+1,aim:0,power:.88,spin:0},now),/turn/);now=m.readyAt;advanceBowling(m,now)}
  assert.equal(m.frame,1);assert.equal(bowlingTurn(m).id,'p0');
 }
 const m=createBowlingMatch(players(2));m.frame=9;let now=0;
 for(let i=0;i<3;i++){const t=bowlingTurn(m);assert.equal(t.id,'p0');assert.equal(t.ball,i+1);takeBowlingRoll(m,t.id,{shot:t.shot,aim:0,power:.88,spin:0},now);now=m.readyAt;advanceBowling(m,now);if(i<2)assert.equal(m.pins.length,10)}
 assert.deepEqual(m.frames.p0[9],[10,10,10]);assert.equal(bowlingTurn(m).id,'p1');
});
test('spare resets tenth rack and ordinary open frame never grants a third ball',()=>{
 const m=createBowlingMatch(players(2));m.frame=9;m.frames.p0[9]=[9];m.pins=[{id:1,x:0,z:BOWLING_LANE.head,down:false}];
 takeBowlingRoll(m,'p0',{shot:1,aim:0,power:.88,spin:0},0);assert.equal(m.lastRoll.spare,true);advanceBowling(m,m.readyAt);assert.equal(m.pins.length,10);assert.equal(bowlingTurn(m).ball,3);
 const q=createBowlingMatch(players(2));q.frame=9;q.frames.p0[9]=[4];q.pins=newPins().slice(0,6);takeBowlingRoll(q,'p0',{shot:1,aim:1,power:.88,spin:0},0);advanceBowling(q,q.readyAt);assert.equal(bowlingTurn(q).id,'p1');
});
test('relay verifies batched actual driving, spectator pose, contact scoring, replay and no account writes',()=>{
 let now=0;const r=new Room('ABCD2345',()=>now,{track:'bowling',mode:'online',laps:1,maxPlayers:4});
 assert.throws(()=>r.register('old',{name:'Old'}),/latest/);
 for(const p of players(4)){r.register(p.id,{...p,car:'fiesta',bowlingVersion:2},p.slot===0);r.act(p.id,'ready',{track:'bowling',laps:1,ready:true})}
 const start=r.act('p0','start');now=start.startAt+500;const packet={round:start.round,bowlingDrive:{shot:1,from:0,runs:[[4,30]]}};
 assert.throws(()=>r.act('p1','poll',packet),/turn/);assert.throws(()=>r.act('p0','poll',{round:start.round,bowlingShot:{shot:1,power:.88,aim:0}}),/Drive/);
 let s=r.act('p0','poll',packet);assert.equal(s.bowling.drive.steps,30);assert.deepEqual(r.act('p2','poll',{round:start.round}).bowling.drive,s.bowling.drive);
 now+=900;s=r.act('p0','poll',{round:start.round,bowlingDrive:{shot:1,from:30,runs:[[4,37]]}});assert.equal(s.bowling.serial,1);assert.equal(s.bowling.lastRoll.strike,true);assert.ok(s.bowling.lastRoll.carImpact.speed>7);
 assert.equal(s.bowling.readyAt,now+BOWLING_ROLL_MS+BOWLING_REPLAY_MS);assert.deepEqual(completedOnlineEntries(r),[]);assert.deepEqual(completedRaceParticipations(r),[]);
 now=s.bowling.readyAt;r.act('p1','poll',{round:start.round});assert.equal(r.bowlingMatch.index,1);
});
test('real direct steering can miss/curve; drop forfeits gracefully',()=>{
 const p=newLaunchCar('fiesta');for(let i=0;i<180&&!p.hit;i++)stepLaunchCar(p,4);assert.ok(p.hit);assert.equal(resolveBowlingRoll(newPins(),launchIntent(p)).knocked,10);
 const q=newLaunchCar('fiesta');for(let i=0;i<150&&!q.hit;i++)stepLaunchCar(q,i<10?6:4);assert.ok(q.hit);assert.ok(Math.abs(launchIntent(q).spin)>.3);
 const m=createBowlingMatch(players(3));dropBowler(m,'p1',0);assert.equal(m.finished,false);dropBowler(m,'p2',0);assert.equal(m.finished,true);assert.deepEqual(m.winners,['p0']);
});

test('scorecard and bonus totals reveal only after the displayed roll settles, with no authoritative mutation',()=>{
 const m=createBowlingMatch(players(2));m.frame=1;m.frames.p0[0]=[10];m.frames.p0[1]=[7];
 m.pins=[{id:1,x:0,z:BOWLING_LANE.head,down:false}];
 takeBowlingRoll(m,'p0',{shot:1,aim:0,power:.88,spin:0},100);
 assert.deepEqual(m.frames.p0[1],[7,1]);
 assert.equal(bowlingRollUnrevealed(m,101),true);
 const held=bowlingDisplayFrames(m,100+BOWLING_REVEAL_MS-1);
 assert.deepEqual(held.p0[1],[7]);assert.equal(bowlingScore(held.p0).totals[0],null);
 assert.deepEqual(bowlingDisplayFrames(m,100+BOWLING_REVEAL_MS).p0[1],[7,1]);
 assert.equal(bowlingScore(m.frames.p0).totals[0],18);
 assert.deepEqual(m.frames.p0[1],[7,1]);
});
