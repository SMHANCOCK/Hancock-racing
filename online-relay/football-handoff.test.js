import test from 'node:test';import assert from 'node:assert/strict';
import worker,{FamilyRoom} from './worker.js';import {createSocketTransport,relayOrigin} from '../online-socket.js';
const pause=()=>new Promise(r=>setTimeout(r,0));
const codeOf=u=>new URL(u).pathname.split('/').pop();
class MockSocket {
 constructor(){this.readyState=0;this.listeners=new Map()}
 addEventListener(event,f){const a=this.listeners.get(event)||[];a.push(f);this.listeners.set(event,a)}
 emit(event,data={}){for(const f of this.listeners.get(event)||[])f(data)}
 send(data){if(this.readyState!==1)throw Error('closed');queueMicrotask(()=>this.peer.emit('message',{data}))}
 close(code=1000,reason=''){if(this.readyState===3)return;this.readyState=3;this.peer.readyState=3;queueMicrotask(()=>{this.emit('close',{code,reason});this.peer.emit('close',{code,reason})})}
}
function harness(){const rooms=new Map();class Client extends MockSocket {
 constructor(url){super();const code=codeOf(url);let room=rooms.get(code);if(!room){room=new FamilyRoom({},{});rooms.set(code,room)}const server=new MockSocket();this.peer=server;server.peer=this;server.readyState=1;room.attach(server,code);queueMicrotask(()=>{if(this.readyState!==3){this.readyState=1;this.emit('open')}})}
 }return {rooms,make:()=>createSocketTransport({endpoint:'https://hancock-racing-relay.test.workers.dev',WebSocketClass:Client,timeout:100}),cleanup(){for(const r of rooms.values())r.finish('Test done')}}}
const racer=(name,extra={})=>({mode:'online',name,car:'mx5',color:'#dd2222',...extra});

const upgraded=(name,extra={})=>racer(name,{rosterVersion:8,motorwayProtocol:2,motorwayBonusVersion:1,motorwayDraftVersion:2,footballHandoff:1,...extra});
const racingReady=(track='football',laps=1)=>({ready:true,track,laps});
const ready=(client)=>client.request('ready',{ready:true});
function finishFootball(room){
 let now=Date.now()+50;room.clock=()=>now;room.lastTick=now-50;
 room.match.phase='play';room.match.score.red=1;room.match.score.blue=0;room.match.remaining=.001;
 return {jump(ms){now+=ms}};
}
test('integrated Football: same code and sockets, first and second lobby, late joins, host-only results return and restored racing profile',async()=>{
 const h=harness();try{
 const a=h.make(),b=h.make(),c=h.make(),d=h.make(),extra=h.make();
 const original=await a.request('host',upgraded('Steve',{track:'london',laps:5,maxPlayers:4,car:'original',color:'#12ab34'})),code=original.code;
 const joined=await b.request('join',upgraded('Josie',{code,car:'mini',color:'#126598',roofColor:'#e84b16',stripeColor:'#000000'}));
 const server=h.rooms.get(code),originalSockets=[...server.sockets.values()].map(v=>v.key),ids=[original.you,joined.you];
 const chosen=await a.request('config',{track:'football',laps:4,maxPlayers:4});assert.equal(chosen.track,'football');assert.equal(chosen.laps,1);assert.ok(chosen.players.every(p=>!p.ready));
 await assert.rejects(b.request('start'),/Only the host/);await assert.rejects(a.request('start'),/ready racers/);
 await a.request('ready',racingReady());await assert.rejects(a.request('start'),/ready racers/);
 await b.request('ready',racingReady());
 const f=await a.request('start');assert.equal(f.integrated,true);assert.equal(f.footballProtocol,1);assert.equal(f.mode,'football');assert.equal(f.phase,'lobby');assert.equal(f.code,code);assert.equal(f.match,null);assert.equal(f.host,true);assert.equal(f.you,ids[0]);
 assert.deepEqual([...server.sockets.values()].map(v=>v.key),originalSockets);
 const g=await b.request('poll');assert.equal(g.you,ids[1]);assert.equal(g.mode,'football');assert.equal(g.code,code);assert.equal(g.host,false);
 assert.deepEqual(g.players.map(p=>p.id),ids);assert.equal(g.players[0].car,'fiesta');assert.equal(g.players[1].car,'mini');assert.ok(g.players.every(p=>!p.ready&&!p.continued));assert.deepEqual(g.players.map(p=>p.team),['red','blue']);
 await assert.rejects(a.request('start'),/ready up/);await assert.rejects(a.request('ready',racingReady()),/again in Car Football/);
 await ready(a);await ready(b);
 // Join via the main launcher, NOT the standalone football protocol.
 await assert.rejects(extra.request('join',racer('Old racer',{code})),/latest main Hancock Racing game/);
 await assert.rejects(extra.request('join',{name:'Standalone player',code,footballProtocol:1,car:'fiesta'}),/latest main Hancock Racing game/);
 const late=await c.request('join',upgraded('Late 3',{code,car:'midget',color:'#d44122'}));ids.push(late.you);
 assert.equal(late.integrated,true);assert.equal(late.mode,'football');assert.equal(late.phase,'lobby');assert.equal(late.code,code);assert.equal(late.you,ids[2]);assert.ok(late.players.every(p=>!p.ready));
 const last=await d.request('join',upgraded('Late 4',{code,car:'galaxy',color:'#657891'}));ids.push(last.you);assert.equal(last.players.length,4);assert.ok(last.players.every(p=>!p.ready));assert.equal(last.players.filter(p=>p.team==='red').length,2);
 await assert.rejects(extra.request('join',upgraded('Extra',{code})),/full/);
 await assert.rejects(b.request('return-lobby'),/Only the host/);
 await a.request('loadout',{car:'focus'});await b.request('loadout',{car:'p406'}); // football-only choices: original racing paint is preserved
 await a.request('config',{duration:60,teamSize:2});
 const clients=[a,b,c,d];for(const t of clients)await ready(t);
 let snap=await a.request('start');assert.equal(snap.phase,'match');assert.ok(snap.match.cars.every(q=>!q.bot));assert.equal(snap.match.cars.length,4);
 await assert.rejects(a.request('return-lobby'),/football team lobby/);
 const timer=finishFootball(server.room);snap=await a.request('poll');assert.equal(snap.phase,'results');assert.ok(snap.returnAt>snap.serverTime);assert.equal(snap.returnAt-snap.serverTime,10000);
 timer.jump(5000);assert.equal((await b.request('poll')).phase,'results');
 for(const t of clients){await assert.rejects(t.request('continue'),/Rematch is disabled/);assert.equal((await t.request('poll')).phase,'results')}
 await assert.rejects(a.request('reset'),/Rematch is disabled/);
 await assert.rejects(b.request('return-lobby'),/Only the host/);
 assert.ok((await a.request('poll')).players.every(p=>!Object.hasOwn(p,'continued')));
 await assert.rejects(a.request('start'),/locked/);await assert.rejects(a.request('return-lobby'),/football team lobby/);
 timer.jump(5500);const teamLobby=await b.request('poll');assert.equal(teamLobby.phase,'lobby');assert.equal(teamLobby.integrated,true);assert.equal(teamLobby.code,code);assert.ok(teamLobby.players.every(p=>!p.ready));assert.equal(teamLobby.match,null);assert.equal(teamLobby.you,ids[1]);
 for(const client of clients)assert.equal((await client.request('poll')).phase,'lobby');
 snap=await a.request('return-lobby');assert.equal(snap.mode,'online');assert.equal(snap.code,code);assert.equal(snap.track,'london');assert.equal(snap.laps,5);assert.equal(snap.maxPlayers,4);assert.equal(snap.phase,'lobby');assert.equal(snap.you,ids[0]);assert.equal(snap.host,true);assert.ok(snap.players.every(p=>!p.ready&&p.footballHandoff===1));
 const byName=Object.fromEntries(snap.players.map(p=>[p.name,p]));
 assert.equal(byName.Steve.car,'original');assert.equal(byName.Steve.color,'#12ab34');assert.equal(byName.Josie.car,'mini');assert.equal(byName.Josie.color,'#126598');assert.equal(byName.Josie.roofColor,'#e84b16');assert.equal(byName.Josie.stripeColor,'#000000');assert.equal(byName['Late 3'].car,'midget');assert.equal(byName['Late 3'].color,'#d44122');
 const returned=[];for(const client of clients)returned.push(await client.request('poll'));
 assert.deepEqual(returned.map(p=>p.you),ids);assert.ok(returned.every(p=>p.code===code&&p.track==='london'&&p.phase==='lobby'));
 for(const t of clients)await t.request('ready',racingReady('london',5));
 snap=await a.request('start');assert.equal(snap.phase,'race');assert.equal(snap.track,'london');
 }finally{h.cleanup()}
});
test('football starts only for upgraded main clients, old clients can still race normal circuits',async()=>{
 const h=harness();try{
 const a=h.make(),b=h.make();const first=await a.request('host',upgraded('Host',{track:'sunset',laps:1,maxPlayers:2}));
 await b.request('join',racer('Legacy guest',{code:first.code}));
 await a.request('config',{track:'football',laps:1});for(const t of [a,b])await t.request('ready',racingReady());
 await assert.rejects(a.request('start'),/latest game link before starting Car Football/);
 assert.equal((await a.request('poll')).mode,'online');
 await a.request('config',{track:'sunset',laps:1});for(const t of [a,b])await t.request('ready',racingReady('sunset',1));
 assert.equal((await a.request('start')).phase,'race');
 }finally{h.cleanup()}
});
test('2-player football lobby, automatic team return, safe fallback track and continued room identity',async()=>{
 const h=harness();try{
 const a=h.make(),b=h.make(),extra=h.make();
 const first=await a.request('host',upgraded('Host',{track:'football',laps:1,maxPlayers:2,car:'focus',color:'#537899'}));
 const b0=await b.request('join',upgraded('Guest',{code:first.code,car:'fiesta',color:'#b6ac22'}));
 for(const t of [a,b])await t.request('ready',racingReady());
 const f=await a.request('start');assert.equal(f.teamSize,1);assert.equal(f.phase,'lobby');
 await assert.rejects(extra.request('join',upgraded('Full',{code:first.code})),/full/);
 for(const t of [a,b])await ready(t);
 const m=await a.request('start');assert.equal(m.match.cars.length,2);
 const room=h.rooms.get(first.code).room;const timer=finishFootball(room);assert.equal((await a.request('poll')).phase,'results');timer.jump(11000);assert.equal((await a.request('poll')).phase,'lobby');
 const back=await a.request('return-lobby');assert.equal(back.track,'sunset');assert.equal(back.laps,3);assert.equal(back.code,first.code);assert.equal(back.you,first.you);assert.equal(back.maxPlayers,2);
 assert.equal((await b.request('poll')).you,b0.you);assert.ok(back.players.every(p=>!p.ready));
 }finally{h.cleanup()}
});
test('3-player integrated lobby retains host and other active players after disconnect; returns to motorway configuration',async()=>{
 const h=harness();try{
 const a=h.make(),b=h.make(),c=h.make();
 const first=await a.request('host',upgraded('Host',{track:'motorway',laps:1,maxPlayers:3,car:'fiesta'}));
 const b0=await b.request('join',upgraded('Guest',{code:first.code,car:'focus'}));await c.request('join',upgraded('Guest 2',{code:first.code,car:'clio'}));
 await a.request('config',{track:'football',laps:1});for(const t of [a,b,c])await t.request('ready',racingReady());
 const f=await a.request('start');assert.equal(f.teamSize,2);for(const t of [a,b,c])await ready(t);
 assert.equal((await a.request('start')).match.cars.filter(p=>p.bot).length,1);
 c.close();await pause();const room=h.rooms.get(first.code).room;const timer=finishFootball(room);
 const results=await a.request('poll');assert.equal(results.phase,'results');assert.equal(results.players.filter(p=>p.disconnected).length,1);timer.jump(11000);assert.equal((await a.request('poll')).phase,'lobby');
 const back=await a.request('return-lobby');assert.equal(back.code,first.code);assert.equal(back.track,'motorway');assert.equal(back.maxPlayers,3);assert.equal(back.laps,1);assert.equal(back.players.length,2);assert.equal(back.you,first.you);assert.equal((await b.request('poll')).you,b0.you);
 assert.ok(back.players.every(p=>!p.ready&&!p.disconnected&&p.motorwayProtocol===2));
 }finally{h.cleanup()}
});
test('standalone football retains original behavior and cannot migrate to racing lobby',async()=>{
 const h=harness();try{
 const a=h.make(),b=h.make();const f=await a.request('host',{name:'Host',car:'focus',footballProtocol:1,teamSize:1,duration:60});
 assert.equal(f.integrated,undefined);assert.equal(f.mode,'football');
 await assert.rejects(b.request('join',upgraded('Main launcher',{code:f.code})),/different game mode/);
 await assert.rejects(a.request('return-lobby'),/not an integrated/);
 await b.request('join',{name:'Guest',car:'fiesta',code:f.code,footballProtocol:1});
 for(const t of [a,b])await ready(t);assert.equal((await a.request('start')).phase,'match');
 const timer=finishFootball(h.rooms.get(f.code).room);let snap=await a.request('poll');assert.equal(snap.phase,'results');assert.ok(snap.returnAt>0);
 timer.jump(15000);assert.equal((await a.request('poll')).phase,'lobby');
 }finally{h.cleanup()}
});

test('integrated result automatically returns remaining host to team lobby after guests disconnect',async()=>{
 const h=harness();try{
 const a=h.make(),b=h.make();const first=await a.request('host',upgraded('Host',{track:'football',laps:1,maxPlayers:2}));
 await b.request('join',upgraded('Guest',{code:first.code}));
 for(const t of [a,b])await t.request('ready',racingReady());
 await a.request('start');for(const t of [a,b])await ready(t);await a.request('start');
 const room=h.rooms.get(first.code).room,timer=finishFootball(room);assert.equal((await a.request('poll')).phase,'results');
 b.close();await pause();timer.jump(30000);
 assert.equal((await a.request('poll')).phase,'lobby');assert.equal((await a.request('poll')).players.length,1);
 await assert.rejects(a.request('continue'),/Rematch is disabled/);
 const back=await a.request('return-lobby');assert.equal(back.phase,'lobby');assert.equal(back.mode,'online');assert.equal(back.players.length,1);assert.equal(back.code,first.code);
 }finally{h.cleanup()}
});

test('exhibition co-op automatically makes 2v2, fills opponents with bots and returns both teammates to the same lobby',async()=>{
 for(const team of ['red','blue']){
  const h=harness();try{
   const a=h.make(),b=h.make();const first=await a.request('host',upgraded('Co-op host',{track:'football',laps:1,maxPlayers:2}));
   const second=await b.request('join',upgraded('Co-op guest',{code:first.code}));
   for(const t of [a,b])await t.request('ready',racingReady());
   const entry=await a.request('start');assert.equal(entry.exhibitionCoop,true);assert.equal(entry.teamSize,1);
   for(const t of [a,b])await ready(t);
   const mover=team==='red'?b:a;const change=await mover.request('team',{team});
   assert.equal(change.teamSize,2);assert.ok(change.players.every(p=>p.team===team&&!p.ready));
   assert.equal(change.players.filter(p=>p.captain).length,1);assert.deepEqual(change.players.map(p=>p.number).sort(),[1,2]);
   await assert.rejects(a.request('config',{teamSize:1}),/each team/);
   await assert.rejects(a.request('start'),/ready up/);
   for(const t of [a,b])await ready(t);
   const started=await a.request('start');assert.equal(started.phase,'match');assert.equal(started.match.cars.length,4);
   assert.deepEqual(started.match.cars.filter(c=>!c.bot).map(c=>c.id).sort(),[first.you,second.you].sort());
   assert.ok(started.match.cars.filter(c=>!c.bot).every(c=>c.team===team));assert.ok(started.match.cars.filter(c=>c.bot).every(c=>c.team!==team));
   assert.deepEqual(started.match,(await b.request('poll')).match);
   const room=h.rooms.get(first.code).room,timer=finishFootball(room);assert.equal((await a.request('poll')).phase,'results');
   timer.jump(11000);const returned=await b.request('poll');assert.equal(returned.phase,'lobby');assert.equal(returned.code,first.code);assert.ok(returned.players.every(p=>p.team===team&&!p.ready));
   assert.equal(returned.teamSize,2);assert.equal((await a.request('return-lobby')).mode,'online');
  }finally{h.cleanup()}
 }
});
