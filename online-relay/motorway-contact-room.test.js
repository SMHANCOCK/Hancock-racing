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

const params={track:'motorway',laps:1,motorwayProtocol:2,motorwayContactVersion:1,footballHandoff:1,motorwayBonusVersion:1,motorwayDraftVersion:2,rosterVersion:8};
async function create(h,n=2,legacy=false){
 const clients=Array.from({length:n},()=>h.make());
 const host=await clients[0].request('host',racer('Host',params));
 for(let i=1;i<n;i++)await clients[i].request('join',racer('Guest '+i,{...params,code:host.code,...(legacy&&i===n-1?{motorwayContactVersion:undefined}:{})}));
 for(const client of clients)await client.request('ready',{ready:true,track:'motorway',laps:1});
 let start=await clients[0].request('start'),room=h.rooms.get(host.code).room,now=start.startAt+1000;
 room.clock=()=>now;
 return {clients,room,start,ids:start.players.map(p=>p.id),setTime:v=>now=start.startAt+v,advance:ms=>now+=ms,
  poll(i,overrides={},round=start.round){return clients[i].request('poll',{round,state:{score:0,elapsed:now-start.startAt,distance:50,offset:0,speed:45,steer:0,bump:0,braking:false,...overrides}})}};
}
test('two real WebSocket peers receive one side-contact event, directed shove, speed cost, no pose mutation, raw score and brake smoke flag',async()=>{
 const h=harness();try{
  const x=await create(h);assert.equal(x.start.motorwayContacts,true);assert.ok(x.start.players.every(p=>p.motorwayContactVersion===1));
  let snap=await x.poll(0,{offset:0,steer:4,score:7,bump:.5,braking:true});
  assert.deepEqual(snap.motorwayContactEvents,[]);
  snap=await x.poll(1,{offset:1,score:3,braking:false});
  const [e]=snap.motorwayContactEvents;assert.equal(snap.motorwayContactEvents.length,1);
  assert.equal(e.id,1);assert.equal(e.at,x.start.startAt+1000);assert.equal(e.round,x.start.round);
  assert.equal(e.axis,'side');assert.equal(e.attacker,x.ids[0]);assert.equal(e.victim,x.ids[1]);
  const a=e.effects.find(p=>p.id===x.ids[0]),b=e.effects.find(p=>p.id===x.ids[1]);
  assert.ok(a.dx<0&&a.dv<0&&a.dbump<0&&b.dx>0&&b.dbump>0&&b.stun>0&&Math.abs(b.dx)>Math.abs(a.dx));
  assert.equal(snap.players[0].state.offset,0);assert.equal(snap.players[0].state.speed,45);assert.equal(snap.players[0].state.bump,.5);assert.equal(snap.players[0].state.braking,true);
  assert.equal(snap.players[0].state.passedCars,7);assert.equal(snap.players[1].state.passedCars,3);assert.ok(snap.players.every(p=>p.finish===null));assert.equal(snap.returnAt,0);
  assert.deepEqual((await x.clients[0].request('poll')).motorwayContactEvents,[e]);
  // Duplicate/stale timestamps and the first cooldown cannot create a second event.
  await x.poll(0,{offset:0,steer:4,score:7,bump:.5});await x.poll(1,{offset:1,score:3});
  x.advance(100);await x.poll(0,{offset:0,steer:4,score:7});snap=await x.poll(1,{offset:1,score:3});assert.equal(snap.motorwayContactEvents.length,1);
  x.advance(450);snap=await x.poll(0,{offset:0,steer:4,score:7});assert.equal(snap.motorwayContactEvents.length,1,'stale opposite pose cannot cause contact');
  // Late old timestamp does not refresh the contact sample.
  snap=await x.poll(1,{offset:1,elapsed:1100,score:3});assert.equal(snap.motorwayContactEvents.length,1);
  snap=await x.poll(1,{offset:1,score:3});assert.equal(snap.motorwayContactEvents.length,2);assert.equal(snap.motorwayContactEvents[1].id,2);
  await assert.rejects(x.poll(0,{bump:6.1}),/contact bump/);await assert.rejects(x.poll(0,{braking:'true'}),/braking state/);
  x.advance(2600);assert.deepEqual((await x.clients[0].request('poll')).motorwayContactEvents,[]);
 }finally{h.cleanup()}
});
test('four peers receive the same independent side and rear collisions with all racers still eligible',async()=>{
 const h=harness();try{
  const x=await create(h,4);
  await x.poll(0,{distance:50,offset:0,steer:5});await x.poll(1,{distance:50,offset:1});
  await x.poll(2,{distance:100,offset:-3,speed:70});const snap=await x.poll(3,{distance:102,offset:-3,speed:40});
  assert.equal(snap.motorwayContactEvents.length,2);
  const [side,rear]=snap.motorwayContactEvents;assert.equal(side.axis,'side');assert.equal(rear.axis,'rear');assert.equal(rear.attacker,x.ids[2]);assert.equal(rear.victim,x.ids[3]);
  const [attacker,victim]=[rear.effects.find(p=>p.id===x.ids[2]),rear.effects.find(p=>p.id===x.ids[3])];assert.ok(attacker.dv<0&&victim.dv>0&&victim.ds>0);
  for(const client of x.clients){const s=await client.request('poll');assert.deepEqual(s.motorwayContactEvents,snap.motorwayContactEvents);assert.ok(s.players.every(p=>p.finish===null))}
  for(let i=0;i<4;i++)await x.poll(i,{finished:true});
  for(const c of x.clients)await c.request('continue');
  const lobby=await x.clients[0].request('poll');assert.equal(lobby.phase,'lobby');assert.deepEqual(lobby.motorwayContactEvents,[]);
  for(const c of x.clients)await c.request('ready',{ready:true,track:'motorway',laps:1});
  const next=await x.clients[0].request('start');assert.ok(next.round>x.start.round);assert.deepEqual(next.motorwayContactEvents,[]);
  x.room.clock=()=>next.startAt+1000;const state={score:0,elapsed:1000,distance:50,offset:0,speed:45,steer:4,bump:0,braking:false};
  await x.clients[0].request('poll',{round:next.round,state});
  const s=await x.clients[1].request('poll',{round:next.round,state:{...state,offset:1,steer:0}});
  assert.equal(s.motorwayContactEvents.length,1);assert.equal(s.motorwayContactEvents[0].round,next.round);assert.ok(s.motorwayContactEvents[0].id>rear.id);
 }finally{h.cleanup()}
});
test('old clients keep ghost behavior and regular motorway scoring',async()=>{
 const h=harness();try{
  const x=await create(h,2,true);assert.equal(x.start.motorwayContacts,false);
  await x.poll(0,{offset:0,steer:4,score:7});const s=await x.poll(1,{offset:1,score:3});
  assert.deepEqual(s.motorwayContactEvents,[]);assert.equal(s.players[0].state.passedCars,7);assert.equal(s.players[1].state.passedCars,3);
  assert.equal(s.players[1].motorwayContactVersion,0);assert.equal(s.players[1].state.bump,undefined);
 }finally{h.cleanup()}
});
test('different sample arrival times project onto common race time, future/stale packets cannot hit',async()=>{
 const h=harness();try{
  const x=await create(h);
  await x.poll(0,{distance:50,offset:0,steer:5,speed:45});
  x.advance(100);let s=await x.poll(1,{distance:54.5,offset:1.2,speed:45});
  assert.equal(s.motorwayContactEvents.length,1);assert.equal(s.motorwayContactEvents[0].axis,'side','old pose projected 4.5 metres forward, overlaps current pose');
  x.advance(500);await x.poll(0,{distance:70,offset:0,steer:5,elapsed:2400});
  s=await x.poll(1,{distance:70,offset:1,elapsed:2400});assert.equal(s.motorwayContactEvents.length,1,'future timestamp allowed in pose protocol but not for contact');
  x.advance(1000);s=await x.poll(0,{distance:70,offset:0,steer:5,elapsed:1400});assert.equal(s.motorwayContactEvents.length,1,'reordered pose cannot refresh contact');
 }finally{h.cleanup()}
});
test('health advertises contact capability and non-motorway never negotiates it',async()=>{
 const h=harness();try{
  const res=await worker.fetch(new Request('https://test.workers.dev/health'),{});assert.equal((await res.json()).motorwayContactVersion,1);
  const a=h.make(),b=h.make();const host=await a.request('host',racer('Host',{...params,track:'sunset'}));const s=await b.request('join',racer('Guest',{...params,code:host.code}));assert.equal(s.motorwayContacts,false);assert.deepEqual(s.motorwayContactEvents,[]);
 }finally{h.cleanup()}
});

test('swept rear contact cannot tunnel through a leading car at maximum relative speed',async()=>{
 const h=harness();try{
  const x=await create(h);
  await x.poll(0,{distance:50,offset:0,speed:85});
  let s=await x.poll(1,{distance:55.5,offset:0,speed:25});assert.equal(s.motorwayContactEvents.length,0);
  x.advance(100);s=await x.poll(0,{distance:58.5,offset:0,speed:85});
  assert.equal(s.motorwayContactEvents.length,1);const e=s.motorwayContactEvents[0];assert.equal(e.axis,'rear');assert.equal(e.attacker,x.ids[0]);assert.equal(e.victim,x.ids[1]);assert.ok(e.effects[0].dv<0&&e.effects[1].dv>0);
 }finally{h.cleanup()}
});

test('motorway capability, event sequence and same peer identities survive integrated football round trip',async()=>{
 const h=harness();try{
  const x=await create(h),[a,b]=x.clients;
  await x.poll(0,{offset:0,steer:4});const initial=await x.poll(1,{offset:1});
  assert.equal(initial.motorwayContactEvents.length,1);const oldId=initial.motorwayContactEvents[0].id;
  await x.poll(0,{finished:true});await x.poll(1,{finished:true});for(const c of x.clients)await c.request('continue');
  await a.request('config',{track:'football',laps:1,maxPlayers:4});
  for(const c of x.clients)await c.request('ready',{ready:true,track:'football',laps:1});
  const f=await a.request('start');assert.equal(f.integrated,true);
  const late=h.make(),old=h.make();
  const l=await late.request('join',racer('Late',{...params,code:f.code}));
  await old.request('join',racer('Old contact client',{...params,code:f.code,motorwayContactVersion:undefined}));
  const back=await a.request('return-lobby');assert.equal(back.code,f.code);assert.equal(back.track,'motorway');assert.deepEqual(back.players.slice(0,2).map(p=>p.id),x.ids);
  assert.deepEqual(back.players.map(p=>p.motorwayContactVersion),[1,1,1,0]);assert.equal(back.motorwayContacts,false);
  await old.request('leave');const lobby=await a.request('poll');assert.equal(lobby.motorwayContacts,true);assert.equal(lobby.players[2].id,l.you);
  for(const c of [a,b,late])await c.request('ready',{ready:true,track:'motorway',laps:1});
  const start=await a.request('start');assert.deepEqual(start.motorwayContactEvents,[]);const room=h.rooms.get(f.code).room;room.clock=()=>start.startAt+1000;
  const state={score:0,elapsed:1000,distance:50,offset:0,speed:45,steer:4,bump:0,braking:false};
  await a.request('poll',{round:start.round,state});const s=await b.request('poll',{round:start.round,state:{...state,offset:1,steer:0}});
  assert.equal(s.motorwayContactEvents.length,1);assert.ok(s.motorwayContactEvents[0].id>oldId);assert.equal(s.motorwayContactEvents[0].round,start.round);
 }finally{h.cleanup()}
});
test('solid protocol restores separation after a swept crossing, and acknowledged persistent contact separates without extra penalty',async()=>{
 const h=harness();try{
  const x=await create(h);for(const p of x.room.players.values())p.motorwayContactVersion=2;
  await x.poll(0,{distance:50,offset:0,speed:85,contactAck:0});
  await x.poll(1,{distance:55.5,offset:0,speed:25,contactAck:0});
  x.advance(100);let s=await x.poll(0,{distance:58.5,offset:0,speed:85,contactAck:0});
  const e=s.motorwayContactEvents[0],a=e.effects[0],b=e.effects[1];
  assert.equal(e.kind,'impact');assert.ok(a.dv<-24&&b.dv>0);assert.ok(58+b.ds-(58.5+a.ds)>3.59);assert.ok(85+a.dv<25+b.dv);
  x.advance(100);await x.poll(0,{distance:60,offset:0,speed:35,contactAck:0});s=await x.poll(1,{distance:61,offset:0,speed:35,contactAck:0});
  assert.equal(s.motorwayContactEvents.length,1,'unacknowledged raw samples do not cause repeated impulses');
  x.advance(100);await x.poll(0,{distance:65,offset:0,speed:35,contactAck:e.id});s=await x.poll(1,{distance:65.8,offset:0,speed:35,contactAck:e.id});
  const second=s.motorwayContactEvents.at(-1);assert.equal(second.kind,'separation');assert.ok(second.effects.every(v=>v.dv===0));assert.equal(s.players[0].state.contactAck,e.id);
 }finally{h.cleanup()}
});
