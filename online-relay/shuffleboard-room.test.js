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
test('four socket clients across Worker share active aim, shot, replay, and complete match with same room identity',async()=>{
 const h=harness();try{
 const clients=Array.from({length:4},()=>h.make());
 const host=await clients[0].request('host',racer('Red One',{track:'shuffleboard',laps:1,maxPlayers:4,shuffleboardVersion:9}));
 for(let i=1;i<4;i++)await clients[i].request('join',racer('Player '+i,{code:host.code,shuffleboardVersion:9}));
 for(const client of clients)await client.request('ready',{ready:true,track:'shuffleboard',laps:1});
 const teamLobby=await clients[0].request('start');assert.equal(teamLobby.phase,'shuffle-lobby');assert.ok(teamLobby.players.every(p=>!p.ready));
 for(const client of clients)await client.request('ready',{ready:true});
 const started=await clients[0].request('start'),server=h.rooms.get(host.code).room;let now=started.startAt;server.clock=()=>now;
 now+=500;
 const data={round:started.round,shuffleDrive:{shot:1,from:0,runs:[[4,1],[0,1],[4,28]]}};
 await clients[0].request('poll',data);
 const seen=await clients[1].request('poll',{round:started.round});assert.equal(seen.shuffleboard.drive.steps,30);assert.ok(seen.shuffleboard.drive.z<0);
 now+=3200;
 let r=await clients[0].request('poll',{round:started.round,shuffleDrive:{shot:1,from:30,runs:[[4,37],[0,6],[4,120]]}});
 assert.equal(r.shuffleboard.serial,1);assert.ok(r.shuffleboard.lastShot.carImpact);assert.equal(r.shuffleboard.lastShot.replay,true);
 assert.deepEqual((await clients[3].request('poll',{round:started.round})).shuffleboard,r.shuffleboard);
 server.shuffleMatch.scores.red=14;
 for(let i=1;i<8;i++){
  now=server.shuffleMatch.readyAt+5000;const turn=server.shuffleMatch.teams[i%2?'blue':'red'][Math.floor(i/2)%2];
  const client=clients[started.players.findIndex(p=>p.id===turn)];
  // Blue holds full throttle and overhits; red judges the power with coasting.
  const runs=i%2?[[4,1],[0,1],[4,150]]:[[4,1],[0,1],[4,65],[0,12],[4,100]];
  r=await client.request('poll',{round:started.round,shuffleDrive:{shot:i+1,from:0,runs}});
  assert.equal(r.shuffleboard.serial,i+1);
 }
 now=server.shuffleMatch.readyAt;r=await clients[0].request('poll',{round:started.round});
 assert.equal(r.shuffleboard.finished,true);assert.equal(r.shuffleboard.winner,'red');assert.ok(r.returnAt);
 for(const c of clients)await c.request('continue');
 r=await clients[0].request('poll');assert.equal(r.phase,'lobby');assert.equal(r.code,host.code);assert.deepEqual(r.players.map(p=>p.id),started.players.map(p=>p.id));
 }finally{h.cleanup()}
});
