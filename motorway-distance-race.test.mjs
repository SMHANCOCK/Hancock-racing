import test from 'node:test';
import assert from 'node:assert/strict';
import {Room} from './online-relay/room-state.js';
import {raceTarget,laneSpeedScrub,laneTargetScrub,trafficImpactSpeed,rankDistanceRace,capMotorwaySpeed,motorwayThrottleTarget,MOTORWAY_MAX_SPEED,MOTORWAY_FULL_THROTTLE_ACCELERATION,MOTORWAY_IMPACT_STUN} from './motorway-distance-race.js';
import {createMotorwayBots,stepMotorwayBots} from './motorway-bots.js';
import {completedOnlineEntries,completedRaceParticipations} from './online-relay/account-membership.js';

test('four online racers finish in time order independently of message arrival, no survival score leak',()=>{
 let now=0;const room=new Room('ABCD2345',()=>now,{mode:'online',track:'motorway-race',laps:1,maxPlayers:4});
 for(let i=0;i<4;i++){const k='p'+i;room.register(k,{name:k,car:'mini',accountId:k,accountUsername:k,motorwayProtocol:2,motorwayRaceVersion:1,motorwayContactVersion:2,motorwayDraftVersion:2,motorwayCatchupVersion:1},i===0);room.act(k,'ready',{ready:true,track:'motorway-race',laps:1})}
 const start=room.act('p0','start');assert.equal(start.track,'motorway-race');assert.equal(start.motorwayBonus,false);assert.equal(start.motorwayContacts,true);assert.equal(start.motorwayDraftVersion,2);
 const state=(distance,elapsed,finished=false)=>({round:start.round,state:{score:0,elapsed,finished,distance,offset:0,speed:60,steer:0}});
 now=start.startAt+1000;room.act('p0','poll',state(50,1000,true));assert.equal(room.players.get('p0').finish,null);
 const end=raceTarget(1);now=start.startAt+40000;
 for(const [k,elapsed] of [['p3',35000],['p1',25000],['p0',30000],['p2',28000]]){
 room.act(k,'poll',state(end-100,elapsed-2000));room.act(k,'poll',state(end,elapsed,true));
 }
 assert.ok(room.returnAt>now);assert.deepEqual([...room.players.values()].map(p=>p.finishPlace),[3,1,2,4]);assert.deepEqual(completedOnlineEntries(room),[]);assert.equal(completedRaceParticipations(room).length,4);assert.ok(completedRaceParticipations(room).every(p=>!p.wonCircuit&&!p.lastCircuit&&!Object.hasOwn(p,"motorwayOvertakes")));
});
test('old client cannot start distance race and unsupported mileage defaults to 3',()=>{
 let now=0;const room=new Room('ABCD2345',()=>now,{mode:'online',track:'motorway-race',laps:2});
 assert.equal(room.laps,3);assert.throws(()=>room.register('old',{name:'old',car:'mini',motorwayProtocol:2}),/latest/);
 const oldRoom=new Room('WXYZ2345',()=>now,{mode:'online',track:'motorway',laps:1});oldRoom.register('host',{name:'host',motorwayProtocol:2,motorwayRaceVersion:1},true);oldRoom.register('old',{name:'old',motorwayProtocol:2});assert.throws(()=>oldRoom.act('host','config',{track:'motorway-race',laps:3}),/update/);
});
test('bot race impacts are severe but non-eliminating, target marks finish and direction scrub is mild',()=>{
 const bots=createMotorwayBots(),car=bots[0],absent={id:'you',s:-100,x:0,speed:0,out:true};bots[1].out=bots[2].out=true;car.s=0;car.x=0;car.lane=1;car.speed=60;
 stepMotorwayBots(bots,absent,1,.016,.016,{distanceRace:true,targetDistance:100,sample:()=>[{id:1,s:1,x:0,speed:0,type:'car'}]});
 assert.equal(car.out,false);assert.ok(car.speed>30&&car.speed<=44);
 car.s=99.9;car.speed=50;stepMotorwayBots(bots,absent,1,2,.016,{distanceRace:true,targetDistance:100,sample:()=>[]});assert.equal(car.out,true);assert.equal(car.s,100);assert.ok(Number.isFinite(car.finish));
 assert.equal(laneSpeedScrub(50,.5,1),50);assert.equal(laneTargetScrub(.5),0);assert.ok(laneTargetScrub(6)>1&&laneTargetScrub(6)<=1.25);assert.ok(laneSpeedScrub(50,6,1)<50&&laneSpeedScrub(50,6,1)>48);assert.ok(trafficImpactSpeed(60)>30&&trafficImpactSpeed(60)<44);
 assert.deepEqual(rankDistanceRace([{id:'a',s:30,finish:null},{id:'b',s:20,finish:3}]).map(v=>v.id),['b','a']);
});

test('200 mph cap is reachable under full throttle, bounded for boost, and accepted by relay',()=>{
 assert.equal(MOTORWAY_MAX_SPEED,89.408);assert.equal(motorwayThrottleTarget(45.6,0),MOTORWAY_MAX_SPEED);assert.equal(capMotorwaySpeed(120),MOTORWAY_MAX_SPEED);
 for(const speed of [0,5,20,60,MOTORWAY_MAX_SPEED]){assert.ok(trafficImpactSpeed(speed)<=speed);assert.ok(trafficImpactSpeed(speed)<=44)}
 let now=0;const room=new Room('ABCD2345',()=>now,{mode:'online',track:'motorway-race',laps:1});
 room.register('p',{name:'p',car:'mini',motorwayProtocol:2,motorwayRaceVersion:1},true);room.act('p','ready',{ready:true,track:'motorway-race',laps:1});
 room.register('q',{name:'q',car:'mini',motorwayProtocol:2,motorwayRaceVersion:1});room.act('q','ready',{ready:true,track:'motorway-race',laps:1});
 const start=room.act('p','start');now=start.startAt+1000;
 const payload=speed=>({round:start.round,state:{score:0,elapsed:1000,finished:false,distance:89.408,offset:0,speed,steer:0}});
 room.act('p','poll',payload(MOTORWAY_MAX_SPEED));assert.equal(room.players.get('p').state.speed,MOTORWAY_MAX_SPEED);assert.equal(room.players.get('p').state.distance,89.408);
 assert.throws(()=>room.act('q','poll',payload(MOTORWAY_MAX_SPEED+.1)),/Invalid motorway position/);
});

test('last player can still finish well after everyone else, with no early return timer',()=>{
 let now=0;const room=new Room('ABCD2345',()=>now,{mode:'online',track:'motorway-race',laps:1,maxPlayers:4});
 for(let i=0;i<4;i++){let id='p'+i;room.register(id,{name:id,car:'mini',motorwayProtocol:2,motorwayRaceVersion:1},i===0);room.act(id,'ready',{ready:true,track:'motorway-race',laps:1})}
 const start=room.act('p0','start'),end=raceTarget(1);
 const poll=(id,s,elapsed)=>room.act(id,'poll',{round:start.round,state:{score:0,elapsed,finished:s>=end,distance:s,offset:0,speed:60,steer:0}});
 now=start.startAt+30000;for(const id of ['p0','p1','p2'])poll(id,end,30000);
 assert.equal(room.returnAt,0);now=start.startAt+120000;poll('p3',end-1,120000);assert.equal(room.phase,'race');assert.equal(room.returnAt,0);
 now+=1000;poll('p3',end,121000);assert.equal(room.players.get('p3').finishPlace,4);assert.ok(room.returnAt>now);
});
test('full throttle responds immediately; softer collision still costs a meaningful amount of speed',()=>{
 assert.equal(motorwayThrottleTarget(),MOTORWAY_MAX_SPEED);assert.equal(MOTORWAY_FULL_THROTTLE_ACCELERATION,6);
 const impact=trafficImpactSpeed(MOTORWAY_MAX_SPEED);assert.equal(impact,44);assert.ok(MOTORWAY_IMPACT_STUN<.3);
 assert.ok((MOTORWAY_MAX_SPEED-impact)/(7+MOTORWAY_FULL_THROTTLE_ACCELERATION)<3.6);
});
