import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOARD,resolveShot,puckPoints} from './shuffleboard-engine.js';
import {collectPuckFalls,puckFallPose,puckFloorPose,PUCK_FALL_MS} from './shuffleboard-fall.js';
test('overhit and side-gutter pucks visibly fall, then land on the room floor, without changing score state',()=>{
 for(const aim of [0,1]){
  const {frames,board}=resolveShot([],{id:'p',team:'red',aim,power:1,spin:0},true);
  assert.ok(board[0].out);const saved=JSON.stringify(board);
  const fall=collectPuckFalls(frames,BOARD).get('p');assert.ok(fall);const due=fall.index/(frames.length-1)*3500;
  assert.equal(puckFallPose(fall,due-1,3500,frames.length),null);
  const first=puckFallPose(fall,due+1,3500,frames.length),later=puckFallPose(fall,due+760,3500,frames.length);
  assert.ok(first&&later&&later.y<first.y);assert.ok(Math.abs(later.rx)+Math.abs(later.rz)>.5);
  assert.equal(puckFallPose(fall,due+PUCK_FALL_MS+1,3500,frames.length),null);assert.equal(puckFloorPose(fall).y,-.25);assert.ok(Math.hypot(puckFloorPose(fall).x-fall.x,puckFloorPose(fall).z-fall.z)>1.5);assert.equal(JSON.stringify(board),saved);
 }
});
test('already removed pucks cannot fall again; same animation samples replay deterministically',()=>{
 const frames=[[{id:'old',x:4,z:12,out:true},{id:'p',x:2.8,z:30,out:false}],[{id:'old',x:4,z:12,out:true},{id:'p',x:3.1,z:30,out:true}]];
 const f=collectPuckFalls(frames,BOARD);assert.equal(f.size,1);assert.ok(f.has('p'));assert.ok(!f.has('old'));assert.deepEqual(puckFallPose(f.get('p'),3600,3500,2),puckFallPose(f.get('p'),3600,3500,2));
});
test('steering input maps screen left/right for camera facing positive Z in both party modes',()=>{
 for(const file of ['car-shuffleboard.js','car-bowling.js']){
  const src=readFileSync(file,'utf8');
  assert.match(src,/\['left',2\],\['right',1\]/);
  assert.match(src,/ArrowLeft:2,KeyA:2,ArrowRight:1,KeyD:1/);
  assert.match(src,/pad.steer<-.25\?DRIVE_KEYS.RIGHT:pad.steer>.25\?DRIVE_KEYS.LEFT/);
 }
});
test('three-point placement is reported before the round is committed',()=>{
 const {board}=resolveShot([],{id:'p1',team:'red',aim:0,power:.92,spin:0},true);
 // Actual point-zone scoring is a pure function; HUD must use it rather
 // than the cumulative end score, which remains unchanged during shots.
 const src=readFileSync('car-shuffleboard.js','utf8');
 assert.match(src,/points=puck\?puckPoints\(puck\):0/);
 assert.match(src,/feedback=points\?points\+' '\+\(points===1\?'POINT':'POINTS'\)/);
 assert.match(src,/landingTail=animation/);
 assert.doesNotMatch(src,/ROUND TOTAL AT END|BANKED/);
 assert.equal(puckPoints(board[0]),3);
});
