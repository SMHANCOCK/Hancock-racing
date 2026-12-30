import test from 'node:test';
import assert from 'node:assert/strict';
import {multiplayerCadence} from './online-motion.js';
import {SnapshotInterpolator} from './football-motion.js';
import {FrameQuality} from './football-view.js';
import {createMatch,stepMatch,setInput,matchSnapshot} from './online-relay/football-engine.js';
import {Room} from './online-relay/room-state.js';

test('two-player pacing is unchanged; three and four player rooms use bounded motorway-rate traffic',()=>{
 assert.deepEqual(multiplayerCadence('football',2,20),{interval:40,maxInFlight:5});
 assert.deepEqual(multiplayerCadence('circuit',2,20),{interval:60,maxInFlight:6});
 for(const mode of ['football','circuit'])for(const count of [3,4]){
  assert.deepEqual(multiplayerCadence(mode,count,55),{interval:85,maxInFlight:3});
  assert.deepEqual(multiplayerCadence(mode,count,300),{interval:120,maxInFlight:3});
 }
});
test('a crowded match keeps four independently driven human cars smooth at 85ms with jitter',()=>{
 const players=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player '+i,team:i%2?'blue':'red',car:'fiesta'}));
 const sim=createMatch(players,{duration:180,teamSize:2}),packets=[],motion=new SnapshotInterpolator(),jitter=[0,12,38,5,0,65,8,20,0,42];
 while(sim.phase!=='play')stepMatch(sim);
 assert.equal(sim.cars.filter(c=>!c.bot).length,4);
 for(let frame=0,last=-100;frame<600;frame++){
  for(let i=0;i<4;i++)setInput(sim,'p'+i,{throttle:1,steer:Math.sin(frame/80+i)*.25});
  stepMatch(sim);
  if(frame*1000/60-last>=85){last=frame*1000/60;packets.push({s:matchSnapshot(sim),at:last+jitter[packets.length%jitter.length]})}
 }
 packets.sort((a,b)=>a.at-b.at);
 let idx=0,lastTick=-Infinity,held=0,total=0;
 for(let now=0;now<9500;now+=1000/60){
  while(idx<packets.length&&packets[idx].at<=now)motion.push(packets[idx].s,packets[idx++].at);
  const s=motion.sample(now);if(!s)continue;
  assert.equal(s.cars.length,4);assert.ok(s.tick>=lastTick);
  if(now>800&&s.phase==='play'&&Number.isFinite(lastTick)){total++;if(s.tick===lastTick)held++}
  lastTick=s.tick;
 }
 assert.ok(total>300);assert.ok(held/total<.05,'held frames: '+held+'/'+total);
});
test('four racers retain solid contact and accept acknowledged events at the reduced rate',()=>{
 let now=10000;const room=new Room('TEST4ABC',()=>now,{track:'sunset',laps:3,mode:'online',maxPlayers:4});
 for(let i=0;i<4;i++){room.register('p'+i,{name:'Player '+i,car:'fiesta',circuitContactVersion:1,rosterVersion:9},i===0)}
 for(let i=0;i<4;i++)room.act('p'+i,'ready',{ready:true,track:'sunset',laps:3});
 const start=room.act('p0','start');now=start.startAt+1000;
 const ack=[0,0,0,0],hits=new Set();
 for(let frame=0;frame<24;frame++){
  for(let i=0;i<4;i++){
   const r=room.act('p'+i,'poll',{round:start.round,state:{x:i*.9,y:0,z:frame*2,yaw:0,roll:0,progress:.1,vx:i%2?-4:4,vz:24,circuitElapsed:now-start.startAt,circuitContactAck:ack[i]}});
   assert.ok(r.circuitContacts);assert.equal(r.players.length,4);
   for(const e of r.circuitContactEvents){assert.ok(e.id>ack[i]);assert.ok(e.effects.some(f=>f.id===r.you),'unrelated collisions not sent');hits.add(e.id);ack[i]=Math.max(ack[i],e.id)}
   now+=1;
  }now+=81;
 }
 assert.ok(hits.size>2);
 assert.ok(ack.every(v=>v>0));
 for(let i=0;i<4;i++){const p=room.players.get('p'+i); const wire=room.snapshot('p'+i).circuitContactEvents;assert.ok(wire.every(e=>e.id>p.state.circuitContactAck&&e.effects.some(e=>e.id===p.id)));}
 assert.ok(room.circuitContactState.read(now).length>room.snapshot('p0').circuitContactEvents.length);
});
test('crowded mobile rendering limits pixels but restores full-quality ceiling',()=>{
 const q=new FrameQuality(1.5);assert.equal(q.setCrowded(true),1.15);
 for(let i=0;i<700;i++)q.update(1/60,true);
 assert.equal(q.ratio,1.15);
 q.setCrowded(false);
 for(let i=0;i<700;i++)q.update(1/60,true);
 assert.ok(q.ratio>1.15&&q.ratio<=1.5);
});
