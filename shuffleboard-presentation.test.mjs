import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD,END_MS,createShuffleMatch,advanceShuffle,boardZoneTotals,puckPoints,chooseShuffleAI,resolveShot} from './shuffleboard-engine.js';
import {provisionalScore,roundScene,sweepPucks} from './shuffleboard-presentation.js';
import {newLaunchCar,stepLaunchCar,launchIntent} from './shuffleboard-drive.js';
const make=()=>createShuffleMatch([{id:'you',slot:0},{id:'ai',slot:1}]);
const puck=(id,team,z,x=0)=>({id,team,z,x,out:false});
test('live points reflect a three, a 2 to 3 upgrade, a knockout, then bank both sides',()=>{
 const m=make();m.scores.red=4;m.scores.blue=2;
 const a=puck('p1','red',33),b=puck('p2','blue',32),c=puck('p3','red',37);
 assert.deepEqual(provisionalScore(m,[a,b]),{red:6,blue:4,zones:{red:2,blue:2}});
 assert.deepEqual(provisionalScore(m,[{...a,z:37},b]),{red:7,blue:4,zones:{red:3,blue:2}});
 assert.deepEqual(provisionalScore(m,[{...a,z:37},{...b,out:true},c]),{red:10,blue:2,zones:{red:6,blue:0}});
 assert.deepEqual(m.scores,{red:4,blue:2});
 m.pucks=[{...a,z:37},b,c];m.shot=8;advanceShuffle(m,100);
 assert.equal(m.endResult.winner,'red');assert.equal(m.scores.red,10);assert.equal(m.scores.blue,4);
 assert.deepEqual(provisionalScore(m,m.endResult.pucks),{red:10,blue:4,zones:{red:0,blue:0}});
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
test('quicker car reaches the puck in under two seconds; full throttle overhits and coasting scores or hangs',()=>{
 const straight=(gas=360,coast=0)=>{const p=newLaunchCar('fiesta');let count=0;while(!p.hit&&count<360){stepLaunchCar(p,count<gas?4:count<gas+coast?0:4);count++}assert.ok(p.hit);return {count,p:resolveShot([],{id:'p',team:'red',...launchIntent(p)}).board[0]}};
 assert.ok(newLaunchCar().z< -10);const full=straight();assert.ok(full.count<120);assert.equal(full.p.out,true);
 assert.equal(puckPoints(straight(65,12).p),2);
 const hanger=straight(65,6).p;assert.equal(puckPoints(hanger),4);assert.ok(hanger.z<BOARD.length&&hanger.z+BOARD.radius>BOARD.length);
});
test('twenty actual AI car shots vary by strength rather than always getting three points',()=>{
 const scores=[];for(let n=1;n<40;n+=2){const m=make();m.serial=n;m.shot=1;const choice=chooseShuffleAI(m),c=newLaunchCar('mini');
 const gap=(choice.power*8.65)**2/(2*BOARD.accel),distance=gap+c.length*.5+BOARD.radius;c.yaw=0;c.x=-choice.aim*c.width*.5;c.z=Math.max(BOARD.launchMin+c.length*.5,BOARD.launch-distance);
 for(let i=0;i<300&&!c.hit;i++)stepLaunchCar(c,4);assert.ok(c.hit);scores.push(puckPoints(resolveShot([],{id:'ai',team:'blue',...launchIntent(c)}).board[0]))}
 assert.ok(scores.includes(0)&&scores.includes(1)&&scores.includes(2)&&scores.includes(3));assert.ok(scores.filter(n=>n===3).length<10);
});

test('both sides keep 3 and 2 points; first to fourteen wins at end, higher total wins if both cross target',()=>{
 const m=make();m.shot=8;m.pucks=[puck('r','red',37),puck('b','blue',33)];advanceShuffle(m,100);
 assert.deepEqual(m.scores,{red:3,blue:2});assert.equal(m.end,2);assert.equal(m.finished,false);
 m.scores={red:11,blue:12};m.shot=8;m.pucks=[puck('r2','red',37),puck('b2','blue',33)];advanceShuffle(m,m.readyAt);
 assert.deepEqual(m.scores,{red:14,blue:14});assert.equal(m.finished,false);
 m.shot=8;m.pucks=[puck('r3','red',25)];advanceShuffle(m,m.readyAt);
 assert.equal(m.winner,'red');assert.equal(m.scores.red,15);assert.equal(m.scores.blue,14);
 const other=make();other.scores={red:12,blue:13};other.shot=8;other.pucks=[puck('r','red',33),puck('b','blue',37)];advanceShuffle(other,0);
 assert.equal(other.winner,'blue');assert.deepEqual(other.scores,{red:14,blue:16});
});
test('left/right slide at the starting line without yaw, straight approach hits respective sides and creates mirrored spin',()=>{
 const run=(mask)=>{const p=newLaunchCar('fiesta'),z=p.z;for(let i=0;i<15;i++)stepLaunchCar(p,mask);assert.equal(p.z,z);assert.equal(p.yaw,0);assert.equal(p.speed,0);
 const x=p.x;for(const [m,n] of [[4|mask,65],[0,12],[4,180]])for(let i=0;i<n&&!p.hit;i++)stepLaunchCar(p,m);
 assert.equal(p.x,x);assert.equal(p.yaw,0);assert.ok(p.hit);const impact=launchIntent(p);return {impact,position:resolveShot([],{id:'s',team:'red',...impact}).board[0]}};
 const left=run(2),right=run(1);assert.ok(left.impact.spin<-.4&&right.impact.spin>.4);
 assert.ok(left.position.x< -1&&right.position.x>1);assert.ok(Math.abs(left.position.x+right.position.x)<1e-8);assert.equal(puckPoints(left.position),2);assert.equal(puckPoints(right.position),2);
});
