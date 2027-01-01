import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {Room} from './online-relay/room-state.js';
const page=readFileSync('motorway-mayhem.html','utf8');
const main=readFileSync('index.html','utf8');
const build=readFileSync('play.html','utf8').match(/embedded=1&v=(\d+)/)[1];
const garage=readFileSync('garage-client.js','utf8');
const code=page.slice(page.indexOf('function returnOnlineLobby(r)'),page.indexOf('function startOnline(){'));
let now=1000;
const room=new Room('ABCD2345',()=>now,{mode:'online',track:'motorway',laps:1,maxPlayers:4});
for(const [key,name,car] of [['host','Steve','galaxy'],['guest','Sister','fiesta']]){
 room.register(key,{name,car,color:'#45494c',motorwayProtocol:2},key==='host');
 room.act(key,'ready',{ready:true,track:'motorway',laps:1});
}
const start=room.act('host','start');
const pose=(score,elapsed,finished=true)=>({round:start.round,state:{score,elapsed,finished,distance:elapsed*.045,offset:0,speed:45,steer:0}});
now=start.startAt+5000;
room.act('guest','poll',pose(5,5000));
assert.equal(room.returnAt,0);
const context=(key)=>{
 const storage=new Map([['hancockMotorwayRoom','present']]);
 const nav=[],actions=[],renders=[];let suspended=0;
 const ctx={isMotorwayTrack:id=>id==='motorway'||id==='motorway-race',distanceRace:false,syncRoomAccountRewards(){},online:true,onlineRoom:room.snapshot(key),onlineLeaving:false,onlineFinished:true,onlineStarted:true,onlineFinalElapsed:key==='host'?10000:5000,onlineFinalPose:{distance:225,offset:0,speed:45,steer:0},score:key==='host'?10:5,onlineClock:0,onlineReturnAt:0,onlineFailures:0,onlineConnected:true,onlineBusy:false,onlineTimer:0,watchTimer:0,motorwayPending:{returnTrack:'sunset'},
  URL,Date:{now:()=>now},Math,Number,JSON,window:{screen:{orientation:{unlock(){}}}},location:{href:'https://example.test/motorway-mayhem.html?online=1',assign:url=>nav.push(String(url))},
  sessionStorage:{setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  syncPortraitGuard(){},onlineRender:r=>renders.push(r),syncOnlineClock(){},$(){return{}},clearTimeout(){},setTimeout(){return 1},
  createRaceStream:()=>({active:false,stop(){},start(){}}),
  onlineTransport:{request:async(action,data)=>{actions.push(action);return room.act(key,action,data)},suspend:()=>suspended++,close:()=>{throw Error('Do not close connection during lobby return')}}
 };
 runInNewContext(code+'\nthis.test={onlinePoll,acceptOnlineSnapshot,onlineContinue};',ctx);
 return{ctx,storage,nav,actions,renders,get suspended(){return suspended}};
};
const guest=context('guest'),host=context('host');
guest.ctx.test.acceptOnlineSnapshot(room.snapshot('guest'));
assert.equal(guest.nav.length,0,'Spectating guest must remain in the race while host is alive');
now+=5000;room.act('host','poll',pose(10,10000));
const done=room.snapshot('host');assert.ok(done.returnAt);
for(const [c,key] of [[host,'host'],[guest,'guest']])c.ctx.test.acceptOnlineSnapshot(room.snapshot(key));
assert.equal(host.ctx.onlineReturnAt,now+10000);assert.equal(guest.ctx.onlineReturnAt,now+10000);
assert.equal(host.renders.at(-1).players.find(p=>p.host).finishPlace,1);
now+=9999;
await guest.ctx.test.onlinePoll();await host.ctx.test.onlinePoll();
assert.equal(room.phase,'race','retain standings until the countdown actually ends');
now+=1;
// Host automatically resets the existing room even if the guest hasn't clicked anything.
await host.ctx.test.onlinePoll();
assert.equal(room.phase,'lobby');
assert.ok(host.actions.includes('reset'));
await guest.ctx.test.onlinePoll(); // 'continue' can race against host reset; must fallback to poll.
assert.ok(guest.actions.includes('continue'));
assert.equal(guest.ctx.onlineConnected,true);
for(const [c,key] of [[host,'host'],[guest,'guest']]){
 assert.equal(c.nav.length,1);
 const target=new URL(c.nav[0]);
 assert.equal(target.pathname,'/index.html');
 assert.equal(target.searchParams.get('embedded'),'1');
 assert.equal(target.searchParams.get('v'),build);
 assert.equal(target.searchParams.get('track'),'sunset');
 assert.equal(c.suspended,1);
 const pending=JSON.parse(c.storage.get('hancockLanPendingRace'));
 assert.equal(pending.action,'rematch');
 assert.equal(pending.data.code,room.code);
 assert.equal(pending.data.you,room.snapshot(key).you);
 assert.ok(pending.data.fromMotorway);
 assert.equal(c.storage.has('hancockMotorwayRoom'),false);
}
assert.equal(room.players.size,2);
assert.ok([...room.players.values()].every(p=>p.finish===null&&!p.ready));
assert.equal(room.snapshot('guest').players.find(p=>p.host).car,'galaxy');
// Exercise the actual index-side resume function with an initial timeout.
const resume=garage.slice(garage.indexOf('async function resume(pending)'),garage.indexOf('return {open,path,resume,finish,leave'));
for(const [c,key] of [[host,'host'],[guest,'guest']]){
 let attempts=0,attached=0,lobby=null,consumed=null,scheduled=0;
 const state={switching:false};
 const ctx={isMotorwayTrack:id=>id==='motorway'||id==='motorway-race',distanceRace:false,syncRoomAccountRewards(){},state,shared:{attach(){attached++}},transport:{close(){throw Error('Must keep original socket')}},
  request:async()=>{if(++attempts===1)throw Error('Temporary timeout');return room.snapshot(key)},
  setTimeout:(fn)=>{fn();return 0},showLobby:r=>lobby=r,consume:r=>consumed=r,keepAwake(){},schedule(){scheduled++},endLocal:e=>{throw Error(e)}};
 runInNewContext(resume+'\nthis.resume=resume;',ctx);
 await ctx.resume(JSON.parse(c.storage.get('hancockLanPendingRace')));
 assert.equal(attempts,2);assert.equal(attached,1);assert.equal(state.connected,true);
 assert.equal(state.session.code,room.code);
 assert.equal(lobby.you,room.snapshot(key).you);assert.equal(consumed.phase,'lobby');assert.equal(scheduled,1);
}
assert.match(main,/html\.motorway-lobby-restoring #rotateNotice,body:has\(#lanDialog:not\(\[hidden\]\)\) #rotateNotice\{display:none!important\}/);
assert.match(main,/document\.documentElement\.classList\.add\('motorway-lobby-restoring'\)/);
assert.match(main,/await lan\.resume\(pending\)/);
console.log('PASS guest crash → spectate → final standings → automatic host reset → both devices navigate to the same lobby, preserving identity and cars; transient restoration failure retried, rotate guard suppressed.');
