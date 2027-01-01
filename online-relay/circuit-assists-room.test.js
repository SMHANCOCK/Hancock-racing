import test from 'node:test';
import assert from 'node:assert/strict';
import {Room} from './room-state.js';
const profile={name:'Steve',car:'mx5',color:'#ff1111',circuitContactVersion:1,circuitAssistVersion:1,topgearCircuit:1,heathfieldCircuit:4,rosterVersion:13};
test('all five circuit modes negotiate both assists for compatible online rooms',()=>{
 for(const track of ['sunset','london','cliff','topgear','heathfield']){
  const r=new Room('DRAFT123',()=>10000,{track,laps:2,mode:'online'});r.register('a',profile,true);r.register('b',{...profile,name:'B'});r.register('c',{...profile,name:'C'});r.register('d',{...profile,name:'D'});
  for(const k of ['a','b','c','d'])r.act(k,'ready',{track,laps:2,ready:true});
  assert.equal(r.act('a','start').circuitAssists,true);for(const k of ['b','c','d'])assert.equal(r.snapshot(k).circuitAssists,true);
 }
});
test('mixed and motorway rooms never have a one-sided circuit advantage',()=>{
 const r=new Room('DRAFT123',()=>10000,{track:'sunset',laps:2,mode:'online'});r.register('a',profile,true);r.register('b',{...profile,name:'Old',circuitAssistVersion:0});
 assert.equal(r.snapshot('a').circuitAssists,false);assert.equal(r.snapshot('b').circuitAssists,false);
 const m=new Room('DRAFT456',()=>10000,{track:'motorway',laps:1,mode:'online'});m.register('a',profile,true);m.register('b',{...profile,name:'B'});assert.equal(m.snapshot('a').circuitAssists,false);
});

test('Heathfield old and widened-kerb versions cannot start together',()=>{const r=new Room('DRAFT789',()=>10000,{track:'heathfield',laps:1,mode:'online'});r.register('a',profile,true);r.register('b',{...profile,name:'Old',heathfieldCircuit:3});for(const k of ['a','b'])r.act(k,'ready',{track:'heathfield',laps:1,ready:true});assert.throws(()=>r.act('a','start'),/latest game link/)});
