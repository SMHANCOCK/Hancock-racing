import test from 'node:test';import assert from 'node:assert/strict';
import {createMatch,stepMatch,setInput,predictFootballCar,STEP,makeTeams,matchSnapshot,FIELD} from './online-relay/football-engine.js';
import {FootballRoom} from './online-relay/football-room.js';
import {FootballLocalPrediction} from './football-local-prediction.js';
import {SnapshotInterpolator} from './football-motion.js';
const players=[{id:'me',name:'Me',team:'red',car:'fiesta'},{id:'other',name:'Other',team:'blue',car:'focus'}];
function match(){const s=createMatch(players,{duration:60,teamSize:1});while(s.phase!=='play')stepMatch(s);return s}
test('local simulation uses exactly the offline drive step and never mutates the authoritative car',()=>{
 const s=match();s.cars[0].x=-15;s.cars[0].z=-8;s.cars[1].x=20;s.cars[1].z=20;s.ball.x=18;s.ball.z=-20;
 let p={...s.cars[0]},base=JSON.stringify(p);
 const first={throttle:1,steer:.4};let projected=predictFootballCar(p,first,STEP);assert.equal(JSON.stringify(p),base);assert.ok(projected.z>p.z);
 for(let i=0;i<90;i++){const input={throttle:i<45?1:0,steer:i<60?.18:-.7};setInput(s,'me',input);stepMatch(s);p=predictFootballCar(p,input,STEP);const q=s.cars[0];for(const k of ['x','z','yaw','vx','vz','charge','skid','boost'])assert.ok(Math.abs(p[k]-q[k])<1e-8,`${k} tick ${i}`)}
});
test('opt-in snapshot contains only the receiver’s actual drive pose, legacy snapshot stays unchanged',()=>{
 let now=10000;const room=new FootballRoom('TEST2345',()=>now,{duration:60,teamSize:1});const a=room.register('a',{name:'One',car:'fiesta',footballProtocol:1},true),b=room.register('b',{name:'Two',car:'focus',footballProtocol:1});room.act('a','ready',{ready:true});room.act('b','ready',{ready:true});const s=room.act('a','start');for(let i=0;i<65;i++){now+=50;room.act('a','poll',{round:s.round})}const recv=room.act('a','poll',{round:s.round,compactFootball:1,localPrediction:1,input:{throttle:1,steer:.4}}).match;assert.equal(recv.localDrive.id,a.you);assert.equal(recv.localDrive.input.throttle,1);assert.ok(Number.isFinite(recv.localDrive.hl));assert.equal(recv.localDrive.x,undefined);assert.equal(recv.localDrive.name,undefined);assert.equal(room.act('b','poll',{round:s.round,compactFootball:1}).match.localDrive,undefined);assert.equal(room.act('b','poll',{round:s.round,compactFootball:1,localPrediction:1}).match.localDrive.id,b.you);
});
test('local prediction responds before a server packet and preserves every other authoritative render object',()=>{
 const s=match();s.cars[0].x=-12;s.cars[0].z=-8;s.cars[1].x=20;s.cars[1].z=20;s.ball.x=18;s.ball.z=-20;const snap={...matchSnapshot(s),localDrive:{...s.cars[0]}};const p=new FootballLocalPrediction(),base=JSON.stringify(snap);
 const r=p.sample(snap,snap,'me',{throttle:1,steer:1},1000,1000,80);assert.ok(r.cars[0].z>snap.cars[0].z);assert.ok(r.cars[0].yaw<snap.cars[0].yaw);assert.equal(r.cars[1],snap.cars[1]);assert.equal(r.ball,snap.ball);assert.equal(r.score,snap.score);assert.equal(JSON.stringify(snap),base);
 const near={...snap,ball:{...snap.ball,x:snap.cars[0].x+1,z:snap.cars[0].z}};const contact=p.sample(near,near,'me',{throttle:1,steer:1},1017,1000,80);assert.equal(contact.cars[0].x,near.cars[0].x);assert.equal(contact.cars[0].z,near.cars[0].z);
 assert.deepEqual(p.sample({...snap,phase:'countdown'},snap,'me',{throttle:1},1034,1000,80),{...snap,phase:'countdown'});
});
test('predicted car advances continuously at 120Hz despite 50ms packet intervals and is reconciled to the relay',()=>{
 const sim=match();sim.cars[0].x=-15;sim.cars[0].z=-20;sim.cars[1].x=20;sim.cars[1].z=25;sim.ball.x=15;sim.ball.z=-25;
 const extra=c=>{const {id,hl,hw,driftDirection,driftHold,driftTwist,liftWindow,wasGas,input}=c;return {id,hl,hw,driftDirection,driftHold,driftTwist,liftWindow,wasGas,input}};
 const motion=new SnapshotInterpolator({boundedPlayback:true}),p=new FootballLocalPrediction(),queue=[];let snapshots=0,last=null;
 for(let i=0;i<150;i++){setInput(sim,'me',{throttle:1,steer:.04});stepMatch(sim);if(i%3===0){const snap={...matchSnapshot(sim,null,{compact:true}),localDrive:extra(sim.cars[0])};queue.push({s:snap,at:i*1000/60+40+[0,5,12,0,18][snapshots++%5]})}}
 let i=0,prev=null,maxStep=0,oldStep=[],newStep=[],n=0;
 for(let now=0;now<2100;now+=1000/120){while(queue[i]?.at<=now){last=queue[i++];motion.push(last.s,last.at)}const s=motion.sample(now);if(!s)continue;const r=p.sample(s,last.s,'me',{throttle:1,steer:.04},now,last.at,80);if(prev&&now>500&&now<1550){const d=r.cars[0].z-prev.newZ,od=s.cars[0].z-prev.oldZ;maxStep=Math.max(maxStep,Math.abs(d));oldStep.push(od);newStep.push(d);n++;}prev={oldZ:s.cars[0].z,newZ:r.cars[0].z};assert.ok(Number.isFinite(r.cars[0].z));assert.ok(Math.abs(r.cars[0].x)<=FIELD.halfWidth);}
 assert.ok(n>100&&maxStep<.7,`max visual step ${maxStep}`);assert.ok(newStep.filter(x=>x>0).length>n*.95);console.log('120Hz predicted car frames',n,'max step',maxStep.toFixed(3));
});
