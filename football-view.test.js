import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {DEFAULT_CAMERA,nextCamera,cameraLabel,footballRenderCamera,FootballCameraHeading,FrameQuality} from './football-view.js';
const diff=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
test('three camera views, Ball Cam on new solo or multiplayer match',()=>{
 assert.equal(DEFAULT_CAMERA,'ball');assert.equal(nextCamera('ball'),'chase');assert.equal(nextCamera('chase'),'cockpit');assert.equal(nextCamera('cockpit'),'ball');assert.equal(nextCamera('chase',false),'ball');assert.equal(cameraLabel('chase'),'FREE VIEW');assert.equal(cameraLabel('cockpit'),'COCKPIT');
 const client=readFileSync('car-football.js','utf8'),html=readFileSync('car-football.html','utf8');assert.equal((client.match(/cameraMode=DEFAULT_CAMERA/g)||[]).length,3);assert.match(html,/Ball Cam active\. Switch to Free View/);assert.match(html,/<button id="camera"[^>]*><svg/);assert.match(client,/btn\.dataset\.view=cameraMode/);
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

test('driver-eye is local-only, suppressed for all non-driving states and compatible with overhead fallback',()=>{
 const live={matching:true,paused:false,exitOpen:false,rotationBlocked:false,replay:false,phase:'play',hasLocal:true,supportsCockpit:true};
 assert.equal(footballRenderCamera('cockpit',live),'cockpit');assert.equal(footballRenderCamera('cockpit',{...live,phase:'countdown'}),'cockpit');
 for(const k of ['paused','exitOpen','rotationBlocked'])assert.equal(footballRenderCamera('cockpit',{...live,[k]:true}),'chase');
 for(const k of ['matching','hasLocal','supportsCockpit'])assert.equal(footballRenderCamera('cockpit',{...live,[k]:false}),'chase');
 for(const phase of ['goal','finished','lobby'])assert.equal(footballRenderCamera('cockpit',{...live,phase}),'chase');
 for(const mode of ['ball','chase','cockpit'])assert.equal(footballRenderCamera(mode,{...live,replay:true}),'replay');
 const render=readFileSync('car-football-render.js','utf8'),client=readFileSync('car-football.js','utf8');
 assert.match(render,/cockpitBonnet\.attachCamera\(own\.group,local\.car,null,camera,focusYaw\)/);
 assert.match(render,/cockpitBonnet\.draw\(own\.group,local\.car,null,\(\)=>renderer\.render\(scene,camera\),camera,focusYaw\);\s*return true/);
 assert.match(client,/footballCockpit\.update\(cockpitRendered,cockpitRendered\?control\(true\)\.steer:0,dt\)/);
});

test('football uses the circuit cockpit profile and motorway stays chase-only',()=>{
 const render=readFileSync('car-football-render.js','utf8'),road=readFileSync('motorway-mayhem.html','utf8');
 assert.match(render,/createCockpitBonnetView\(THREE,renderer\)/);
 assert.doesNotMatch(road,/motorwayCameraToggle|motorwayCockpit|motorway-cockpit\./);
});

test('driver eye follows lateral ball gently and never spins toward a ball behind',async()=>{
 const {FootballCockpitFocus,COCKPIT_BALL_MAX_YAW}=await import('./football-view.js'),focus=new FootballCockpitFocus(),car={x:0,z:0,yaw:0};
 let a=focus.update(car,{x:12,z:12},1/60,true);assert.ok(a>0&&a<.1);
 for(let i=0;i<90;i++)a=focus.update(car,{x:12,z:12},1/60);
 assert.ok(a>.45&&a<=COCKPIT_BALL_MAX_YAW);
 for(let i=0;i<90;i++)a=focus.update(car,{x:-12,z:12},1/60);
 assert.ok(a<-.45&&a>=-COCKPIT_BALL_MAX_YAW);
 for(let i=0;i<90;i++)a=focus.update(car,{x:0,z:-12},1/60);
 assert.ok(Math.abs(a)<.001);
 for(let i=0;i<90;i++)a=focus.update(car,{x:.1,z:.1},1/60);
 assert.ok(Math.abs(a)<.001);
});
