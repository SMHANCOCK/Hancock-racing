import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {renderBowlingRollNoise,createBowlingCueTracker,bowlingFrameSpeed} from './bowling-audio.js';
import {bowlingFeedbackAt} from './bowling-replay-ui.js';
import {resolveBowlingRoll,newPins,BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_REVEAL_MS} from './bowling-engine.js';
test('original rolling rumble is deterministic, audible, bounded and silent at loop edges',()=>{
 for(const [synth,seconds,args] of [[renderBowlingRollNoise,1.5,[]]]){
  for(const rate of [44100,48000]){
   const a=synth(new Float32Array(Math.ceil(rate*seconds)),rate,...args),b=synth(new Float32Array(a.length),rate,...args);
   assert.deepEqual(a,b);const peak=a.reduce((m,v)=>Math.max(m,Math.abs(v)),0),rms=Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/a.length);
   assert.ok(peak>.1&&peak<1&&rms>.025);assert.ok(a.every(Number.isFinite));assert.ok(Math.abs(a[0])<.001&&Math.abs(a.at(-1))<.01);
  }
 }
});
test('pin sounds follow actual visible collisions on each lane and replay; rolling speed stops with the ball',()=>{
 const shot={serial:1,before:newPins(),aim:-.15,power:.84,spin:-.195,startX:.2},roll=resolveBowlingRoll(shot.before,shot,true),tracker=createBowlingCueTracker();
 let launch=0,clacks=0,maxSpeed=0;
 for(let i=0;i<roll.frames.length;i++){const frame=roll.frames[i],elapsed=i*1000/30;maxSpeed=Math.max(maxSpeed,bowlingFrameSpeed(roll.frames,i));
  const cues=tracker.sample('p1',{shot,elapsed,frame,time:elapsed});
  for(const c of cues){if(c.kind==='launch')launch++;if(c.kind==='pins'){clacks++;assert.ok(frame.pins.some(p=>p.down||Math.hypot(p.x-shot.before[p.id-1].x,p.z-shot.before[p.id-1].z)>.045))}}
 }
 assert.ok(maxSpeed>15);assert.ok(bowlingFrameSpeed(roll.frames,roll.frames.length-1)<.35);assert.equal(launch,1);assert.ok(clacks>=1&&clacks<=10);
 assert.equal(tracker.sample('p2',{shot,elapsed:0,frame:roll.frames[0],time:5000})[0].kind,'launch');
 assert.equal(tracker.sample('p1',{shot,replay:true,elapsed:0,frame:roll.frames[0],time:6000})[0].kind,'launch');
 assert.deepEqual(tracker.sample('late',{shot,elapsed:4000,frame:roll.frames.at(-1),time:7000}),[]);
});
test('replay gets only peripheral label and shot feedback waits until after replay; reflections are one bounded instance batch',()=>{
 assert.equal(bowlingFeedbackAt({replay:true},BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_REVEAL_MS),BOWLING_ROLL_MS+BOWLING_REPLAY_MS);
 assert.equal(bowlingFeedbackAt({replay:false},BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_REVEAL_MS),BOWLING_REVEAL_MS);
 const css=fs.readFileSync(new URL('./car-bowling.css',import.meta.url),'utf8'),src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');
 assert.match(css,/#endBanner,#replayLabel\{[^}]*top:8px;left:12px/);assert.doesNotMatch(css,/#endBanner\{[^}]*background:/);
 assert.match(src,/showFeedback=!!feedback&&now\(\)<feedbackUntil&&!replaying/);
 assert.match(src,/ballReflections=new THREE\.InstancedMesh\([^\n]*\),4\)/);
 assert.match(src,/bowlingSound.update\(you/);assert.match(src,/bowlingSound.update\(id/);
});

test('recorded pin knocks replace synthetic impacts; source and compact sample bank verified',()=>{
 const audio=fs.readFileSync(new URL('./bowling-pin-knocks.wav',import.meta.url));
 assert.equal(audio.subarray(0,4).toString(),'RIFF');assert.ok(audio.length>40000&&audio.length<100000);
 const src=fs.readFileSync(new URL('./bowling-audio.js',import.meta.url),'utf8');
 assert.doesNotMatch(src,/renderBowlingClack|createOscillator/);assert.match(src,/bowling-pin-knocks.wav/);
 assert.match(fs.readFileSync(new URL('./bowling-sound-credits.md',import.meta.url),'utf8'),/151203.*CC0/);
});
test('real CC0 recording is selected once at visual contact for major hits; lighter hits remain distinct',()=>{
 const shot={serial:1,before:newPins(),knocked:10},frame={pins:shot.before.map(p=>({...p,down:false})),ball:{out:false}},tracker=createBowlingCueTracker();
 assert.equal(tracker.sample('p',{shot,frame,elapsed:0,time:0})[0].kind,'launch');
 frame.pins[0].x+=.06;
 const major=tracker.sample('p',{shot,frame,elapsed:2100,time:2100});
 assert.equal(major[0].major,true);assert.equal(major[0].strength,1);
 frame.pins[0].down=true;
 const subsequent=tracker.sample('p',{shot,frame,elapsed:2300,time:2300});
 assert.deepEqual(subsequent,[],'the real strike recording already includes the pin cascade');
 frame.pins[1].down=true;const delayed=tracker.sample('p',{shot,frame,elapsed:3400,time:3400});assert.equal(delayed[0].major,false);assert.ok(delayed[0].strength<.6);
 const small=tracker.sample('small',{shot:{...shot,knocked:2},frame,elapsed:2100,time:2100});
 assert.equal(small[0].major,false);assert.ok(small[0].strength<1);
 const audio=fs.readFileSync(new URL('./bowling-strike.mp3',import.meta.url));
 assert.ok(audio.length>10000&&audio.length<100000);
 assert.match(fs.readFileSync(new URL('./bowling-sound-credits.md',import.meta.url),'utf8'),/766871.*CC0/);
});

test('pinsetter uses a real collected-pin sound only for the visible reset cycle on local and remote lanes',()=>{
 const src=fs.readFileSync(new URL('./bowling-audio.js',import.meta.url),'utf8');
 const client=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');
 for(const n of ['pinsetter','pin-sweep']){const a=fs.readFileSync(new URL('./bowling-'+n+'.mp3',import.meta.url));assert.ok(a.length>10000&&a.length<50000)}
 assert.match(src,/setterKeys.get\(id\)===reset.serial/);
 assert.match(src,/reset.knocked>0\?\(pinSweep\|\|pinsetter\):pinsetter/);
 assert.match(src,/src.start\(0,offset\)/);
 assert.match(client,/reset:v.reset\?\{progress:v.reset.progress,serial:v.shot.serial,knocked:v.shot.knocked\}/);
 assert.match(client,/reset:reset\?\{progress:reset.progress,serial:shot.serial,knocked:shot.knocked\}/);
});

test('three independent AI lanes never skip a visible contact at low render cadence; a late current contact is heard but stale impacts stay silent',async()=>{
 const {bowlingContactElapsed,bowlingSideAudioMix}=await import('./bowling-audio.js');
 const tracker=createBowlingCueTracker();
 let expected=0,heard=0;
 for(let turn=0;turn<12;turn++)for(let lane=0;lane<3;lane++){
  const shot={serial:turn+1,before:newPins(),aim:(lane-1)*.23,power:.40+.05*turn,spin:0,startX:0};
  const roll=resolveBowlingRoll(shot.before,shot,true);shot.knocked=roll.knocked;
  const contactAt=bowlingContactElapsed(roll.frames,shot);
  if(!Number.isFinite(contactAt))continue;expected++;
  const index=Math.min(roll.frames.length-1,Math.ceil(contactAt*Math.max(.030,(roll.frames.length-1)/(BOWLING_ROLL_MS*.82))));
  const cues=tracker.sample('ai'+lane,{shot,frame:roll.frames[Math.min(index+1,roll.frames.length-1)],elapsed:contactAt+50,time:turn*10000+contactAt+50,contactAt});
  assert.ok(cues.some(c=>c.kind==='pins'));heard++;
  const mix=bowlingSideAudioMix((lane===0?-1:lane)*9.8);assert.ok(mix.volume>=.40&&Math.abs(mix.panning)<=.56);
 }
 assert.ok(expected>=30);assert.equal(heard,expected);
 const shot={serial:99,before:newPins(),knocked:7},frame={pins:shot.before.map((p,i)=>({...p,down:i===0})),ball:{out:false}};
 assert.ok(tracker.sample('slow',{shot,frame,elapsed:3300,time:40000,contactAt:3200}).some(c=>c.kind==='pins'));
 assert.deepEqual(tracker.sample('stale',{shot,frame,elapsed:4000,time:40000,contactAt:1900}),[]);
});

test('single-pin cue has a stronger authentic clack while full strikes retain original level',()=>{
 const tracker=createBowlingCueTracker(),before=newPins(),frame={pins:before.map((p,i)=>({...p,down:i===0})),ball:{out:false}};
 const one=tracker.sample('one',{shot:{serial:1,before,knocked:1},frame,elapsed:1800,time:1800})[0];
 const strike=tracker.sample('strike',{shot:{serial:1,before,knocked:10},frame,elapsed:1800,time:1800})[0];
 assert.equal(one.kind,'pins');assert.equal(one.major,false);assert.ok(one.strength>=.75);
 assert.equal(strike.strength,1);assert.equal(strike.major,true);
});
test('gutter drop plays exactly once on visible entry, with replay and remote-lane support, never on a clean strike',async()=>{
 const {bowlingGutterElapsed}=await import('./bowling-audio.js'),tracker=createBowlingCueTracker();
 const shot={serial:1,before:newPins(),aim:1,spin:1,power:.9,knocked:0,startX:0};
 const roll=resolveBowlingRoll(shot.before,shot,true),at=bowlingGutterElapsed(roll.frames);
 assert.ok(Number.isFinite(at)&&at>0);
 for(const [id,replay] of [['you',false],['ai1',false],['you',true]]){
  let gutter=0;
  for(let i=0;i<roll.frames.length;i++){const elapsed=i/Math.max(.030,(roll.frames.length-1)/(BOWLING_ROLL_MS*.82)),frame=roll.frames[i];for(const c of tracker.sample(id,{shot,replay,elapsed,frame,time:elapsed,gutterAt:at}))if(c.kind==='gutter'){gutter++;assert.ok(frame.ball.gutter&&frame.ball.y<.84&&!frame.ball.out)}}
  assert.equal(gutter,1);
 }
 const clean=resolveBowlingRoll(newPins(),{aim:0,power:1,spin:0},true);assert.equal(bowlingGutterElapsed(clean.frames),Infinity);
 const audio=fs.readFileSync(new URL('./bowling-audio.js',import.meta.url),'utf8');assert.match(audio,/src.buffer=inGutter\?gutterRoll:load\(\).roll/);assert.match(audio,/v.gutter!==inGutter/);
 for(const n of ['thud','roll']){const f=fs.readFileSync(new URL('./bowling-gutter-'+n+'.wav',import.meta.url));assert.equal(f.subarray(0,4).toString(),'RIFF');assert.ok(f.length<100000&&f.length>10000)}
});
