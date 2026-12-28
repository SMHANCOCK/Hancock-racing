import {strict as assert} from 'node:assert';
import {createRaceStream,createOnlineMotion,pushOnlinePose,sampleOnlinePose} from './online-motion.js';
const sleep=t=>new Promise(r=>setTimeout(r,t));
const sent=[],received=[],errors=[];let pending=0,maxPending=0;
const stream=createRaceStream({interval:60,maxInFlight:6,send:async()=>{
 const n=sent.length+1;sent.push(performance.now());maxPending=Math.max(maxPending,++pending);
 // Elevated RTT and jitter: one out-of-order response and one very slow packet.
 await sleep(n===5?600:n===8?265:160+(n%3)*15);pending--;return {n};
},onSnapshot:r=>received.push(r.n),onError:e=>errors.push(e)});
stream.start();stream.start();await sleep(1350);stream.stop();const stopCount=sent.length,callbackCount=received.length;await sleep(650);
assert.equal(sent.length,stopCount);assert.equal(received.length,callbackCount);assert.equal(errors.length,0);assert.ok(maxPending<=6);assert.ok(sent.length>=19);
assert.ok(received.every((n,i)=>!i||n>received[i-1]),'discard stale snapshots');
const gaps=sent.slice(1).map((n,i)=>n-sent[i]);console.log('Paced stream:',sent.length,'sent in 1.35s; avg spacing',(gaps.reduce((a,b)=>a+b,0)/gaps.length).toFixed(1),'ms; max in flight',maxPending);
const m=createOnlineMotion();let prev=-Infinity,freeze=0,worst=0,rendered=0;
const poses=[];for(let t=0;t<4200;t+=60)poses.push({arrival:t+80+(t%180===60?35:0)+(t>=1980&&t<2220?150:0),pose:{x:t*.025,y:0,z:0,yaw:0,roll:0,boost:false,sampleAt:t}});
poses.sort((a,b)=>a.arrival-b.arrival);
for(let now=0;now<4400;now+=1000/60){
 while(poses.length&&poses[0].arrival<=now){const {pose,arrival}=poses.shift();pushOnlinePose(m,pose,arrival)}
 const p=sampleOnlinePose(m,now);if(!p||now<500||now>4000)continue;
 assert.ok(p.x+1e-5>=prev,'monotonic remote position with jitter');
 if(Number.isFinite(prev)){if(Math.abs(p.x-prev)<.0001)freeze++;worst=Math.max(worst,p.x-prev)}
 prev=p.x;rendered++;
}
assert.ok(freeze<rendered*.12,'limited freezes under jitter');assert.ok(worst<2,'no extreme visible jumps');
console.log('Adaptive motion:',rendered,'frames;',freeze,'held frames; worst position step',worst.toFixed(2),'units');
const stale=createOnlineMotion();pushOnlinePose(stale,{x:1,y:0,z:0,yaw:0,roll:0,sampleAt:100},120);assert.equal(pushOnlinePose(stale,{x:0,y:0,z:0,yaw:0,roll:0,sampleAt:90},130),false);
console.log('Stale-packet rejection passed');
