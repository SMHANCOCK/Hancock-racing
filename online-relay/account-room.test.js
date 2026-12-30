import test from 'node:test';import assert from 'node:assert/strict';
import {FamilyRoom} from './worker.js';
import {createSocketTransport} from '../online-socket.js';
const TOKEN='A'.repeat(43),ID='00000000-0000-4000-8000-000000000001';
const profile={id:ID,username:'ChampionQA',unlocks:[],cupWins:0,garage:{}};
function harness(){
 const rooms=new Map(),grants=[],scores=[],achievements=[];
 const binding=fn=>({idFromName:x=>x,get:()=>({fetch:async(request,init)=>{const r=typeof request==='string'?new Request(request,init):request;return fn(new URL(r.url).pathname,await r.json())}})});
 const env={ACCOUNTS:binding((path,d)=>{
  if(path==='/verify')return Response.json(d.token===TOKEN?{ok:true,profile}:{ok:false},{status:d.token===TOKEN?200:401});
  if(path==='/grant'){assert.equal(d.accountId,ID);grants.push(d.cupResultId);return Response.json({ok:true,profile:{...profile,unlocks:['sunset-cup'],cupWins:1}})}
  if(path==='/grant-achievement'){assert.equal(d.accountId,ID);assert.equal(d.achievementId,'football-10');achievements.push(d.achievementId);return Response.json({ok:true,profile:{...profile,unlocks:['football-10']}})}
  throw Error(path)
 }),LEADERBOARDS:binding((path,d)=>{assert.equal(path,'/record');scores.push(d);return Response.json({ok:true,recorded:d.entries.length,achievementCandidates:d.entries.some(e=>e.category==='football_online_goals'&&e.value>=10)?[ID]:[]})})};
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
 return{rooms,grants,scores,achievements,make:()=>createSocketTransport({endpoint:'https://hancock-racing-relay.test.workers.dev',WebSocketClass:Client,timeout:1000}),cleanup(){for(const room of rooms.values())room.finish('Test complete')}}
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
