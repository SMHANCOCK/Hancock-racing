import test from 'node:test';import assert from 'node:assert/strict';
import {drawLiveStandingsCar} from './live-standings-car.js';
const makeCanvas=()=>{
 const ctx={n:0,clearRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){this.n++},drawImage(){this.copied=true}};
 return {ctx,width:108,height:64,getContext:k=>{assert.equal(k,'2d');return ctx}};
};
test('actual model faces render once into a tiny 2D canvas and subsequent art reuses cache',()=>{
 globalThis.document={createElement:type=>{assert.equal(type,'canvas');return makeCanvas()}};
 const a=makeCanvas(),r={car:'a1',color:'#aeb8c0'};
 assert.equal(drawLiveStandingsCar(a,r),true);assert.ok(a.ctx.n>1000);
 const b=makeCanvas();assert.equal(drawLiveStandingsCar(b,r),true);assert.equal(b.ctx.n,0);assert.equal(b.ctx.copied,true);
 const c=makeCanvas();assert.equal(drawLiveStandingsCar(c,{...r,color:'#cc2929'}),true);assert.ok(c.ctx.n>1000);
});
