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
test('Worker health, path, origin and upgrade validation',async()=>{
 const base='https://hancock-racing-relay.test.workers.dev';let r=await worker.fetch(new Request(base),{});assert.equal(r.status,200);const health=await r.json();assert.equal(health.service,'hancock-racing-relay');assert.equal(health.rosterVersion,13);assert.equal(health.footballDriveVersion,2);
 r=await worker.fetch(new Request(base+'/invalid'),{});assert.equal(r.status,404);r=await worker.fetch(new Request(base+'/v1/rooms/ABCDEFGH'),{});assert.equal(r.status,426);
 r=await worker.fetch(new Request(base+'/v1/rooms/ABCDEFGH',{headers:{Upgrade:'websocket',Origin:'https://other.test'}}),{});assert.equal(r.status,403);
 let selected;const ns={idFromName:c=>c,get:c=>{selected=c;return {fetch:()=>new Response('stub')}}};r=await worker.fetch(new Request(base+'/v1/rooms/ABCDEFGH',{headers:{Upgrade:'websocket',Origin:'https://smhancock.github.io'}}),{FAMILY_ROOMS:ns});assert.equal(selected,'ABCDEFGH');assert.equal(await r.text(),'stub');
 assert.equal(relayOrigin(base),base);assert.throws(()=>relayOrigin('https://evil.example'));assert.throws(()=>relayOrigin(base+'/path'));
});
test('four racers, ready, host authority, start, pose, finish, continue, host departure',async()=>{
 const h=harness();try{
 const a=h.make(),b=h.make(),c=h.make(),d=h.make(),e=h.make();const host=await a.request('host',racer('Steve',{track:'sunset',laps:1,maxPlayers:4}));const code=host.code;assert.equal(host.host,true);
 await assert.rejects(e.request('join',racer('Not found',{code:'ABCDEFGH'})),/Room not found/);
 for(const [t,n] of [[b,'Josie'],[c,'Family 3'],[d,'Family 4']]){const r=await t.request('join',racer(n,{code}));assert.equal(r.host,false)}
 await assert.rejects(e.request('join',racer('Extra',{code})),/Match full/);
 await assert.rejects(b.request('start',{}),/Only the host/);await assert.rejects(a.request('start',{}),/ready racers/);
 await assert.rejects(b.request('ready',{ready:true,track:'london',laps:1}),/Race settings changed/);
 for(const t of [a,b,c,d])await t.request('ready',ready);
 let snap=await a.request('start');assert.equal(snap.phase,'race');assert.equal(snap.players.length,4);
 const room=h.rooms.get(code).room;room.clock=()=>snap.startAt+5000;
 const state={x:1,y:0,z:2,yaw:0,roll:0,progress:1,finished:true,bestLap:2500};
 for(const t of [a,b,c,d])await t.request('poll',{round:snap.round,state});const result=await b.request('poll');assert.ok(result.returnAt);assert.deepEqual(result.players.map(p=>p.finishPlace),[1,2,3,4]);
 for(const t of [a,b,c,d])await t.request('continue');snap=await a.request('poll');assert.equal(snap.phase,'lobby');assert.ok(snap.players.every(p=>!p.ready));
 await a.request('leave');await pause();await assert.rejects(b.request('poll'),/Host left|disconnected/);
 }finally{h.cleanup()}
});
test('guest disconnect and private room isolation',async()=>{const h=harness();try{const a=h.make(),b=h.make(),c=h.make();const ra=await a.request('host',racer('A',{track:'cliff',laps:2,maxPlayers:2}));const rc=await c.request('host',racer('C',{track:'london',laps:3,maxPlayers:2}));assert.notEqual(ra.code,rc.code);await b.request('join',racer('B',{code:ra.code}));b.close();await pause();assert.equal((await a.request('poll')).players.length,1);assert.equal((await c.request('poll')).players.length,1);assert.equal((await c.request('poll')).track,'london');}finally{h.cleanup()}});
test('idle and rate limits close abusive connections',async()=>{const h=harness();try{const host=h.make();const r=await host.request('host',racer('A',{track:'sunset',laps:1}));const server=h.rooms.get(r.code);const ws=[...server.sockets.keys()][0];const client=server.sockets.get(ws);client.count=45;client.bucketAt=Date.now();await assert.rejects(host.request('poll'),/Too many game updates/);await pause();assert.equal(server.room,null);}finally{h.cleanup()}});

test('motorway survival works across four relay sockets, even when the host crashes first',async()=>{
 const h=harness();try{
  const clients=Array.from({length:4},()=>h.make());
  const host=await clients[0].request('host',racer('Host',{track:'motorway',laps:1,motorwayProtocol:2,car:'galaxy',color:'#45494c'}));
  for(let i=1;i<4;i++)await clients[i].request('join',racer('Guest '+i,{code:host.code,motorwayProtocol:2}));
  for(const client of clients)await client.request('ready',{ready:true,track:'motorway',laps:1});
  const start=await clients[0].request('start');
  assert.equal(start.track,'motorway');
  const room=h.rooms.get(host.code).room;let now=start.startAt+20000;room.clock=()=>now;
  const poll=(i,score,elapsed,finished)=>clients[i].request('poll',{round:start.round,state:{score,elapsed,finished,distance:elapsed*.045,offset:i-1,speed:45,steer:0}});
  let snap=await poll(0,7,10000,true);assert.equal(snap.returnAt,0);assert.equal(snap.players[0].finish,10000);
  snap=await poll(1,11,15000,false);assert.equal(snap.players[1].state.score,11);assert.equal(snap.players[1].finish,null);
  await poll(2,7,13000,true);await poll(3,5,18000,true);now+=10000;
  snap=await poll(1,11,25000,true);assert.deepEqual(snap.players.map(p=>p.finishPlace),[3,1,2,4]);assert.ok(snap.returnAt);
  for(const client of clients)await client.request('continue');
  snap=await clients[0].request('poll');assert.equal(snap.phase,'lobby');assert.ok(snap.players.every(p=>!p.ready));
 }finally{h.cleanup()}
});

test('Tiguan loadout and shared traffic capability survive the relay',async()=>{
 const h=harness();try{
 const a=h.make(),b=h.make();
 const host=await a.request('host',racer('Host',{track:'motorway',laps:1,motorwayProtocol:2,rosterVersion:7,car:'tiguan',color:'#bfc5c9'}));
 assert.equal(host.players[0].car,'tiguan');assert.equal(host.players[0].rosterVersion,7);
 await b.request('join',racer('Guest',{code:host.code,motorwayProtocol:2,rosterVersion:7}));
 const load=await b.request('loadout',{car:'tiguan',color:'#123456'});assert.equal(load.players.find(p=>p.id===load.you).car,'tiguan');
 for(const t of [a,b])await t.request('ready',{ready:true,track:'motorway',laps:1});
 const start=await a.request('start');assert.equal(start.phase,'race');assert.ok(start.players.every(p=>p.car==='tiguan'&&p.rosterVersion===7));
 }finally{h.cleanup()}
});

test('MG Midget with roster 8 survives real relay protocol; old clients must refresh for MG',async()=>{
 const h=harness();try{
 const a=h.make(),b=h.make(),c=h.make();
 const host=await a.request('host',racer('Host',{track:'motorway',laps:1,motorwayProtocol:2,rosterVersion:8,car:'midget',color:'#e84b16'}));
 assert.equal(host.players[0].car,'midget');assert.equal(host.players[0].rosterVersion,8);
 await b.request('join',racer('Old guest',{code:host.code,motorwayProtocol:2,rosterVersion:7}));
 for(const t of [a,b])await t.request('ready',{ready:true,track:'motorway',laps:1});
 await assert.rejects(a.request('start'),/latest game link to race the MG Midget/);
 await b.request('leave');
 const joined=await c.request('join',racer('Updated guest',{code:host.code,motorwayProtocol:2,rosterVersion:8}));
 assert.equal(joined.players[0].car,'midget');assert.equal(joined.players[0].color,'#e84b16');
 const load=await c.request('loadout',{car:'midget',color:'#123456'});assert.equal(load.players.find(p=>p.id===load.you).car,'midget');
 for(const t of [a,c])await t.request('ready',{ready:true,track:'motorway',laps:1});
 const start=await a.request('start');assert.equal(start.phase,'race');assert.ok(start.players.every(p=>p.car==='midget'&&p.rosterVersion===8));
 }finally{h.cleanup()}
});

test('strong draft is negotiated equally for all current clients, preserves legacy and leader scoring',async()=>{
 const h=harness();try{
 const a=h.make(),old=h.make(),b=h.make();
 const data={track:'motorway',laps:1,motorwayProtocol:2,motorwayBonusVersion:1,motorwayDraftVersion:2,rosterVersion:8};
 const host=await a.request('host',racer('Host',data));
 assert.equal(host.motorwayDraftVersion,1);
 const mixed=await old.request('join',racer('Old guest',{...data,code:host.code,motorwayDraftVersion:undefined}));
 assert.equal(mixed.motorwayDraftVersion,1);assert.equal(mixed.motorwayBonus,true);
 await old.request('leave');
 const joined=await b.request('join',racer('Updated guest',{...data,code:host.code}));
 assert.equal(joined.motorwayDraftVersion,2);assert.equal(joined.motorwayBonus,true);
 assert.ok(joined.players.every(p=>p.motorwayDraftVersion===2));
 for(const t of [a,b])await t.request('ready',{ready:true,track:'motorway',laps:1});
 const start=await a.request('start');assert.equal(start.motorwayDraftVersion,2);
 assert.equal(start.motorwayBonus,true);
 const room=h.rooms.get(host.code).room;room.clock=()=>start.startAt+1000;
 const snap=await b.request('poll',{round:start.round,state:{score:0,elapsed:1000,finished:false,distance:70,offset:1,speed:78.1,steer:0}});
 assert.equal(snap.players.find(p=>p.id===snap.you).state.speed,78.1);
 }finally{h.cleanup()}
});

test('motorway catch-up is enabled only when everyone supports it',async()=>{
 const h=harness();try{
  const a=h.make(),old=h.make(),b=h.make();
  const data={track:'motorway',laps:1,motorwayProtocol:2,motorwayBonusVersion:1,motorwayDraftVersion:2,motorwayCatchupVersion:1,rosterVersion:8};
  const host=await a.request('host',racer('Host',data));assert.equal(host.motorwayCatchup,false);
  const mixed=await old.request('join',racer('Old guest',{...data,code:host.code,motorwayCatchupVersion:undefined}));assert.equal(mixed.motorwayCatchup,false);
  await old.request('leave');const joined=await b.request('join',racer('Updated guest',{...data,code:host.code}));assert.equal(joined.motorwayCatchup,true);assert.ok(joined.players.every(p=>p.motorwayCatchupVersion===1));
  for(const t of [a,b])await t.request('ready',{ready:true,track:'motorway',laps:1});
  const start=await a.request('start');assert.equal(start.motorwayCatchup,true);
 }finally{h.cleanup()}
});

test('two circuit relay sockets receive identical car-to-car contact and do not repeat an unacknowledged hit',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),features={track:'sunset',laps:1,circuitContactVersion:1,rosterVersion:8};
  const host=await a.request('host',racer('Contact A',features));
  const guest=await b.request('join',racer('Contact B',{...features,code:host.code,car:'mini'}));
  await a.request('ready',ready);await b.request('ready',ready);
  const start=await a.request('start');assert.equal(start.circuitContacts,true);
  const room=h.rooms.get(host.code).room;let now=start.startAt+2000;room.clock=()=>now;
  const pose=(x,vx,ack=0)=>({x,y:0,z:0,yaw:0,roll:0,progress:.12,vx,vz:45,circuitContactAck:ack,circuitElapsed:now-start.startAt});
  await a.request('poll',{round:start.round,state:pose(0,8)});
  const both=await b.request('poll',{round:start.round,state:pose(1.1,0)});
  const hit=both.circuitContactEvents[0];assert.equal(hit.kind,'impact');
  const one=await a.request('poll');assert.deepEqual(one.circuitContactEvents,both.circuitContactEvents);
  assert.ok(hit.effects.find(e=>e.id===host.you).loss>hit.effects.find(e=>e.id===guest.you).loss);
  now+=65;await a.request('poll',{round:start.round,state:pose(0,8)});
  assert.equal((await b.request('poll',{round:start.round,state:pose(1.1,0)})).circuitContactEvents.length,1);
  now+=65;await a.request('poll',{round:start.round,state:pose(-4,0,hit.id)});const after=await b.request('poll',{round:start.round,state:pose(4,0,hit.id)});
  assert.equal(after.circuitContactEvents.length,1);
 }finally{h.cleanup()}
});

test('four Dunsfold sockets see the same validated cone event only until each acknowledges it, with race reset',async()=>{
 const {DUNSFOLD_RELAY_CONES}=await import('./dunsfold-room-cones.js');
 const h=harness();try{
  const clients=Array.from({length:4},()=>h.make()),features={track:'topgear',laps:1,topgearCircuit:1,dunsfoldConeVersion:1,circuitContactVersion:1,circuitFinishView:1,rosterVersion:13};
  const host=await clients[0].request('host',racer('Cone A',features));
  for(let i=1;i<4;i++)await clients[i].request('join',racer('Cone '+i,{...features,code:host.code}));
  for(const client of clients)await client.request('ready',{ready:true,track:'topgear',laps:1});
  const start=await clients[0].request('start');assert.equal(start.coneSync,true);assert.equal(start.coneEvents,undefined);
  const room=h.rooms.get(host.code).room;let now=start.startAt+1000;room.clock=()=>now;
  const cone=DUNSFOLD_RELAY_CONES[0],pose={x:cone.x,y:0,z:cone.z,yaw:0,roll:0,progress:cone.t,vx:40,vz:0};
  const event=[0,17,42,1000];const poll=(i,extra={})=>clients[i].request('poll',{round:start.round,state:pose,compactRace:1,...extra});
  const bad=await poll(0,{coneHits:[[-1,0,30,1000],[0,999,30,1000],[0,0,56,1000],[0,0,30,999999],[0,0,30,-1],[0,0,30,1000]] ,state:{...pose,x:cone.x+100}});
  assert.equal(bad.coneEvents,undefined);assert.equal((await poll(0,{round:start.round-1,coneHits:[event]})).coneEvents,undefined);
  const first=await poll(0,{coneHits:[event]});assert.equal(first.coneFrom,0);assert.deepEqual(first.coneEvents,[[0,17,42,now]]);
  for(let i=1;i<4;i++){const observed=await poll(i,{coneHits:i===1?[[0,127,55,1000]]:[]});assert.deepEqual(observed.coneEvents,first.coneEvents)}
  now+=90;
  for(let i=0;i<4;i++){const ack=await poll(i,{coneAck:1});assert.equal(ack.coneEvents,undefined);assert.equal(ack.coneFrom,undefined)}
  assert.equal(room.dunsfoldCones.events.length,1);
  const restored=await poll(3,{coneReplay:1});assert.deepEqual(restored.coneEvents,first.coneEvents);assert.equal((await poll(3)).coneEvents,undefined);
  // Delayed/out-of-order acknowledgments cannot replay event or erase it.
  assert.equal((await poll(0,{coneAck:0})).coneEvents,undefined);
  for(let i=0;i<4;i++)await poll(i,{state:{...pose,progress:1,finished:true},coneAck:1});
  for(const client of clients)await client.request('continue');
  for(const client of clients)await client.request('ready',{ready:true,track:'topgear',laps:1});
  const next=await clients[0].request('start');assert.equal(next.round,start.round+1);assert.equal(next.coneEvents,undefined);assert.equal(room.dunsfoldCones.events.length,0);
  now=next.startAt+1000;const newHit=await clients[2].request('poll',{round:next.round,state:pose,coneHits:[event]});assert.deepEqual(newHit.coneEvents,[[0,17,42,now]])
 }finally{h.cleanup()}
});

test('four Heathfield sockets share altitude-validated closure hits, acknowledge, reject cross-track IDs and reset',async()=>{
 const {HEATHFIELD_RELAY_CONES,DUNSFOLD_RELAY_CONES}=await import('./dunsfold-room-cones.js');
 const {heathfieldElevation}=await import('../heathfield-route.js');
 const h=harness();try{
  const clients=Array.from({length:4},()=>h.make()),features={track:'heathfield',laps:1,heathfieldCircuit:3,heathfieldConeVersion:1,dunsfoldConeVersion:1,circuitContactVersion:1,circuitFinishView:1,rosterVersion:13};
  const host=await clients[0].request('host',racer('Street cone A',features));
  for(let i=1;i<4;i++)await clients[i].request('join',racer('Street cone '+i,{...features,code:host.code}));
  for(const client of clients)await client.request('ready',{ready:true,track:'heathfield',laps:1});
  const start=await clients[0].request('start');assert.equal(start.coneSync,true);assert.equal(start.coneEvents,undefined);
  const room=h.rooms.get(host.code).room;let now=start.startAt+1000;room.clock=()=>now;
  const id=HEATHFIELD_RELAY_CONES.findIndex(c=>Math.abs(heathfieldElevation(c.x,c.z))>2);
  assert.ok(id>=0);const cone=HEATHFIELD_RELAY_CONES[id],pose={x:cone.x,y:heathfieldElevation(cone.x,cone.z),z:cone.z,yaw:0,roll:0,progress:.3,vx:40,vz:0};
  assert.ok(Math.abs(pose.y)>2);
  const event=[id,17,42,1000],poll=(i,extra={})=>clients[i].request('poll',{round:start.round,state:pose,compactRace:1,...extra});
  assert.equal((await poll(0,{coneHits:[event],state:{...pose,y:0}})).coneEvents,undefined);
  const foreign=DUNSFOLD_RELAY_CONES[0],bad=await poll(0,{coneHits:[[HEATHFIELD_RELAY_CONES.length,17,42,1000],event],state:{...pose,x:foreign.x,z:foreign.z,y:heathfieldElevation(foreign.x,foreign.z)}});
  assert.equal(bad.coneEvents,undefined);
  const first=await poll(0,{coneHits:[event]});assert.deepEqual(first.coneEvents,[[id,17,42,now]]);
  for(let i=1;i<4;i++)assert.deepEqual((await poll(i)).coneEvents,first.coneEvents);
  now+=90;
  for(let i=0;i<4;i++)assert.equal((await poll(i,{coneAck:1})).coneEvents,undefined);
  for(let i=0;i<4;i++)await poll(i,{state:{...pose,progress:1,finished:true},coneAck:1});
  for(const client of clients)await client.request('continue');
  for(const client of clients)await client.request('ready',{ready:true,track:'heathfield',laps:1});
  const next=await clients[0].request('start');assert.equal(next.round,start.round+1);assert.equal(next.coneEvents,undefined);assert.equal(room.dunsfoldCones.events.length,0);
 }finally{h.cleanup()}
});
