import assert from 'node:assert/strict';import {createMotorwayBots,stepMotorwayBots} from './motorway-bots.js?v=8';
const bots=createMotorwayBots();assert.ok(bots.every(b=>b.pace>52.6),'every rival can outrun initial unboosted full throttle on clear road');
assert.ok(bots[1].pace>bots[0].pace&&bots[0].pace>bots[2].pace,'distinct rival pace');
let distance=0,passes=0,survivors=0,leaderSum=0,peak=0;
for(let seed=1;seed<=10;seed++){
 const rivals=createMotorwayBots(),you={id:'you',s:0,x:0,speed:52.6,steer:0,bump:0,stun:0,width:1.8,length:4.2,points:0,out:false},contacts=new Map();
 for(let i=1;i<=1500;i++){you.speed=52.6;you.s+=you.speed/60;stepMotorwayBots(rivals,you,seed,i/60,1/60,{contacts});peak=Math.max(peak,...rivals.map(b=>b.speed))}
 distance+=rivals.reduce((s,b)=>s+b.s,0);passes+=rivals.reduce((s,b)=>s+b.passed,0);survivors+=rivals.filter(b=>!b.out).length;leaderSum+=Math.max(...rivals.map(b=>b.s));
}
assert.ok(distance/30>950,'competitive mean distance through shared traffic');
assert.ok(passes>260&&survivors>=17,'aggressive but not disposable opponents');
assert.ok(leaderSum/10>1180&&peak>67&&peak<=200*1609.344/3600,'fast leaders and bounded draft speed');
console.log('PASS faster competitive AI through ten 25s seeded races',{meanDistance:Math.round(distance/30),passes,survivors,meanLeader:Math.round(leaderSum/10),peak:Math.round(peak)});
