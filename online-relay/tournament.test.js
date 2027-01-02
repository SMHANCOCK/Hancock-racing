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

const profile=(name,extra={})=>racer(name,{tournamentProtocol:1,motorwayProtocol:2,motorwayBonusVersion:1,motorwayDraftVersion:2,motorwayContactVersion:1,footballHandoff:1,rosterVersion:8,...extra});
const standings=s=>Object.fromEntries(s.tournament.standings.map(x=>[x.name,x.points]));
async function readyStart(clients,track,laps){
 for(const c of clients)await c.request('ready',{ready:true,track,laps});
 return clients[0].request('start');
}
async function finishCircuit(h,code,clients,order,start){
 const room=h.rooms.get(code).room;let now=start.startAt+1000;room.clock=()=>now;
 let s;
 for(const i of order){now+=1000;s=await clients[i].request('poll',{round:start.round,state:{x:0,y:0,z:0,yaw:0,roll:0,progress:start.laps,finished:true,bestLap:1000}})}
 return {s,jump:ms=>now+=ms};
}
test('actual Worker RPC mixed circuit, motorway and football tournament: same room, ranks, frozen results, no duplicates and winner',async()=>{
 const h=harness();try{
  const clients=Array.from({length:4},()=>h.make()),[host,b,c,d]=clients;
  const initial=await host.request('host',profile('Steve',{track:'sunset',laps:1,tournamentEvents:[{track:'sunset',laps:1},'motorway','football','london']}));
  const code=initial.code;assert.equal(initial.tournament.phase,'setup');assert.equal(initial.tournament.events.length,4);
  for(const [i,name] of ['Josie','Edith','Evie'].entries())await clients[i+1].request('join',profile(name,{code}));
  const server=h.rooms.get(code),keys=[...server.sockets.values()].map(x=>x.key);
  let start=await readyStart(clients,'sunset',1);assert.equal(start.tournament.phase,'event');assert.ok(start.startAt-start.serverTime>=7400&&start.startAt-start.serverTime<=7500);const ids=start.players.map(x=>x.id);
  let {s,jump}=await finishCircuit(h,code,clients,[1,0,2,3],start);
  assert.equal(s.tournament.phase,'results');assert.equal(s.tournament.completed,1);assert.deepEqual(standings(s),{Josie:10,Steve:6,Edith:3,Evie:1});
  assert.equal(s.tournament.lastResult.placements[0].id,ids[1]);
  await assert.rejects(b.request('tournament-next'),/Only the host/);await assert.rejects(host.request('tournament-next'),/moment/);
  assert.equal(s.tournament.standingsAt-s.serverTime,7000);assert.equal(s.tournament.nextAt-s.tournament.standingsAt,5000);
  jump(7000);s=await b.request('poll');assert.equal(s.serverTime,s.tournament.standingsAt);
  await assert.rejects(host.request('tournament-next'),/moment/); // every player gets a standings dwell as well
  // Beyond normal 12-second circuit result timer still frozen, no duplicate points.
  jump(70000);for(const client of clients){s=await client.request('poll');assert.equal(s.phase,'race');assert.equal(s.tournament.completed,1)}
  s=await host.request('tournament-next');assert.equal(s.phase,'lobby');assert.equal(s.track,'motorway');assert.equal(s.tournament.index,1);assert.equal(s.tournament.phase,'ready');assert.deepEqual(s.players.map(p=>p.id),ids);assert.ok(s.players.every(p=>!p.ready));
  start=await readyStart(clients,'motorway',1);assert.ok(start.startAt-start.serverTime>=11900&&start.startAt-start.serverTime<=12000);
  let now=start.startAt+1000;server.room.clock=()=>now;
  for(const [i,score] of [8,2,12,5].entries()){
   now+=100;s=await clients[i].request('poll',{round:start.round,state:{score,elapsed:now-start.startAt,distance:30*i,offset:i*2,speed:45,steer:0,finished:true}})
  }
  assert.equal(s.tournament.completed,2);assert.deepEqual(standings(s),{Edith:13,Steve:12,Josie:11,Evie:4});
  now+=70000;assert.equal((await b.request('poll')).tournament.completed,2);
  s=await host.request('tournament-next');assert.equal(s.track,'football');assert.equal(s.phase,'lobby');assert.deepEqual(s.players.map(x=>x.id),ids);
  start=await readyStart(clients,'football',1);assert.equal(start.integrated,true);assert.equal(start.phase,'lobby');assert.equal(start.tournament.index,2);assert.deepEqual(start.players.map(x=>x.id),ids);
  await assert.rejects(host.request('return-lobby'),/Finish the tournament/);
  for(const client of clients)await client.request('ready',{ready:true});
  s=await host.request('start');assert.equal(s.phase,'match');assert.equal(s.match.phaseTime,6);assert.equal((await b.request('poll')).match.phase,'countdown');const football=server.room;let ft=now+50;football.clock=()=>ft;football.lastTick=ft-50;football.match.phase='play';football.match.score.red=2;football.match.score.blue=1;football.match.remaining=.001;
  s=await b.request('poll');assert.equal(s.phase,'results');assert.equal(s.tournament.completed,3);assert.deepEqual(standings(s),{Edith:23,Steve:22,Josie:17,Evie:10});assert.equal(s.tournament.lastResult.winnerTeam,'red');
  ft+=70000;assert.equal((await c.request('poll')).phase,'results');
  s=await host.request('tournament-next');assert.equal(s.track,'london');assert.equal(s.phase,'lobby');assert.deepEqual(s.players.map(x=>x.id),ids);assert.equal(s.tournament.index,3);
  assert.deepEqual([...server.sockets.values()].map(x=>x.key),keys);
  start=await readyStart(clients,'london',3);
  ({s,jump}=await finishCircuit(h,code,clients,[0,1,2,3],start));
  assert.equal(s.tournament.phase,'complete');assert.equal(s.tournament.finished,true);assert.deepEqual(standings(s),{Steve:32,Edith:26,Josie:23,Evie:11});assert.deepEqual(s.tournament.winners,[ids[0]]);
  jump(13000);s=await host.request('tournament-next');assert.equal(s.phase,'lobby');assert.equal(s.tournament,undefined);assert.equal(s.code,code);assert.deepEqual(s.players.map(x=>x.id),ids);
 }finally{h.cleanup()}
});
test('setup configure/cancel, older joins safely rejected, started roster locked and disconnected racer withdraws',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),c=h.make(),old=h.make();
  const initial=await a.request('host',profile('Steve',{track:'sunset',laps:1})),code=initial.code;
  await old.request('join',racer('Legacy',{code}));
  await assert.rejects(a.request('tournament-config',{events:['sunset','football']}),/latest game link/);
  await old.request('leave');await b.request('join',profile('Josie',{code}));
  await assert.rejects(b.request('tournament-config',{events:['sunset','football']}),/Only the host/);
  await assert.rejects(a.request('tournament-config',{events:['sunset','sunset']}),/different/);
  let s=await a.request('tournament-config',{events:['football','cliff']});assert.equal(s.track,'football');assert.equal(s.tournament.phase,'setup');
  s=await a.request('tournament-config',{events:[]});assert.equal(s.tournament,undefined);
  s=await a.request('tournament-config',{events:[{track:'sunset',laps:1},'football']});assert.equal(s.track,'sunset');
  await assert.rejects(old.request('join',racer('Legacy',{code})),/latest game link/);
  await c.request('join',profile('Edith',{code}));
  const start=await readyStart([a,b,c],'sunset',1);
  await assert.rejects(old.request('join',profile('Late',{code})),/Tournament already underway/);
  await assert.rejects(a.request('config',{track:'london',laps:3}),/during|locked/i);
  await c.request('leave');const result=await finishCircuit(h,code,[a,b],[0,1],start);s=result.s;
  assert.equal(s.tournament.standings.find(x=>x.name==='Edith').withdrawn,true);assert.equal(s.tournament.standings.find(x=>x.name==='Edith').lastPoints,0);
  result.jump(13000);s=await a.request('tournament-next');assert.equal(s.track,'football');
  await readyStart([a,b],'football',1);
  await b.request('leave');s=await a.request('poll');assert.equal(s.tournament.phase,'complete');assert.equal(s.tournament.reason,'not-enough-racers');
  s=await a.request('tournament-next');assert.equal(s.phase,'lobby');assert.equal(s.tournament,undefined);
 }finally{h.cleanup()}
});
test('football draw gives 8 each, scores cannot change after final disconnect',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make();const first=await a.request('host',profile('Steve',{track:'football',laps:1,tournamentEvents:['football','sunset']}));
  await b.request('join',profile('Josie',{code:first.code}));
  await readyStart([a,b],'football',1);for(const c of [a,b])await c.request('ready',{ready:true});await a.request('start');
  const f=h.rooms.get(first.code).room;let now=Date.now()+50;f.clock=()=>now;f.lastTick=now-50;f.match.phase='play';f.match.overtime=true;f.match.score.red=1;f.match.score.blue=1;f.match.remaining=.001;
  let s=await a.request('poll');assert.deepEqual(standings(s),{Josie:8,Steve:8});assert.equal(s.tournament.lastResult.winnerTeam,null);
  now+=13000;s=await a.request('tournament-next');assert.equal(s.track,'sunset');
  // A true two-way tie across the series is covered by the server model;
  // this race awards unequal actual finishing-place points.
  const start=await readyStart([a,b],'sunset',3);const r=await finishCircuit(h,first.code,[a,b],[0,1],start);s=r.s;assert.equal(s.tournament.finished,true);assert.deepEqual(standings(s),{Steve:18,Josie:14});
  const wins=s.tournament.winners;await b.request('leave');assert.deepEqual((await a.request('poll')).tournament.winners,wins);
 }finally{h.cleanup()}
});
test('equal cumulative point totals produce shared first rank and both champion IDs',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),clients=[a,b];
  const first=await a.request('host',profile('Steve',{track:'sunset',laps:1,tournamentEvents:[{track:'sunset',laps:1},{track:'london',laps:1}]})),code=first.code;
  await b.request('join',profile('Josie',{code}));
  let r=await finishCircuit(h,code,clients,[0,1],await readyStart(clients,'sunset',1));r.jump(13000);
  await a.request('tournament-next');r=await finishCircuit(h,code,clients,[1,0],await readyStart(clients,'london',1));
  assert.equal(r.s.tournament.finished,true);assert.deepEqual(standings(r.s),{Josie:16,Steve:16});
  assert.ok(r.s.tournament.standings.every(p=>p.rank===1));assert.equal(r.s.tournament.winners.length,2);
 }finally{h.cleanup()}
});

test('football first event pre-match withdrawal ends a zero-event tournament without a champion',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make();const first=await a.request('host',profile('Steve',{track:'football',laps:1,tournamentEvents:['football','sunset']}));
  await b.request('join',profile('Josie',{code:first.code}));
  await readyStart([a,b],'football',1);await b.request('leave');
  const s=await a.request('poll');assert.equal(s.phase,'lobby');assert.equal(s.tournament.finished,true);assert.equal(s.tournament.completed,0);assert.deepEqual(s.tournament.winners,[]);assert.equal(s.tournament.nextAt,0);
  const back=await a.request('tournament-next');assert.equal(back.phase,'lobby');assert.equal(back.tournament,undefined);assert.equal(back.code,first.code);
 }finally{h.cleanup()}
});

test('Cup standings carry actual latest event car, public cosmetics only, football team appearance, withdrawn last appearance',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),c=h.make(),clients=[a,b,c];
  const first=await a.request('host',profile('Steve',{track:'sunset',laps:1,car:'mini',color:'#228844',roofColor:'#ffffff',stripeColor:'#333333',footballTeamColourVersion:2,tournamentEvents:[{track:'sunset',laps:1},'football','motorway']})),code=first.code;
  const bj=await b.request('join',profile('Josie',{code,car:'focus',color:'#aabbcc',footballTeamColourVersion:2}));
  const cj=await c.request('join',profile('Edith',{code,car:'estate',color:'#113355',footballTeamColourVersion:2}));
  const assertVehicle=(s,id,expected)=>{const row=s.tournament.standings.find(p=>p.id===id);for(const [k,v] of Object.entries(expected))assert.deepEqual(row.vehicle[k],v,k);assert.ok(!Object.hasOwn(row.vehicle,'accountId')&&!Object.hasOwn(row.vehicle,'state')&&!Object.hasOwn(row.vehicle,'accountUsername'));return row.vehicle};
  assertVehicle(await a.request('poll'),first.you,{car:'mini',color:'#228844',roofColor:'#ffffff',stripeColor:'#333333'});
  let r=await finishCircuit(h,code,clients,[0,1,2],await readyStart(clients,'sunset',1));
  assertVehicle(r.s,bj.you,{car:'focus',color:'#aabbcc'});const old=assertVehicle(r.s,cj.you,{car:'estate',color:'#113355'});
  r.jump(13000);await a.request('tournament-next');
  let s=await readyStart(clients,'football',1);assert.equal(s.integrated,true);
  await a.request('loadout',{car:'mr2'});const redCaptain=s.players.find(p=>p.team==='red'&&p.captain);await (redCaptain.id===first.you?a:c).request('team-colour',{color:'england'});
  // Players 0 and 2 are red; after changing car/team kit, real football
  // model and shirt number must be recorded rather than the old road paint.
  for(const client of clients)await client.request('ready',{ready:true});
  s=await a.request('start');const football=h.rooms.get(code).room;
  let now=Date.now()+50;football.clock=()=>now;football.lastTick=now-50;football.match.phase='play';football.match.score.red=2;football.match.score.blue=1;football.match.remaining=.001;
  s=await a.request('poll');assert.equal(s.tournament.completed,2);
  const actual=s.match.cars.find(p=>p.id===first.you);assertVehicle(s,first.you,{car:'mr2',color:actual.color,teamLivery:true,team:'red',teamKitId:'england',number:actual.number});
  assert.equal(actual.color,'#ffffff');const lastThird=assertVehicle(s,cj.you,{teamLivery:true});
  now+=13000;s=await a.request('tournament-next');assert.equal(s.track,'motorway');
  await c.request('leave');await a.request('loadout',{car:'fiesta',color:'#b49922'});let started=await readyStart([a,b],'motorway',1);
  const road=h.rooms.get(code).room;let ms=started.startAt+1000;road.clock=()=>ms;
  for(const [i,client] of [a,b].entries()){ms+=100;s=await client.request('poll',{round:started.round,state:{score:3+i,elapsed:ms-started.startAt,distance:30*i,offset:i*2,speed:45,steer:0,finished:true}})}
  assert.equal(s.tournament.finished,true);assertVehicle(s,first.you,{car:'fiesta',color:'#b49922',teamLivery:undefined});
  assert.deepEqual(s.tournament.standings.find(p=>p.id===cj.you).vehicle,lastThird,'withdrawn final row retains last actual appearance');
  assert.equal(s.tournament.standings.find(p=>p.id===cj.you).withdrawn,true);
 }finally{h.cleanup()}
});

test('four current circuit clients may celebrate as long as needed before Cup standings',async()=>{
 const h=harness();try{
  const clients=Array.from({length:4},()=>h.make()),[host,b,c,d]=clients;
  const initial=await host.request('host',profile('A',{track:'sunset',laps:1,circuitFinishView:1,tournamentEvents:[{track:'sunset',laps:1},{track:'london',laps:1}]}));
  for(const [i,x] of [b,c,d].entries())await x.request('join',profile('Guest '+i,{code:initial.code,circuitFinishView:1}));
  const start=await readyStart(clients,'sunset',1);let {s,jump}=await finishCircuit(h,initial.code,clients,[0,1,2,3],start);
  assert.equal(s.manualCircuitResults,true);assert.equal(s.tournament.completed,1);
  jump(180000);for(const x of [host,b,c])s=await x.request('poll',{round:start.round,resultsViewed:true});
  await assert.rejects(host.request('tournament-next'),/Wait for all racers to view results/);
  s=await d.request('poll',{round:start.round,resultsViewed:true});assert.ok(s.players.every(p=>p.resultsViewed));
  const points=standings(s);assert.equal(points.A,10);
  s=await host.request('tournament-next');assert.equal(s.phase,'lobby');assert.equal(s.track,'london');assert.ok(s.players.every(p=>!p.ready&&!p.resultsViewed));assert.deepEqual(standings(s),points);
 }finally{h.cleanup()}
});

test('crowded active Cup polls omit repeated history only for opted-in clients; final authoritative standings remain complete',async()=>{
 const h=harness();try{
  const clients=Array.from({length:4},()=>h.make()),[host,...guests]=clients;
  const initial=await host.request('host',profile('QA Host',{track:'sunset',laps:1,tournamentEvents:['sunset','london','cliff','motorway','football']}));
  for(const [i,x] of guests.entries())await x.request('join',profile('QA '+i,{code:initial.code}));
  const start=await readyStart(clients,'sunset',3),server=h.rooms.get(initial.code),cup=server.tournament;
  // Deterministic fixture for the fifth round's worst-case history size,
  // without finishing/uploading any actual player scores.
  cup.index=4;cup.results=Array.from({length:4},(_,i)=>({index:i,track:cup.events[i].track,placements:start.players.map((p,j)=>({id:p.id,rank:j+1,points:[10,6,3,1][j],finish:100000+j*1000}))}));
  const legacy=await host.request('poll',{round:start.round}),lean=await host.request('poll',{round:start.round,compactCup:1});
  assert.equal(legacy.tournament.results.length,4);assert.ok(legacy.tournament.standings.length===4);assert.equal(lean.tournament.results,undefined);assert.equal(lean.tournament.standings,undefined);
  assert.deepEqual(lean.tournament.events,legacy.tournament.events);assert.equal(lean.tournament.index,4);assert.equal(lean.tournament.completed,4);assert.equal(lean.players.length,4);
  const before=JSON.stringify(legacy).length,after=JSON.stringify(lean).length;
  assert.ok(after<before*.75);console.log('Crowded late-Cup snapshot bytes',before,'→',after,'(',Math.round(100*(1-after/before))+'% smaller)');
  const room=server.room;room.clock=()=>start.startAt+110000;
  for(const x of clients)await x.request('poll',{round:start.round,compactCup:1,state:{x:0,y:0,z:0,yaw:0,roll:0,progress:start.laps,finished:true}});
  const done=await host.request('poll',{round:start.round,compactCup:1});
  assert.equal(done.tournament.phase,'complete');assert.equal(done.tournament.results.length,5);assert.equal(done.tournament.standings.length,4);assert.ok(done.tournament.winners.length>0);
 }finally{h.cleanup()}
});

test('Cup football rejects all-human co-op and does not auto-expand 1v1',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make();const first=await a.request('host',profile('Host',{track:'football',laps:1,maxPlayers:2,tournamentEvents:['football','sunset']}));
  await b.request('join',profile('Guest',{code:first.code}));
  const entry=await readyStart([a,b],'football',1);assert.equal(entry.exhibitionCoop,false);assert.equal(entry.teamSize,1);
  const s=await b.request('team',{team:'red'});assert.equal(s.teamSize,1);assert.ok(s.players.every(p=>p.team==='red'));
  for(const t of [a,b])await t.request('ready',{ready:true});
  await assert.rejects(a.request('start'),/both teams/);
  await b.request('team',{team:'blue'});for(const t of [a,b])await t.request('ready',{ready:true});
  const started=await a.request('start');assert.equal(started.phase,'match');assert.equal(started.match.cars.length,2);assert.ok(started.match.cars.every(p=>!p.bot));
 }finally{h.cleanup()}
});

test('Event Cup draws three party events, preserves four identities and freezes cumulative results across all party modes',async()=>{
 const {EVENT_CUP_TRACKS}=await import('../event-cup.js');
 const {BOWLING_DRIVE_VERSION}=await import('../bowling-drive.js');
 const caps={eventCupVersion:1,bombTagVersion:8,bowlingVersion:BOWLING_DRIVE_VERSION,shuffleboardVersion:9,footballTeamColourVersion:3};
 const seen=new Set();
 for(const rng of [0,.999]){
  const h=harness(),players=Array.from({length:4},()=>h.make()),host=players[0];
  try{
   const original=Math.random;let s;
   try{Math.random=()=>rng;s=await host.request('host',profile('Host',{...caps,track:'sunset',laps:1,tournamentType:'event',tournamentEvents:['sunset','london']}))}finally{Math.random=original}
   const code=s.code,schedule=s.tournament.events.map(e=>e.track);assert.equal(s.tournament.cupType,'event');assert.equal(schedule.length,3);assert.equal(new Set(schedule).size,3);assert.ok(schedule.every(t=>EVENT_CUP_TRACKS.includes(t)));schedule.forEach(t=>seen.add(t));
   for(let i=1;i<4;i++){const guest=await players[i].request('join',profile('Player '+i,{code,...caps}));assert.deepEqual(guest.tournament.events,s.tournament.events)}
   const server=h.rooms.get(code),ids=(await host.request('poll')).players.map(p=>p.id),keys=[...server.sockets.values()].map(c=>c.key);
   let expected=Object.fromEntries(ids.map(id=>[id,0]));
   for(let i=0;i<3;i++){
    const track=schedule[i];let start=await readyStart(players,track,1),room=server.room,now=Date.now()+9000;room.clock=()=>now;
    if(track==='shuffleboard'){
     assert.equal(start.phase,'shuffle-lobby');for(const p of players)await p.request('ready',{ready:true});
     start=await host.request('start');room.shuffleMatch.scores={red:14,blue:8};room.shuffleMatch.winner='red';room.shuffleMatch.finished=true;
     for(const id of ids)expected[id]+=room.shuffleMatch.teams.red.includes(id)?10:6;
    }else if(track==='football'){
     assert.equal(start.integrated,true);for(const p of players)await p.request('ready',{ready:true});start=await host.request('start');room=server.room;room.clock=()=>now;room.lastTick=now-100;room.match.phase='play';room.match.score.red=2;room.match.score.blue=1;room.match.remaining=.001;
     for(const p of room.players.values())expected[p.id]+=p.team==='red'?10:6;
    }else if(track==='bowling'){
     assert.equal(start.phase,'race');room.bowlingMatch.finished=true;
     for(let j=0;j<4;j++){const id=ids[j];room.bowlingMatch.frames[id]=Array.from({length:10},()=>[7-j,1]);room.bowlingMatch.lanes[id].finished=true;expected[id]+=[10,6,3,1][j]}
     room.bowlingMatch.winners=[ids[0]];
    }else {
     assert.equal(start.phase,'race');room.bombMatch.finished=true;room.bombMatch.winner=ids[0];room.bombMatch.carrier=null;
     for(const c of room.bombMatch.cars){c.place=ids.indexOf(c.id)+1;c.alive=c.id===ids[0];expected[c.id]+=[10,6,3,1][c.place-1]}
    }
    s=await host.request('poll');assert.equal(s.tournament.completed,i+1,track);assert.equal(s.tournament.phase,i===2?'complete':'results');assert.equal(s.tournament.reward,undefined);
    assert.deepEqual(Object.fromEntries(s.tournament.standings.map(p=>[p.id,p.points])),expected);
    for(const p of players){const r=await p.request('poll');assert.equal(r.tournament.completed,i+1);assert.deepEqual(r.tournament.standings,s.tournament.standings)}
    await assert.rejects(players[1].request('tournament-next'),/Only the host/);await assert.rejects(host.request('tournament-next'),/moment/);now+=70000;
    assert.equal((await host.request('poll')).tournament.completed,i+1);
    s=await host.request('tournament-next');assert.equal(s.phase,'lobby');assert.equal(s.code,code);assert.deepEqual(s.players.map(p=>p.id),ids);assert.deepEqual([...server.sockets.values()].map(c=>c.key),keys);
    if(i<2)assert.equal(s.track,schedule[i+1]);else assert.equal(s.tournament,undefined);
   }
  }finally{h.cleanup()}
 }
 assert.deepEqual([...seen].sort(),[...EVENT_CUP_TRACKS].sort());
});
