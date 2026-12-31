import test from 'node:test';import assert from 'node:assert/strict';
import {FamilyRoom} from './worker.js';
import {createSocketTransport} from '../online-socket.js';
const TOKEN='A'.repeat(43),ID='00000000-0000-4000-8000-000000000001';
const profile={id:ID,username:'ChampionQA',unlocks:[],cupWins:0,garage:{}};
function harness({initialUnlocks=[]}={}){
 const rooms=new Map(),grants=[],scores=[],achievements=[],completions=new Set(),wins=new Set(),lasts=new Set();let motorwayBestOvertakes=0;const launches=new Set();
 const binding=fn=>({idFromName:x=>x,get:()=>({fetch:async(request,init)=>{const r=typeof request==='string'?new Request(request,init):request;return fn(new URL(r.url).pathname,await r.json())}})});
 const env={ACCOUNTS:binding((path,d)=>{
  if(path==='/verify')return Response.json(d.token===TOKEN?{ok:true,profile:{...profile,unlocks:[...initialUnlocks]}}:{ok:false},{status:d.token===TOKEN?200:401});
  if(path==='/record-circuit-launch-boost'){assert.equal(d.accountId,ID);assert.equal(d.mode,'online');assert.equal(d.track,'sunset');launches.add(d.eventId);return Response.json({ok:true,profile:{...profile,circuitLaunchBoosts:launches.size}})}
  if(path==='/grant'){assert.equal(d.accountId,ID);grants.push(d.cupResultId);return Response.json({ok:true,profile:{...profile,unlocks:['sunset-cup'],cupWins:1}})}
  if(path==='/grant-achievement'){assert.equal(d.accountId,ID);assert.ok(['football-10','football-25','football-wins-5'].includes(d.achievementId));achievements.push(d.achievementId);return Response.json({ok:true,profile:{...profile,unlocks:[...achievements]}})}
  if(path==='/record-race-completion'){assert.equal(d.accountId,ID);if(!completions.has(d.eventId)){assert.ok(!(d.wonCircuit&&d.lastCircuit));if(d.wonCircuit===true)wins.add(d.eventId);if(d.lastCircuit===true)lasts.add(d.eventId);if(Number.isSafeInteger(d.motorwayOvertakes))motorwayBestOvertakes=Math.max(motorwayBestOvertakes,d.motorwayOvertakes);completions.add(d.eventId)}return Response.json({ok:true,profile:{...profile,onlineRacesCompleted:completions.size,onlineCircuitWins:wins.size,circuitGpWins:wins.size,onlineCircuitLastPlaces:lasts.size,motorwayBestOvertakes,unlocks:[...(completions.size>=5?['metallic-paint']:[]),...(wins.size>=10?['circuit-wins-10','circuit-gp-wins-10']:[]),...(lasts.size>=5?['mr-bean-mini']:[]),...(motorwayBestOvertakes>=100?['motorway-overtakes-100']:[])]}})}
  throw Error(path)
 }),LEADERBOARDS:binding((path,d)=>{assert.equal(path,'/record');scores.push(d);return Response.json({ok:true,recorded:d.entries.length,achievementCandidates:d.entries.some(e=>e.category==='football_online_goals'&&e.value>=10)?[ID]:[],teamKitCandidates:d.entries.some(e=>e.category==='football_online_goals'&&e.value>=25)?[ID]:[],aygoCandidates:d.entries.some(e=>e.category==='football_online_wins')&&scores.flatMap(x=>x.entries).filter(e=>e.category==='football_online_wins').length>=5?[ID]:[]})})};
 class Socket{
  constructor(){this.readyState=0;this.listeners=new Map()}
  addEventListener(e,f){const a=this.listeners.get(e)||[];a.push(f);this.listeners.set(e,a)}
  emit(e,d={}){for(const f of this.listeners.get(e)||[])f(d)}
  send(data){if(this.readyState!==1)throw Error('closed');queueMicrotask(()=>this.peer.emit('message',{data}))}
  close(code=1000,reason=''){if(this.readyState===3)return;this.readyState=this.peer.readyState=3;queueMicrotask(()=>{this.emit('close',{code,reason});this.peer.emit('close',{code,reason})})}
 }
 class Client extends Socket{
  constructor(url){super();const code=new URL(url).pathname.split('/').pop();let room=rooms.get(code);if(!room){room=new FamilyRoom({},env);rooms.set(code,room)}const server=new Socket();this.peer=server;server.peer=this;server.readyState=1;room.attach(server,code);queueMicrotask(()=>{if(this.readyState!==3){this.readyState=1;this.emit('open')}})}
 }
 return{rooms,launches,grants,scores,achievements,completions,wins,lasts,make:()=>createSocketTransport({endpoint:'https://hancock-racing-relay.test.workers.dev',WebSocketClass:Client,timeout:1000}),cleanup(){for(const room of rooms.values())room.finish('Test complete')}}
}
const basic={mode:'online',name:'Spoofed',car:'mini',color:'#ff3333',track:'sunset',laps:1,tournamentProtocol:1,footballHandoff:1,motorwayProtocol:2,rosterVersion:8,skin:'sunset-cup',accountId:ID,accountUsername:'Spoofed'};
const pose={x:0,y:0,z:0,yaw:0,roll:0,progress:1,finished:true,bestLap:1000};
test('actual room consumes verified identity once, rewards only actual Cup winner, writes scored events once',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),dupe=h.make();
  const host=await a.request('host',{...basic,accountToken:TOKEN,tournamentEvents:[{track:'sunset',laps:1},{track:'london',laps:1}]});
  assert.equal(host.players[0].name,'ChampionQA');assert.equal(host.players[0].skin,'');assert.equal(host.players[0].registered,true);
  await assert.rejects(dupe.request('join',{...basic,code:host.code,accountToken:TOKEN}),/already in this room/);
  const joined=await b.request('join',{...basic,code:host.code,name:'Guest'});assert.equal(joined.players[1].skin,'');assert.equal(joined.players[1].registered,false);
  const server=h.rooms.get(host.code);
  let snapshot,clock;
  for(const track of ['sunset','london']){
   for(const c of [a,b])await c.request('ready',{ready:true,track,laps:1});
   const start=await a.request('start');clock=start.startAt+1000;server.room.clock=()=>clock;
   await a.request('poll',{round:start.round,state:pose});clock+=1000;snapshot=await b.request('poll',{round:start.round,state:pose});
   await new Promise(r=>setTimeout(r,5));await a.request('poll');
   if(track==='sunset'){assert.equal(h.grants.length,0);clock+=13000;await a.request('tournament-next')}
  }
  assert.equal(snapshot.tournament.finished,true);assert.equal(h.grants.length,1);assert.equal(h.scores.length,2);assert.ok(h.scores.flatMap(x=>x.entries).every(e=>e.accountId===ID&&e.username==='ChampionQA'));
  const result=await a.request('poll');assert.equal(result.tournament.reward?.unlocked,true);assert.deepEqual(result.accountUnlocks,['sunset-cup']);
  assert.equal((await b.request('poll')).tournament.reward,undefined);assert.equal(h.grants.length,1);assert.equal(h.scores.length,2);
  clock+=13000;await a.request('tournament-next');
  const paint=await a.request('loadout',{car:'mini',color:'#dd2222',skin:'sunset-cup'});assert.equal(paint.players.find(p=>p.id===paint.you).skin,'sunset-cup');
  const no=await b.request('loadout',{car:'mini',color:'#dd2222',skin:'sunset-cup'});assert.equal(no.players.find(p=>p.id===no.you).skin,'');
 }finally{h.cleanup()}
});

test('online football achievement is server granted after cumulative qualification; notification private and new skin accepted',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make();const first=await a.request('host',{...basic,track:'football',accountToken:TOKEN});
  await b.request('join',{...basic,code:first.code,name:'Guest'});const server=h.rooms.get(first.code);
  for(const c of [a,b])await c.request('ready',{ready:true,track:'football',laps:1});await a.request('start');
  for(const c of [a,b])await c.request('ready',{ready:true});await a.request('start');
  const room=server.room,me=room.match.cars.find(c=>c.id===first.you);me.goals=10;room.match.score[me.team]=10;let now=Date.now()+100;room.clock=()=>now;room.lastTick=now-50;room.match.remaining=.001;room.match.phase='play';
  await a.request('poll');await new Promise(r=>setTimeout(r,10));
  const done=await a.request('poll');assert.equal(done.phase,'results');assert.deepEqual(done.accountUnlocks,['football-10']);assert.equal((await b.request('poll')).accountUnlocks,undefined);
  assert.equal(h.achievements.length,1);assert.ok(h.scores[0].entries.some(e=>e.category==='football_online_goals'&&e.value===10));assert.equal(h.scores.length,1);
  now+=13000;await a.request('poll');const load=await a.request('loadout',{car:'mini',skin:'football-10'});assert.equal(load.players.find(p=>p.id===load.you).skin,'football-10');
  const denied=await b.request('loadout',{car:'mini',skin:'football-10'});assert.equal(denied.players.find(p=>p.id===denied.you).skin,'');assert.equal(h.achievements.length,1);
 }finally{h.cleanup()}
});

test('25 goal kit achievement is server granted after cumulative qualification; notification private and new skin accepted',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make();const first=await a.request('host',{...basic,track:'football',accountToken:TOKEN});
  await b.request('join',{...basic,code:first.code,name:'Guest'});const server=h.rooms.get(first.code);
  for(const c of [a,b])await c.request('ready',{ready:true,track:'football',laps:1});await a.request('start');
  for(const c of [a,b])await c.request('ready',{ready:true});await a.request('start');
  const room=server.room,me=room.match.cars.find(c=>c.id===first.you);me.goals=25;room.match.score[me.team]=25;let now=Date.now()+100;room.clock=()=>now;room.lastTick=now-50;room.match.remaining=.001;room.match.phase='play';
  await a.request('poll');await new Promise(r=>setTimeout(r,10));
  const done=await a.request('poll');assert.equal(done.phase,'results');assert.deepEqual(new Set(done.accountUnlocks),new Set(['football-10','football-25']));assert.equal((await b.request('poll')).accountUnlocks,undefined);
  assert.equal(h.achievements.length,2);assert.ok(h.scores[0].entries.some(e=>e.category==='football_online_goals'&&e.value===25));assert.equal(h.scores.length,1);
  now+=13000;await a.request('poll');const load=await a.request('loadout',{car:'mini',skin:'football-red-kit'});assert.equal(load.players.find(p=>p.id===load.you).skin,'football-red-kit');
  const denied=await b.request('loadout',{car:'mini',skin:'football-red-kit'});assert.equal(denied.players.find(p=>p.id===denied.you).skin,'');assert.equal(h.achievements.length,2);
 }finally{h.cleanup()}
});

test('five actual completed online races unlock metallic paint without wins; no extra count on repeated polls or football',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make();const host=await a.request('host',{...basic,accountToken:TOKEN,paintFinish:'metallic'});assert.equal(host.players[0].paintFinish,'standard');
  await b.request('join',{...basic,code:host.code,name:'Guest'});
  const server=h.rooms.get(host.code);let clock;
  for(let i=0;i<5;i++){
   for(const c of [a,b])await c.request('ready',{ready:true,track:'sunset',laps:1});const start=await a.request('start');clock=start.startAt+1000;server.room.clock=()=>clock;
   // Guest wins every race; authenticated racer finishes second.
   await b.request('poll',{round:start.round,state:pose});clock+=1000;await a.request('poll',{round:start.round,state:pose});
   await new Promise(r=>setTimeout(r,5));const done=await a.request('poll');await a.request('poll');
   assert.equal(h.completions.size,i+1);assert.equal(done.players.find(p=>p.id===done.you).finishPlace,2);
   assert.equal(done.accountUnlocks?.includes('metallic-paint')||false,i===4);
   for(const c of [a,b])await c.request('continue');
  }
  const paint=await a.request('loadout',{car:'mini',color:'#dd2222',paintFinish:'metallic'});assert.equal(paint.players.find(p=>p.id===paint.you).paintFinish,'metallic');
  const guest=await b.request('loadout',{car:'mini',color:'#dd2222',paintFinish:'metallic'});assert.equal(guest.players.find(p=>p.id===guest.you).paintFinish,'standard');
  assert.equal((await b.request('poll')).accountUnlocks,undefined);
 }finally{h.cleanup()}
});

test('five relay-confirmed online football wins unlock secret Aygo privately; guest cannot select',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make();const first=await a.request('host',{...basic,car:'aygo',track:'football',accountToken:TOKEN});
  assert.equal(first.players.find(p=>p.id===first.you).car,'mx5');
  await b.request('join',{...basic,car:'aygo',code:first.code,name:'Guest'});const server=h.rooms.get(first.code);
  for(const c of [a,b])await c.request('ready',{ready:true,track:'football',laps:1});await a.request('start');
  let now=Date.now();server.room.clock=()=>now;
  for(let i=0;i<5;i++){
   for(const c of [a,b])await c.request('ready',{ready:true});await a.request('start');
   const room=server.room,me=room.match.cars.find(c=>c.id===first.you);room.match.score[me.team]=1;me.goals=1;now+=100;room.lastTick=now-50;room.match.remaining=.001;room.match.phase='play';
   await a.request('poll');await new Promise(r=>setTimeout(r,10));const done=await a.request('poll');assert.equal(done.phase,'results');
   assert.equal(done.accountUnlocks?.includes('football-wins-5')||false,i===4);assert.equal((await b.request('poll')).accountUnlocks,undefined);
   now+=13000;await a.request('poll');
  }
  const pick=await a.request('loadout',{car:'aygo'});assert.equal(pick.players.find(p=>p.id===pick.you).car,'aygo');
  const deny=await b.request('loadout',{car:'aygo'});assert.equal(deny.players.find(p=>p.id===deny.you).car,'mx5');
  assert.equal(h.achievements.filter(x=>x==='football-wins-5').length,1);
 }finally{h.cleanup()}
});

test('ten online circuit wins and five genuine last-place finishes unlock only the earned car and exclusive livery',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),host=await a.request('host',{...basic,car:'impreza',accountToken:TOKEN,skin:'mr-bean-mini'});
  assert.equal(host.players[0].car,'mx5');assert.equal(host.players[0].skin,'');
  await b.request('join',{...basic,car:'impreza',code:host.code,name:'Guest'});const server=h.rooms.get(host.code);let clock;
  for(let i=0;i<15;i++){
   for(const c of server.sockets.values()){c.bucketAt=Date.now()-1100;c.count=0}
   for(const c of [a,b])await c.request('ready',{ready:true,track:'sunset',laps:1});
   const start=await a.request('start');clock=start.startAt+1000;server.room.clock=()=>clock;
   const order=i<10?[a,b]:[b,a];await order[0].request('poll',{round:start.round,state:pose});clock+=1000;await order[1].request('poll',{round:start.round,state:pose});
   await new Promise(r=>setTimeout(r,5));const done=await a.request('poll');await a.request('poll');
   assert.equal(h.wins.size,Math.min(i+1,10));assert.equal(h.lasts.size,Math.max(i-9,0));assert.equal(h.completions.size,i+1);
   assert.equal(done.accountUnlocks?.includes('circuit-wins-10')||false,i>=9);
   assert.equal(done.accountUnlocks?.includes('circuit-gp-wins-10')||false,i>=9);
   assert.equal(done.accountUnlocks?.includes('mr-bean-mini')||false,i===14);
   for(const c of [a,b])await c.request('continue');
  }
  const p=await a.request('loadout',{car:'impreza',color:'#1543a4',skin:'mr-bean-mini'});assert.equal(p.players.find(q=>q.id===p.you).car,'impreza');assert.equal(p.players.find(q=>q.id===p.you).skin,'');
  const bean=await a.request('loadout',{car:'mini',color:'#eeed1a',skin:'mr-bean-mini'});assert.equal(bean.players.find(p=>p.id===bean.you).skin,'mr-bean-mini');
  const deny=await b.request('loadout',{car:'impreza',color:'#eedd22',skin:'mr-bean-mini'});assert.equal(deny.players.find(p=>p.id===deny.you).car,'mx5');assert.equal(deny.players.find(p=>p.id===deny.you).skin,'');
 }finally{h.cleanup()}
});

test('Ferrari F40 entitlement survives real online handshakes, rejects guest claims and protects older roster peers',async()=>{
 const h=harness({initialUnlocks:['circuit-gp-wins-10']});try{
  const a=h.make(),b=h.make(),q=h.make();const host=await a.request('host',{...basic,car:'f40',rosterVersion:10,accountToken:TOKEN});
  assert.equal(host.players[0].car,'f40');assert.equal(host.players[0].rosterVersion,10);
  const join=await b.request('join',{...basic,code:host.code,name:'Guest',rosterVersion:9,car:'f40',unlocks:['circuit-gp-wins-10'],circuitGpWins:99});
  assert.equal(join.players.find(p=>p.id===join.you).car,'mx5');
  for(const c of [a,b])await c.request('ready',{ready:true,track:'sunset',laps:1});
  await assert.rejects(a.request('start'),/latest game link.*Ferrari F40/);
  await b.request('leave');await q.request('join',{...basic,code:host.code,rosterVersion:10,name:'Updated',car:'f40'});
  for(const c of [a,q])await c.request('ready',{ready:true,track:'sunset',laps:1});const started=await a.request('start');assert.equal(started.phase,'race');assert.equal(started.players.find(p=>p.id===started.you).car,'f40');assert.ok(started.players.every(p=>p.rosterVersion===10));
 }finally{h.cleanup()}
});

test('online Skyline award uses relay raw passedCars, not first-place multiplier or cumulative count; private progress and unlock',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),data={...basic,track:'motorway',motorwayProtocol:2,motorwayBonusVersion:1,rosterVersion:11};
  const host=await a.request('host',{...data,car:'skyline',accountToken:TOKEN});assert.equal(host.players[0].car,'mx5');
  await b.request('join',{...data,code:host.code,name:'Guest',car:'skyline',motorwayBestOvertakes:999,unlocks:['motorway-overtakes-100']});
  const server=h.rooms.get(host.code);
  for(const [raw,expected] of [[67,false],[99,false],[100,true]]){
   for(const c of server.sockets.values()){c.bucketAt=Date.now()-1100;c.count=0}
   for(const c of [a,b])await c.request('ready',{ready:true,track:'motorway',laps:1});
   const start=await a.request('start');let clock=start.startAt+180000;server.room.clock=()=>clock;
   await b.request('poll',{round:start.round,state:{score:0,elapsed:180000,distance:100,offset:0,speed:45,steer:0,finished:false}});
   const r=await a.request('poll',{round:start.round,state:{score:raw,elapsed:180000,distance:10000,offset:0,speed:60,steer:0,finished:true}});
   const me=r.players.find(p=>p.id===r.you);assert.equal(me.state.passedCars,raw);assert.ok(me.state.score>=raw);
   if(raw===67)assert.ok(me.state.score>=100,'weighted score crosses threshold before raw count');
   await new Promise(r=>setTimeout(r,5));
   const s=await a.request('poll');assert.equal(s.accountUnlocks?.includes('motorway-overtakes-100')||false,expected);assert.equal(s.accountMotorwayBestOvertakes,raw);
   const guest=await b.request('poll',{round:start.round,state:{score:0,elapsed:180000,distance:0,offset:0,speed:0,steer:0,finished:true}});
   assert.equal(guest.accountMotorwayBestOvertakes,undefined);assert.equal(guest.accountUnlocks,undefined);
   server.room.advance(server.room.returnAt);
  }
  const load=await a.request('loadout',{car:'skyline',color:'#aebbc3'});assert.equal(load.players.find(p=>p.id===load.you).car,'skyline');
  const no=await b.request('loadout',{car:'skyline',color:'#aebbc3'});assert.equal(no.players.find(p=>p.id===no.you).car,'mx5');
 }finally{h.cleanup()}
});

test('Skyline entitled player cannot start until all clients understand roster 11',async()=>{
 const h=harness({initialUnlocks:['motorway-overtakes-100']});try{
  const a=h.make(),b=h.make(),q=h.make(),host=await a.request('host',{...basic,car:'skyline',rosterVersion:11,accountToken:TOKEN});
  assert.equal(host.players[0].car,'skyline');assert.equal(host.players[0].rosterVersion,11);
  await b.request('join',{...basic,code:host.code,rosterVersion:10,name:'Old guest'});
  for(const c of [a,b])await c.request('ready',{ready:true,track:'sunset',laps:1});
  await assert.rejects(a.request('start'),/latest game link.*Nissan Skyline/);
  await b.request('leave');await q.request('join',{...basic,code:host.code,rosterVersion:11,name:'Updated'});
  for(const c of [a,q])await c.request('ready',{ready:true,track:'sunset',laps:1});
  const start=await a.request('start');assert.equal(start.phase,'race');assert.ok(start.players.every(p=>p.rosterVersion===11));
 }finally{h.cleanup()}
});

test('Model Y earned entitlement works through actual socket; old/guest forged launch fields never authorize',async()=>{
 const h=harness({initialUnlocks:['circuit-launch-boosts-20']});try{
  const a=h.make(),b=h.make(),modern={...basic,rosterVersion:11};
  const host=await a.request('host',{...modern,car:'modely',accountToken:TOKEN});
  assert.equal(host.players.find(p=>p.id===host.you).car,'modely');
  const guest=await b.request('join',{...modern,code:host.code,name:'Guest',car:'modely',circuitLaunchBoosts:20,unlocks:['circuit-launch-boosts-20'],launchSuccess:true});
  assert.equal(guest.players.find(p=>p.id===guest.you).car,'mx5');assert.equal(guest.accountCircuitLaunchBoosts,undefined);
  const load=await b.request('loadout',{car:'modely',color:'#ffffff',circuitLaunchBoosts:20,launchSuccess:true});assert.equal(load.players.find(p=>p.id===load.you).car,'mx5');
  for(const c of [a,b])await c.request('ready',{ready:true,track:'sunset',laps:1});
  const start=await a.request('start');assert.equal(start.phase,'race');assert.equal(start.players.find(p=>p.id===start.you).car,'modely');
  const result=await b.request('poll',{round:start.round,launchSuccess:true,circuitLaunchBoosts:99});
  assert.equal(result.accountUnlocks,undefined);assert.equal(result.accountCircuitLaunchBoosts,undefined);
 }finally{h.cleanup()}
});

test('actual circuit socket validates separate countdown edge, persists once and reports privately',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),host=await a.request('host',{...basic,accountToken:TOKEN});
  await b.request('join',{...basic,code:host.code,name:'Guest'});const relay=h.rooms.get(host.code);
  for(const c of [a,b])await c.request('ready',{ready:true,track:'sunset',laps:1});const start=await a.request('start');
  const state={x:0,y:0,z:0,yaw:0,roll:0,progress:0};
  const send=async(c,offset,extra,round=start.round)=>{relay.room.startAt=Date.now()-offset;return c.request('poll',{round,state:{...state,...extra}})};
  for(const c of [a,b])await send(c,-1000,{launchEvidence:{pressed:false,pressOffsetMs:null}});
  for(const c of [a,b])await send(c,-300,{launchEvidence:{pressed:true,pressOffsetMs:-400}});
  for(const c of [a,b])await send(c,100,{launchAttempt:{pressOffsetMs:-400,heldAtGreen:true}});
  await new Promise(r=>setTimeout(r,5));
  const done=await send(a,200,{launchAttempt:{pressOffsetMs:-400,heldAtGreen:true}});
  assert.equal(done.accountCircuitLaunchBoosts,1);assert.equal(h.launches.size,1);
  assert.equal((await send(b,300,{})).accountCircuitLaunchBoosts,undefined);
 }finally{h.cleanup()}
});
