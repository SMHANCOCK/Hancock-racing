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
test('independent lanes: every competitor bowls simultaneously, strike replay locks only own lane',()=>{
 for(const n of [2,3,4]){const m=createBowlingMatch(players(n));const impact={shot:1,aim:0,power:.88,spin:0};
  for(const id of m.order){const t=bowlingTurn(m,id);assert.equal(t.id,id);takeBowlingRoll(m,id,impact,0);assert.equal(m.lanes[id].lastRoll.strike,true);assert.throws(()=>takeBowlingRoll(m,id,{...impact,shot:2},0),/turn/)}
  advanceBowling(m,BOWLING_ROLL_MS+BOWLING_REPLAY_MS);assert.ok(m.order.every(id=>m.lanes[id].frame===1));
 }
 const m=createBowlingMatch(players(2)),l=m.lanes.p0;l.frame=9;let now=0;
 for(let i=0;i<3;i++){const t=bowlingTurn(m,'p0');assert.equal(t.ball,i+1);takeBowlingRoll(m,'p0',{shot:t.shot,aim:0,power:.88,spin:0},now);now=l.readyAt;advanceBowling(m,now);if(i<2)assert.equal(l.pins.length,10)}
 assert.deepEqual(m.frames.p0[9],[10,10,10]);assert.equal(bowlingTurn(m,'p0'),null);assert.equal(m.finished,false);assert.equal(bowlingTurn(m,'p1').frame,1);
});
test('spare resets tenth rack and ordinary open frame never grants a third ball',()=>{
 const m=createBowlingMatch(players(2)),l=m.lanes.p0;l.frame=9;m.frames.p0[9]=[9];l.pins=[{id:1,x:0,z:BOWLING_LANE.head,down:false}];
 takeBowlingRoll(m,'p0',{shot:1,aim:0,power:.88,spin:0},0);assert.equal(l.lastRoll.spare,true);advanceBowling(m,l.readyAt);assert.equal(l.pins.length,10);assert.equal(bowlingTurn(m,'p0').ball,3);
 const q=createBowlingMatch(players(2)),lane=q.lanes.p0;lane.frame=9;q.frames.p0[9]=[4];lane.pins=newPins().slice(0,6);takeBowlingRoll(q,'p0',{shot:1,aim:1,power:.88,spin:0},0);advanceBowling(q,lane.readyAt);assert.equal(bowlingTurn(q,'p0'),null);assert.equal(bowlingTurn(q,'p1').ball,1);
});
test('relay validates independent actual driving, shared poses, replay and no account writes',()=>{
 let now=0;const r=new Room('ABCD2345',()=>now,{track:'bowling',mode:'online',laps:1,maxPlayers:4});
 assert.throws(()=>r.register('old',{name:'Old',bowlingVersion:2}),/latest/);
 for(const p of players(4)){r.register(p.id,{...p,car:'fiesta',bowlingVersion:3},p.slot===0);r.act(p.id,'ready',{track:'bowling',laps:1,ready:true})}
 const start=r.act('p0','start');now=start.startAt+500;const packet={round:start.round,bowlingDrive:{shot:1,from:0,runs:[[4,30]]}};
 assert.throws(()=>r.act('p0','poll',{round:start.round,bowlingShot:{shot:1,power:.88,aim:0}}),/Drive/);
 let s=r.act('p0','poll',packet);const id=s.you;assert.equal(s.bowling.lanes[id].drive.steps,30);
 s=r.act('p1','poll',packet);const other=s.you;assert.equal(s.bowling.lanes[other].drive.steps,30);assert.equal(s.bowling.lanes[id].drive.steps,30);
 now+=900;s=r.act('p0','poll',{round:start.round,bowlingDrive:{shot:1,from:30,runs:[[4,37]]}});const lane=s.bowling.lanes[id];assert.equal(lane.serial,1);assert.equal(lane.lastRoll.strike,true);assert.ok(lane.lastRoll.carImpact.speed>7);
 assert.equal(lane.readyAt,now+BOWLING_ROLL_MS+BOWLING_REPLAY_MS);assert.deepEqual(completedOnlineEntries(r),[]);assert.deepEqual(completedRaceParticipations(r),[]);
 s=r.act('p1','poll',{round:start.round,bowlingDrive:{shot:1,from:30,runs:[[4,37]]}});assert.equal(s.bowling.lanes[other].serial,1);
 assert.equal(s.bowling.lanes[id].serial,1);
 now=lane.readyAt;r.act('p1','poll',{round:start.round});assert.equal(r.bowlingMatch.lanes[id].frame,1);
});
test('real direct steering can miss/curve; drop forfeits gracefully',()=>{
 const p=newLaunchCar('fiesta');for(let i=0;i<180&&!p.hit;i++)stepLaunchCar(p,4);assert.ok(p.hit);assert.equal(resolveBowlingRoll(newPins(),launchIntent(p)).knocked,10);
 const q=newLaunchCar('fiesta');for(let i=0;i<150&&!q.hit;i++)stepLaunchCar(q,i<10?6:4);assert.ok(q.hit);assert.ok(Math.abs(launchIntent(q).spin)>.3);
 const m=createBowlingMatch(players(3));dropBowler(m,'p1',0);assert.equal(m.finished,false);dropBowler(m,'p2',0);assert.equal(m.finished,true);assert.deepEqual(m.winners,['p0']);
});

test('scorecard and bonus totals reveal only after the displayed roll settles, with no authoritative mutation',()=>{
 const m=createBowlingMatch(players(2));m.lanes.p0.frame=1;m.frames.p0[0]=[10];m.frames.p0[1]=[7];
 m.lanes.p0.pins=[{id:1,x:0,z:BOWLING_LANE.head,down:false}];
 takeBowlingRoll(m,'p0',{shot:1,aim:0,power:.88,spin:0},100);
 assert.deepEqual(m.frames.p0[1],[7,1]);
 assert.equal(bowlingRollUnrevealed(m,101),true);
 const held=bowlingDisplayFrames(m,100+BOWLING_REVEAL_MS-1);
 assert.deepEqual(held.p0[1],[7]);assert.equal(bowlingScore(held.p0).totals[0],null);
 assert.deepEqual(bowlingDisplayFrames(m,100+BOWLING_REVEAL_MS).p0[1],[7,1]);
 assert.equal(bowlingScore(m.frames.p0).totals[0],18);
 assert.deepEqual(m.frames.p0[1],[7,1]);
});

test('two lanes reveal independent scores at their own arrival times',()=>{
 const m=createBowlingMatch(players(2));
 takeBowlingRoll(m,'p0',{shot:1,aim:.4,power:.88,spin:0},0);
 takeBowlingRoll(m,'p1',{shot:1,aim:.4,power:.88,spin:0},1200);
 const visible=bowlingDisplayFrames(m,BOWLING_REVEAL_MS+100);
 assert.equal(visible.p0[0].length,1);assert.equal(visible.p1[0].length,0);
 assert.equal(m.frames.p1[0].length,1);
});
