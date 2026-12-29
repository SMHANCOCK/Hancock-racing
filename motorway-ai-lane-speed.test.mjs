import assert from 'node:assert/strict';import {createMotorwayBots,stepMotorwayBots} from './motorway-bots.js?v=6';
const absent={id:'you',s:-100,x:0,speed:52.6,steer:0,bump:0,width:1.8,length:4.2,out:true};
const racers=createMotorwayBots(),r=racers[0];racers[1].out=racers[2].out=true;r.x=0;r.s=0;r.lane=2;r.speed=58;r.decision=99;
let elapsed=null;
for(let i=1;i<=120;i++){stepMotorwayBots(racers,absent,1,i/60,1/60,{sample:()=>[]});if(Math.abs(r.x-3.55)<.25){elapsed=i/60;break}}
assert.ok(elapsed!==null&&elapsed<.45,'complete one lane change in under 0.45s without teleporting');
assert.ok(!r.out);
const trafficRace=createMotorwayBots();let bot=trafficRace[0];trafficRace[1].out=trafficRace[2].out=true;bot.s=0;bot.x=-3.55;bot.lane=0;bot.speed=60;
let cleared=null;
const traffic=(seed,t)=>[{id:'left-car',s:45+25*t,x:-3.55,speed:25,type:'car',indicator:0},{id:'middle-car',s:41+25*t,x:0,speed:25,type:'car',indicator:0}];
for(let i=1;i<=120;i++){const t=i/60;stepMotorwayBots(trafficRace,absent,1,t,1/60,{sample:traffic});if(Math.abs(bot.x-3.55)<.25){cleared=t;break}}
assert.equal(bot.lane,2,'selects clear far lane when both nearer lanes have slow traffic');
assert.ok(cleared!==null&&cleared<.85&&!bot.out,'quick safe two-lane pass without hitting intermediate traffic');
assert.ok(bot.speed>57,'does not unnecessarily brake while escaping to safe lane');
// Identical traffic seeds for a practical competition floor.
let distance=0,passes=0,survivors=0,leaders=0;
for(let seed=1;seed<=12;seed++){const bots=createMotorwayBots(),you={...absent,id:'you',s:0,out:false},contacts=new Map();
 for(let i=1;i<=1500;i++){you.speed=52.6;you.s+=you.speed/60;stepMotorwayBots(bots,you,seed,i/60,1/60,{contacts})}
 distance+=bots.reduce((n,b)=>n+b.s,0);passes+=bots.reduce((n,b)=>n+b.passed,0);survivors+=bots.filter(b=>!b.out).length;leaders+=Math.max(...bots.map(b=>b.s))
}
assert.ok(distance/36>1150&&passes>520&&survivors>22,'stronger field through real shared traffic');
assert.ok(leaders/12>1350,'race leaders maintain pace beyond unboosted full-throttle straight line');
console.log('PASS agile single and double lane passes, sustained competitive race pace',{singleLaneSeconds:elapsed,twoLaneSeconds:cleared,meanDistance:Math.round(distance/36),passes,survivors,meanLeader:Math.round(leaders/12)});
