import assert from 'node:assert/strict';
import {makeTyreSmoke,remoteBrakeState,brakingDeceleration,SMOKE_MAX} from './motorway-brake-smoke.js';
assert.equal(brakingDeceleration(true),19);assert.equal(brakingDeceleration(false),12);
const smoke=makeTyreSmoke(),base={id:'player',s:10,x:0,speed:45,width:2,length:4,braking:true,yaw:0};
smoke.step(.016,[base]);assert.equal(smoke.particles.length,2);
assert(smoke.particles.some(p=>p.x<-.7)&&smoke.particles.some(p=>p.x>.7));assert(smoke.particles.every(p=>p.s<10));
for(let i=0;i<150;i++)smoke.step(.016,Array.from({length:8},(_,j)=>({...base,id:j,s:10+i*45*.016})));
assert(smoke.particles.length<=SMOKE_MAX);
for(let i=0;i<50;i++)smoke.step(.016,[]);assert.equal(smoke.particles.length,0);
smoke.step(.016,[{...base,braking:false}]);assert.equal(smoke.particles.length,0);
smoke.step(.016,[{...base,speed:4}]);assert.equal(smoke.particles.length,0);
smoke.step(.016,[base]);smoke.reset();assert.equal(smoke.particles.length,0);
const prev={speed:45,elapsed:1000};
assert.equal(remoteBrakeState(prev,{speed:42,elapsed:1200}),true);
assert.equal(remoteBrakeState(prev,{speed:44.9,elapsed:1200}),false);
assert.equal(remoteBrakeState(prev,{speed:42.6,elapsed:1200}),false); // 12 m/s² coast
assert.equal(remoteBrakeState(prev,{speed:41.2,elapsed:1200}),true); // 19 m/s² brake
assert.equal(remoteBrakeState(prev,{speed:42,elapsed:1200,braking:false}),false);
assert.equal(remoteBrakeState(prev,{speed:45,elapsed:1200,braking:true}),true);
assert.equal(remoteBrakeState(prev,prev,true),true);
assert.equal(remoteBrakeState(prev,{speed:10,elapsed:2200}),false);
console.log('PASS two rear tyre origins, fixed capacity, natural expiry/reset, floor/idle suppression, old/new relay flag compatibility, brake vs coasting constants.');
