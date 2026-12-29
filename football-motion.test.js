import test from 'node:test';import assert from 'node:assert/strict';
import {captureMatchPose,interpolateMatchPose,SnapshotInterpolator} from './football-motion.js';
const state=(tick,phase='play',yaw=3.1)=>({tick,phase,phaseTime:3,ball:{x:tick,z:0,rollX:tick/10,netBack:tick/100},cars:[{id:'a',x:tick,z:0,yaw,charge:tick}]});
test('solo interpolation smooths between simulation ticks, wraps angle, never mutates state',()=>{
 const a=state(10),b=state(11,'play',-3.1),snap=captureMatchPose(a),original=JSON.stringify(b),r=interpolateMatchPose(snap,b,.5,b);
 assert.equal(r.cars[0].x,10.5);assert.equal(r.tick,10.5);assert.ok(Math.abs(r.cars[0].yaw-Math.PI)<.01);assert.equal(JSON.stringify(b),original);assert.equal(interpolateMatchPose(b,state(12,'countdown'),.1).phase,'countdown')
});
test('network rendering does not jump backwards across irregular packet arrivals or interpolate a kickoff reset',()=>{
 const i=new SnapshotInterpolator();let last=0,packets=0;
 const arrivals=[0,51,111,166,210,290,350,390,455,500,550,623,650,715,780];
 for(let now=0;now<780;now+=7){
  while(packets<arrivals.length&&arrivals[packets]<=now){i.push(state(100+packets*3),arrivals[packets]);packets++}
  const s=i.sample(now);assert.ok(s.tick>=last);assert.ok(s.tick<=100+(packets-1)*3);assert.ok(Number.isFinite(s.ball.x));last=s.tick;
 }
 i.push(state(150,'countdown'),780);assert.equal(i.sample(781).tick,150);assert.equal(i.sample(781).phase,'countdown');
});
