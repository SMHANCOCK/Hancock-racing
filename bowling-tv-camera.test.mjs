import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {bowlingTvCamera,TV_CAMERA_LEAD_MS,TV_CAMERA_HOLD_MS,TV_CAMERA_RETURN_MS} from './bowling-tv-camera.js';
import {bowlingMonitorEvent} from './bowling-monitor.js';
import {BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_RESET_MS} from './bowling-engine.js';
import {RETRO_MURAL_Y,RETRO_MURAL_HEIGHT,RETRO_TV_Y,RETRO_CEILING_Y,RETRO_ART_WIDTH,RETRO_ART_HEIGHT} from './bowling-retro-art.js';
test('camera watches pins and reset first, then pans to screen, shows score, returns and unlocks input',()=>{
 for(const replay of [false,true]){
  const shot={at:1000,serial:1,replay,strike:replay};
  const finish=shot.at+BOWLING_ROLL_MS+(replay?BOWLING_REPLAY_MS:0)+BOWLING_RESET_MS,start=finish-TV_CAMERA_LEAD_MS;
  assert.equal(bowlingTvCamera(shot,start-1),null);
  const tv=bowlingTvCamera(shot,start);assert.equal(tv.phase,'screen');
  if(replay)assert.equal(bowlingMonitorEvent(shot,start,tv).kind,'strike');
  const next=bowlingTvCamera(shot,start+1400);assert.equal(next.phase,'screen');assert.equal(bowlingMonitorEvent(shot,start+1400,next),null);
  assert.equal(bowlingTvCamera(shot,finish+TV_CAMERA_HOLD_MS).phase,'return');
  assert.equal(bowlingTvCamera(shot,finish+TV_CAMERA_HOLD_MS+TV_CAMERA_RETURN_MS),null);
 }
 const src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');
 assert.match(src,/canDrive=\(\)=>!bowlingTvCamera/);assert.match(src,/match.finished&&!tv/);assert.match(src,/tv\?\.phase==='screen'\?new THREE.Vector3\(0,RETRO_TV_Y/);
});
test('continuous retro mural, TV and ceiling have physical clearance; reflection is integrated into the wood rather than a coincident plane',()=>{
 assert.ok(RETRO_MURAL_Y-RETRO_MURAL_HEIGHT/2>2.8);
 assert.ok(RETRO_MURAL_Y+RETRO_MURAL_HEIGHT/2<RETRO_TV_Y-1.44);
 assert.ok(RETRO_TV_Y+1.44<RETRO_CEILING_Y);
 assert.ok(RETRO_ART_WIDTH/RETRO_ART_HEIGHT>8);
 const src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');
 assert.match(src,/muralWidth=BOARD.spacing\*LANE_X.length/);
 assert.match(src,/muralLogo.src='menu-assets\/hancock-logo.webp'/);
 assert.match(src,/attachRetroLaneReflection\(laneMaterial,refTex/);assert.doesNotMatch(src,/muralReflection=new THREE.Mesh/);
 assert.match(src,/THREE.FrontSide/);
});
