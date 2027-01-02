import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {resolveShot,BOARD} from './shuffleboard-engine.js';
import {collectPuckFalls} from './shuffleboard-fall.js';
import {shuffleAudioEvents,shuffleFrameSpeed} from './shuffleboard-audio.js';
const shot={id:'p1',team:'red',aim:0,power:1,spin:0};
test('audio records actual collision impulses only during visual simulation; score and trajectory unchanged',()=>{
 const previous=[{id:'p2',team:'blue',x:0,z:30,out:false}];
 const a=resolveShot(previous,shot,true),b=resolveShot(previous,shot);
 assert.deepEqual(a.board,b.board);assert.ok(a.contacts.length>=1);
 assert.equal(b.contacts,undefined);assert.ok(a.contacts.every(c=>c.strength>.12&&c.index>0));
 const solo=resolveShot([],shot,true);assert.equal(solo.contacts.length,0);
 const quiet=resolveShot([{...previous[0],x:2.2}],shot,true);assert.equal(quiet.contacts.length,0);
 const events=shuffleAudioEvents({...a,shot,falls:collectPuckFalls(a.frames,BOARD)},3200,0);
 assert.equal(events[0].kind,'launch');assert.ok(events.some(e=>e.kind==='contact'&&e.at>0));
 assert.ok(events.every((e,i)=>!i||e.at>=events[i-1].at));
});
test('glide follows puck motion and fades at rest; floor knock happens at the animated landing',()=>{
 const a=resolveShot([],shot,true),falls=collectPuckFalls(a.frames,BOARD),events=shuffleAudioEvents({...a,shot,falls},3200,0);
 const floor=events.find(e=>e.kind==='floor');assert.ok(floor);assert.equal(floor.at,Array.from(falls.values())[0].index/(a.frames.length-1)*3200+780);
 assert.ok(shuffleFrameSpeed(a.frames,0,3200)>5);
 assert.equal(shuffleFrameSpeed(a.frames,a.frames.length-1,3200),0);
 for(const n of ['glide','clack']){const f=fs.readFileSync(new URL('./shuffleboard-'+n+'.wav',import.meta.url));assert.equal(f.subarray(0,4).toString(),'RIFF');assert.ok(f.length<100000)}
});
