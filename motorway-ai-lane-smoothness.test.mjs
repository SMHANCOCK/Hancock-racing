import assert from 'node:assert/strict';import {createMotorwayBots,stepMotorwayBots} from './motorway-bots.js?v=7';
const absent={id:'you',s:-100,x:0,speed:52.6,steer:0,bump:0,width:1.8,length:4.2,out:true};
const field=createMotorwayBots(),driver=field[0];field[1].out=field[2].out=true;driver.s=0;driver.x=0;driver.lane=1;driver.decision=0;driver.speed=60;
const rows=(seed,t)=>t<.1?[{id:'center-traffic',s:45+25*t,x:0,speed:25,type:'car',indicator:0},{id:'right-traffic',s:37+25*t,x:3.55,speed:25,type:'car',indicator:0}]:[{id:'left-clearer',s:110+25*t,x:-3.55,speed:25,type:'car',indicator:0}];
stepMotorwayBots(field,absent,1,1/60,1/60,{sample:rows});assert.equal(driver.lane,0);assert.ok(driver.laneHoldUntil>.75);
for(let i=2;i<=39;i++)stepMotorwayBots(field,absent,1,i/60,1/60,{sample:rows});
assert.equal(driver.lane,0,'holds committed lane during settling despite a marginal gap appearing in another lane');assert.ok(!driver.out);
// Track swift reversals across an actual shared-world race benchmark.
let distance=0,passes=0,alive=0,leader=0,changes=0,reversals=0,peak=0;
for(let seed=1;seed<=10;seed++){const bots=createMotorwayBots(),you={...absent,id:'you',s:0,out:false},contacts=new Map(),lanes=new Map(bots.map(b=>[b.id,{lane:b.lane,time:-10,direction:0}]));
 for(let i=1;i<=1500;i++){let t=i/60;you.speed=52.6;you.s+=you.speed/60;stepMotorwayBots(bots,you,seed,t,1/60,{contacts});for(const b of bots){const l=lanes.get(b.id);if(b.lane!==l.lane&&!b.out){const direction=Math.sign(b.lane-l.lane);changes++;if(t-l.time<.9&&direction!==l.direction)reversals++;lanes.set(b.id,{lane:b.lane,time:t,direction})}peak=Math.max(peak,b.speed)}}
 distance+=bots.reduce((n,b)=>n+b.s,0);passes+=bots.reduce((n,b)=>n+b.passed,0);alive+=bots.filter(b=>!b.out).length;leader+=Math.max(...bots.map(b=>b.s))
}
assert.ok(reversals<30&&changes>160,'removes quick lane reversals without refusing overtakes');
assert.ok(distance/30>1250&&passes>520&&alive>=22&&leader/10>1450&&peak>=77,'straight-line speed, survival and overtaking remain competitive');
console.log('PASS committed lane changes, reduced reversals and full throttle preserved',{meanDistance:Math.round(distance/30),passes,alive,meanLeader:Math.round(leader/10),changes,reversals,peak:Math.round(peak)});
