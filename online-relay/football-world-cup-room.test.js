import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{FamilyRoom} from './worker.js';
import {FootballRoom} from './football-room.js';
import {createSocketTransport} from '../online-socket.js';
import {worldCupNationUnlock,WORLD_CUP_FINISH_UNLOCK,WORLD_CUP_GOLD_UNLOCK,WORLD_CUP_ONLINE_CHAMPION} from '../world-cup-rewards.js';

const pause=()=>new Promise(r=>setTimeout(r,5));
const ids=['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'];
const tokens=['A'.repeat(43),'B'.repeat(43)];
const modern=(name,d={})=>({name,mode:'online',car:'fiesta',color:'#dd2222',track:'football',laps:1,maxPlayers:2,footballHandoff:1,footballTeamColourVersion:3,rosterVersion:9,motorwayProtocol:2,motorwayBonusVersion:1,motorwayDraftVersion:2,motorwayContactVersion:1,tournamentProtocol:1,...d});
class Socket{
 constructor(){this.readyState=0;this.listeners=new Map()}
 addEventListener(e,f){const a=this.listeners.get(e)||[];a.push(f);this.listeners.set(e,a)}
 emit(e,d={}){for(const f of this.listeners.get(e)||[])f(d)}
 send(data){if(this.readyState!==1)throw Error('closed');queueMicrotask(()=>this.peer.emit('message',{data}))}
 close(code=1000,reason=''){if(this.readyState===3)return;this.readyState=this.peer.readyState=3;queueMicrotask(()=>{this.emit('close',{code,reason});this.peer.emit('close',{code,reason})})}
}
function harness(){
 const rooms=new Map(),awards=[],profiles=ids.map((id,i)=>({id,username:'ChampionQA'+i,unlocks:[],cupWins:0,garage:{}}));
 const ACCOUNTS={idFromName:x=>x,get:()=>({fetch:async(request,init)=>{
  const r=typeof request==='string'?new Request(request,init):request,d=await r.json(),path=new URL(r.url).pathname;
  if(path==='/verify'){const profile=profiles[tokens.indexOf(d.token)];return Response.json(profile?{ok:true,profile}:{ok:false},{status:profile?200:401})}
  if(path==='/grant-achievement'){const profile=profiles.find(p=>p.id===d.accountId);assert.ok(profile);assert.ok(d.achievementId===WORLD_CUP_ONLINE_CHAMPION||/^world-cup-nation-/.test(d.achievementId));awards.push([d.accountId,d.achievementId]);profile.unlocks=[...new Set([...profile.unlocks,d.achievementId,WORLD_CUP_FINISH_UNLOCK,WORLD_CUP_GOLD_UNLOCK])];return Response.json({ok:true,profile})}
  throw Error(path)
 }})};
 class Client extends Socket{
  constructor(url){super();const code=new URL(url).pathname.split('/').pop();let room=rooms.get(code);if(!room){room=new FamilyRoom({}, {ACCOUNTS});rooms.set(code,room)}const server=new Socket();this.peer=server;server.peer=this;server.readyState=1;room.attach(server,code);queueMicrotask(()=>{if(this.readyState!==3){this.readyState=1;this.emit('open')}})}
 }
 return{rooms,awards,make:()=>createSocketTransport({endpoint:'https://hancock-racing-relay.test.workers.dev',WebSocketClass:Client,timeout:1000}),cleanup(){for(const room of rooms.values())room.finish('QA complete')}};
}
async function football(h,{registered=false,cup=false,versions=[3,3]}={}){
 const a=h.make(),b=h.make();
 const host=await a.request('host',modern('QA host',{footballTeamColourVersion:versions[0],...(registered?{accountToken:tokens[0]}:{}),...(cup?{tournamentEvents:['football','sunset']}:{})}));
 const guest=await b.request('join',modern('QA guest',{code:host.code,footballTeamColourVersion:versions[1],...(registered?{accountToken:tokens[1]}:{})}));
 for(const c of [a,b])await c.request('ready',{ready:true,track:'football',laps:1});
 const lobby=await a.request('start');assert.equal(lobby.phase,'lobby');
 return{a,b,host,guest,lobby,room:h.rooms.get(host.code).room};
}
async function begin(a,b){
 await a.request('ready',{ready:true});if(b)await b.request('ready',{ready:true});return a.request('start');
}
function finishMatch(room,red,blue){
 // Authoritative test fixture advances the real simulation clock to full time.
 // No score is ever accepted from a WebSocket client.
 let now=room.clock()+100;room.clock=()=>now;room.lastTick=now-50;room.match.remaining=.001;room.match.phase='play';room.match.overtime=red===blue;room.match.score={red,blue};
 return()=>{now+=16000};
}

test('integrated World Cup keeps room/code, compacts live snapshots, progresses three wins and privately grants the selected nation to both real teammates exactly once',async()=>{
 const h=harness();try{
  const {a,b,host,lobby,room}=await football(h,{registered:true});
  assert.equal(lobby.worldCupAvailable,true);assert.equal(lobby.worldCupSupported,true);assert.equal(lobby.worldCup,undefined);
  await assert.rejects(b.request('config',{worldCup:true,nation:'japan'}),/host/i);
  let setup=await a.request('config',{worldCup:true,nation:'brazil',duration:60});
  assert.equal(setup.teamSize,2);assert.equal(setup.worldCup.round,'Quarter-final');assert.equal(setup.worldCup.started,false);
  assert.equal(setup.worldCup.rounds[0].length,4);assert.ok(setup.players.every(p=>p.team==='red'));
  assert.equal(setup.players.filter(p=>p.captain).length,1);assert.ok(setup.players.every(p=>!p.ready));
  await a.request('ready',{ready:true});setup=await a.request('config',{worldCup:true,nation:'japan'});
  assert.ok(setup.players.every(p=>!p.ready));assert.equal(setup.teamColours.red,'japan');assert.equal(setup.teamColours.blue,setup.worldCup.opponent);
  await assert.rejects(b.request('team',{team:'blue'}),/World Cup teammates/);
  await assert.rejects(a.request('team-colour',{color:'brazil'}),/World Cup nation/);
  for(let i=0;i<3;i++){
   const game=await begin(a,b);
   assert.equal(game.worldCup.phase,'playing');assert.equal(game.worldCup.index,i);assert.equal(game.worldCup.started,true);assert.equal(game.worldCup.rounds,undefined);
   assert.equal(game.match.cars.length,4);assert.equal(game.match.cars.filter(c=>c.bot&&c.team==='blue').length,2);
   assert.equal(game.match.cars.filter(c=>!c.bot&&c.team==='red').length,2);assert.equal(room.match.difficulty,'world-cup');
   assert.equal(game.match.teamColours.red,'japan');
   await a.request('poll',{round:game.round,compactFootball:1,input:{steer:0,gas:0},score:{red:999,blue:0},winner:'red',worldCup:{phase:'champion'}});
   assert.equal(room.worldCup.phase,'playing');assert.equal(h.awards.length,0);
   const jump=finishMatch(room,2,1);let result=await a.request('poll');
   assert.equal(result.phase,'results');assert.equal(result.worldCup.lastResult.score[0],2);assert.equal(result.worldCup.played,i+1);
   assert.equal(result.worldCup.rounds[i].length,4/(2**i));
   await pause();result=await a.request('poll');
   if(i<2){
    assert.equal(result.worldCup.phase,'ready');assert.equal(result.worldCup.index,i+1);assert.equal(result.accountUnlocks,undefined);assert.equal(h.awards.length,0);
    jump();const next=await a.request('poll');assert.equal(next.phase,'lobby');assert.equal(next.code,host.code);assert.equal(next.teamColours.blue,next.worldCup.opponent);assert.ok(next.players.every(p=>!p.ready));
    await assert.rejects(a.request('config',{worldCup:false}),/locked/);
    await assert.rejects(a.request('config',{worldCup:true,nation:'brazil'}),/locked/);
    await assert.rejects(a.request('config',{duration:120}),/locked/);
   }else{
    assert.equal(result.worldCup.phase,'champion');assert.equal(result.worldCup.champion,'japan');assert.equal(result.worldCup.complete,true);
    const unlocks=[worldCupNationUnlock('japan'),WORLD_CUP_FINISH_UNLOCK,WORLD_CUP_GOLD_UNLOCK,WORLD_CUP_ONLINE_CHAMPION];
    assert.deepEqual(new Set(result.accountUnlocks),new Set(unlocks));
    assert.deepEqual(new Set((await b.request('poll')).accountUnlocks),new Set(unlocks));
    assert.deepEqual(h.awards.sort(),ids.flatMap(id=>[[id,worldCupNationUnlock('japan')],[id,WORLD_CUP_ONLINE_CHAMPION]]).sort());
    jump();const returned=await a.request('poll');assert.equal(returned.worldCup.phase,'champion');
    await assert.rejects(a.request('start'),/new World Cup/);
    const again=await a.request('config',{worldCup:true,nation:'brazil'});assert.equal(again.worldCup.played,0);assert.equal(again.worldCup.started,false);
    const exhibition=await a.request('config',{worldCup:false});assert.equal(exhibition.worldCup,undefined);assert.equal(exhibition.teamSize,1);assert.deepEqual(exhibition.players.map(p=>p.team),['red','blue']);
    assert.equal(h.awards.length,4);
   }
  }
 }finally{h.cleanup()}
});

test('World Cup draw requires replay, late joins rejected, loss means elimination with no rewards',async()=>{
 const h=harness();try{
  const {a,b,host,room}=await football(h,{registered:true});
  const setup=await a.request('config',{worldCup:true,nation:'england',duration:60});
  await begin(a,b);const jump=finishMatch(room,1,1);let drawn=await a.request('poll');
  assert.equal(drawn.worldCup.phase,'ready');assert.equal(drawn.worldCup.replay,true);assert.equal(drawn.worldCup.played,0);assert.equal(drawn.worldCup.opponent,setup.worldCup.opponent);
  jump();await a.request('poll');
  await assert.rejects(a.request('config',{worldCup:true,nation:'italy'}),/locked/);
  await assert.rejects(h.make().request('join',modern('Late guest',{code:host.code})),/already started/);
  const replay=await begin(a,b);assert.equal(replay.worldCup.phase,'playing');assert.equal(replay.worldCup.replay,false);
  const jumpAgain=finishMatch(room,0,2),lost=await a.request('poll');
  assert.equal(lost.worldCup.phase,'eliminated');assert.equal(lost.worldCup.complete,true);assert.notEqual(lost.worldCup.champion,'england');
  await pause();assert.equal(h.awards.length,0);assert.equal((await b.request('poll')).accountUnlocks,undefined);
  jumpAgain();await a.request('poll');assert.equal((await a.request('config',{worldCup:false})).worldCup,undefined);
 }finally{h.cleanup()}
});

test('World Cup compatibility gate, 2-player capacity, and Sunset Cup exclusion',async()=>{
 const h=harness();try{
  const mixed=await football(h,{versions:[3,2]});
  assert.equal(mixed.lobby.worldCupAvailable,false);assert.equal(mixed.lobby.worldCupSupported,false);
  await assert.rejects(mixed.a.request('config',{worldCup:true,nation:'england'}),/latest game/);
  const oldKit=await mixed.a.request('team-colour',{color:'england'});assert.equal(oldKit.teamColours.red,'england');
  await assert.rejects(mixed.a.request('team-colour',{color:'japan'}),/latest game|valid team kit/);
  const tour=await football(h,{cup:true});assert.equal(tour.lobby.worldCupAvailable,false);assert.equal(tour.lobby.exhibitionCoop,false);
  await assert.rejects(tour.a.request('config',{worldCup:true,nation:'england'}),/Sunset Cup/);
  const r=new FootballRoom('WORLD123',()=>1000,{teamSize:2});
  const reg=(name,version=3)=>({name,footballProtocol:1,footballTeamColourVersion:version,car:'fiesta'});
  r.register('a',reg('Host'),true);r.act('a','config',{worldCup:true,nation:'italy'});
  assert.throws(()=>r.register('old',reg('Old',2)),/latest game/);
  r.register('b',reg('Modern'));assert.throws(()=>r.register('c',reg('Third')),/full/);
 }finally{h.cleanup()}
});

test('disconnected World Cup teammate becomes AI and cannot receive championship reward; remaining human may continue and late join stays closed',async()=>{
 const h=harness();try{
  const {a,b,host,guest,room}=await football(h,{registered:true});
  await a.request('config',{worldCup:true,nation:'spain',duration:60});await begin(a,b);b.close();await pause();
  assert.equal(room.match.cars.find(c=>c.id===guest.you).bot,true);
  const firstJump=finishMatch(room,1,0);await a.request('poll');firstJump();const lobby=await a.request('poll');
  assert.equal(lobby.players.length,1);assert.equal(lobby.worldCup.phase,'ready');assert.equal(lobby.worldCup.started,true);
  await assert.rejects(h.make().request('join',modern('Late guest',{code:host.code})),/already started/);
  for(let i=0;i<2;i++){
   const match=await begin(a);assert.equal(match.match.cars.filter(c=>c.bot&&c.team==='red').length,1);
   const jump=finishMatch(room,2,0);await a.request('poll');jump();await a.request('poll');
  }
  await pause();assert.deepEqual(h.awards.sort(),[[ids[0],worldCupNationUnlock('spain')],[ids[0],WORLD_CUP_ONLINE_CHAMPION]].sort());
 }finally{h.cleanup()}
});

test('guest-only online World Cup allows co-op; abandoning a partly won series does not award a championship',async()=>{
 const h=harness();try{
  const {a,b,host,room}=await football(h);
  await a.request('config',{worldCup:true,nation:'portugal',duration:60});
  const start=await begin(a,b);assert.equal(start.match.cars.filter(c=>!c.bot&&c.team==='red').length,2);
  assert.ok(start.players.every(p=>!p.registered));
  const jump=finishMatch(room,1,0);await a.request('poll');jump();const lobby=await a.request('poll');
  assert.equal(lobby.worldCup.played,1);
  const back=await a.request('return-lobby');assert.equal(back.code,host.code);assert.equal(back.worldCup,undefined);assert.equal(back.mode,'online');assert.equal(h.awards.length,0);
 }finally{h.cleanup()}
});

test('relay advertises World Cup support',async()=>{
 const response=await worker.fetch(new Request('https://test.example/health'),{}),health=await response.json();assert.equal(health.footballWorldCupVersion,1);assert.equal(health.footballTeamColourVersion,3);
});

test('main multiplayer World Cup card entry creates a two-teammate room and hands off directly into the selected cup',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),c=h.make();
  const host=await a.request('host',modern('Host',{worldCupEntry:true,maxPlayers:4}));
  assert.equal(host.worldCupEntry,true);assert.equal(host.maxPlayers,2);assert.equal(host.track,'football');
  const guest=await b.request('join',modern('Guest',{code:host.code}));
  assert.equal(guest.worldCupEntry,true);assert.equal(guest.maxPlayers,2);
  await assert.rejects(c.request('join',modern('Third',{code:host.code})),/full/i);
  for(const s of [a,b])await s.request('ready',{ready:true,track:'football',laps:1});
  const lobby=await a.request('start'),peer=await b.request('poll');
  for(const s of [lobby,peer]){assert.equal(s.code,host.code);assert.equal(s.worldCup.nation,'england');assert.equal(s.worldCup.round,'Quarter-final');assert.equal(s.worldCupNationConfirmed,false);assert.ok(s.players.every(p=>p.team==='red'&&!p.ready))}
  assert.equal(peer.you,guest.you);assert.equal(lobby.you,host.you);
  const setup=await a.request('config',{worldCup:true,nation:'brazil',duration:60});assert.equal(setup.worldCup.nation,'brazil');
  const game=await begin(a,b);assert.equal(game.worldCup.phase,'playing');assert.equal(game.match.cars.filter(c=>!c.bot&&c.team==='red').length,2);
 }finally{h.cleanup()}
});
test('World Cup selection can be changed in main room; third human and Sunset events stay separate',async()=>{
 const h=harness();try{
  const a=h.make(),b=h.make(),c=h.make();
  const host=await a.request('host',modern('Host',{track:'sunset',laps:3,maxPlayers:4}));
  await b.request('join',modern('Guest',{code:host.code}));
  await c.request('join',modern('Third',{code:host.code}));
  await assert.rejects(a.request('config',{track:'football',laps:1,maxPlayers:2,worldCupEntry:true}),/two human/i);
  await c.request('leave');
  const selected=await a.request('config',{track:'football',laps:1,maxPlayers:2,worldCupEntry:true});assert.equal(selected.worldCupEntry,true);
  const ordinary=await a.request('config',{track:'football',laps:1,maxPlayers:4,worldCupEntry:false});assert.equal(ordinary.worldCupEntry,undefined);assert.equal(ordinary.maxPlayers,4);
  const cup=await a.request('tournament-config',{events:['football','sunset'],maxPlayers:4});assert.equal(cup.worldCupEntry,undefined);assert.ok(cup.tournament);
 }finally{h.cleanup()}
});

test('World Cup nation picker blocks readiness until host confirms; reselect resets readiness and locks after start',()=>{
 const room=new FootballRoom('NATION01',()=>1000,{teamSize:2,duration:60});
 const profile=n=>({name:n,car:'fiesta',footballProtocol:1,footballTeamColourVersion:3,rosterVersion:9});
 room.register('a',profile('Host'),true);room.register('b',profile('Guest'));
 let state=room.act('a','config',{worldCup:true,nation:'england',chooseNation:true});
 assert.equal(state.worldCupNationConfirmed,false);
 assert.throws(()=>room.act('b','config',{worldCup:true,nation:'japan'}),/host/i);
 assert.throws(()=>room.act('a','ready',{ready:true}),/confirm a nation/i);
 assert.throws(()=>room.act('b','ready',{ready:true}),/confirm a nation/i);
 state=room.act('a','config',{worldCup:true,nation:'japan'});
 assert.equal(state.worldCupNationConfirmed,true);assert.equal(state.worldCup.nation,'japan');
 room.act('a','ready',{ready:true});room.act('b','ready',{ready:true});
 state=room.act('a','config',{worldCup:true,nation:'japan',chooseNation:true});
 assert.equal(state.worldCupNationConfirmed,false);assert.ok(state.players.every(p=>!p.ready));
 state=room.act('a','config',{worldCup:true,nation:'brazil'});
 assert.equal(state.worldCupNationConfirmed,true);
 room.act('a','ready',{ready:true});room.act('b','ready',{ready:true});
 state=room.act('a','start',{});assert.equal(state.phase,'match');assert.equal(state.worldCup.nation,'brazil');
 assert.throws(()=>room.act('a','config',{worldCup:true,nation:'england',chooseNation:true}),/locked/i);
});
