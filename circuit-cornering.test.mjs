import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCornerProfile,approachingCurvature,circuitSteeringPower,circuitGripWashout,circuitDriftDeceleration,circuitDriftSlipMultiplier,tightCornerThrottleTarget,circuitSurface,grassRunoffTarget} from './circuit-cornering.js';
const old=(s,drift=false)=>(drift?.79:1.03)*(.25+Math.min(1,Math.abs(s)/38));
test('low and medium speed yaw permits tighter arcs without changing steering direction',()=>{
 for(const speed of [10,15,20,25,30]){
  assert.ok(circuitSteeringPower(speed)>old(speed)*1.35,speed+' forward');
  assert.ok(circuitSteeringPower(speed,true)>old(speed,true)*1.5,speed+' drift');
  assert.ok(speed/circuitSteeringPower(speed)<speed/old(speed)*.75);
 }
 assert.ok(circuitSteeringPower(0)>old(0));
 assert.ok(circuitGripWashout(.8,20)<.42);
 assert.ok(circuitDriftSlipMultiplier(20)<.7);
});
test('high-speed, reverse and off-road steering preserve the established handling exactly',()=>{
 for(const speed of [50,59,69,-15,-5]){
  for(const drift of [false,true])assert.equal(circuitSteeringPower(speed,drift),old(speed,drift));
  assert.equal(circuitDriftSlipMultiplier(speed),1);
  assert.equal(circuitGripWashout(.8,speed),(.8-.18)/1.1);
 }
 for(const speed of [0,10,25,35])assert.equal(circuitSteeringPower(speed,false,true),old(speed));
});
test('throttle shaping is gradual, never brakes or limits boost and never changes light steering or straight-line acceleration',()=>{
 assert.ok(tightCornerThrottleTarget(59,25,1,.10,1)<29&&tightCornerThrottleTarget(59,25,1,.10,1)>=25);
 assert.equal(tightCornerThrottleTarget(59,36,1,.10,1),36);
 for(const v of [[59,25,0,.10,1],[59,25,1,.01,1],[59,25,-1,.10,1],[59,50,1,.10,1],[69,25,1,.10,1,true]])assert.equal(tightCornerThrottleTarget(...v),v[0]);
 for(let speed=0;speed<=59;speed++)for(let steer=-1;steer<=1;steer+=.1){const x=tightCornerThrottleTarget(59,speed,steer,.07,1);assert.ok(x>=speed&&x<=59)}
});
test('Dunsfold allows modest grass clips before deep grass remains slow and checkpoints stay bounded',()=>{
 for(const offset of [0,12,15])assert.deepEqual(circuitSurface(offset,24,true),{offroad:false,runoff:0,recovery:false,checkpointAllowed:true});
 const a=circuitSurface(16,24,true),b=circuitSurface(19,24,true);
 assert.ok(!a.offroad&&a.runoff>0&&b.runoff>a.runoff&&!b.recovery&&b.checkpointAllowed);
 assert.ok(grassRunoffTarget(59,a.runoff)>grassRunoffTarget(59,b.runoff));
 assert.ok(grassRunoffTarget(59,b.runoff)>30);
 assert.equal(grassRunoffTarget(-15,b.runoff),-15);
 assert.ok(circuitSurface(23,24,true).recovery&&!circuitSurface(23,24,true).checkpointAllowed);
 assert.ok(circuitSurface(16,24,false).offroad&&circuitSurface(16,24,false).runoff===0);
});

test('cached corner anticipation uses signed path order and not the other crossing branch',()=>{
 const pts=[...Array.from({length:30},(_,i)=>({x:i,z:0})),...Array.from({length:20},(_,i)=>({x:30,z:i+1})),...Array.from({length:30},(_,i)=>({x:29-i,z:20})),...Array.from({length:19},(_,i)=>({x:0,z:19-i}))];
 const p=buildCornerProfile(pts,15);
 assert.ok(approachingCurvature(p,20/pts.length,1)>.01);
 assert.equal(approachingCurvature(p,20/pts.length,-1),0);
 assert.equal(approachingCurvature(p,20/pts.length,0),0);
 assert.equal(approachingCurvature(p,5/pts.length,1),0);
});

test('a normal low-speed lift-off drift preserves momentum without changing boost limits or overheat punishment',()=>{
 assert.equal(circuitDriftDeceleration(32),30);
 assert.equal(circuitDriftDeceleration(50),48);
 assert.equal(circuitDriftDeceleration(20,true),90);
 assert.ok(circuitDriftDeceleration(18)<35);
});
