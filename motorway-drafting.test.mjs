import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from './online-relay/room-state.js';
import { motorwayDraftLinks,motorwayDraftEase,motorwayDraftSpeed,motorwayWakeSegments } from './motorway-shared.js';
import { readFileSync } from 'node:fs';

test('narrow wake, gentle speed gain, braking, fading and two continuous wake rails',()=>{
 const follower={id:'chaser',s:100,x:0,speed:45},leader={id:'leader',s:115,x:.3,speed:45};
 const links=motorwayDraftLinks([follower,leader]);
 assert.equal(links.length,1);assert.equal(links[0].leader.id,'leader');assert.equal(links[0].follower.id,'chaser');
 assert.equal(links[0].strength,1);
 assert.equal(motorwayDraftLinks([follower,{...leader,x:3.55}]).length,0);
 assert.equal(motorwayDraftLinks([follower,{...leader,s:140}]).length,0);
 assert.equal(motorwayDraftLinks([follower,{...leader,s:103}]).length,0);
 assert.equal(motorwayDraftLinks([follower,{...leader,out:true}]).length,0);
 assert.equal(motorwayDraftLinks([follower,{...leader,speed:0}]).length,0);
 assert.ok(motorwayDraftLinks([follower,{...leader,s:130,x:1.3}])[0].strength<.2);
 let strength=0;for(let i=0;i<60;i++)strength=motorwayDraftEase(strength,1,1/60);
 assert.ok(strength>.9&&strength<1);assert.ok(motorwayDraftSpeed(strength,false)>2.7);
 assert.equal(motorwayDraftSpeed(strength,true),0);
 for(let i=0;i<60;i++)strength=motorwayDraftEase(strength,0,1/60);
 assert.ok(strength>.25&&strength<.4,'Carry speed briefly when pulling out to overtake');
 for(let i=0;i<180;i++)strength=motorwayDraftEase(strength,0,1/60);
 assert.ok(strength<.02);
 const wake=motorwayWakeSegments(links,.2);
 assert.equal(wake.length,2);
 assert.ok(wake.every(s=>s.s<leader.s-2&&s.endS<s.s&&Number.isFinite(s.x)));
 assert.ok(wake.some(s=>s.s>leader.s-10)&&wake.some(s=>s.x<0)&&wake.some(s=>s.x>0));
 assert.deepEqual(wake,motorwayWakeSegments(links,.4));
 assert.deepEqual(motorwayWakeSegments([],0),[]);
});
function race(flags=[1,1],track='motorway'){
 let now=1000;
 const room=new Room('ABCD2345',()=>now,{track,laps:1,mode:'online'});
 flags.forEach((flag,i)=>room.register(String(i),{name:'Racer '+i,motorwayProtocol:2,motorwayBonusVersion:flag},i===0));
 flags.forEach((_,i)=>room.act(String(i),'ready',{ready:true,track,laps:1}));
 const start=room.act('0','start');now=start.startAt+10000;
 function send(i,distance,score,finished=false,elapsed=now-start.startAt){
  return room.act(String(i),'poll',{round:start.round,state:{distance,offset:0,speed:45,steer:0,elapsed,score,finished}});
 }
 return {room,start,send,tick:ms=>now+=ms};
}
test('relay applies exactly 1.5 points per new pass for current road leader, then transfers bonus',()=>{
 const {room,start,send,tick}=race();assert.equal(start.motorwayBonus,true);
 send(0,460,0);send(1,445,0);
 let snap=send(0,460,1);
 assert.equal(snap.motorwayLeader,snap.players[0].id);assert.equal(snap.players[0].state.score,1.5);assert.equal(snap.players[0].state.passedCars,1);
 snap=send(0,460,1);assert.equal(snap.players[0].state.score,1.5);
 snap=send(1,445,1);assert.equal(snap.players[1].state.score,1);
 tick(100);send(0,464.5,1);snap=send(1,466,2);
 assert.equal(snap.motorwayLeader,snap.players[1].id);assert.equal(snap.players[1].state.score,2.5);
 snap=send(0,464.5,2);assert.equal(snap.players[0].state.score,2.5);
 // A final packet is scored once, and a lone survivor gets ordinary points.
 snap=send(1,466,3,true);assert.equal(snap.players[1].state.score,4);
 snap=send(0,464.5,3,true);assert.equal(snap.players[0].state.score,3.5);
 assert.deepEqual(snap.players.map(p=>p.finishPlace),[2,1]);assert.ok(snap.returnAt);
 room.act('0','continue');snap=room.act('1','continue');assert.equal(snap.phase,'lobby');
});
test('same-time projection prevents packet order advantage, tied or stale positions do not earn boost',()=>{
 const {send,tick}=race();
 send(0,450,0);tick(100);send(1,454.5,0);
 let snap=send(1,454.5,1);assert.equal(snap.motorwayLeader,null);assert.equal(snap.players[1].state.score,1);
 tick(1400);snap=send(1,530,2);assert.equal(snap.motorwayLeader,null);assert.equal(snap.players[1].state.score,2);
});
test('old cached clients retain original integer scoring',()=>{
 const {start,send}=race([1,0]);assert.equal(start.motorwayBonus,false);
 send(0,460,0);send(1,445,0);
 assert.equal(send(0,460,2).players[0].state.score,2);
});
test('both renderer paths use local wake lines and the online motorway negotiates the feature',()=>{
 const source=readFileSync(new URL('./motorway-mayhem.html',import.meta.url),'utf8');
 assert.ok(source.includes('new THREE.LineSegments(geo'));
 assert.ok(source.includes('for(const seg of motorwayWakeSegments(wakeLinks))'));
 assert.ok(source.includes('wakeLinks=draftEnabled()')&&source.includes('motorwayDriverWakeLinks('));
 assert.ok(source.includes('payload.state={score,elapsed:'));
 assert.ok(source.includes('OVERTAKE POINTS'));
 const {start}=race([1,1],'sunset');assert.equal(start.motorwayBonus,false);
});
