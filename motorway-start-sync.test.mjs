import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {sharedGrid,validMotorwayPose,predictMotorwayPose,smoothMotorwayPose} from './motorway-shared.js';
const src=readFileSync('motorway-mayhem.html','utf8');
const chunk=src.slice(src.indexOf('function startingMotorwayPose('),src.indexOf('function placeRemoteRacers('));
test('four-car grid previews shared cruise launch without disappearance before first packet',()=>{
 let time=0;const remoteRacers=new Map(),players=Array.from({length:4},(_,slot)=>({slot,id:'p'+slot,finish:null,disconnected:false,state:null}));
 const r={players,you:'p3',startAt:10000,motorwayContacts:true,motorwayContactEvents:[]};
 const context={sharedGrid,validMotorwayPose,predictMotorwayPose,smoothMotorwayPose,CRUISE:45.6,remoteRacers,elapsedOnline:()=>time,onlineClock:0,Date:{now:()=>10000+time},correctedMotorwayRemoteSample:s=>s,remoteBrakeState:()=>false,spawnRemote:p=>{const v={id:p.id,obj:{},tag:{},sample:null,livePose:false};remoteRacers.set(p.id,v);return v}};
 runInNewContext(chunk,context);
 context.syncRemoteRacers(r);assert.equal(remoteRacers.size,3);
 for(time=0;time<750;time+=1000/60){context.sampleRemoteRacers(1/60);for(const v of remoteRacers.values()){
  const local=45.6*Math.max(0,time-350)/1000;
  assert.ok(Math.abs(v.motion.s-local)<1.0,`time ${time}: peer ${v.motion.s}, local ${local}`);
  assert.equal(v.livePose,false);
 }}
 // A valid first packet, including one earlier than the synthetic launch,
 // is always accepted. Until then it cannot create a draft or collision.
 players[0].state={distance:0,offset:-3.55,speed:45.6,steer:0,elapsed:340};
 players[1].state={distance:9.12,offset:-1.18,speed:45.6,steer:0,elapsed:550};
 players[2].state={distance:9.12,offset:1.18,speed:45.6,steer:0,elapsed:550};
 context.syncRemoteRacers(r);
 assert.equal(remoteRacers.get('p0').sample.elapsed,340);
 assert.ok([...remoteRacers.values()].every(v=>v.livePose));
 context.sampleRemoteRacers(1/60);
 for(const id of ['p1','p2'])assert.ok(Math.abs(remoteRacers.get(id).motion.s-45.6*(time-350)/1000)<1.5);
 assert.match(src,/m&&v.livePose&&v.sample&&elapsedOnline/);
 assert.match(src,/!v.livePose\|\|!v.sample\|\|elapsed-v.sample.elapsed>850/);
});
