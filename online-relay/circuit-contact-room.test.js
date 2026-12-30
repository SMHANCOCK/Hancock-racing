import test from 'node:test';
import assert from 'node:assert/strict';
import {Room} from './room-state.js';
const room=(old=false,track='sunset')=>{
 let now=10000;const r=new Room('CIRCUIT1',()=>now,{track,laps:1,mode:'online'});
 const profile={name:'A',car:'mx5',circuitContactVersion:1,motorwayProtocol:2,rosterVersion:8};
 r.register('a',profile,true);r.register('b',{...profile,name:'B',car:'mini',circuitContactVersion:old?0:1});
 for(const k of ['a','b'])r.act(k,'ready',{ready:true,track,laps:1});
 const start=r.act('a','start');now=start.startAt+1000;
 const set=t=>now=t;
 const poll=(k,extra={})=>r.act(k,'poll',{round:r.round,state:{x:k==='a'?0:1.1,y:0,z:0,yaw:0,roll:0,progress:.1,vx:k==='a'?8:0,vz:45,circuitContactAck:0,circuitElapsed:now-r.startAt,...extra}});
 return {r,poll,set,get now(){return now}}
};
test('both clients must opt into same circuit contact protocol',()=>{
 const c=room(true);c.poll('a');const snap=c.poll('b');assert.equal(snap.circuitContacts,false);assert.deepEqual(snap.circuitContactEvents,[]);
});
test('relay provides one bounded two-sided contact to both racers, with acknowledgement and reset',()=>{
 const c=room();c.poll('a');const snap=c.poll('b');assert.equal(snap.circuitContacts,true);
 assert.equal(snap.circuitContactEvents.length,1);const hit=snap.circuitContactEvents[0];
 assert.equal(hit.kind,'impact');assert.equal(hit.axis,'side');assert.equal(hit.effects.length,2);
 const a=hit.effects.find(e=>e.id===snap.players[0].id),b=hit.effects.find(e=>e.id===snap.players[1].id);
 assert.ok(a.dx<0&&b.dx>0&&a.loss>b.loss);assert.deepEqual(c.r.snapshot('a').circuitContactEvents,snap.circuitContactEvents);
 c.set(c.now+60);c.poll('a');assert.equal(c.poll('b').circuitContactEvents.length,1,'unacknowledged event cannot reapply');
 c.set(c.now+60);c.poll('a',{circuitContactAck:hit.id});assert.equal(c.poll('b',{circuitContactAck:hit.id}).circuitContactEvents.at(-1).kind,'separation');
 assert.equal(c.r.snapshot('a').players[0].state.progress,.1);
 c.set(c.now+60);c.poll('a',{progress:1,finished:true});c.poll('b',{progress:1,finished:true});c.r.act('a','continue');const lobby=c.r.act('b','continue');
 assert.equal(lobby.phase,'lobby');assert.deepEqual(lobby.circuitContactEvents,[]);
});
test('missing, stale, disconnected or falling racers cannot create a contact',()=>{
 for(const extra of [{y:-3},{vx:999}]){
  const c=room();c.poll('a');assert.deepEqual(c.poll('b',extra).circuitContactEvents,[]);
 }
 const c=room();c.poll('a');c.set(c.now+400);assert.deepEqual(c.poll('b').circuitContactEvents,[]);
 const d=room();d.poll('a');d.r.drop('a');assert.deepEqual(d.poll('b').circuitContactEvents,[]);
});
