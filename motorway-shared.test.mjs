import assert from 'node:assert/strict';
import {sampleSharedTraffic,sharedGrid,validMotorwayPose,predictMotorwayPose,smoothMotorwayPose} from './motorway-shared.js';
import {Room} from './online-relay/room-state.js';
const seed=839127;
for(const time of [0,.5,1,10,30,80,200,1200,7199]){
 const distance=time*47;
 const a=sampleSharedTraffic(seed,time,distance),b=sampleSharedTraffic(seed,time,distance+29),c=sampleSharedTraffic(seed,time,distance-31);
 assert.deepEqual(a,sampleSharedTraffic(seed,time,distance),'repeated query deterministic');
 for(const row of a)for(const window of [b,c]){
  const same=window.find(v=>v.id===row.id);
  if(same)assert.deepEqual(row,same,'camera position cannot modify shared traffic');
 }
 assert.equal(new Set(a.map(v=>v.id)).size,a.length);
 assert.ok(a.length<40,'bounded active objects');
 assert.ok(a.every(v=>Number.isFinite(v.s)&&Number.isFinite(v.x)&&Number.isFinite(v.speed)));
}
assert.notDeepEqual(sampleSharedTraffic(seed,10,450),sampleSharedTraffic(seed+1,10,450));
assert.ok(sampleSharedTraffic(seed,0,0).every(v=>Math.abs(v.s)>15),'clear starting grid');
for(let i=0;i<1000;i++)assert.ok(sampleSharedTraffic(i,0,0).every(v=>Math.abs(v.s)>15),'all seed starting areas clear');
const appearances=new Set();let indicating=0,cautious=0;
for(let i=0;i<500;i++){const rows=sampleSharedTraffic(seed,i*1.5,i*60);for(const v of rows){if(v.modelId)appearances.add(v.modelId);if(v.indicator)indicating++;if(v.profile==='cautious')cautious++}}
assert.ok(appearances.has('galaxy'));assert.ok(indicating>100);assert.ok(cautious>100);
const roadEdge=3.55*1.5;
// All 15 possible occupied-slot combinations, incl. holes after a departure.
for(let mask=1;mask<16;mask++){
 const roster=[0,1,2,3].filter(i=>mask&(1<<i)).map(slot=>({slot}));
 const positions=roster.map(p=>sharedGrid(p.slot,roster));
 assert.ok(positions.every(x=>Number.isFinite(x)&&Math.abs(x)+1.1+.30<roadEdge),'all models clear both barriers');
 assert.equal(new Set(positions).size,roster.length,'no overlapping spawn centres');
 assert.ok(positions.slice(1).every((x,i)=>x-positions[i]>=2.2),'space for widest kart');
 assert.deepEqual(roster.map(p=>sharedGrid(p.slot,[...roster].reverse())),positions,'player list ordering cannot alter grid');
 assert.deepEqual(roster.map(p=>sharedGrid(p.slot,roster.map(r=>({...r,disconnected:r.slot===1})))),positions,'disconnect during countdown cannot move other racers');
}
assert.deepEqual([0,1,2].map(slot=>sharedGrid(slot,[{slot:0},{slot:1},{slot:2}])),[-3.55,0,3.55]);
assert.deepEqual([0,3].map(slot=>sharedGrid(slot,[{slot:0},{slot:3}])),[-3.55,3.55]);
assert.equal(sharedGrid(undefined,[{slot:0},{slot:3}]),0,'malformed slot must never spawn off-road');
assert.equal(sharedGrid(0,[]),0);
assert.equal(sharedGrid(3,2),3.55,'cached clients remain inside the road');
const p={distance:80,offset:0,speed:47,steer:2,elapsed:1000};
assert.ok(validMotorwayPose(p));assert.equal(predictMotorwayPose(p,1200).s,89.4);assert.equal(predictMotorwayPose(p,4000).s,102.56);
assert.ok(!validMotorwayPose({...p,distance:Infinity}));
const a=smoothMotorwayPose({s:50,x:0,speed:20,steer:0},{s:70,x:3,speed:30,steer:1},1/60);
assert.ok(a.s>50&&a.s<70&&a.x>0&&a.x<3);
assert.equal(smoothMotorwayPose(a,{s:200,x:0,speed:40,steer:0},.016).s,200,'spectator jump snaps to new racer');
let now=1000;const room=new Room('ABCD2345',()=>now,{mode:'online',track:'motorway',laps:1});
for(let i=0;i<2;i++){room.register(String(i),{name:'Racer '+i,motorwayProtocol:i===0?2:1},i===0);room.act(String(i),'ready',{track:'motorway',laps:1,ready:true})}
assert.throws(()=>room.act('0','start'),/latest game link/);
room.players.get('1').motorwayProtocol=2;
const r=room.act('0','start');now=r.startAt+2000;
const poll=(i,state)=>room.act(String(i),'poll',{round:r.round,state});
assert.throws(()=>poll(0,{score:1,elapsed:1000,finished:false}),/position/);
const pose={distance:40,offset:1,speed:45,steer:0,score:1,elapsed:1000,finished:false};
poll(0,pose);const guest=poll(1,{...pose,distance:68,offset:3,elapsed:1500});
assert.equal(guest.players[0].state.distance,40);assert.equal(guest.players[1].state.distance,68);
poll(0,{...pose,elapsed:990,distance:1});assert.equal(room.players.get('0').state.distance,40);
poll(0,{...pose,distance:60,elapsed:1500,finished:true});poll(0,{...pose,distance:90,elapsed:1800,score:100});
assert.equal(room.players.get('0').state.score,1);assert.equal(room.players.get('0').state.distance,60);assert.equal(room.returnAt,0);
console.log('PASS shared traffic seed/time/camera invariance, density, models, indicator variety, bounded prediction, old build guard and frozen finish position.');
// Keep rendered cars current even at 130mph: smoothing must not make a
// steady racer trail five metres behind its collision bounds.
let motion={s:100,x:0,speed:60,steer:2};
for(let i=1;i<=120;i++){const t=i/60;motion=smoothMotorwayPose(motion,{s:100+60*t,x:2*t,speed:60,steer:2},1/60);assert.ok(Math.abs(motion.s-100-60*t)<.01);assert.ok(Math.abs(motion.x-2*t)<.01)}
