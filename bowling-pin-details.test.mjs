import test from 'node:test';import assert from 'node:assert/strict';
import {newPins,resolveBowlingRoll,createBowlingMatch,takeBowlingRoll,bowlingRollSeed,bowlingRestitution} from './bowling-engine.js';
import {bowlingBallColour} from './bowling-ball-colour.js';
import fs from 'node:fs';
test('dead centre full-power shots vary physically between seven, eight and an occasional nine; controlled off-centre strike pocket remains available',()=>{
 const base={aim:0,spin:0,power:1,startX:0},tally={7:0,8:0,9:0};
 for(let rollSeed=0;rollSeed<400;rollSeed++){
  const r=resolveBowlingRoll(newPins(),{...base,rollSeed});
  assert.ok([7,8,9].includes(r.knocked));tally[r.knocked]++;
 }
 assert.ok(tally[7]>100&&tally[8]>100&&tally[9]>20&&tally[9]<80);
 const pocket={aim:-.15,power:.84,spin:-.195,startX:.2};
 for(let rollSeed=0;rollSeed<30;rollSeed++)assert.equal(resolveBowlingRoll(newPins(),{...pocket,rollSeed}).knocked,10);
 assert.equal(bowlingRestitution(newPins(),{...base,power:.85,rollSeed:9}),1.4);
 assert.equal(bowlingRestitution(newPins().slice(0,3),{...base,rollSeed:9}),1.4);
});
test('authoritative shot seed is recorded, stable across replay and different across lanes/throws',()=>{
 const m=createBowlingMatch([{id:'p1',slot:0},{id:'p2',slot:1}],0),impact={shot:1,aim:0,power:1,spin:0,startX:0};
 takeBowlingRoll(m,'p1',impact,1000);takeBowlingRoll(m,'p2',impact,1000);
 const a=m.lanes.p1.lastRoll,b=m.lanes.p2.lastRoll;
 assert.equal(a.rollSeed,bowlingRollSeed('p1',1,1000));assert.notEqual(a.rollSeed,b.rollSeed);
 assert.notEqual(a.rollSeed,bowlingRollSeed('p1',2,1000));
 for(const shot of [a,b]){
  const one=resolveBowlingRoll(shot.before,shot,true),two=resolveBowlingRoll(shot.before,shot,true);
  assert.deepEqual(one,two);assert.equal(one.knocked,shot.knocked);assert.deepEqual(one.fallen,shot.fallen);
 }
});
test('only an occasional final one or two survivors rock in precisely the same replay; no score changes or final leaning pins',()=>{
 let shots=0,wobbles=0,nearEnd=0,peak=0;
 for(let rollSeed=0;rollSeed<120;rollSeed++){
  const impact={aim:0,spin:0,startX:0,power:1,rollSeed},r=resolveBowlingRoll(newPins(),impact,true),plain=resolveBowlingRoll(newPins(),impact);
  assert.equal(r.knocked,plain.knocked);assert.deepEqual(r.after,plain.after);assert.deepEqual(r.frames.at(-1),r.after);
  const rocking=new Set();
  for(const f of r.frames)for(const p of f.pins){const tilt=Math.hypot(p.rockX||0,p.rockZ||0);if(tilt>1e-6){rocking.add(p.id);assert.equal(p.down,false);assert.ok(!r.fallen.includes(p.id));peak=Math.max(peak,tilt)}}
  assert.ok(rocking.size<=2);
  if(rocking.size){wobbles++;if(r.knocked>=8)nearEnd++}
  shots++;
 }
 assert.ok(wobbles>20&&wobbles<shots&&nearEnd>wobbles*.7&&peak>.09&&peak<=.22);
});
test('bowling balls match selected car paint across local, AI, online and paint-changing liveries',()=>{
 for(const color of ['#c42128','#c9ad16','#226bc4','#ffffff','#181818'])assert.equal(bowlingBallColour({car:'fiesta',color}),color);
 assert.equal(bowlingBallColour({car:'mini',color:'#123456',skin:'mr-bean-mini'}),'#e7f000');
 assert.equal(bowlingBallColour({car:'mini',color:'#ffffff',skin:'mini-rally-26'}),'#c7212b');
 assert.equal(bowlingBallColour({car:'fiesta',color:'#ff0000',paintFinish:'gold'}),'#d6a72e');
 assert.equal(bowlingBallColour({car:'fiesta',color:'#ff0000',skin:'world-cup-online-champion'}),'#d6ad47');
 assert.equal(bowlingBallColour({car:'fiesta',color:'#ff0000',skin:'football-argentina-kit'}),'#69b9e9');
 const src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');
 assert.match(src,/bowlingBallColour\(player\(you\)\)/);assert.match(src,/bowlingResin\(bowlingBallColour\(p\)\)/);
 assert.match(src,/rockX:lerp\(p\.rockX/);assert.match(src,/mesh.rotation.set\(Math.cos\(dir\)\*fall\+lerp\(p\.rockX/);
});
