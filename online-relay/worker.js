import {Room,normalizeOnlineCode} from './room-state.js';
import {AccountStore,accountRoute,verifyAccount,grantCupReward,grantAchievement,recordRaceCompletion,recordCircuitLaunchBoost,PASSWORD_KDF} from './accounts.js';
import {observeCircuitLaunch,validCircuitTrack} from './circuit-launch-evidence.js';
import {LeaderboardStore,leaderboardRoute,recordOnlineResults,storedFootballAchievements} from './leaderboards.js';
import {authenticatedRegistration,permittedCar,permittedSkin,permittedPaintFinish,completedRaceParticipations,completedOnlineEntries} from './account-membership.js';
export {AccountStore,LeaderboardStore};
import {FootballRoom} from './football-room.js';
import {worldCupNationUnlock,WORLD_CUP_ONLINE_CHAMPION} from '../world-cup-rewards.js';
import {TournamentSeries,tournamentEvents,requireTournamentPlayers,TOURNAMENT_PROTOCOL} from './tournament.js';
import {drawEventCupEvents} from '../event-cup.js';

const ORIGIN='https://smhancock.github.io';
const IDLE_MS=30000,MAX_ROOM_MS=2*60*60*1000,MAX_SOCKETS=6;
const ACTIONS=new Set(['ready','loadout','poll','leave','continue','config','start','reset','team','team-colour','shuffle-return-lobby','return-lobby','tournament-config','tournament-next']);
const HOST_ACTIONS=new Set(['config','start','reset','shuffle-return-lobby','return-lobby','tournament-config','tournament-next']);
const roomCode=path=>{const m=/^\/v1\/rooms\/([A-Z0-9]{8})$/.exec(path);return m&&normalizeOnlineCode(m[1])};
const json=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'no-store','access-control-allow-origin':ORIGIN,'x-content-type-options':'nosniff'}});
const closeSocket=(ws,code=1000,reason='Room closed')=>{try{ws.close(code,reason)}catch{}};
// New clients can omit redundant per-driver capability flags in live racing
// packets. Keep identity, paint, rosterVersion (traffic selection), rank,
// contact acknowledgments and the complete authoritative pose unchanged.
export function compactLiveRaceSnapshot(result){
 if(result?.phase!=='race'||result.returnAt||!Array.isArray(result.players))return result;
 const players=result.players.map(({motorwayRaceVersion,motorwayProtocol,motorwayBonusVersion,motorwayDraftVersion,motorwayContactVersion,motorwayCatchupVersion,circuitContactVersion,footballHandoff,footballTeamColourVersion,tournamentProtocol,...live})=>live);
 return {...result,players};
}
function send(ws,message){try{ws.send(JSON.stringify(message));return true}catch{return false}}
function err(message,type){const e=Error(message);e.type=type;return e}

// No TURN provider, API key, IP address lookup or paid service. Each room has an
// isolated Durable Object, volatile state, a four-racer cap and a finite lifetime.
// The Free Workers plan enforces the account-wide usage ceiling at Cloudflare.
export default {async fetch(request,env){
 const url=new URL(request.url);
 const account=await accountRoute(request,env);if(account){
  if(account.ok&&env.LEADERBOARDS&&request.method==='POST'&&['/v1/accounts/profile','/v1/accounts/login','/v1/accounts/recover'].includes(url.pathname)){
   try{
    const data=await account.clone().json(),profile=data.profile;
    if(profile?.id&&['football-10','football-25','football-wins-5'].some(k=>!profile.unlocks?.includes(k))){
     for(const reward of await storedFootballAchievements(env,profile.id))if(!data.profile.unlocks.includes(reward)){const earned=await grantAchievement(env,profile.id,reward);if(earned)data.profile=earned}
     return Response.json(data,{status:account.status,headers:account.headers});
    }
   }catch{} // A leaderboard outage must not prevent account access.
  }
  return account;
 }
 const board=await leaderboardRoute(request,env);if(board)return board;
 if(request.method==='GET'&&(url.pathname==='/'||url.pathname==='/health'))return json({service:'hancock-racing-relay',version:4,rosterVersion:13,vehicleScaleVersion:1,topgearCircuit:1,heathfieldCircuit:4,circuitAssistVersion:1,dunsfoldConeVersion:1,heathfieldConeVersion:1,bombTagVersion:8,bowlingVersion:17,shuffleboardVersion:9,sharedMotorway:true,motorwayRaceVersion:1,motorwayMaxMph:200,motorwayBonusVersion:1,motorwayDraftVersion:2,motorwayContactVersion:1,motorwaySolidContactVersion:1,circuitContactVersion:1,circuitContactCompactVersion:1,performanceAuditVersion:1,cupEventIntroVersion:1,footballSkidKickoffVersion:1,footballLaunchTuneVersion:1,circuitFinishViewVersion:1,crowdedPayloadVersion:1,footballFlickTurnVersion:1,footballExhibitionCoopVersion:1,footballWorldCupVersion:1,worldCupEntryVersion:1,worldCupEliteVersion:1,worldCupNationPickerVersion:1,footballBallPathVersion:1,footballReplayWireVersion:1,footballLocalPredictionVersion:1,motorwayCatchupVersion:1,footballProtocol:1,footballHandoff:1,footballDriveVersion:2,footballTeamColourVersion:3,countryTeamKitsVersion:1,footballBallSnowVersion:1,tournamentProtocol:TOURNAMENT_PROTOCOL,eventCupVersion:1,tournamentResultsVersion:1,transport:'websocket',motorway:true,maxPlayers:4,accountVersion:env.ACCOUNTS?1:0,accountKdf:PASSWORD_KDF,leaderboardVersion:env.LEADERBOARDS?1:0,careerProfileVersion:1,circuitLaunchRewardVersion:1,metallicPaintVersion:1,teamKitAchievementVersion:1,aygoAchievementVersion:1,imprezaAchievementVersion:1,beanAchievementVersion:1});
 const code=roomCode(url.pathname);
 if(!code)return json({error:'Not found'},404);
 if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'WebSocket required'},426);
 if(request.headers.get('Origin')!==ORIGIN)return json({error:'Use the Hancock Racing game to connect.'},403);
 const stub=env.FAMILY_ROOMS.get(env.FAMILY_ROOMS.idFromName(code));
 return stub.fetch(request);
}};

export class FamilyRoom {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.room=null;this.sockets=new Map();this.createdAt=0;this.janitor=0;this.tournament=null;this.roomIds=new WeakMap();this.cupIds=new WeakMap();this.persistence=new Map();this.cupRewards=new WeakMap();this.cupWinCandidates=new Map();this.accountNotices=new Map();this.achievementCandidates=new Set();this.teamKitCandidates=new Set();this.aygoCandidates=new Set();this.worldCupCandidates=new Map();this.raceCompletions=new Map()}
 fetch(request){
  const code=roomCode(new URL(request.url).pathname);
  if(!code||request.headers.get('Origin')!==ORIGIN||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'Invalid connection'},403);
  this.sweep();
  if(this.sockets.size>=MAX_SOCKETS)return json({error:'Room connection limit reached'},429);
  const [client,server]=Object.values(new WebSocketPair());
  server.accept();this.attach(server,code);
  return new Response(null,{status:101,webSocket:client});
 }
 attach(ws,code){
  const now=Date.now(),client={code,key:crypto.randomUUID(),joined:false,last:now,bucketAt:now,count:0,lastId:0,account:null,authenticating:false};
  this.sockets.set(ws,client);
  ws.addEventListener('message',event=>this.message(ws,event.data));
  ws.addEventListener('close',()=>this.drop(ws));ws.addEventListener('error',()=>this.drop(ws));
  if(!this.janitor)this.janitor=setInterval(()=>this.sweep(),5000);
 }
 // Tournament transitions are isolated at the relay boundary so the
 // regular racing and football simulations, sockets and finish rules stay unchanged.
 tournamentSnapshot(result,{compactCup=false}={}){
  if(this.tournament&&this.room&&result?.players)this.tournament.record(this.room);
  this.persistCompletedResults();
  if(result?.players){
   const me=[...this.room.players.values()].find(p=>p.id===result.you);
   const notices=me?.accountId?this.accountNotices.get(me.accountId):null;
   if(notices?.size)result={...result,accountUnlocks:[...notices]};
   // This private progress summary comes from persisted account authority,
   // not the client's live score. It reaches only the signed-in player.
   const ownAccount=me?.accountId?[...this.sockets.values()].find(c=>c.account?.id===me.accountId)?.account:null;
   if(Number.isSafeInteger(ownAccount?.motorwayBestOvertakes))result={...result,accountMotorwayBestOvertakes:ownAccount.motorwayBestOvertakes};
   if(Number.isSafeInteger(ownAccount?.circuitLaunchBoosts))result={...result,accountCircuitLaunchBoosts:ownAccount.circuitLaunchBoosts};
   if(this.tournament){
    const tournament=this.tournament.snapshot(this.room,{compact:compactCup&&['race','match'].includes(result.phase)}),reward=this.cupRewards.get(this.tournament)?.get(result.you);
    if(reward)tournament.reward=reward;
    return {...result,tournament};
   }
  }
  return result;
 }
 // Persist only completed, relay-scored events, once per unique round.
 // No storage writes during physics frames. Failed writes can retry on the
 // next poll; the authority also deduplicates operation IDs across repeats.
 idFor(ids,obj){if(!ids.has(obj))ids.set(obj,crypto.randomUUID());return ids.get(obj)}
 persist(id,work,done){
  const old=this.persistence.get(id);if(old?.done||old?.pending||old?.retryAt>Date.now())return;
  const state={pending:true,done:false,retryAt:0};this.persistence.set(id,state);
  const promise=Promise.resolve().then(work).then(value=>{state.pending=false;state.done=true;done?.(value)},()=>{state.pending=false;state.retryAt=Date.now()+1500});
  this.ctx?.waitUntil?.(promise);
 }
 persistCompletedResults(){
  const room=this.room;if(!room)return;
  this.persistRaceParticipations(room);
  const entries=this.env.LEADERBOARDS?completedOnlineEntries(room):[];
  if(entries.length){
   const id=this.idFor(this.roomIds,room)+':'+room.round;
   this.persist('scores:'+id,()=>recordOnlineResults(this.env,id,entries),recorded=>{
    for(const id of recorded?.achievementCandidates||[])this.achievementCandidates.add(id);
    for(const id of recorded?.teamKitCandidates||[])this.teamKitCandidates.add(id);
    for(const id of recorded?.aygoCandidates||[])this.aygoCandidates.add(id);
    this.persistAchievements();
   })
  }
  this.collectWorldCupRewards(room);
  this.persistAchievements();
  const cup=this.tournament;
  if(this.env.ACCOUNTS&&cup&&cup.phase==='complete'&&!cup.reason&&cup.results.length===cup.events.length){
   const ranking=cup.snapshot(room),winners=new Set(ranking.winners),cupType=cup.cupType==='event'?'event':'sunset',cupId=cupType==='event'&&cup.cupId?cup.cupId:this.idFor(this.cupIds,cup);
   if(!this.cupRewards.has(cup))this.cupRewards.set(cup,new Map());
   for(const p of room.players.values()){
    if(!p.accountId||p.disconnected||!winners.has(p.id))continue;
    const id='cup:'+cupType+':'+cupId+':'+p.accountId;
    if(!this.persistence.get(id)?.done&&!this.cupWinCandidates.has(id))this.cupWinCandidates.set(id,{cup,cupId,cupType,accountId:p.accountId,playerId:p.id});
   }
  }
  // Retry a transient account save even if the host has already advanced
  // from the final standings to the next lobby.
  for(const [id,entry] of this.cupWinCandidates){
   this.persist(id,async()=>{const saved=await grantCupReward(this.env,entry.accountId,entry.cupId,entry.cupType);if(!saved)throw Error('Account unavailable');return saved},profile=>{
    const event=entry.cupType==='event';
    this.cupWinCandidates.delete(id);this.cupRewards.get(entry.cup)?.set(entry.playerId,event?{eventCupWin:true}:{skin:'sunset-cup',unlocked:true});
    this.applyAccountUnlock(entry.accountId,event?null:'sunset-cup',profile);
   });
  }
 }
 // Observe only bounded countdown evidence on authenticated circuit polls.
 observeLaunch(c,msg,now){
  const room=this.room,p=room?.players.get(c.key),pose=msg.data.state;
  if(!this.env.ACCOUNTS||!c.account||p?.accountId!==c.account.id||p.disconnected||room.kind==='football'||room.mode!=='online'||!validCircuitTrack(room.track)||room.phase!=='race'||msg.action!=='poll'||msg.data.round!==room.round||!pose||p.finish!==null)return;
  if(!pose.launchEvidence&&!pose.launchAttempt)return;
  const eventId=this.idFor(this.roomIds,room)+':'+room.round;
  if(c.launch?.id!==eventId)c.launch={id:eventId,state:null};
  const {state,success}=observeCircuitLaunch(c.launch.state,room.startAt,now,pose);c.launch.state=state;
  if(success)c.launchPending={eventId,accountId:p.accountId,track:room.track};
 }
 persistLaunch(c){
  const pending=c.launchPending;if(!pending)return;
  this.persist('launch:'+pending.eventId+':'+pending.accountId,async()=>{
   const profile=await recordCircuitLaunchBoost(this.env,pending.accountId,pending.eventId,{mode:'online',track:pending.track});
   if(!profile)throw Error('Account unavailable');return profile;
  },profile=>{if(c.launchPending===pending)c.launchPending=null;this.applyAccountUnlock(pending.accountId,null,profile)});
 }
 // Each racer's own finish counts once; they do not need podium place
 // or to wait for the other players. Motorway elimination is a finish.
 persistRaceParticipations(room){
  if(!this.env.ACCOUNTS)return;
  const accounts=completedRaceParticipations(room);
  if(accounts.length){
   const eventId=this.idFor(this.roomIds,room)+':'+room.round;
   for(const entry of accounts){const id='participation:'+eventId+':'+entry.accountId;if(!this.persistence.get(id)?.done&&!this.raceCompletions.has(id))this.raceCompletions.set(id,{...entry,eventId})}
  }
  for(const [id,entry] of this.raceCompletions){
   this.persist(id,async()=>{const profile=await recordRaceCompletion(this.env,entry.accountId,entry.eventId,entry.wonCircuit,entry.lastCircuit,entry.motorwayOvertakes);if(!profile)throw Error('Account unavailable');return profile},profile=>{
    this.raceCompletions.delete(id);
    this.applyAccountUnlock(entry.accountId,null,profile);
   });
  }
 }
 // Championship rewards are earned only by the actual connected human
 // teammates who completed all three World Cup rounds. Simulated bracket
 // results and any client-provided outcome or flag can never nominate them.
 collectWorldCupRewards(room){
  if(!this.env.ACCOUNTS||room.kind!=='football'||room.phase!=='results'||room.match?.phase!=='finished'||room.match.winner!=='red')return;
  const cup=room.worldCup,achievement=worldCupNationUnlock(cup?.nation);
  if(!achievement||!room.worldCupStarted||cup.phase!=='champion'||cup.played!==3||cup.champion!==cup.nation)return;
  for(const p of room.players.values()){
   if(!p.accountId||p.disconnected||p.team!=='red'||!room.match.cars.some(c=>c.id===p.id&&c.team==='red'&&!c.bot))continue;
   // Both winners' existing national rewards and the distinct online-only
   // cosmetic are persisted through the same authenticated, idempotent path.
   for(const award of [achievement,WORLD_CUP_ONLINE_CHAMPION]){
    const key='achievement:'+p.accountId+':'+award;
    if(!this.persistence.get(key)?.done&&!this.worldCupCandidates.has(key))this.worldCupCandidates.set(key,{accountId:p.accountId,achievement:award});
   }
  }
 }
 // Achievement candidates are read from the relay-owned cumulative
 // online leaderboard, not from a browser-provided score.
 persistAchievements(){
  if(!this.env.ACCOUNTS)return;
  for(const [key,{accountId,achievement}] of this.worldCupCandidates){
   this.persist(key,async()=>{const profile=await grantAchievement(this.env,accountId,achievement);if(!profile)throw Error('Account unavailable');return profile},profile=>{
    this.applyAccountUnlock(accountId,achievement,profile);this.worldCupCandidates.delete(key);
   });
  }
  for(const [achievement,candidates] of [['football-10',this.achievementCandidates],['football-25',this.teamKitCandidates],['football-wins-5',this.aygoCandidates]])for(const id of candidates){
   this.persist('achievement:'+id+':'+achievement,async()=>{const profile=await grantAchievement(this.env,id,achievement);if(!profile)throw Error('Account unavailable');return profile},profile=>{
    this.applyAccountUnlock(id,achievement,profile);candidates.delete(id);
   });
  }
 }
 applyAccountUnlock(id,skin,profile){
  for(const c of this.sockets.values()){
   if(c.account?.id!==id)continue;
   for(const reward of new Set([...(profile.unlocks||[]),...(skin?[skin]:[])]))if(!c.account.unlocks?.includes(reward)){
    if(!this.accountNotices.has(id))this.accountNotices.set(id,new Set());
    this.accountNotices.get(id).add(reward);
   }
   c.account={...c.account,unlocks:[...new Set([...(c.account.unlocks||[]),...(profile.unlocks||[]),...(skin?[skin]:[])])],cupWins:Math.max(c.account.cupWins||0,profile.cupWins||0),eventCupWins:Math.max(c.account.eventCupWins||0,profile.eventCupWins||0),onlineRacesCompleted:Math.max(c.account.onlineRacesCompleted||0,profile.onlineRacesCompleted||0),onlineCircuitWins:Math.max(c.account.onlineCircuitWins||0,profile.onlineCircuitWins||0),circuitGpWins:Math.max(c.account.circuitGpWins||0,profile.circuitGpWins||0),motorwayBestOvertakes:Math.max(c.account.motorwayBestOvertakes||0,profile.motorwayBestOvertakes||0),circuitLaunchBoosts:Math.max(c.account.circuitLaunchBoosts||0,profile.circuitLaunchBoosts||0),onlineCircuitLastPlaces:Math.max(c.account.onlineCircuitLastPlaces||0,profile.onlineCircuitLastPlaces||0)};
  }
 }
 configureTournament(key,data){
  if(this.room.kind==='football'||this.room.phase!=='lobby'||this.tournament?.locked)throw Error('Tournament events can only be chosen before the first event.');
  if(data.tournamentType!=='event'&&(data.events===null||Array.isArray(data.events)&&data.events.length===0)){this.tournament=null;return this.room.snapshot(key)}
  const cupType=data.tournamentType==='event'?'event':'sunset',events=cupType==='event'?drawEventCupEvents():tournamentEvents(data.events);
  requireTournamentPlayers([...this.room.players.values()],events,cupType);
  this.room.act(key,'config',{...events[0],maxPlayers:data.maxPlayers??this.room.maxPlayers});
  for(const p of this.room.players.values())p.ready=false;
  this.tournament=new TournamentSeries(events,cupType);return this.room.snapshot(key);
 }
 tournamentNext(key){
  if(!this.tournament)throw Error('No tournament is active.');
  const old=this.room,football=old.kind==='football';
  this.tournament.ensureEnough(old);
  if(!football&&!this.tournament.reason&&old.manualCircuitResults?.()&&[...old.players.values()].some(p=>!p.disconnected&&!p.resultsViewed))throw Error('Wait for all racers to view results.');
  const next=this.tournament.next(old);
  const entries=[...old.players].filter(([,p])=>!p.disconnected).map(([k,p])=>[k,football?{...old.racePlayers.get(k),id:p.id,name:p.name}:p]);
  const maxPlayers=football?(old.raceReturnConfig?.maxPlayers??2*old.teamSize):old.maxPlayers;
  const settings=next||{track:football?'sunset':old.track,laps:football?3:old.laps};
  const round=football?old.raceRound:old.round;
  const nextRoom=new Room(old.code,old.clock,{...settings,mode:'online',maxPlayers:Math.max(2,maxPlayers,entries.length)}).restorePlayers(entries,key,round);
  nextRoom.motorwayContactState.sequence=football?old.raceContactSequence:old.motorwayContactState.sequence;
  this.room=nextRoom;
  if(!next)this.tournament=null;
  return this.room.snapshot(key);
 }
 tournamentDrop(key){
  const p=this.room?.players.get(key);if(!p)return;
  this.tournament?.withdraw(p.id);
  // Freeze a completed racing result until the host moves on. A late
  // disconnect cannot trigger Room.advance's standard automatic return.
  if(this.tournament?.result&&this.room.kind!=='football'&&this.room.phase==='race')p.disconnected=true;
  else this.room.drop(key);
  if(this.tournament){this.tournament.record(this.room);this.tournament.ensureEnough(this.room)}this.persistCompletedResults()
 }
 message(ws,raw){
  const c=this.sockets.get(ws);if(!c)return;
  const now=Date.now();
  if(now-c.bucketAt>=1000){c.bucketAt=now;c.count=0}
  if(++c.count>45){closeSocket(ws,4008,'Too many game updates');this.drop(ws);return}
  if(typeof raw!=='string'||raw.length>4096){closeSocket(ws,4003,'Invalid game packet');this.drop(ws);return}
  let msg;try{msg=JSON.parse(raw)}catch{closeSocket(ws,4003,'Invalid game packet');this.drop(ws);return}
  if(!msg||!Number.isSafeInteger(msg.id)||msg.id<=c.lastId||typeof msg.action!=='string'||!msg.data||typeof msg.data!=='object'||Array.isArray(msg.data)){closeSocket(ws,4003,'Invalid game packet');this.drop(ws);return}
  c.lastId=msg.id;c.last=now;
  if(c.authenticating){send(ws,{id:msg.id,error:'Signing in. Please wait.',type:'account-pending'});return}
  if(!c.joined&&['host','join'].includes(msg.action)&&msg.data.accountToken){
   c.authenticating=true;
   const promise=(async()=>{
    try{
     const account=await verifyAccount(this.env,msg.data.accountToken);
     if(!account)throw Error('Your account session expired. Sign in again or play as a guest.');
     if(!this.sockets.has(ws))return;
     if([...this.sockets.values()].some(other=>other!==c&&other.joined&&other.account?.id===account.id))throw Error('This account is already in this room.');
     c.account=account;c.authenticating=false;msg.data=authenticatedRegistration(msg.data,account);this.processMessage(ws,c,msg,Date.now());
    }catch(e){if(this.sockets.has(ws)){send(ws,{id:msg.id,error:String(e.message||'Unable to verify account.').slice(0,220),type:'account-error'});this.drop(ws);closeSocket(ws,4003,'Could not verify account')}}
   })();
   this.ctx?.waitUntil?.(promise);return;
  }
  if(!c.joined)msg.data=authenticatedRegistration(msg.data,null);
  else if(msg.action==='loadout')msg.data={...msg.data,car:permittedCar(msg.data.car,c.account),skin:permittedSkin(msg.data.skin,c.account,permittedCar(msg.data.car,c.account)),paintFinish:permittedPaintFinish(msg.data.paintFinish,c.account)};
  this.processMessage(ws,c,msg,now);
 }
 processMessage(ws,c,msg,now){
  let result;
  try{
   if(now-this.createdAt>=MAX_ROOM_MS&&this.room){this.finish('Room timed out after two hours. Create a new room.');return}
   if(!c.joined){
    if(msg.action==='host'){
     if(this.room)throw err('Room code already in use.','unavailable-id');
     const cupType=msg.data.tournamentType==='event'?'event':'sunset',events=cupType==='event'?drawEventCupEvents():msg.data.tournamentEvents===undefined?null:tournamentEvents(msg.data.tournamentEvents);
     if(events){if(msg.data.footballProtocol===1)throw Error('Host tournaments from the main game lobby.');requireTournamentPlayers([msg.data],events,cupType)}
     const r=msg.data.footballProtocol===1?new FootballRoom(c.code,Date.now,msg.data):new Room(c.code,Date.now,{...msg.data,...(events?{...events[0],worldCupEntry:false}:{}),mode:'online'});
     result=r.register(c.key,msg.data,true);this.room=r;this.tournament=events?new TournamentSeries(events,cupType):null;this.createdAt=now;c.joined=true;
    }else if(msg.action==='join'){
     if(!this.room)throw err('Room not found. Check the code and keep the host game open.','room-not-found');
     if(normalizeOnlineCode(msg.data.code)!==c.code)throw err('Invalid room code.','invalid-code');
     if(this.tournament){
      if(this.tournament.locked)throw Error('Tournament already underway. Join before the first event starts.');
      requireTournamentPlayers([msg.data],this.tournament.events,this.tournament.cupType);
     }
     const standaloneFootball=this.room.kind==='football'&&!this.room.integrated;
     if(this.room.integrated){if(msg.data.footballHandoff!==1||msg.data.footballProtocol===1)throw err('Use the latest main Hancock Racing game to join this Car Football room.','wrong-mode')}
     else if(standaloneFootball!==(msg.data.footballProtocol===1))throw err('This room is for a different game mode.','wrong-mode');
     result=this.room.register(c.key,msg.data);c.joined=true;
    }else throw err('Join the room first.','not-joined');
   }else{
    if(!this.room)throw err('Room ended. Create or join another room.','room-ended');
    if(!ACTIONS.has(msg.action))throw err('Unknown game action.','invalid-action');
    if(HOST_ACTIONS.has(msg.action)&&this.room.host!==c.key)throw err('Only the host can control race settings.','host-only');
    if(msg.action==='tournament-config')result=this.configureTournament(c.key,msg.data);
    else if(msg.action==='tournament-next')result=this.tournamentNext(c.key);
    else if(this.tournament&&msg.action==='leave'){this.tournamentDrop(c.key);result={ok:true}}
    else if(this.tournament?.result){
     if(['poll','continue'].includes(msg.action)){const p=this.room.players.get(c.key);if(this.room.manualCircuitResults?.()&&msg.data.round===this.room.round&&p?.finish!==null&&msg.data.resultsViewed===true)p.resultsViewed=true;result=this.room.snapshot(c.key,msg.data.replayTick);}
     else throw Error('Wait for the host to move the tournament on.');
    }else if(msg.action==='return-lobby'){
     if(this.tournament)throw Error('Finish the tournament football event before returning.');
     if(this.room.kind!=='football'||!this.room.integrated)throw err('This is not an integrated Car Football room.','wrong-mode');
     this.room=this.room.toRacing(c.key);result=this.room.snapshot(c.key);
    }else{
     if(this.tournament&&msg.action==='config'&&this.room.kind!=='football')throw Error('Tournament events are locked. Use tournament settings before the first event.');
     if(this.tournament&&msg.action==='reset')throw Error('Tournament events cannot be reset.');
     if(this.tournament&&msg.action==='start'&&this.room.kind!=='football')requireTournamentPlayers([...this.room.players.values()],this.tournament.events,this.tournament.cupType);
     if(msg.action==='start')this.room.cupIntroSeconds=this.tournament?3:0;
     result=this.room.act(c.key,msg.action,msg.data);
     this.observeLaunch(c,msg,now);
     if(this.tournament&&msg.action==='start'&&this.room.kind!=='football')this.tournament.begin(this.room);
     if(msg.action==='start'&&this.room.kind!=='football'&&this.room.track==='football'){
      this.room=FootballRoom.fromRacing(this.room,{cup:!!this.tournament});result=this.room.snapshot(c.key);
     }
    }
   }
   this.persistLaunch(c);
   result=this.tournamentSnapshot(result,{compactCup:msg.action==='poll'&&msg.data.compactCup===1});
   if(msg.action==='poll'&&msg.data.compactRace===1)result=compactLiveRaceSnapshot(result);
   if(!send(ws,{id:msg.id,result})){this.drop(ws);return}
   if(msg.action==='leave'){
    if(c.key===this.room?.host){this.finish('Host left the room.');return}
    // Room.act has already removed or marked the racer. Do not drop twice.
    c.joined=false;this.drop(ws);closeSocket(ws,1000,'Left room');
   }
  }catch(e){
   send(ws,{id:msg.id,error:String(e?.message||'Game request failed.').slice(0,220),type:e?.type||'game-error'});
   // Do not retain a room slot for failed initial requests.
   if(!c.joined){this.drop(ws);closeSocket(ws,4003,'Could not join room')}
  }
 }
 drop(ws){
  const c=this.sockets.get(ws);if(!c)return;this.sockets.delete(ws);
  if(c.joined&&this.room){if(c.key===this.room.host){this.finish('Host left the room.');return}this.tournament?this.tournamentDrop(c.key):this.room.drop(c.key)}
  if(!this.sockets.size){clearInterval(this.janitor);this.janitor=0;this.room=null;this.createdAt=0;this.tournament=null}
 }
 sweep(){
  const now=Date.now();
  if(this.room&&now-this.createdAt>=MAX_ROOM_MS){this.finish('Room timed out after two hours. Create a new room.');return}
  for(const [ws,c] of this.sockets)if(now-c.last>(c.joined?IDLE_MS:10000)){closeSocket(ws,4001,'Room connection inactive');this.drop(ws)}
 }
 finish(reason){
  for(const ws of this.sockets.keys())closeSocket(ws,4001,reason);
  this.sockets.clear();this.room=null;this.createdAt=0;this.tournament=null;clearInterval(this.janitor);this.janitor=0;
 }
}

