import test from 'node:test';
import assert from 'node:assert/strict';
import {framePlan} from './performance-tools.js';
import {wirePose} from './online-relay/wire-pose.js';
import {createMatch,stepMatch,setInput,matchSnapshot,FIELD} from './online-relay/football-engine.js';
import {FootballRoom} from './online-relay/football-room.js';
import {Room} from './online-relay/room-state.js';
import {multiplayerCadence} from './online-motion.js';
import {FrameQuality} from './football-view.js';
test('slow foreground frames are simulated in bounded small steps, background stalls cannot teleport',()=>{
 for(const dt of [1/120,1/60,.05,.09,.14,1.5]){
  for(const maxStep of [.018,.025]){
   const plan=framePlan(dt,maxStep,.15);
   assert.ok(plan.step<=maxStep+1e-10);assert.ok(plan.steps<=9);
   assert.ok(Math.abs(plan.steps*plan.step-Math.min(dt,.15))<1e-9);
   assert.ok(Math.abs(plan.simulated+plan.dropped-dt)<1e-9);
  }
 }
 assert.deepEqual(framePlan(-1,.02,.15),{elapsed:0,simulated:0,steps:0,step:0,dropped:0});
 const normal=Array.from({length:60},()=>framePlan(1/60,.025,.15).simulated).reduce((a,b)=>a+b,0);
 const slow=Array.from({length:10},()=>framePlan(.1,.025,.15).simulated).reduce((a,b)=>a+b,0);
 assert.ok(Math.abs(normal-slow)<1e-9,'slow renderer does not slow simulation clock');
});
test('wire poses are compact without changing authority, precision or integer identifiers',()=>{
 const raw={x:10.123456789123,y:-.012345678,progress:.123456789123,sampleAt:1712345678912,circuitContactAck:42,score:1.5,braking:true};
 const before=structuredClone(raw),wire=wirePose(raw);
 assert.deepEqual(raw,before);assert.equal(wire.x,10.123);assert.equal(wire.progress,.12346);
 assert.equal(wire.sampleAt,raw.sampleAt);assert.equal(wire.circuitContactAck,42);assert.equal(wire.score,1.5);assert.equal(wire.braking,true);
 assert.ok(JSON.stringify(wire).length<JSON.stringify(raw).length);
 const match=createMatch([{id:'1',name:'A',team:'red',car:'fiesta'},{id:'2',name:'B',team:'blue',car:'mini'}],{teamSize:1});
 while(match.phase!=='play')stepMatch(match);setInput(match,'1',{throttle:1,steer:.2});for(let i=0;i<45;i++)stepMatch(match);
 const snap=matchSnapshot(match);
 assert.ok(Math.abs(snap.cars[0].x-match.cars[0].x)<.00051);assert.equal(match.cars[0].goals,snap.cars[0].goals);
});
test('football sends a goal replay once until bounded retry, independently for every human',()=>{
 let now=1000;const f=new FootballRoom('TESTREPL',()=>now,{teamSize:2,duration:180});
 for(let i=0;i<4;i++)f.register('p'+i,{name:'P'+i,car:'fiesta',footballProtocol:1},i===0);
 for(let i=0;i<4;i++)f.act('p'+i,'ready',{ready:true});f.act('p0','start');
 for(let i=0;i<190;i++)stepMatch(f.match);
 f.match.ball.x=0;f.match.ball.z=FIELD.halfLength+FIELD.ballRadius-.02;f.match.ball.vz=25;stepMatch(f.match);
 assert.equal(f.match.phase,'goal');const tick=f.match.replay.tick,ids=[];
 for(let i=0;i<4;i++){const r=f.act('p'+i,'poll',{round:f.round});assert.equal(r.match.replay.tick,tick);ids.push(r.you);assert.equal(f.act('p'+i,'poll',{round:f.round}).match.replay,undefined)}
 assert.equal(new Set(ids).size,4);now+=360;
 assert.equal(f.act('p0','poll',{round:f.round}).match.replay.tick,tick);
 assert.equal(f.act('p1','poll',{round:f.round,replayTick:tick}).match.replay,undefined);
});
test('four motorway players retain observer correction until both participants acknowledge it',()=>{
 let now=1000;const r=new Room('TESTROAD',()=>now,{mode:'online',track:'motorway',laps:1,maxPlayers:4});
 for(let i=0;i<4;i++)r.register('p'+i,{name:'P'+i,car:'fiesta',motorwayProtocol:2,motorwayContactVersion:2,rosterVersion:9},i===0);
 for(let i=0;i<4;i++)r.act('p'+i,'ready',{ready:true,track:'motorway',laps:1});
 const s=r.act('p0','start');now=s.startAt+1000;
 const poll=(i,x,ack=0)=>r.act('p'+i,'poll',{round:s.round,state:{score:0,elapsed:now-s.startAt,distance:70,offset:x,speed:45,steer:i===0?4:0,bump:0,contactAck:ack}});
 poll(0,0);let snap=poll(1,.8),hit=snap.motorwayContactEvents[0];assert.ok(hit);
 assert.equal(r.snapshot('p2').motorwayContactEvents[0].id,hit.id);
 now+=85;poll(0,-3,hit.id);assert.equal(r.snapshot('p2').motorwayContactEvents[0].id,hit.id);
 poll(1,3,hit.id);assert.ok(!r.snapshot('p2').motorwayContactEvents.some(e=>e.id===hit.id));
 assert.ok(r.motorwayContactState.read(now).some(e=>e.id===hit.id),'authority still retains event');
});
test('motorway cadence remains 85ms; real >120ms rendering stalls can now lower pixel budget',()=>{
 assert.deepEqual(multiplayerCadence('motorway',2,20),{interval:85,maxInFlight:5});
 assert.deepEqual(multiplayerCadence('motorway',4,20),{interval:85,maxInFlight:3});
 const q=new FrameQuality(1.5);q.setCrowded(true);
 for(let i=0;i<30;i++)q.update(.15,true);
 assert.ok(q.ratio<1.15&&q.ratio>=.8);const low=q.ratio;
 for(let i=0;i<50;i++)q.update(1,true);assert.equal(q.ratio,low,'hidden/background gap ignored');
});

test('opted-in four-player football play snapshots trim physics-only fields; old clients and results retain full fields',()=>{
 const players=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player '+i,car:'fiesta',team:i%2?'blue':'red'}));
 const m=createMatch(players,{teamSize:2});while(m.phase!=='play')stepMatch(m);
 const full=matchSnapshot(m),lean=matchSnapshot(m,null,{compact:true});
 const keys=['id','name','team','color','number','car','captain','bot','x','z','vx','vz','yaw','skid','drifting','boost','charge','overheat','goals','touches'];
 for(let i=0;i<4;i++){for(const k of keys)assert.equal(lean.cars[i][k],full.cars[i][k],k);assert.equal(lean.cars[i].liftWindow,undefined);assert.ok('liftWindow' in full.cars[i]);}
 assert.deepEqual(lean.ball,full.ball);assert.deepEqual(lean.ballHits,full.ballHits);
 const before=JSON.stringify(full).length,after=JSON.stringify(lean).length;
 assert.ok(after<before*.85);console.log('Four-car football match snapshot bytes',before,'→',after,'(',Math.round(100*(1-after/before))+'% smaller)');
 m.phase='finished';assert.deepEqual(matchSnapshot(m,null,{compact:true}),matchSnapshot(m));
});

test('four-player live race snapshots omit idle capabilities only, retaining poses, loadout, roster version and all result fields',async()=>{
 const {compactLiveRaceSnapshot}=await import('./online-relay/worker.js');let now=1000;
 const room=new Room('PACKETS',()=>now,{mode:'online',track:'sunset',laps:1,maxPlayers:4});
 for(let i=0;i<4;i++){room.register('p'+i,{name:'Racer '+i,car:'mini',color:'#ffffff',rosterVersion:9,circuitContactVersion:1,motorwayProtocol:2,motorwayBonusVersion:1,motorwayDraftVersion:2,motorwayContactVersion:2,motorwayCatchupVersion:1,footballHandoff:1,footballTeamColourVersion:2,tournamentProtocol:1},i===0);room.act('p'+i,'ready',{ready:true,track:'sunset',laps:1})}
 const r=room.act('p0','start');now=r.startAt+1000;
 for(let i=0;i<4;i++)room.act('p'+i,'poll',{round:r.round,state:{x:i*20,y:0,z:40,yaw:0,roll:0,progress:.01,finished:false,vx:0,vz:10,circuitContactAck:0}});
 const full=room.snapshot('p0'),small=compactLiveRaceSnapshot(full);
 for(let i=0;i<4;i++){const a=full.players[i],b=small.players[i];for(const k of ['id','name','car','color','skin','paintFinish','rosterVersion','slot','finish','finishPlace','bestLap','disconnected','registered','resultsViewed','state'])assert.deepEqual(b[k],a[k],k);assert.equal(b.motorwayProtocol,undefined);assert.equal(b.circuitContactVersion,undefined);}
 assert.deepEqual(small.circuitContactEvents,full.circuitContactEvents);assert.equal(small.circuitContacts,true);
 const before=JSON.stringify(full).length,after=JSON.stringify(small).length;console.log('Four-player active circuit snapshot bytes',before,'→',after,'(',Math.round(100*(1-after/before))+'% smaller)');assert.ok(after<before*.8);
 assert.equal(compactLiveRaceSnapshot({...full,returnAt:1234}).players[0].motorwayProtocol,2);assert.equal(compactLiveRaceSnapshot({...full,phase:'lobby'}).players[0].motorwayProtocol,2);
});
