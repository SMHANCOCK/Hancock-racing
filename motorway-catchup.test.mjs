import test from 'node:test';import assert from 'node:assert/strict';
import {motorwayCatchupStep,CATCHUP_MAX_SPEED,CATCHUP_START,CATCHUP_END} from './motorway-catchup.js';
import {validMotorwayPose} from './motorway-shared.js';
const me={id:'you',s:0,speed:52.6},rival={id:'rival',s:150,speed:69};
const step=(prior={},extra={})=>motorwayCatchupStep(prior,{racers:[me,rival],driverId:'you',baseTarget:52.6,dt:1/60,...extra});
test('only a genuinely distant, moving race rival triggers catch-up',()=>{
 assert.equal(step().engaged,true);assert.ok(step().boost>0&&step().boost<2);
 for(const x of [{enabled:false},{braking:true},{draftStrength:.2},{racers:[me]},{racers:[me,{...rival,out:true}]},{racers:[me,{...rival,s:-70}]},{racers:[me,{...rival,s:CATCHUP_START-1}]},{racers:[me,{...rival,s:25,speed:0},rival]}]){
  const a=step({engaged:false,boost:0},x);assert.equal(a.engaged,false);assert.equal(a.boost,0);
 }
 const a=step({engaged:true,boost:15},{racers:[me,{...rival,s:CATCHUP_END}]});assert.equal(a.boost,0);
 assert.equal(step({engaged:true,boost:15},{braking:true}).boost,0);
 assert.equal(step({engaged:true,boost:15},{draftStrength:.20}).boost,0);
});
test('a pack that has disappeared beyond the draw distance can be reached, without a position jump or speed violation',()=>{
 for(const [startGap,base,leaderSpeed] of [[460,52.6,69],[200,63.6,77],[130,45.6,65]]){
  let player={...me,s:0,speed:base},leader={...rival,s:startGap,speed:leaderSpeed},state={},minGap=startGap,active=false,highest=0;
  for(let i=0;i<60*90;i++){state=step(state,{racers:[player,leader],baseTarget:base});const target=base+state.boost;player.speed+=Math.max(-5/60,Math.min((7+state.acceleration)/60,target-player.speed));player.s+=player.speed/60;leader.s+=leader.speed/60;active||=state.engaged;minGap=Math.min(minGap,leader.s-player.s);highest=Math.max(highest,player.speed);if(leader.s-player.s<=CATCHUP_END)break}
  assert.ok(active);assert.ok(minGap<=CATCHUP_END+1,`gap ${startGap} shrank to ${minGap}`);
  assert.ok(highest<=CATCHUP_MAX_SPEED+.01);assert.ok(validMotorwayPose({distance:player.s,offset:0,speed:highest,steer:0}));
 }
});
