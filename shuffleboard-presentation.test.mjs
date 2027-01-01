import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD,END_MS,createShuffleMatch,advanceShuffle,boardZoneTotals,puckPoints,chooseShuffleAI,resolveShot} from './shuffleboard-engine.js';
import {provisionalScore,roundScene,sweepPucks} from './shuffleboard-presentation.js';
import {newLaunchCar,stepLaunchCar,launchIntent} from './shuffleboard-drive.js';
const make=()=>createShuffleMatch([{id:'you',slot:0},{id:'ai',slot:1}]);
const puck=(id,team,z,x=0)=>({id,team,z,x,out:false});
test('live points reflect a three, a 2 to 3 upgrade, a knockout, then bank only the round winner',()=>{
 const m=make();m.scores.red=4;m.scores.blue=2;
 const a=puck('p1','red',33),b=puck('p2','blue',32),c=puck('p3','red',37);
 assert.deepEqual(provisionalScore(m,[a,b]),{red:6,blue:4,zones:{red:2,blue:2}});
 assert.deepEqual(provisionalScore(m,[{...a,z:37},b]),{red:7,blue:4,zones:{red:3,blue:2}});
 assert.deepEqual(provisionalScore(m,[{...a,z:37},{...b,out:true},c]),{red:10,blue:2,zones:{red:6,blue:0}});
 assert.deepEqual(m.scores,{red:4,blue:2});
 m.pucks=[{...a,z:37},b,c];m.shot=8;advanceShuffle(m,100);
 assert.equal(m.endResult.winner,'red');assert.equal(m.scores.red,10);assert.equal(m.scores.blue,2);
 assert.deepEqual(provisionalScore(m,m.endResult.pucks),{red:10,blue:2,zones:{red:0,blue:0}});
});
test('round winner, sweep, next round and turn readiness share a deterministic time line',()=>{
 const m=make();m.shot=8;m.pucks=[puck('p1','red',36),puck('p2','blue',29),{...puck('p3','red',40),out:true}];
 advanceShuffle(m,100);assert.equal(m.readyAt,100+END_MS);
 assert.equal(roundScene(m,100).phase,'winner');
 assert.equal(roundScene(m,1501).phase,'sweep');
 const midway=sweepPucks(m.endResult.pucks,.5),end=sweepPucks(m.endResult.pucks,1);
 assert.equal(midway.length,2);assert.ok(midway[0].z<36&&midway[0].z>end[0].z);
 assert.ok(end.every(p=>p.z<BOARD.launch));assert.equal(roundScene(m,100+END_MS-1).phase,'next');
 assert.equal(roundScene(m,m.readyAt),null);assert.equal(m.end,2);
});
test('longer approach gives more than two seconds to steer, normal hit scores two, real edge hanger scores four, full reverse overhits',()=>{
 const straight=(reverse=0)=>{const p=newLaunchCar('fiesta');for(let i=0;i<reverse;i++)stepLaunchCar(p,8);let count=0;while(!p.hit&&count++<360)stepLaunchCar(p,4);assert.ok(p.hit);return {count,p:resolveShot([],{id:'p',team:'red',...launchIntent(p)}).board[0]}};
 assert.ok(newLaunchCar().z< -10);const normal=straight();assert.ok(normal.count>120);assert.equal(puckPoints(normal.p),2);
 const hanger=straight(30).p;assert.equal(puckPoints(hanger),4);assert.ok(hanger.z<BOARD.length&&hanger.z+BOARD.radius>BOARD.length);
 assert.equal(straight(150).p.out,true);
});
test('twenty actual AI car shots vary by strength rather than always getting three points',()=>{
 const scores=[];for(let n=1;n<40;n+=2){const m=make();m.serial=n;m.shot=1;const choice=chooseShuffleAI(m),c=newLaunchCar('mini');
 const yaw=Math.max(-.19,Math.min(.19,choice.aim*.25)),gap=(choice.power*8.65)**2/(2*BOARD.accel),distance=gap+c.length*.5+BOARD.radius;c.yaw=yaw;c.x=-Math.sin(yaw)*distance;c.z=Math.max(BOARD.launchMin+c.length*.5,BOARD.launch-Math.cos(yaw)*distance);
 for(let i=0;i<300&&!c.hit;i++)stepLaunchCar(c,4);assert.ok(c.hit);scores.push(puckPoints(resolveShot([],{id:'ai',team:'blue',...launchIntent(c)}).board[0]))}
 assert.ok(scores.includes(0)&&scores.includes(1)&&scores.includes(2)&&scores.includes(3));assert.ok(scores.filter(n=>n===3).length<10);
});
