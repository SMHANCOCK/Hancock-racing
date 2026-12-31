import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PODIUM_SUNSET_ART,GOLD_CONFETTI_TONES,groundConfettiLayout} from './cup-podium-sunset.js';
import {podiumPositions} from './cup-podium.js';
test('podium uses compact assets extracted from the existing Sunset panorama and infield',async()=>{
 for(const path of Object.values(PODIUM_SUNSET_ART)){const data=await readFile(new URL(path,import.meta.url));assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<250000)}
 assert.equal(GOLD_CONFETTI_TONES.length,6);
});
test('fallen gold pieces are static and scattered around rather than obscuring vehicles',()=>{
 for(let n=2;n<=4;n++){
  const slots=podiumPositions(Array.from({length:n},(_,i)=>({rank:Math.min(i+1,3),id:String(i)})));
  const p=groundConfettiLayout(slots);assert.ok(p.length>100);assert.deepEqual(p,groundConfettiLayout(slots));
  const ground=p.filter(x=>x.y<.1);assert.ok(ground.length>50);assert.ok(ground.every(x=>slots.every(s=>Math.hypot(x.x-s.x,x.z)>=2.65)));
  for(const s of slots){const rim=p.filter(x=>Math.abs(x.y-(s.height+.284))<.01&&Math.hypot(x.x-s.x,x.z)<=2.32);assert.equal(rim.length,22);assert.ok(rim.every(x=>Math.hypot(x.x-s.x,x.z)>2))}
 }
});
