import assert from 'node:assert/strict';
import {planCircuitBot} from './circuit-ai.js';
const line={length:()=>1200,bend:()=>0,width:28};
const mk=(tag,t=0,offset=0,speed=0)=>({id:tag,t,offset,speed,lap:1,skill:1.04,angle:0});
const dt=1/60;
function iterate(bot,rivals,geo,secs){
 let maxSpeed=0,maxShift=0,maxOffset=0,minSpeed=999;
 for(let i=0;i<secs/dt;i++){
  let prev=bot.offset;Object.assign(bot,planCircuitBot(bot,rivals,geo,dt,i*dt));
  maxSpeed=Math.max(maxSpeed,bot.speed);minSpeed=Math.min(minSpeed,bot.speed);maxShift=Math.max(maxShift,Math.abs(bot.offset-prev));maxOffset=Math.max(maxOffset,Math.abs(bot.offset));
  for(const r of rivals)r.t=(r.t+r.speed*dt/geo.length(r.t))%1;
 }return {bot,maxSpeed,maxShift,minSpeed,maxOffset}
}
const a=iterate(mk('a'),[],line,10);
assert(a.maxSpeed>=58&&a.maxSpeed<61);assert(a.maxShift<.1);
const b=iterate(mk('b',0,0,52),[mk('lead',.014,0,35)],line,4);
assert(b.maxOffset>2.4,'pass finds adjacent lane');
assert(b.bot.t>.014+35*4/1200,'pass gains ahead of slower rival');
assert(b.maxShift<.1);
const c=iterate(mk('c',0,0,58),[],{...line,bend:()=>.65},3);
assert(c.bot.speed<47,'sharp bend slows AI');
assert(Math.abs(c.bot.offset)<line.width/2-2);
const d=iterate(mk('d',.99,0,55),[],line,1);
assert(d.bot.lap===2&&d.bot.t<.1);
const e=mk('e',0,0,58),r=mk('other',.004,3.2,58);
const p=planCircuitBot(e,[r],line,dt,0);
assert(Math.abs(p.offset)<.1,'no snap while alongside');
const same=iterate(mk('a'),[],line,10);
assert.deepEqual(a,same,'deterministic');
console.log('Circuit AI tests passed: max',a.maxSpeed,'pass offset',b.maxOffset,'bend speed',c.bot.speed,'lap',d.bot.lap);
