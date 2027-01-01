import test from 'node:test';
import assert from 'node:assert/strict';
import {circuitCourseMetres,circuitAssistStep,emptyCircuitAssist,circuitWakeRails,CIRCUIT_ASSIST_SPEED_CAP} from './circuit-assists.js';
import {planCircuitBot} from './circuit-ai.js';
const me={id:'me',x:0,y:0,z:0,yaw:0,distance:100,speed:59},leader={id:'rival',x:0,y:0,z:13,yaw:0,distance:113,speed:59};
const step=(prev,rivals,extra={})=>circuitAssistStep(prev,{driver:me,rivals,dt:.05,baseTarget:59,...extra});
const settle=(rivals,extra={})=>{let s=emptyCircuitAssist();for(let i=0;i<30;i++)s=step(s,rivals,extra);return s};
test('course distance uses true nonuniform metres and stays continuous across the finish',()=>{
 const grid=[0,10,30,60,100];assert.equal(circuitCourseMetres(.375,grid),20);assert.ok(circuitCourseMetres(1.01,grid)>circuitCourseMetres(.99,grid));assert.equal(circuitCourseMetres(2,grid),200);
});
test('draft enables a genuine closing speed; crossing roads and side-by-side do not draft',()=>{
 const d=settle([leader]);assert.equal(d.kind,'draft');assert.ok(d.boost>9&&59+d.boost<=CIRCUIT_ASSIST_SPEED_CAP);
 assert.equal(circuitWakeRails(d.link).length,2);
 for(const r of [{...leader,x:6},{...leader,yaw:Math.PI},{...leader,distance:180},{...leader,distance:99},{...leader,finished:true},{...leader,z:2}])assert.notEqual(settle([r]).kind,'draft');
 assert.equal(settle([leader],{enabled:false}).boost,0);
 assert.equal(settle([leader],{throttle:false}).boost,0);
 assert.equal(settle([leader],{baseTarget:69}).boost,0);
});
test('brief wake persists to overtake, then decays and clears on brake or missing rivals',()=>{
 const s=settle([leader]),outside={...leader,x:4};const pass=step(s,[outside]);assert.ok(pass.boost>9);assert.equal(pass.link,null);
 let fade=pass;for(let i=0;i<45;i++)fade=step(fade,[outside]);assert.equal(fade.boost,0);
 assert.equal(step(s,[]).boost,0);assert.equal(step(s,[leader],{throttle:false}).boost,0);
});
test('catch-up engages when alone far behind, hands off to drafting, never boosts a leader',()=>{
 const far={...leader,z:100,distance:200};const boost=settle([far]);assert.equal(boost.kind,'catchup');assert.ok(boost.boost>6&&boost.boost<=10.5);
 const mid={...far,distance:145,z:45};assert.equal(step(boost,[mid]).catching,true);
 const near={...leader,distance:132,z:32};assert.equal(step(boost,[near]).catchBoost,0);
 assert.equal(settle([{...far,distance:99,z:-1}]).boost,0);
 assert.equal(settle([{...far,speed:12}]).boost,0);
 const overlap=step(boost,[leader,far]);assert.ok(overlap.boost<=13.5&&overlap.catchBoost===0);
});
test('bot planner shares assist speed without overriding safety brake or changing steering',()=>{
 const geometry={length:()=>1000,width:28,bend:()=>0};
 const bot={id:'b',t:.1,offset:0,speed:58,lap:1,skill:1};
 const a=planCircuitBot(bot,[bot],geometry,.05,1);
 const b=planCircuitBot(bot,[bot],geometry,.05,1,(v,target,cap,limits)=>({boost:8,acceleration:3}));
 assert.ok(b.speed>a.speed&&b.offset===a.offset&&a.aiState.targetSpeed===b.aiState.targetSpeed);
});
