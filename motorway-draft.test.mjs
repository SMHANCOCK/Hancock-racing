import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {motorwayDraftLinks,motorwayDraftEase,motorwayDraftStep,motorwayDraftSpeed,motorwayDraftAcceleration,motorwayWakeSegments,validMotorwayPose} from './motorway-shared.js';
import {Room} from './online-relay/room-state.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const old=readFileSync('motorway-mayhem.html','utf8');
assert.ok(old.includes('draftHold=0;catchup={engaged:false,boost:0,acceleration:0};wakeLinks=[]'));assert.ok(old.includes('motorwayDraftAcceleration(draftStrength,enhancedDraft())'));
assert.ok(old.includes('motorwayDraftVersion===2'));
assert.equal(motorwayDraftSpeed(1,false,false),3.1);
assert.equal(motorwayDraftSpeed(1,false,true),14.5);
assert.equal(motorwayDraftSpeed(1,true,true),0);
assert.deepEqual(motorwayDraftStep(.8,1.9,1,.016,true,true),{strength:0,hold:0});
assert.equal(motorwayDraftStep(.6,1,.3,.016,false,false).strength,motorwayDraftEase(.6,.3,.016));
function overtaking({enhanced=true,startGap=24,gas=true,cruise=45.6,dt=1/60,maxTime=12}={}){
 const leadSpeed=cruise+7;
 let follower={id:'f',s:0,x:0,speed:gas?leadSpeed:cruise},leader={id:'l',s:startGap,x:0,speed:leadSpeed},strength=0,hold=0,move=false,moveAt=null,passAt=null,topSpeed=0,peakStrength=0,minGap=Infinity;
 for(let t=0;t<maxTime;t+=dt){
  const gap=leader.s-follower.s;
  if(!move&&gap<=13&&strength>.5){move=true;moveAt=t;}
  const link=motorwayDraftLinks([follower,leader],enhanced).find(l=>l.follower.id==='f');
  const next=motorwayDraftStep(strength,hold,link?.strength??0,dt,false,enhanced);strength=next.strength;hold=next.hold;
  let target=cruise+(gas?7:0)+motorwayDraftSpeed(strength,false,enhanced);
  follower.speed+=clamp(target-follower.speed,-12*dt,motorwayDraftAcceleration(strength,enhanced)*dt);
  if(move)follower.x=Math.min(3.55,follower.x+5.7*dt);
  follower.s+=follower.speed*dt;leader.s+=leader.speed*dt;
  peakStrength=Math.max(peakStrength,strength);topSpeed=Math.max(topSpeed,follower.speed);minGap=Math.min(minGap,gap);
  if(follower.s-leader.s>=5&&follower.x>2.5){passAt=t;break}
 }
 return {moveAt,passAt,topSpeed,peakStrength,minGap};
}
for(const dt of [1/60,1/30,1/120]){
 for(const cruise of [45.6,56.6]){
  const result=overtaking({dt,cruise,gas:true});
  assert.ok(result.passAt!==null&&result.passAt-result.moveAt<2.6,'throttle overtake in under 2.6s after pulling out');
  assert.ok(result.topSpeed<85&&result.topSpeed>cruise+17,'bounded but meaningful maximum');
  assert.ok(validMotorwayPose({distance:500,offset:3.55,speed:result.topSpeed,steer:0}));
  console.log('Full throttle overtake', {dt,cruise,...result});
 }
}
const coasting=overtaking({startGap:20,gas:false,maxTime:18});console.log('No-throttle against full-throttle leader:',coasting);assert.ok(coasting.passAt!==null&&coasting.passAt-coasting.moveAt<4.1);
const oldResult=overtaking({enhanced:false});console.log('Legacy draft at identical throttle:',oldResult);
assert.ok(oldResult.passAt===null||oldResult.passAt>overtaking().passAt+3);
const l={id:'l',s:40,x:0,speed:50},f={id:'f',s:10,x:0,speed:50};
assert.ok(motorwayDraftLinks([l,f],true)[0].strength>motorwayDraftLinks([l,f],false)[0].strength);
assert.equal(motorwayDraftLinks([l,{...f,x:3.55}],true).length,0);
assert.equal(motorwayDraftLinks([l,{...f,out:true}],true).length,0);
assert.ok(motorwayWakeSegments(motorwayDraftLinks([l,f],true),.5).length>0);
let strength=0,hold=0;
for(let i=0;i<60;i++){const next=motorwayDraftStep(strength,hold,1,1/60,false,true);({strength,hold}=next)}
assert.ok(strength>.98&&hold>=2);
for(let i=0;i<300;i++){({strength,hold}=motorwayDraftStep(strength,hold,0,1/60,false,true))}
assert.ok(strength<.12&&hold===0,'earned boost decays after overtaking');
function room(secondVersion) {
 const r=new Room('ABCD2345',()=>1000,{track:'motorway',laps:1,mode:'online',maxPlayers:4});
 const data={name:'Host',car:'fiesta',color:'#c9ad16',motorwayProtocol:2,motorwayBonusVersion:1,rosterVersion:8,motorwayDraftVersion:2};
 r.register('h',data,true);return r.register('g',{...data,name:'Guest',motorwayDraftVersion:secondVersion});
}
assert.equal(room(2).motorwayDraftVersion,2);
assert.equal(room(1).motorwayDraftVersion,1);
assert.equal(room(undefined).motorwayDraftVersion,1);
assert.equal(room(1).motorwayBonus,true,'leader points unchanged for mixed clients');
console.log('PASS stronger slipstream, carry, brake cancellation, wake range, simulation across frame rates, protocol compatibility.');
