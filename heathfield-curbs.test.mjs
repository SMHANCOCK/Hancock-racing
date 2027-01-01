import test from 'node:test';
import assert from 'node:assert/strict';
import {HEATHFIELD_ALLEY,heathfieldWidth,heathfieldAlleyWeight,heathfieldFirwoodWeight,heathfieldCornerRunoff,heathfieldCenterLimit,heathfieldCurbAllowance,heathfieldCurbSpeedTarget,heathfieldCurbWeight} from './heathfield-route.js';
test('wheels can cross the kerb onto the near half of the existing sidewalk, without reaching roadside bins or houses',()=>{
 for(const t of [.12,.57,.70,.82,.91]){
  const roadHalf=heathfieldWidth(t)/2, old=roadHalf-1.23, max=heathfieldCenterLimit(t);
  assert.ok(max>old+.45);
  assert.ok(max+1.23<=roadHalf+Math.max(.62,heathfieldCornerRunoff(t))+1e-9);
  assert.ok(heathfieldCurbWeight(t,old)===0);
  assert.ok(heathfieldCurbSpeedTarget(59,t,max)>=47&&heathfieldCurbSpeedTarget(59,t,max)<59);
  assert.equal(heathfieldCurbSpeedTarget(-15,t,max),-15);
  assert.equal(heathfieldCurbSpeedTarget(30,t,max),30);
 }
});
test('woodland hard envelope is unchanged before timber fences begin, tapered outside Firwood and woods',()=>{
 for(let i=0;i<=1000;i++){
  const t=i/1000,roadHalf=heathfieldWidth(t)/2;
  if(heathfieldAlleyWeight(t)>=.20){
   assert.equal(heathfieldCurbAllowance(t),0);
   assert.equal(heathfieldCenterLimit(t),Math.max(.24,roadHalf-1.23));
   assert.equal(heathfieldCurbWeight(t,roadHalf),0);
  }
  if(heathfieldFirwoodWeight(t)===1)assert.equal(heathfieldCurbAllowance(t),0);
  assert.ok(heathfieldCenterLimit(t)<=Math.max(.24,roadHalf-1.23+Math.max(.62,heathfieldCornerRunoff(t)))+1e-9);
 }
 const t=(HEATHFIELD_ALLEY.entry+HEATHFIELD_ALLEY.exit)/2;
 assert.equal(heathfieldWidth(t),5.9);assert.equal(heathfieldCenterLimit(t),1.7200000000000002);
});
