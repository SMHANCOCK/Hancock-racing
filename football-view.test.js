import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {DEFAULT_CAMERA,nextCamera,cameraLabel,FootballCameraHeading,FrameQuality} from './football-view.js';
const diff=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
test('only two camera views, Ball Cam on new solo or multiplayer match',()=>{
 assert.equal(DEFAULT_CAMERA,'ball');assert.equal(nextCamera('ball'),'chase');assert.equal(nextCamera('chase'),'ball');assert.equal(cameraLabel('chase'),'FREE VIEW');
 const client=readFileSync('car-football.js','utf8'),html=readFileSync('car-football.html','utf8');assert.equal((client.match(/cameraMode=DEFAULT_CAMERA/g)||[]).length,3);assert.match(html,/Ball Cam active\. Switch to Free View/);
});
test('camera keeps close-contact heading and gently follows ball crossing behind car',()=>{
 const camera=new FootballCameraHeading(),car={x:0,z:0,yaw:0};let prev=camera.update('ball',car,{x:0,z:10},1/60,true);assert.ok(diff(prev,0)<.001);
 for(let i=0;i<30;i++){const yaw=camera.update('ball',car,{x:0,z:-.5},1/60);assert.ok(diff(prev,yaw)<1e-6);prev=yaw}
 for(let i=0;i<90;i++){const yaw=camera.update('ball',car,{x:0,z:-8},1/60);assert.ok(diff(prev,yaw)<=5.4/60+1e-6);prev=yaw}
 assert.ok(diff(prev,Math.PI)<.05);
 for(let i=0;i<90;i++)prev=camera.update('chase',car,{x:0,z:-8},1/60);
 assert.ok(diff(prev,car.yaw)<.05);
 assert.equal(camera.update('ball',car,{x:10,z:0},1/60,true),Math.PI/2);
});
test('adaptive quality only reacts to sustained load and recovers gradually',()=>{
 const q=new FrameQuality(1.5);for(let i=0;i<40;i++)assert.equal(q.update(1/28,true),null);
 for(let i=0;i<250;i++)q.update(1/28,true);assert.ok(q.ratio>=.9&&q.ratio<1.5);const degraded=q.ratio;
 for(let i=0;i<40;i++)q.update(.4,true);assert.equal(q.ratio,degraded);
 for(let i=0;i<100;i++)q.update(1/60,false);assert.equal(q.ratio,degraded);
 for(let i=0;i<620;i++)q.update(1/60,true);assert.ok(q.ratio>degraded&&q.ratio<=1.5)
});
