import test from 'node:test';import assert from 'node:assert/strict';
import {FIELD,STEP,FOOTBALL_DRIVE,createMatch,makeTeams,stepMatch,setInput,matchSnapshot,neutral,sampleGoalReplay,GOAL_ANNOUNCE_SECONDS,GOAL_REPLAY_SECONDS,REPLAY_LOOKBACK_SECONDS} from './football-engine.js';
import {FootballRoom} from './football-room.js';
import worker,{FamilyRoom} from './worker.js';
import {createSocketTransport} from '../online-socket.js';
const humans=[{id:'r',name:'Red Human',team:'red',car:'focus'},{id:'b',name:'Blue Human',team:'blue',car:'midget'}];
const make=()=>createMatch(humans,{teamSize:1,duration:60});
const play=()=>{const s=make();for(let i=0;i<185;i++)stepMatch(s);assert.equal(s.phase,'play');return s};
const allFinite=s=>[s.ball,...s.cars].every(v=>['x','z','vx','vz'].every(k=>Number.isFinite(v[k])));
test('kickoff, drive input, snow steering, collision with a giant ball, no client score authority',()=>{
 const s=play(),red=s.cars[0];let before=red.z;
 setInput(s,'r',{throttle:1,steer:0,x:37,score:999});
 for(let i=0;i<130;i++)stepMatch(s);
 assert.ok(red.z>before+7);assert.ok(s.ball.z>1);assert.ok(s.ball.vz>0);assert.equal(s.score.red,0);
 setInput(s,'r',{throttle:1,steer:1});const yaw=red.yaw;for(let i=0;i<20;i++)stepMatch(s);assert.notEqual(red.yaw,yaw);
 assert.ok(allFinite(s));
});
test('oriented car collisions separate vehicles and apply reciprocal impulse',()=>{
 const s=play(),[a,b]=s.cars;a.x=b.x=6;a.z=-1.5;b.z=1.5;a.vz=13;b.vz=-11;s.ball.x=20;
 for(let i=0;i<3;i++)stepMatch(s);assert.ok(b.z-a.z>3.3);assert.ok(a.vz<13);assert.ok(b.vz>-11);assert.ok(allFinite(s));
});
test('walls, posts, whole ball crosses line, one goal only and reset',()=>{
 const s=play(),B=s.ball;B.x=FIELD.halfWidth-1.7;B.vx=25;stepMatch(s);assert.ok(B.vx<0);assert.ok(B.x<=FIELD.halfWidth-FIELD.ballRadius);
 B.x=FIELD.goalHalf;B.z=FIELD.halfLength-1.1;B.vz=28;B.vx=0;stepMatch(s);assert.ok(B.vz<=0||B.x<FIELD.goalHalf);assert.equal(s.score.red,0);
 B.x=0;B.z=FIELD.halfLength+.1;B.vx=0;B.vz=0;stepMatch(s);assert.equal(s.score.red,0);
 B.z=FIELD.halfLength+FIELD.ballRadius-.1;B.vz=20;stepMatch(s);assert.equal(s.score.red,1);assert.equal(s.phase,'goal');
 for(let i=0;i<Math.ceil((GOAL_ANNOUNCE_SECONDS+GOAL_REPLAY_SECONDS)/STEP)+2;i++)stepMatch(s);assert.equal(s.score.red,1);assert.equal(s.phase,'countdown');assert.equal(B.z,0);assert.equal(B.x,0);
});
test('goal replay is bounded, accurate, immutable, and preserves time and scorer/car attribution',()=>{
 const s=play(),r=s.cars[0];s.ball.x=15;setInput(s,'r',{throttle:1});
 for(let i=0;i<300;i++)stepMatch(s);
 setInput(s,'r',{});r.x=-10;r.z=-10;s.cars[1].x=15;s.cars[1].z=10; s.ball.x=0;s.ball.z=FIELD.halfLength+FIELD.ballRadius-.05;s.ball.vz=20;s.ball.vx=0;
 s.lastTouch={id:r.id,team:r.team,tick:s.tick-30};stepMatch(s);
 assert.equal(s.phase,'goal');assert.equal(s.goal.scorer,'Red Human');assert.equal(s.goal.scorerCar,'focus');assert.equal(s.goal.scorerTeam,'red');assert.equal(r.goals,1);
 const snap=matchSnapshot(s),clip=snap.replay;
 assert.equal(clip.tick,s.goal.tick);assert.ok(clip.frames.length<=61);
 assert.ok((clip.frames.at(-1).tick-clip.frames[0].tick)*STEP<=REPLAY_LOOKBACK_SECONDS+1e-8);
 const original=JSON.stringify(s),first=sampleGoalReplay(s,clip,0),final=sampleGoalReplay(s,clip,1);
 assert.notEqual(first.ball.z,final.ball.z);assert.ok(Math.abs(final.ball.z-s.goalFlight.at(-1).z)<.001);assert.equal(JSON.stringify(s),original);
 const mid=sampleGoalReplay(s,clip,.5);assert.ok(Number.isFinite(mid.cars[0].yaw));assert.equal(mid.score.red,1);
 assert.equal(matchSnapshot(s,clip.tick).replay,undefined);assert.deepEqual(matchSnapshot(s).replay,clip);
 const remaining=s.remaining;for(let i=0;i<180;i++)stepMatch(s);assert.equal(s.phase,'goal');assert.equal(s.remaining,remaining);assert.equal(s.score.red,1);
 for(let i=0;i<200;i++)stepMatch(s);assert.equal(s.phase,'countdown');assert.equal(s.ball.z,0);assert.equal(s.replay,null);assert.equal(s.remaining,remaining);
});
test('own goal credits name and car but not an individual attacking goal; late equaliser goes to golden goal',()=>{
 const s=play(),b=s.cars[1];s.score.blue=1;s.lastTouch={id:b.id,team:b.team,tick:s.tick};s.ball.x=0;s.ball.z=FIELD.halfLength+FIELD.ballRadius-.02;s.ball.vz=20;s.remaining=.001;
 stepMatch(s);assert.equal(s.goal.scorer,b.name);assert.equal(s.goal.scorerCar,'midget');assert.equal(s.goal.scorerTeam,'blue');assert.equal(s.goal.ownGoal,true);assert.equal(b.goals,0);assert.equal(s.score.red,1);
 for(let i=0;i<370;i++)stepMatch(s);assert.equal(s.phase,'countdown');assert.equal(s.overtime,true);assert.equal(s.remaining,90);
});
test('opposite goal, full-time, golden goal and draw after bounded overtime',()=>{
 let s=play();s.remaining=.01;stepMatch(s);assert.equal(s.overtime,true);assert.equal(s.phase,'countdown');assert.equal(s.remaining,90);
 for(let i=0;i<181;i++)stepMatch(s);s.ball.x=0;s.ball.z=-FIELD.halfLength-FIELD.ballRadius+.05;s.ball.vz=-25;stepMatch(s);assert.equal(s.phase,'goal');assert.equal(s.score.blue,1);for(let i=0;i<Math.ceil((GOAL_ANNOUNCE_SECONDS+GOAL_REPLAY_SECONDS)/STEP)+2;i++)stepMatch(s);assert.equal(s.phase,'finished');assert.equal(s.winner,'blue');
 s=play();s.score.red=1;s.remaining=.01;stepMatch(s);assert.equal(s.phase,'finished');assert.equal(s.winner,'red');
 s=play();s.overtime=true;s.remaining=.01;stepMatch(s);assert.equal(s.winner,null);assert.equal(s.phase,'finished');
});
test('AI attacks, defends, scores in a full simulated 2v2 and snapshots are deterministic',()=>{
 const a=createMatch(makeTeams([],2),{duration:180}),b=createMatch(makeTeams([],2),{duration:180});
 for(let i=0;i<25000&&a.phase!=='finished';i++){stepMatch(a);stepMatch(b);assert.ok(allFinite(a))}
 assert.equal(a.phase,'finished');assert.ok(a.score.red+a.score.blue>=1);assert.ok(a.cars.every(c=>c.touches>0));assert.deepEqual(matchSnapshot(a),matchSnapshot(b));
});
const p=(name,extra={})=>({name,car:'focus',footballProtocol:1,footballTeamColourVersion:1,teamSize:2,duration:60,...extra});
test('team switching, captain assignment, bot fill, host settings and shared snapshots',()=>{
 let now=10000;const r=new FootballRoom('ABCD2345',()=>now,{teamSize:2,duration:60});
 r.exhibitionCoop=false; // Cup still requires a human on each team.
 let a=r.register('a',p('Steve'),true),b=r.register('b',p('Josie'));
 assert.equal(a.players[0].team,'red');assert.equal(b.players.find(q=>q.id===b.you).team,'blue');
 assert.throws(()=>r.register('bad',{name:'Wrong mode'}),/Car Football/);
 r.act('b','team',{team:'red'});assert.equal(r.snapshot('a').players.filter(x=>x.team==='red').length,2);
 r.act('a','ready',{ready:true});r.act('b','ready',{ready:true});assert.throws(()=>r.act('a','start'),/Move players/);
 r.act('b','team',{team:'blue'});assert.equal(r.snapshot('a').players.some(q=>q.ready),false);
 assert.throws(()=>r.act('b','config',{duration:120}),/host/);
 r.act('a','ready',{ready:true});r.act('b','ready',{ready:true});
 assert.throws(()=>r.act('b','start'),/host/);
 const start=r.act('a','start');assert.equal(start.match.cars.length,4);assert.equal(start.match.cars.filter(c=>c.bot).length,2);
 assert.equal(start.players.filter(c=>c.captain).length,2);
 for(let i=0;i<70;i++){now+=50;r.act('a','poll',{round:start.round,input:{throttle:1}});r.act('b','poll',{round:start.round,input:{throttle:1}})}
 const one=r.snapshot('a').match,two=r.snapshot('b').match;assert.deepEqual(one,two);assert.equal(one.phase,'play');assert.ok(one.cars.find(c=>c.id===a.you).z>-13);
 r.drop('b');assert.equal(r.snapshot('a').match.cars.find(c=>c.id===b.you).bot,true);
 r.match.score.red=1;r.match.remaining=.01;now+=50;r.act('a','poll',{round:start.round});assert.equal(r.phase,'results');
 now+=14001;r.act('a','poll',{});assert.equal(r.phase,'lobby');assert.equal(r.players.size,1);assert.equal(r.snapshot('a').players[0].ready,false);
});
class MockSocket{
 constructor(){this.readyState=0;this.listeners=new Map()}addEventListener(event,fn){const arr=this.listeners.get(event)||[];arr.push(fn);this.listeners.set(event,arr)}
 emit(event,data={}){for(const fn of this.listeners.get(event)||[])fn(data)}
 send(data){if(this.readyState!==1)throw Error('closed');queueMicrotask(()=>this.peer.emit('message',{data}))}
 close(code=1000,reason=''){if(this.readyState===3)return;this.readyState=this.peer.readyState=3;queueMicrotask(()=>{this.emit('close',{code,reason});this.peer.emit('close',{code,reason})})}
}
test('real Worker and WebSocket RPC: 4 clients, wrong-mode guard, input, shared goal, automatic lobby return',async()=>{
 const realNow=Date.now,rooms=new Map();class Client extends MockSocket{
  constructor(url){super();const code=new URL(url).pathname.split('/').pop();let room=rooms.get(code);if(!room){room=new FamilyRoom({},{});rooms.set(code,room)}
   const server=new MockSocket();this.peer=server;server.peer=this;server.readyState=1;room.attach(server,code);queueMicrotask(()=>{if(this.readyState!==3){this.readyState=1;this.emit('open')}})}
 }
 const makeTransport=()=>createSocketTransport({endpoint:'https://football-test.workers.dev',WebSocketClass:Client,timeout:500}),clients=Array.from({length:5},makeTransport);
 try{
  const host=await clients[0].request('host',p('Steve')),code=host.code;
  await assert.rejects(()=>clients[4].request('join',{code,name:'Circuit racer'}),/different game mode/);
  for(let i=1;i<4;i++)await clients[i].request('join',p('Player '+i,{code}));
  const coloured=await clients[0].request('team-colour',{color:'yellow'});assert.equal(coloured.teamColours.red,'yellow');
  await assert.rejects(()=>clients[2].request('team-colour',{color:'red'}),/captain/);
  for(let i=0;i<4;i++)await clients[i].request('ready',{ready:true});
  const s=await clients[0].request('start',{});assert.equal(s.match.cars.length,4);assert.ok(s.match.cars.every(c=>!c.bot));
  const room=rooms.get(code).room;let now=realNow();Date.now=()=>now;room.clock=()=>now;room.lastTick=now;
  for(let i=0;i<65;i++){now+=50;for(let j=0;j<4;j++)await clients[j].request('poll',{round:s.round,input:{throttle:1,score:999,ball:{x:99,z:99}}})}
  assert.equal(room.match.phase,'play');assert.equal(room.match.score.red,0);
  room.match.ball.x=0;room.match.ball.z=FIELD.halfLength+FIELD.ballRadius-.05;room.match.ball.vz=20;now+=20;
  const snaps=[];for(let i=0;i<4;i++)snaps.push(await clients[i].request('poll',{round:s.round,input:{}}));
  assert.equal(snaps[0].match.score.red,1);assert.equal(snaps[0].match.phase,'goal');assert.ok(snaps[0].match.replay.frames.length>=2);for(const snap of snaps)assert.deepEqual(snap.match,snaps[0].match);
  const ack=await clients[0].request('poll',{round:s.round,replayTick:snaps[0].match.goal.tick});assert.equal(ack.match.replay,undefined);
  for(let i=0;i<190;i++){now+=50;await clients[0].request('poll',{round:s.round,input:{}})}
  assert.equal(room.match.phase,'play');room.match.remaining=.01;now+=20;
  assert.equal((await clients[0].request('poll',{})).phase,'results');
  now+=15000;for(const client of clients.slice(0,4))assert.equal((await client.request('poll',{})).phase,'lobby');
  const health=await worker.fetch(new Request('https://test.workers.dev/health'),{});assert.equal((await health.json()).footballProtocol,1);
 }finally{Date.now=realNow;for(const c of clients)c.close();for(const r of rooms.values())r.finish('test complete')}
});

test('circuit boost parameters are scaled to the smaller pitch',()=>{
 const d=FOOTBALL_DRIVE;
 assert.equal(d.speed,27);assert.equal(d.boostSeconds,.68);assert.equal(d.blueMin,68);assert.equal(d.blueMax,84);
 assert.equal(d.chargeRate,158);assert.equal(d.steerCharge,33);assert.equal(d.liftWindow,.65);
 assert.ok(Math.abs(d.boostSpeed/d.speed-69/59)<1e-9);
 assert.ok(Math.abs(d.driftSpeed/d.speed-36/59)<1e-9);
 assert.ok(Math.abs(d.boostAcceleration/d.speed-65/59)<1e-9);
});
test('lift-off drift charges in blue, accelerates for a short burst, and punishes late release',()=>{
 function setup(){
  const s=play(),r=s.cars[0];r.x=-8;r.z=-10;r.vz=17;s.ball.x=20;s.cars[1].x=20;
  setInput(s,'r',{throttle:1});stepMatch(s);return s;
 }
 const s=setup(),r=s.cars[0];setInput(s,'r',{steer:1,boost:99,charge:99});
 for(let i=0;i<24;i++)stepMatch(s);
 assert.ok(r.drifting&&r.charge>=68&&r.charge<=84);
 const before=Math.hypot(r.vx,r.vz);setInput(s,'r',{throttle:1});stepMatch(s);
 assert.equal(r.boost,FOOTBALL_DRIVE.boostSeconds);assert.equal(r.boost,.68);assert.equal(r.overheat,0);assert.equal(r.drifting,false);
 for(let i=0;i<20;i++)stepMatch(s);assert.ok(Math.hypot(r.vx,r.vz)>before+5);assert.ok(matchSnapshot(s).cars[0].boost>0);
 const hot=setup(),h=hot.cars[0];setInput(hot,'r',{steer:1});for(let i=0;i<34;i++)stepMatch(hot);
 assert.ok(h.charge>84);setInput(hot,'r',{throttle:1});stepMatch(hot);assert.equal(h.boost,0);assert.ok(h.overheat>0);
});
test('each goal net catches a hard shot, stretches, rebounds and matches authoritative replay',()=>{
 for(const dir of [-1,1]){
  const s=play();s.ball.x=0;s.ball.z=dir*(FIELD.halfLength+FIELD.ballRadius-.05);s.ball.vz=dir*34;stepMatch(s);
  assert.equal(s.phase,'goal');const goalTick=s.tick,clip=s.replay,remaining=s.remaining;
  assert.ok(Math.max(...s.goalFlight.map(b=>b.netBack))>.5);
  assert.ok(s.goalFlight.some(b=>dir*b.vz<0));assert.ok(s.goalFlight.at(-1).netBack<.05);
  assert.ok(s.goalFlight.every(b=>dir*b.z<=FIELD.halfLength+FIELD.goalDepth-FIELD.ballRadius+1.55+.001));
  assert.ok(clip.frames.some(f=>f.ball[4]>.5));
  for(let i=1;i<s.goalFlight.length;i++){stepMatch(s);assert.deepEqual(s.ball,s.goalFlight[s.tick-goalTick])}
  assert.equal(s.remaining,remaining);assert.equal(s.score[dir===1?'red':'blue'],1);
  assert.ok(Math.abs(sampleGoalReplay(s,clip,1).ball.z-s.ball.z)<.001);
 }
});

test('faster reverse by shared simulation, with forward boost unchanged',()=>{
 const s=play(),c=s.cars[0];
 c.x=0;c.z=-9;c.yaw=0;c.vx=c.vz=0;s.ball.x=20;s.cars[1].x=20;
 setInput(s,'r',{throttle:-1});
 for(let i=0;i<60;i++)stepMatch(s);
 assert.equal(FOOTBALL_DRIVE.reverseSpeed,13.5);
 assert.ok(c.vz<-13.4&&c.vz>=-13.51);
 assert.ok(c.z<-17);
 setInput(s,'r',{throttle:1});
 for(let i=0;i<90;i++)stepMatch(s);
 assert.ok(c.vz>0&&c.vz<=FOOTBALL_DRIVE.speed);
 assert.equal(c.boost,0);
});

test('cars drive into both nets, reverse out, and cannot drive through the goal walls',()=>{
 for(const dir of [-1,1]){
  const s=play(),c=s.cars[0];s.ball.x=20;s.cars[1].x=-20;
  c.z=dir*35;c.yaw=dir>0?0:Math.PI;
  setInput(s,'r',{throttle:1});
  for(let i=0;i<100;i++)stepMatch(s);
  assert.ok(dir*c.z>FIELD.halfLength&&dir*c.z+c.hl<=FIELD.halfLength+FIELD.goalDepth+1e-8);
  assert.equal(s.score.red+s.score.blue,0);
  // Facing sideways near the side net cannot drive through it.
  c.z=dir*(FIELD.halfLength+2.5);c.x=FIELD.goalHalf-c.hl-.5;c.yaw=Math.PI/2;c.vx=c.vz=0;
  for(let i=0;i<60;i++)stepMatch(s);
  assert.ok(c.x+c.hl<=FIELD.goalHalf-.34+1e-8);
  // Goal-mouth posts/end boards still stop cars outside the opening.
  c.x=FIELD.goalHalf+.8;c.z=dir*(FIELD.halfLength-5);c.yaw=dir>0?0:Math.PI;c.vx=c.vz=0;
  for(let i=0;i<90;i++)stepMatch(s);
  assert.ok(dir*c.z+c.hl<=FIELD.halfLength-.34+1e-8);
  c.x=0;c.z=dir*(FIELD.halfLength+2.5);c.vx=c.vz=0;
  setInput(s,'r',{throttle:-1});
  for(let i=0;i<100;i++)stepMatch(s);
  assert.ok(dir*c.z<FIELD.halfLength-5);
 }
});
test('responsive low-speed half turn, reverse yaw, and controlled high-speed steering',()=>{
 function setup(){
  const s=play(),c=s.cars[0];c.x=c.z=c.yaw=c.vx=c.vz=0;s.ball.x=20;s.cars[1].x=-20;return {s,c};
 }
 let {s,c}=setup();setInput(s,'r',{throttle:1,steer:1});
 // Stop measuring at the actual half-turn; yaw wraps at ±π so
 // checking a single later frame would penalise faster steering.
 let totalYaw=0,lastYaw=c.yaw,halfTurnAt=null;
 for(let i=1;i<=80;i++){
  stepMatch(s);totalYaw+=Math.atan2(Math.sin(c.yaw-lastYaw),Math.cos(c.yaw-lastYaw));lastYaw=c.yaw;
  if(Math.abs(totalYaw)>=Math.PI){halfTurnAt=i*STEP;break}
 }
 assert.ok(halfTurnAt!==null&&halfTurnAt<=1.15&&Math.hypot(c.x,c.z)<13);
 ({s,c}=setup());setInput(s,'r',{throttle:-1,steer:1});
 for(let i=0;i<20;i++)stepMatch(s);
 assert.ok(c.yaw>.3&&c.z<0);
 ({s,c}=setup());c.vz=FOOTBALL_DRIVE.speed;setInput(s,'r',{throttle:1,steer:.2});
 for(let i=0;i<12;i++)stepMatch(s);
 assert.ok(c.yaw<0&&Math.abs(c.yaw)<.1);
 assert.ok(Math.hypot(c.vx,c.vz)<=FOOTBALL_DRIVE.boostSpeed);
});

test('a short player skid tap turns the nose promptly, releases cleanly and can countersteer',()=>{
 function setup(){
  const s=play(),c=s.cars[0];c.x=-4;c.z=-15;c.yaw=0;c.vx=0;c.vz=17;
  s.ball.x=20;s.cars[1].x=-20;
  setInput(s,'r',{throttle:1});stepMatch(s);return {s,c};
 }
 for(const steer of [-1,1]){
  const normal=setup();setInput(normal.s,'r',{throttle:1,steer});
  for(let i=0;i<6;i++)stepMatch(normal.s);
  assert.equal(normal.c.drifting,false);
  // Full-button ordinary flicks gained another modest amount of turn-in.
  const previousYaw=.23173096174334143;
  assert.ok(Math.abs(normal.c.yaw)/previousYaw>1.075&&Math.abs(normal.c.yaw)/previousYaw<1.105);
  const {s,c}=setup();setInput(s,'r',{steer});
  for(let i=0;i<6;i++)stepMatch(s);
  const yaw=c.yaw,twist=c.driftTwist;
  assert.equal(c.drifting,true);
  assert.ok(yaw*steer<0);
  assert.ok(Math.abs(yaw)>.26&&Math.abs(yaw)<.32); // Previously .18749 rad.
  assert.ok(Math.abs(yaw)>Math.abs(normal.c.yaw)*1.08); // Skid turn-in still has extra authority.
  assert.ok(Math.abs(c.charge-19.1)<1e-9);
  assert.equal(c.boost,0);assert.equal(c.overheat,0);
  assert.ok(Math.hypot(c.vx,c.vz)<=FOOTBALL_DRIVE.boostSpeed);

  // Countersteer responds immediately and unwinds the drift, rather than
  // automatically continuing to spin the car in the original direction.
  const counter=setup();setInput(counter.s,'r',{steer});
  for(let i=0;i<6;i++)stepMatch(counter.s);
  setInput(counter.s,'r',{steer:-steer});
  for(let i=0;i<3;i++)stepMatch(counter.s);
  assert.ok((counter.c.yaw-yaw)*steer>.1);
  assert.ok(counter.c.driftTwist<twist);
  assert.equal(counter.c.drifting,true);

  setInput(s,'r',neutral());for(let i=0;i<14;i++)stepMatch(s);
  assert.ok(Math.abs(c.yaw-yaw)<1e-10); // No extra yaw after releasing.
  assert.equal(c.drifting,false);assert.equal(c.boost,0);assert.ok(allFinite(s));
 }
});

test('varied post-goal kickoffs keep both teams mirrored, central and defensively balanced',()=>{
 function advanceUntil(s,phase,limit=500){
  for(let i=0;i<limit&&s.phase!==phase;i++)stepMatch(s);
  assert.equal(s.phase,phase);
 }
 const pose=c=>[c.x,c.z,c.yaw];
 const same=(a,b)=>Math.abs(a-b)<1e-9;
 for(const teamSize of [1,2]){
  const entrants=Array.from({length:teamSize*2},(_,i)=>({id:'p'+i,team:i<teamSize?'red':'blue',car:'fiesta'}));
  const s=createMatch(entrants,{teamSize,duration:180});
  const teams=['red','blue'].map(t=>s.cars.filter(c=>c.team===t).sort((a,b)=>a.number-b.number));
  for(const [teamIndex,members] of teams.entries()){
   const d=teamIndex===0?1:-1;
   for(const [i,c] of members.entries()){
    assert.equal(c.x,teamSize===1?0:(i===0?-6:6)*d);
    assert.equal(c.z,-(i===0?13:22)*d);
    assert.equal(c.yaw,d===1?0:Math.PI);
   }
  }
  let prev=s.cars.map(pose);
  advanceUntil(s,'play');
  // Exercise enough restarts to cross the formation cycle boundary.
  for(let goal=1;goal<=7;goal++){
   const dir=goal%2===0?-1:1,scoreBefore=s.score.red+s.score.blue;
   s.ball.x=0;s.ball.z=dir*(FIELD.halfLength+FIELD.ballRadius-.05);s.ball.vz=dir*26;stepMatch(s);
   assert.equal(s.phase,'goal');assert.equal(s.kickoffIndex,goal-1);
   const frozen=s.cars.map(pose),clip=JSON.stringify(s.replay);
   for(let i=0;i<30;i++)stepMatch(s);
   assert.deepEqual(s.cars.map(pose),frozen);
   assert.equal(JSON.stringify(s.replay),clip);
   advanceUntil(s,'countdown');
   assert.equal(s.kickoffIndex,goal);assert.equal(s.phaseTime,3);
   assert.equal(s.score.red+s.score.blue,scoreBefore+1);
   assert.deepEqual([s.ball.x,s.ball.z,s.ball.vx,s.ball.vz],[0,0,0,0]);
   assert.equal(s.replay,null);
   for(const [i,c] of s.cars.entries()){
    assert.notDeepEqual([c.x,c.z],prev[i].slice(0,2));
    assert.ok(Math.abs(c.x)<=4);
    assert.ok(Math.abs(c.z)>=14.5&&Math.abs(c.z)<=23);
    const r=Math.hypot(c.x,c.z);
    assert.ok(r>FIELD.ballRadius+c.hl+10);
    assert.ok(same(Math.sin(c.yaw),-c.x/r)&&same(Math.cos(c.yaw),-c.z/r));
    assert.equal(c.vx,0);assert.equal(c.vz,0);assert.equal(c.skid,0);
    assert.equal(c.boost,0);assert.equal(c.charge,0);assert.deepEqual(c.input,neutral());
   }
   const [reds,blues]=teams;
   for(let i=0;i<teamSize;i++){
    assert.ok(same(reds[i].x,-blues[i].x)&&same(reds[i].z,-blues[i].z));
    assert.ok(same(Math.sin(reds[i].yaw),-Math.sin(blues[i].yaw)));
    assert.ok(same(Math.cos(reds[i].yaw),-Math.cos(blues[i].yaw)));
   }
   if(teamSize===2){
    for(const members of teams){
     const front=members[goal%2],defender=members[1-goal%2];
     assert.ok(Math.abs(front.z)>=14.5&&Math.abs(front.z)<=15.5);
     assert.ok(Math.abs(defender.z)>=22&&Math.abs(defender.x)<=1);
     assert.ok(Math.hypot(front.x-defender.x,front.z-defender.z)>front.hl+defender.hl);
    }
   } else for(const c of s.cars)assert.ok(Math.abs(c.x)<=2.4&&Math.abs(c.z)<=16.5);
   prev=s.cars.map(pose);
   advanceUntil(s,'play');
   // With no fresh player input, play starts stationary without a free goal.
   for(let i=0;i<60;i++)stepMatch(s);
   assert.deepEqual([s.ball.x,s.ball.z,s.ball.vx,s.ball.vz],[0,0,0,0]);
   assert.equal(s.score.red+s.score.blue,scoreBefore+1);
  }
 }
});

test('the authoritative four-human room and shared local engine choose identical new kickoff poses',()=>{
 let now=10000;const r=new FootballRoom('ABCD2345',()=>now,{teamSize:2,duration:180});
 const keys=['a','b','c','d'];
 for(const [i,key] of keys.entries())r.register(key,p('Player '+i),i===0);
 for(const key of keys)r.act(key,'ready',{ready:true});
 r.act('a','start');
 for(let i=0;i<31;i++){now+=100;r.advance(now)}
 assert.equal(r.match.phase,'play');
 const local=structuredClone(r.match);
 for(const s of [local,r.match]){
  s.ball.x=0;s.ball.z=FIELD.halfLength+FIELD.ballRadius-.05;s.ball.vz=25;
 }
 for(let i=0;i<80;i++){
  now+=100;r.advance(now);
  while(local.tick<r.match.tick)stepMatch(local);
  if(r.match.phase==='countdown')break;
 }
 assert.equal(r.match.phase,'countdown');assert.equal(r.match.kickoffIndex,1);
 const authority=r.snapshot('a').match;
 assert.deepEqual(authority,matchSnapshot(local));
 for(const key of keys)assert.deepEqual(r.snapshot(key).match,authority);
});

test('human launch is fractionally quicker, tapering away before cruising; boost and reverse are unchanged',()=>{
 function setup(vz=0){
  const s=play(),c=s.cars[0];c.x=0;c.z=-23;c.yaw=0;c.vx=0;c.vz=vz;
  s.ball.x=-20;s.cars[1].x=20;return {s,c};
 }
 const {s,c}=setup();setInput(s,'r',{throttle:1});stepMatch(s);
 assert.ok(Math.abs(c.vz/(FOOTBALL_DRIVE.acceleration*STEP)-1.09)<1e-10);
 for(let i=1;i<30;i++)stepMatch(s);
 // 0.5s straight-line launch was 8.237m/s: a modest, tapered gain.
 assert.ok(c.vz>8.65&&c.vz<8.78);
 for(let i=30;i<120;i++)stepMatch(s);
 assert.equal(c.vz,FOOTBALL_DRIVE.speed);

 for(const initial of [12,20]){
  const ordinary=setup(initial);setInput(ordinary.s,'r',{throttle:1});stepMatch(ordinary.s);
  assert.ok(Math.abs(ordinary.c.vz-initial-FOOTBALL_DRIVE.acceleration*STEP)<1e-10);
 }
 const boost=setup(8);boost.c.boost=FOOTBALL_DRIVE.boostSeconds;
 setInput(boost.s,'r',{throttle:1});stepMatch(boost.s);
 assert.ok(Math.abs(boost.c.vz-8-FOOTBALL_DRIVE.boostAcceleration*STEP)<1e-10);
 assert.ok(Math.abs(boost.c.boost-(FOOTBALL_DRIVE.boostSeconds-STEP))<1e-10);
 const rev=setup();setInput(rev.s,'r',{throttle:-1});stepMatch(rev.s);
 assert.ok(Math.abs(rev.c.vz+FOOTBALL_DRIVE.brakeAcceleration*STEP)<1e-10);
});

test('decisive forward flicks turn sharper while fine steering, reverse and boosted turning stay unchanged',()=>{
 function sample(speed,steer,{throttle=1,boost=0}={}){
  const s=play(),c=s.cars[0];c.x=0;c.z=-15;c.yaw=0;c.vx=0;c.vz=speed;c.boost=boost;
  s.ball.x=-20;s.cars[1].x=20;setInput(s,'r',{throttle,steer});
  for(let i=0;i<6;i++)stepMatch(s);
  assert.ok(allFinite(s));return c.yaw;
 }
 for(const dir of [-1,1]){
  const yaw4=Math.abs(sample(4,dir)),yaw10=Math.abs(sample(10,dir)),yaw27=Math.abs(sample(27,dir));
  assert.ok(yaw4/.31408>1.11&&yaw4/.31408<1.13);
  assert.ok(yaw10/.2806164055758446>1.10&&yaw10/.2806164055758446<1.115);
  assert.ok(yaw27/.172744>1.06&&yaw27/.172744<1.07);
  assert.ok(sample(10,dir)*dir<0);
  // The measured v19.124 responses below must not change for these inputs.
  assert.ok(Math.abs(Math.abs(sample(10,.2*dir))-.056123281115168934)<1e-9);
  assert.ok(Math.abs(Math.abs(sample(10,.35*dir))-.09821574195154562)<1e-9);
  assert.ok(Math.abs(Math.abs(sample(-8,dir,{throttle:-1}))-.27558231234866837)<1e-9);
  assert.ok(Math.abs(Math.abs(sample(12,dir,{boost:.68}))-.2519424031476998)<1e-9);
 }
});

test('ball path opt-in is bounded, authoritative, and independent of host or guest',()=>{
 let now=10000;const r=new FootballRoom('PATH2345',()=>now,{teamSize:1,duration:60});
 r.register('a',p('Host'),true);r.register('b',p('Guest'));r.act('a','ready',{ready:true});r.act('b','ready',{ready:true});
 const start=r.act('a','start');
 for(let i=0;i<65;i++){now+=50;r.act('a','poll',{round:start.round});r.act('b','poll',{round:start.round})}
 assert.equal(r.match.phase,'play');
 // Default rooms do not even record ball history. Enable only the guest.
 assert.equal(r.match.ballPath.length,0);
 r.act('b','poll',{round:start.round,ballPathSince:r.match.tick});now+=50;
 r.act('a','poll',{round:start.round});
 // A stationary ball does not consume extra bandwidth.
 let since=r.match.tick;now+=100;
 assert.equal(r.act('b','poll',{round:start.round,ballPathSince:since}).match.ballPath,undefined);
 Object.assign(r.match.ball,{x:FIELD.halfWidth-FIELD.ballRadius-.7,z:1,vx:38,vz:2});
 since=r.match.tick;now+=120;
 const req={round:start.round,compactFootball:1,ballPathSince:since};
 const host=r.act('a','poll',req).match,guest=r.act('b','poll',req).match;
 assert.deepEqual(host.ballPath,guest.ballPath);assert.ok(host.ballPath.length>=5);assert.ok(host.ballPath.every(f=>f[0]>since&&f[0]<host.tick));
 assert.equal(r.act('a','poll',{round:start.round}).match.ballPath,undefined);
 now+=1000;const late=r.act('b','poll',{round:start.round,ballPathSince:0}).match;assert.ok((late.ballPath?.length||0)<=24);
});
