import test from 'node:test';
import assert from 'node:assert/strict';
import {createCircuitLaunch,launchLights,LAUNCH_STEP_MS,LAUNCH_STALL_SECONDS,LAUNCH_BOOST_SECONDS} from './circuit-launch.js';
import {readFileSync} from 'node:fs';
test('five red columns appear precisely at 600ms intervals, then green, no lights during cup intro',()=>{
 assert.equal(LAUNCH_STEP_MS,600);
 assert.deepEqual([7.5,3,2.4,1.8,1.2,.6,0].map(launchLights),[-1,1,2,3,4,5,0]);
 assert.equal(launchLights(.6001),4);assert.equal(launchLights(.0001),5);
});
test('final-light edge held through green produces one perfect launch with stable signed evidence',()=>{
 const t=createCircuitLaunch();
 assert.deepEqual(t.evidence(),{pressed:false,pressOffsetMs:null});
 t.observe(1,false);
 t.observe(.6,true);
 assert.deepEqual(t.evidence(),{pressed:true,pressOffsetMs:-600});
 t.observe(.1,true);
 assert.deepEqual(t.evidence(),{pressed:true,pressOffsetMs:-600});
 const r=t.finish(true);assert.deepEqual(r,{kind:'perfect',attempt:{pressOffsetMs:-600,heldAtGreen:true}});assert.equal(t.finish(true),r);
 assert.equal(LAUNCH_BOOST_SECONDS,.68);
});
test('any early pedal attempt gives stall, even if held through green or released then pressed',()=>{
 for(const hold of [true,false]){
  const t=createCircuitLaunch();t.observe(.6001,true);assert.equal(t.evidence().pressOffsetMs,-601);
  t.observe(.55,hold);
  if(!hold){assert.equal(t.evidence().pressed,false);t.observe(.2,true)}
  assert.deepEqual(t.finish(true),{kind:'early',attempt:null});
 }
 const tap=createCircuitLaunch();tap.observe(1,false,true);assert.deepEqual(tap.finish(false),{kind:'early',attempt:null});
 assert.equal(LAUNCH_STALL_SECONDS,.5);
});
test('idle green, late press, and released final-light press are ordinary starts',()=>{
 const idle=createCircuitLaunch();idle.observe(.5,false);assert.equal(idle.finish(true).kind,'normal');
 const release=createCircuitLaunch();release.observe(.5,true);release.observe(.1,false);assert.equal(release.finish(false).kind,'normal');
 const rearm=createCircuitLaunch();rearm.observe(.5,true);rearm.observe(.4,false);rearm.observe(.2,true);assert.equal(rearm.finish(true).kind,'normal');
});
test('circuit entry uses same controller, touch and keyboard held state, authoritative countdown, offline GP reward only, colour-only release',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),garage=readFileSync(new URL('./garage-client.js',import.meta.url),'utf8');
 const lights=html.slice(html.indexOf('<div id="startLights"'),html.indexOf('<div id="hud">'));
 assert.equal((lights.match(/class="launch-col/g)||[]).length,5);
 assert.equal((lights.match(/class="launch-bulb"/g)||[]).length,10);
 assert.equal(lights.replace(/<[^>]*>/g,'').trim(),'');assert.ok(!/BOSH|HOLD NOW|TOO EARLY|TOO SLOW|GO!/.test(lights));
 assert.match(html,/keys\.ArrowUp\|\|keys\.KeyW\|\|touch\.gas\|\|gameControls\?\.drive\?\.gas/);
 assert.match(html,/mode==='race'\)void submitOfflineCircuitLaunch/);
 assert.match(html,/mode==='lan'\)countdown=lan\.countdown/);
 assert.match(html,/starting\)return \{launchEvidence:launchTracker\.evidence\(\)\}/);
 assert.match(html,/launchAttempt&&raceTime<3/);assert.match(garage,/syncCircuitLaunchProgress\(r\)/);
});

test('only the final green column flashes blue or red; normal and countdown reset all colours',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),css=readFileSync(new URL('./circuit-launch.css',import.meta.url),'utf8');
 const script=html.slice(html.indexOf('function showStartLights(n)'),html.indexOf('function heldLaunchPedal'));
 const lamps=Array.from({length:5},()=>({classes:new Set(),classList:{toggle(k,v){if(v)this.owner.classes.add(k);else this.owner.classes.delete(k)}}}));
 lamps.forEach(l=>l.classList.owner=l);
 const el={style:{display:'none'},dataset:{},querySelectorAll:()=>lamps};
 let launchOutcome={kind:'perfect'};
 const show=new Function('$','launchOutcome',script+';return showStartLights')(()=>el,launchOutcome);
 show(5);assert.equal(el.dataset.result,'countdown');assert.ok(lamps.every(l=>l.classes.has('on')));
 show(0);assert.equal(el.dataset.result,'perfect');assert.ok(lamps.slice(0,4).every(l=>l.classes.has('green')));assert.deepEqual([...lamps[4].classes],['launch-blue']);
 show(2);assert.ok(!lamps.some(l=>l.classes.has('launch-blue')||l.classes.has('launch-red')||l.classes.has('green')));
 launchOutcome.kind='early';show(0);assert.equal(el.dataset.result,'early');assert.deepEqual([...lamps[4].classes],['launch-red']);
 show(3);launchOutcome.kind='normal';show(0);assert.equal(el.dataset.result,'normal');assert.ok(lamps.every(l=>l.classes.has('green')));
 assert.match(css,/launchResultFlash .24s ease-in-out 3/);assert.match(css,/prefers-reduced-motion:reduce/);assert.doesNotMatch(css,/launch-bosh/);
});

test('outside gantry glows in all states and flashes in sync with final bulb',()=>{
 const css=readFileSync(new URL('./circuit-launch.css',import.meta.url),'utf8');
 for(const kind of ['countdown','normal','perfect','early'])assert.ok(css.includes('[data-result="'+kind+'"] .launch-gantry'));
 assert.match(css,/launchBoxFlash .24s ease-in-out 3/);assert.match(css,/launchResultFlash .24s ease-in-out 3/);
 assert.match(css,/prefers-reduced-motion:reduce.*launch-gantry\{animation:none\}/);
});
