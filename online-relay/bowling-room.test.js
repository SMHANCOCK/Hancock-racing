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
const ready={ready:true,track:'sunset',laps:1};
test('four Worker clients bowl simultaneously, see independent poses and replay, complete tenth frame and synchronized lobby return',async()=>{
 const h=harness();try{
 const cs=Array.from({length:4},()=>h.make());
 const host=await cs[0].request('host',racer('Bowler 1',{track:'bowling',laps:1,maxPlayers:4,bowlingVersion:15}));
 for(let i=1;i<4;i++)await cs[i].request('join',racer('Bowler '+(i+1),{code:host.code,bowlingVersion:15}));
 for(const c of cs)await c.request('ready',{ready:true,track:'bowling',laps:1});
 let r=await cs[0].request('start');const room=h.rooms.get(host.code).room,round=r.round;let now=r.startAt;room.clock=()=>now;
 for(const l of Object.values(room.bowlingMatch.lanes))l.frame=9;for(const fs of Object.values(room.bowlingMatch.frames))for(let i=0;i<9;i++)fs[i]=[10];
 const ids=r.bowling.order;
 now+=500;for(const c of cs)await c.request('poll',{round,bowlingDrive:{shot:1,from:0,runs:[[4,1],[0,1],[2,10],[4,18]]}});
 const spectator=await cs[2].request('poll',{round});assert.ok(ids.every(id=>spectator.bowling.lanes[id].drive.steps===30));
 now+=900;for(const c of cs)r=await c.request('poll',{round,bowlingDrive:{shot:1,from:30,runs:[[4,56],[0,20]]}});
 assert.ok(ids.every(id=>r.bowling.lanes[id].lastRoll.strike&&r.bowling.lanes[id].lastRoll.replay));assert.deepEqual((await cs[3].request('poll',{round})).bowling,r.bowling);
 for(let shot=2;shot<=3;shot++){
  now=Math.max(...Object.values(room.bowlingMatch.lanes).map(l=>l.readyAt));await cs[0].request('poll',{round});now+=1400;
  for(const c of cs)r=await c.request('poll',{round,bowlingDrive:{shot,from:0,runs:[[4,1],[0,1],[2,10],[4,74],[0,20]]}});
  assert.ok(ids.every(id=>r.bowling.lanes[id].serial===shot));
 }
 now=Math.max(...Object.values(room.bowlingMatch.lanes).map(l=>l.readyAt));r=await cs[0].request('poll',{round});assert.ok(r.bowling.finished);assert.equal(r.bowling.winners.length,4);assert.ok(r.returnAt);assert.deepEqual(Object.values(r.bowling.frames).map(fs=>fs[9]),Array.from({length:4},()=>[10,10,10]));
 for(const c of cs)await c.request('continue');const lobby=await cs[0].request('poll');assert.equal(lobby.phase,'lobby');assert.equal(lobby.code,host.code);assert.equal(lobby.players.length,4);
 }finally{h.cleanup()}
});
