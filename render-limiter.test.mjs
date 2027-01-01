import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRenderLimiter,framePlan} from './performance-tools.js';
const interval=1000/60;
function simulate(hz,seconds=10){const cap=createRenderLimiter(),draws=[];let simulated=0,prev=0;for(let i=0;i<=hz*seconds;i++){const now=i*1000/hz;simulated+=framePlan((now-prev)/1000,.018,.15).simulated;prev=now;if(cap.allow(now))draws.push(now)}return {draws,simulated}}
test('60 Hz and slower are not throttled, high-refresh presents near 60 without changing physics time',()=>{
 for(const hz of [30,50,60,75,90,100,120,144,165,240]){
  const {draws,simulated}=simulate(hz);assert.ok(Math.abs(simulated-10)<1e-7);
  assert.ok(Math.abs((draws.length-1)/10-Math.min(hz,60))<.5,`${hz} Hz: ${draws.length}`);
  if(hz===120||hz===240)for(let i=5;i<draws.length;i++)assert.ok(Math.abs(draws[i]-draws[i-1]-interval)<.001);
 }
});
test('preserves jittery native 60 Hz callbacks and switches cleanly from high refresh',()=>{
 const gate=createRenderLimiter();let now=0;for(let i=0;i<600;i++){now+=interval+[.3,-.9,.7,-1.9,1.8,0][i%6];assert.ok(gate.allow(now),'No native frame should be skipped')}
 let high=0;for(let i=0;i<240;i++){now+=interval/2;high+=Number(gate.allow(now))}assert.ok(high>=119&&high<=122);
 for(let i=0;i<60;i++){now+=interval;if(i>=3)assert.ok(gate.allow(now));else gate.allow(now)}
 now+=300;assert.ok(gate.allow(now),'first frame after pause');gate.reset();assert.ok(gate.allow(now));
});
test('all game modes gate only visual draw; simulation, input and online clocks keep running',()=>{
 const circuit=readFileSync('index.html','utf8'),football=readFileSync('car-football.js','utf8'),motorway=readFileSync('motorway-mayhem.html','utf8');
 assert.match(circuit,/renderDue=raceVisual\?circuitRenderLimiter.allow\(now\)/);
 assert.match(circuit,/&&renderDue\)\{const renderDt=/);
 assert.match(circuit,/for\(let i=0;i<plan.steps&&running&&!player.finished;i\+\+\)update\(plan.step\)/);
 assert.match(football,/renderDue=matchVisual\?footballRenderLimiter.allow\(now\)/);
 assert.match(football,/sendTrialInput\(now,input\)/);
 assert.match(football,/&&renderDue&&screen!==\x27offlineModes\x27&&!?\(screen===\x27lobby\x27&&room\?\.worldCup\)\)\{lastArenaDraw=now;\s*(?:const effective=footballRenderCamera\([^;]+;\s*const cockpitRendered=)?arena.draw/);
 assert.match(motorway,/renderDue=roadVisual&&roadRenderLimiter.allow\(now\)/);
 assert.match(motorway,/for\(let i=0;i<plan.steps&&state==='run';i\+\+\)update\(plan.step/);
 assert.match(motorway,/if\(renderDue\)\{if\(online\|\|botRace\)updateWake\(\);(?:if\(motorwayCockpit\)motorwayCockpit.draw\(\(\)=>renderer.render\(scene,camera\)\);else )?renderer.render/);
});
