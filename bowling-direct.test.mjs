import test from 'node:test';import assert from 'node:assert/strict';
import {newDirectCar,stepDirectCar,directIntent,resolveDirectRoll,advanceDirectBots,DIRECT_TOP} from './bowling-direct.js';
import {newPins,createBowlingMatch,bowlingTurn,takeBowlingRoll,advanceBowling,bowlingScore,resolveBowlingRoll} from './bowling-engine.js';
const drive=(x=0,mask=4)=>{const p=newDirectCar('mini');p.x=x;for(let i=0;i<900&&!p.hit;i++)stepDirectCar(p,mask);assert.ok(p.hit);return p};
test('the actual car drives the full lane, not into a ball, and can steer or brake',()=>{
 const p=drive();assert.ok(p.z>37&&p.z<44);assert.ok(p.speed<=DIRECT_TOP);
 const steer=newDirectCar('mini');for(let i=0;i<90;i++)stepDirectCar(steer,4);const speed=steer.speed;for(let i=0;i<18;i++)stepDirectCar(steer,6);assert.ok(steer.x>0&&steer.yaw>0);
 for(let i=0;i<9;i++)stepDirectCar(steer,8);assert.ok(steer.speed<speed+3);
 const miss=drive(0,6);assert.equal(miss.hit.gutter,true);
});
test('actual rectangle impact can strike, miss, or leave pins, deterministic replay and visible car pit',()=>{
 const candidates=[];for(const x of [-.6,-.42,-.28,0,.28,.42,.6,1.5,-1.5])for(const speed of [12,15,17.5,19.5]){
  const p=newDirectCar('mini');Object.assign(p,{x,z:40,yaw:0,speed,hit:{gutter:false}});candidates.push(resolveDirectRoll(newPins(),directIntent(p)));
 }
 assert.ok(candidates.some(x=>x.knocked===10));assert.ok(candidates.some(x=>x.knocked<5));
 const p=drive();const intent=directIntent(p),a=resolveDirectRoll(newPins(),intent,true),b=resolveDirectRoll(newPins(),intent,true);assert.deepEqual(a,b);assert.ok(a.frames.at(-1).ball.out);assert.ok(a.frames.some(v=>v.ball.y<0));
 const miss=resolveDirectRoll(newPins(),directIntent(drive(0,6)),true);assert.equal(miss.knocked,0);assert.ok(miss.frames.at(-1).ball.out);
 for(const f of a.frames)for(const p of f.pins)assert.ok(Math.abs(p.x)<=2.63);
});
test('three independent rival lanes complete ten frames and use ordinary ten-pin scoring',()=>{
 const players=Array.from({length:4},(_,slot)=>({id:'p'+slot,slot,car:'mini'}));const m=createBowlingMatch(players,0);
 for(let t=0;t<500000&&!m.finished;t+=100){
  advanceDirectBots(m,players,t);
 }
 assert.ok(m.finished);for(const id of m.order){assert.equal(m.lanes[id].frame,10);assert.ok(bowlingScore(m.frames[id]).total>=0&&bowlingScore(m.frames[id]).total<=300);assert.equal(m.lanes[id].lastRoll.direct,true)}
});
test('standard bowling keeps its normal resolver, offline experiment alone uses car impacts',()=>{
 const players=[{id:'a',slot:0},{id:'b',slot:1}],m=createBowlingMatch(players,0),impact={shot:1,aim:0,power:1,spin:0,startX:0};
 takeBowlingRoll(m,'a',impact,0);const s=m.lanes.a.lastRoll;assert.equal(s.knocked,resolveBowlingRoll(s.before,s).knocked);assert.equal(s.direct,undefined);
 const p=drive();takeBowlingRoll(m,'b',{shot:1,...directIntent(p)},0,resolveDirectRoll);assert.equal(m.lanes.b.lastRoll.direct,true);
});
