import {vehicleWorldScale} from './vehicle-scale.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CIRCUIT_DIMS,circuitOverlap,sweptCircuitContact,circuitPairContact,applyCircuitVelocity,separateCircuitRender,currentCircuitPose,consumeCircuitContacts} from './circuit-contact.js';
import {rawVehicleFaces} from './vehicle-roster.js';
const body=(id,x,z,extra={})=>({id,car:'mx5',x,z,y:0,yaw:0,vx:0,vz:0,...extra});
const apply=(p,e)=>({...p,x:p.x+e.dx,z:p.z+e.dz,vx:p.vx+e.dvx,vz:p.vz+e.dvz});
test('collision dimensions correspond to actual circuit models',()=>{
 for(const [car,[w,l]] of Object.entries(CIRCUIT_DIMS)){
  if(car==='original')continue;
  const pts=rawVehicleFaces(car).flatMap(f=>f.p);
  const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[2]);
  assert.ok(Math.abs(l-(Math.max(...xs)-Math.min(...xs))*vehicleWorldScale(car))<.025,car+' length');
  assert.ok(Math.abs(w-(Math.max(...zs)-Math.min(...zs))*vehicleWorldScale(car))<.025,car+' width');
 }
});
test('side shunt separates both cars, victim is displaced, instigator pays speed',()=>{
 const a=body('a',0,0,{vx:8,vz:48}),b=body('b',1.2,0,{vz:49});
 const cooldowns=new Map(),hit=circuitPairContact(a,b,{now:5,cooldowns});
 assert.equal(hit.kind,'impact');assert.equal(hit.axis,'side');assert.equal(hit.attacker,'a');
 assert.ok(hit.a.dx<0&&hit.b.dx>0);assert.ok(hit.a.loss>hit.b.loss);
 assert.equal(circuitOverlap(apply(a,hit.a),apply(b,hit.b)),null);
 const av=applyCircuitVelocity(48,0,0,0,hit.a),bv=applyCircuitVelocity(49,0,0,0,hit.b);
 assert.ok(av.speed<48&&bv.bumpX>0&&av.bumpX<0);
 const continued=circuitPairContact(a,b,{now:5.1,cooldowns});
 assert.equal(continued.kind,'separation');assert.equal(continued.a.loss,0);assert.equal(continued.b.dvx,0);
});
test('rear impact slows faster car and transfers momentum rather than phasing through',()=>{
 const a=body('a',0,0,{vz:59}),b=body('b',0,3,{vz:39});
 const h=circuitPairContact(a,b);assert.equal(h.axis,'rear');
 assert.ok(applyCircuitVelocity(59,0,0,0,h.a).speed<50);
 assert.ok(applyCircuitVelocity(39,0,0,0,h.b).speed>39);
 assert.equal(circuitOverlap(apply(a,h.a),apply(b,h.b)),null);
});
test('oriented rectangles, different vehicle lengths, swept entry, and safe exclusions',()=>{
 assert.ok(circuitOverlap(body('a',0,0,{car:'estate'}),body('b',0,3.8)));
 assert.equal(circuitOverlap(body('a',0,0,{car:'mini'}),body('b',0,3.8)),null);
 assert.ok(circuitOverlap(body('a',0,0,{yaw:Math.PI/2}),body('b',2,0)));
 assert.equal(circuitOverlap(body('a',0,0),body('b',0,0,{y:-2})),null);
 assert.equal(circuitOverlap(body('a',0,0),body('b',0,0,{ghost:true})),null);
 const oldA=body('a',0,-5,{vz:65}),oldB=body('b',0,5,{vz:-65,yaw:Math.PI}),a=body('a',0,1,{vz:65}),b=body('b',0,-1,{vz:-65,yaw:Math.PI});
 const swept=sweptCircuitContact(oldA,oldB,a,b);assert.ok(swept&&swept.nz>0);
 const h=circuitPairContact(a,b,{previous:{a:oldA,b:oldB}});assert.ok(h.a.dz<0&&h.b.dz>0);
 assert.equal(circuitOverlap(apply(a,h.a),apply(b,h.b)),null);
 const rendered=separateCircuitRender(body('a',0,0),body('b',0,1));assert.equal(circuitOverlap(body('a',0,0),rendered),null);
});

test('snapshots apply only the local acknowledged effect once, discard stale hits, and predict current pose',()=>{
 const events=[{id:1,round:2,at:1000,effects:[{id:'mine',dx:-.4},{id:'other',dx:.8}]},{id:2,round:2,at:20,effects:[{id:'mine',dx:30}]},{id:3,round:1,at:1000,effects:[{id:'mine',dx:10}]},{id:4,round:2,at:1000,effects:[{id:'other',dx:2}]}];
 const applied=[];let ack=consumeCircuitContacts(events,{round:2,you:'mine',serverNow:1100,onEffect:e=>applied.push(e.dx)});
 assert.equal(ack,4);assert.deepEqual(applied,[-.4]);
 ack=consumeCircuitContacts(events,{round:2,you:'mine',ack,serverNow:1120,onEffect:e=>applied.push(e.dx)});
 assert.equal(ack,4);assert.deepEqual(applied,[-.4]);
 assert.equal(currentCircuitPose({x:0,z:0,circuitAt:1000,vx:0,vz:50},1100).z,5);
 assert.equal(currentCircuitPose({x:0,z:0,circuitAt:1000,vx:0,vz:50},1500),null);
});
test('broadphase safely retains crossing contacts, rejects far cars and preserves render correction',()=>{
 const a=body('a',0,0),b=body('b',500,900);
 assert.equal(circuitOverlap(a,b),null);
 assert.equal(sweptCircuitContact(a,b,body('a',5,2),body('b',499,898)),null);
 assert.equal(separateCircuitRender(a,b,{a,b}),b);
 const c=body('a',-8,0,{yaw:Math.PI/2}),d=body('b',8,0,{yaw:-Math.PI/2});
 const hit=sweptCircuitContact(c,d,{...c,x:8},{...d,x:-8});
 assert.ok(hit&&hit.nx>0&&hit.at>0&&hit.at<1);
});
