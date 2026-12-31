import test from 'node:test';import assert from 'node:assert/strict';
import {createMatch,makeTeams,stepMatch,FIELD,sampleGoalReplay} from './online-relay/football-engine.js';
import {FootballRoom} from './online-relay/football-room.js';
import {packFootballReplay,unpackFootballReplay,FootballReplayClock,smoothFootballReplayBall} from './football-replay-wire.js';

test('full four-car goal clip is losslessly packed, smaller, cached and renders the exact same frames',()=>{
 const s=createMatch(makeTeams([],2),{duration:60,teamSize:2});while(s.phase!=='play')stepMatch(s);
 for(let i=0;i<230&&s.phase==='play';i++)stepMatch(s);
 if(s.phase==='play'){Object.assign(s.ball,{x:0,z:FIELD.halfLength+FIELD.ballRadius-.02,vx:0,vz:25});stepMatch(s)}
 assert.equal(s.phase,'goal');const clip=s.replay,packed=packFootballReplay(clip),decoded=unpackFootballReplay(packed);
 assert.equal(packFootballReplay(clip),packed);assert.deepEqual(decoded,JSON.parse(JSON.stringify(clip)));
 for(let i=0;i<=30;i++){assert.deepEqual(JSON.parse(JSON.stringify(sampleGoalReplay(s,decoded,i/30))),JSON.parse(JSON.stringify(sampleGoalReplay(s,clip,i/30))))}
 const old=JSON.stringify(clip).length,small=JSON.stringify(packed).length;assert.ok(small<.75*old);console.log('Full goal replay payload',old,'→',small,'bytes (',Math.round(100*(1-small/old))+'% smaller)');
 assert.equal(unpackFootballReplay({...packed,data:packed.data.slice(0,-8)}),null);assert.equal(unpackFootballReplay({...packed,count:100}),null);
});

test('ordinary clients retain original replay; opted-in receiver gets one compact clip and can acknowledge it',()=>{
 let now=10000;const room=new FootballRoom('TEST2345',()=>now,{duration:60,teamSize:2});
 const profile={footballProtocol:1,footballTeamColourVersion:3,car:'fiesta'};for(let i=0;i<4;i++)room.register('p'+i,{...profile,name:'Guest '+i},i===0);for(let i=0;i<4;i++)room.act('p'+i,'ready',{ready:true});const start=room.act('p0','start');
 for(let i=0;i<65;i++){now+=50;room.act('p0','poll',{round:start.round})}
 Object.assign(room.match.ball,{x:0,z:FIELD.halfLength+FIELD.ballRadius-.02,vx:0,vz:25});now+=20;
 const trial=room.act('p0','poll',{round:start.round,compactReplay:1}).match,normal=room.act('p1','poll',{round:start.round}).match;
 assert.equal(trial.replay,undefined);assert.ok(trial.replayPacked);assert.ok(normal.replay);assert.equal(normal.replayPacked,undefined);assert.deepEqual(unpackFootballReplay(trial.replayPacked),JSON.parse(JSON.stringify(normal.replay)));
 now+=50;assert.equal(room.act('p0','poll',{round:start.round,compactReplay:1}).match.replayPacked,undefined);now+=700;assert.ok(room.act('p0','poll',{round:start.round,compactReplay:1}).match.replayPacked);assert.equal(room.act('p0','poll',{round:start.round,compactReplay:1,replayTick:trial.goal.tick}).match.replayPacked,undefined);
});

test('recorded replay clock keeps advancing during a 923ms packet gap without rewinding',()=>{
 const c=new FootballReplayClock(),first=c.sample(200,4.7,1000,1000),after=c.sample(200,4.7,1000,1923);
 assert.equal(first,4.7);assert.ok(Math.abs(first-after-.923)<1e-9);assert.equal(c.sample(200,4.2,1923,1923),after);assert.equal(c.sample(201,4.7,2000,2000),4.7);c.clear();assert.equal(c.sample(200,4.5,3000,3000),4.5);
});

test('replay clock does not step forward on irregular 100ms phase updates',()=>{
 const jitter=[20,30,120,40,95,20,150,40,50];const packets=[];let last=0;
 for(let t=0;t<=4000;t+=100){last=Math.max(last,t+jitter[(t/100)%jitter.length]);packets.push({receivedAt:last,phaseTime:4.7-t/1000})}
 const c=new FootballReplayClock();let i=0,p=null,previous=null,oldPrevious=null,old=null,n=0,err=0,oldErr=0;
 for(let now=0;now<4100;now+=1000/60){while(packets[i]?.receivedAt<=now)p=packets[i++];if(!p)continue;const next=c.sample(1,p.phaseTime,p.receivedAt,now),target=Math.max(0,p.phaseTime-(now-p.receivedAt)/1000);old=old===null?target:Math.min(old,target);
  if(previous!==null){assert.ok(next<=previous);const d=previous-next,od=oldPrevious-old;assert.ok(d<=1.121/60);err+=(d-1/60)**2;oldErr+=(od-1/60)**2;n++}previous=next;oldPrevious=old;
 }
 assert.ok(err<oldErr*.08,`new clock error ${err}, old clock ${oldErr}`);console.log('Replay timing RMS variation',Math.sqrt(oldErr/n).toFixed(4),'→',Math.sqrt(err/n).toFixed(4),'seconds/frame');
});

test('replay ball interpolates with continuous tangents, exact recorded positions and no bounce overshoot',()=>{
 const values=[0,1,3,6,10,13,11,8,6],frames=values.map((x,i)=>({tick:i*4,ball:[x,i,2*x,-x,0,0,0,0],cars:[]})),clip={frames};const ball={x:0,z:0,rollX:0,rollZ:0,netBack:.5};
 for(let tick=0;tick<=32;tick+=.25){const r=smoothFootballReplayBall(clip,tick,ball),i=Math.min(7,Math.floor(tick/4));assert.ok(r.x>=Math.min(values[i],values[i+1])-1e-9&&r.x<=Math.max(values[i],values[i+1])+1e-9);assert.equal(r.netBack,.5);if(tick%4===0)assert.equal(r.x,values[tick/4]);}
 const left=smoothFootballReplayBall(clip,12-.001,ball).x,right=smoothFootballReplayBall(clip,12+.001,ball).x;
 assert.ok(Math.abs((6-left)/.001-(right-6)/.001)<.01,'continuous speed across sample');assert.equal(ball.x,0);
});
