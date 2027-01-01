import assert from 'node:assert/strict';
import {createMotorwayBots,stepMotorwayBots,motorwayOfflineLeader,motorwayOfflinePassPoints,rankMotorwayOffline} from './motorway-bots.js';
const bots=createMotorwayBots();assert.equal(bots.length,3);assert.ok(bots.every(x=>x.seen.size===0&&x.points===0&&!x.out));
const player={id:'you',s:0,x:0,speed:45.6,width:1.8,length:4.2,points:0,out:false};
assert.equal(motorwayOfflineLeader([player,...bots]),'ai-riley');assert.equal(motorwayOfflinePassPoints(2,'ai-riley','ai-riley'),3);assert.equal(motorwayOfflinePassPoints(2,'you','ai-riley'),2);assert.equal(motorwayOfflineLeader([{...player,s:20},{...bots[0],s:20.4}]),null);assert.equal(motorwayOfflineLeader([player,{...bots[0],out:true}]),null);
let draft=false;for(let i=1;i<=1800;i++){let t=i/60;player.s+=player.speed/60;stepMotorwayBots(bots,player,4321,t,1/60);draft ||= bots.some(x=>x.draftStrength>.2)}
assert.ok(bots.some(x=>x.passed>0),'AI genuinely passes simulated traffic');assert.ok(bots.every(x=>Number.isFinite(x.s)&&Number.isFinite(x.points)&&x.points>=x.passed));assert.ok(bots.some(x=>x.s>300),'Bots race, not stationary decorations');
const order=rankMotorwayOffline([{...player,points:15,s:800},...bots],30);for(let i=1;i<order.length;i++)assert.ok(order[i-1].points>=order[i].points);
const close=createMotorwayBots();const crashAt=close[0].s;stepMotorwayBots(close,player,1,.02,.02,{sample:()=>[{id:'crash',s:crashAt+1,x:0,speed:0,type:'lorry',stationary:true}]});assert.ok(close[0].out);assert.equal(close[0].finish,.02);
const draftBots=createMotorwayBots();const trailing={...player,s:0,x:0};draftBots[0].s=16;draftBots[1].out=draftBots[2].out=true;
for(let i=1;i<=60;i++){trailing.s+=trailing.speed/60;stepMotorwayBots(draftBots,trailing,1,i/60,1/60,{sample:()=>[]})}
assert.ok(draftBots[0].s>16);
console.log('PASS local bot motion, real traffic passes, scoring, first-place bonus, elimination and standings.',bots.map(b=>({name:b.name,passes:b.passed,points:b.points,s:Math.round(b.s),out:b.out})),{draft});
import {readFileSync} from 'node:fs';
const game=readFileSync('motorway-mayhem.html','utf8');
assert.match(game,/id="soloMode"/);assert.match(game,/id="botMode"/);assert.match(game,/botRace\?createMotorwayBots\(\):\[\]/);
assert.match(game,/botLeader=stepMotorwayBots\(bots,local,runSeed,runTime,dt,/);
assert.match(game,/motorwayOfflinePassPoints\(1,'you',botLeader\)/);
assert.match(game,/const draftEnabled=\(\)=>botRace\|\|bonusEnabled\(\)/);
assert.match(game,/if\(botRace\)\{beginOfflineFinish\(reason\);return\}/);assert.match(game,/Final AI race standings/);
assert.match(game,/rankingLocalKey\('motorway:'/);assert.doesNotMatch(game,/hancock-motorway-ai-board-v1/);assert.doesNotMatch(game,/\$\('portraitReturn'\)/);
