import test from 'node:test';
import assert from 'node:assert/strict';
import {createTwittenProbe,createTwittenParticleState,TWITTEN_PARTICLE_CAP} from './heathfield-mud.js';
import {HEATHFIELD_ALLEY,heathfieldAlleyWeight,heathfieldWidth,HEATHFIELD_POINTS} from './heathfield-route.js';
const n=HEATHFIELD_POINTS.length,frame=t=>{const i=t*n,j=Math.floor(i),u=i-j,a=HEATHFIELD_POINTS[j%n],b=HEATHFIELD_POINTS[(j+1)%n];return {p:{x:a[0]+(b[0]-a[0])*u,z:a[1]+(b[1]-a[1])*u}}};
test('twitten probe selects only the path corridor with soft entry/exit',()=>{
 const probe=createTwittenProbe(frame,heathfieldWidth,heathfieldAlleyWeight,HEATHFIELD_ALLEY);
 const p=frame((HEATHFIELD_ALLEY.entry+HEATHFIELD_ALLEY.exit)/2).p,far=frame(.05).p;
 assert.ok(probe(p.x,p.z)>.9);assert.equal(probe(p.x+100,p.z+100),0);
 assert.equal(probe(far.x,far.z),0);
});
test('local, AI and network rendered cars kick deterministic bounded leaf and mud particles only while moving in section',()=>{
 const state=createTwittenParticleState((x,z)=>x>0&&x<40?1:0);
 const cars=Array.from({length:4},(_,i)=>({id:i,group:{visible:true,position:{x:5,y:2,z:i*2},rotation:{y:0}},vfxAxle:{half:.8,rear:1}}));
 for(let i=0;i<100;i++){
  for(const c of cars)c.group.position.x+=.22;
  state.step(1/60,cars);
 }
 assert.ok(state.pool.some(q=>q.life>0&&q.leaf));assert.ok(state.pool.some(q=>q.life>0&&!q.leaf));
 assert.ok(state.pool.filter(q=>q.life>0).length<=TWITTEN_PARTICLE_CAP);
 assert.ok(state.pool.every(q=>q.life===0||[q.x,q.y,q.z,q.vx,q.vz].every(Number.isFinite)));
 for(let i=0;i<80;i++)state.step(1/60,cars);
 assert.equal(state.pool.filter(q=>q.life>0).length,0);
 for(const c of cars)c.group.position.x=100;
 for(let i=0;i<60;i++){for(const c of cars)c.group.position.x+=.25;state.step(1/60,cars)}
 assert.equal(state.pool.filter(q=>q.life>0).length,0);
 state.reset();assert.equal(state.drivers.size,0);
});
