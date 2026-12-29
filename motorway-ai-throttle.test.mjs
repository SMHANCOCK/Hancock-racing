import assert from 'node:assert/strict';import {createMotorwayBots,stepMotorwayBots} from './motorway-bots.js?v=6';
const absent={id:'you',s:-100,x:0,speed:52.6,steer:0,bump:0,width:1.8,length:4.2,out:true};
const launch=createMotorwayBots(),l=launch[0];launch[1].out=launch[2].out=true;l.x=0;l.lane=1;l.s=0;l.speed=45.6;l.decision=99;
for(let i=1;i<=60;i++)stepMotorwayBots(launch,absent,1,i/60,1/60,{sample:()=>[]});
assert.ok(l.speed>64&&l.pedal==='gas'&&l.targetSpeed>=68,'clear straight: AI genuinely accelerating beyond 143mph from 102mph in one second');
const pass=createMotorwayBots(),r=pass[0];pass[1].out=pass[2].out=true;r.x=0;r.s=0;r.lane=1;r.speed=25;r.attackUntil=0;
const traffic=(seed,t)=>[{id:'traffic',s:18+25*t,x:0,speed:25,type:'car',indicator:0}];let speedAt15=0;
for(let i=1;i<=150;i++){stepMotorwayBots(pass,absent,1,i/60,1/60,{sample:traffic});if(i===90)speedAt15=r.speed}
assert.ok(speedAt15>54&&r.passed===1&&r.speed>67&&!r.out,'rapid throttle after a real lane change and overtake');
assert.ok(r.speed<=81,'bounded full-throttle/draft speed');
// A slower human/AI race rival should trigger a pass even when ordinary
// traffic is visible much farther ahead (not pin the bot at cruising speed).
const contest=createMotorwayBots(),c=contest[0];contest[1].out=contest[2].out=true;c.x=0;c.lane=1;c.s=0;c.speed=56;c.attackUntil=0;
const lead={id:'you',s:14,x:0,speed:48,width:1.8,length:4.2,out:false};const farTraffic=(seed,t)=>[{id:'far',s:108+25*t,x:0,speed:25,type:'car',indicator:0}];
stepMotorwayBots(contest,lead,1,.016,.016,{sample:farTraffic});
assert.notEqual(c.lane,1,'passes slower racer instead of being trapped in ordinary traffic lookahead');assert.equal(c.maneuver,'pass');
console.log('PASS straight-line full throttle and rapid speed recovery after passing',{launchMPH:Math.round(l.speed*2.23694),afterPass1_5sMPH:Math.round(speedAt15*2.23694),afterPass2_5sMPH:Math.round(r.speed*2.23694)});
// A wall of ordinary traffic must still make the bot brake; the full-throttle
// change cannot let it accelerate straight through a blocked destination.
const blocked=createMotorwayBots(),z=blocked[0];blocked[1].out=blocked[2].out=true;z.s=0;z.x=0;z.lane=1;z.speed=60;
const wall=(seed,t)=>[-3.55,0,3.55].map((x,i)=>({id:'wall'+i,s:50+25*t,x,speed:25,type:'car',indicator:0}));
for(let i=1;i<=30;i++)stepMotorwayBots(blocked,absent,3,i/60,1/60,{sample:wall});
assert.equal(z.pedal,'brake');assert.ok(z.speed<55&&z.targetSpeed<45&&!z.out,'blocked lanes still require braking');
