import test from 'node:test';import assert from 'node:assert/strict';import {bombEffectPlan} from './bomb-tag-effects.js';
test('one fireball expands and fades, each eliminated car keeps flames and smoke, and disconnected cars do not burn',()=>{
 const cars=[{id:'a',slot:0,alive:false,outKind:'out',outAt:1000,x:4,z:6},{id:'b',slot:1,alive:false,outKind:'left',outAt:1000,x:-2,z:-5},{id:'c',slot:2,alive:true}],e={kind:'out',at:1000,x:4,z:6};
 const burst=bombEffectPlan(cars,e,1300);assert.equal(burst.wrecks.length,1);assert.ok(burst.fire.length>=22);assert.ok(burst.smoke.length>=19);
 assert.ok(burst.fire.every(p=>Math.abs(p.x-4)<6&&Math.abs(p.z-6)<6));
 const late=bombEffectPlan(cars,{kind:'new'},40000);assert.equal(late.wrecks.length,1);assert.equal(late.fire.length,4);assert.equal(late.smoke.length,5);
 assert.deepEqual(late,bombEffectPlan(cars,{kind:'new'},40000));assert.deepEqual(bombEffectPlan([],null,1).wrecks,[]);
});
