import {Room,normalizeOnlineCode} from './room-state.js';
import {FootballRoom} from './football-room.js';
import {TournamentSeries,tournamentEvents,requireTournamentPlayers,TOURNAMENT_PROTOCOL} from './tournament.js';

const ORIGIN='https://smhancock.github.io';
const IDLE_MS=30000,MAX_ROOM_MS=2*60*60*1000,MAX_SOCKETS=6;
const ACTIONS=new Set(['ready','loadout','poll','leave','continue','config','start','reset','team','return-lobby','tournament-config','tournament-next']);
const HOST_ACTIONS=new Set(['config','start','reset','return-lobby','tournament-config','tournament-next']);
const roomCode=path=>{const m=/^\/v1\/rooms\/([A-Z0-9]{8})$/.exec(path);return m&&normalizeOnlineCode(m[1])};
const json=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'no-store','access-control-allow-origin':ORIGIN,'x-content-type-options':'nosniff'}});
const closeSocket=(ws,code=1000,reason='Room closed')=>{try{ws.close(code,reason)}catch{}};
function send(ws,message){try{ws.send(JSON.stringify(message));return true}catch{return false}}
function err(message,type){const e=Error(message);e.type=type;return e}

// No TURN provider, API key, IP address lookup or paid service. Each room has an
// isolated Durable Object, volatile state, a four-racer cap and a finite lifetime.
// The Free Workers plan enforces the account-wide usage ceiling at Cloudflare.
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(request.method==='GET'&&(url.pathname==='/'||url.pathname==='/health'))return json({service:'hancock-racing-relay',version:4,rosterVersion:8,sharedMotorway:true,motorwayBonusVersion:1,motorwayDraftVersion:2,motorwayContactVersion:1,motorwayCatchupVersion:1,footballProtocol:1,footballHandoff:1,footballDriveVersion:2,tournamentProtocol:TOURNAMENT_PROTOCOL,tournamentResultsVersion:1,transport:'websocket',motorway:true,maxPlayers:4});
 const code=roomCode(url.pathname);
 if(!code)return json({error:'Not found'},404);
 if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'WebSocket required'},426);
 if(request.headers.get('Origin')!==ORIGIN)return json({error:'Use the Hancock Racing game to connect.'},403);
 const stub=env.FAMILY_ROOMS.get(env.FAMILY_ROOMS.idFromName(code));
 return stub.fetch(request);
}};

export class FamilyRoom {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.room=null;this.sockets=new Map();this.createdAt=0;this.janitor=0;this.tournament=null}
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
  const now=Date.now(),client={code,key:crypto.randomUUID(),joined:false,last:now,bucketAt:now,count:0,lastId:0};
  this.sockets.set(ws,client);
  ws.addEventListener('message',event=>this.message(ws,event.data));
  ws.addEventListener('close',()=>this.drop(ws));ws.addEventListener('error',()=>this.drop(ws));
  if(!this.janitor)this.janitor=setInterval(()=>this.sweep(),5000);
 }
 // Tournament transitions are isolated at the relay boundary so the
 // regular racing and football simulations, sockets and finish rules stay unchanged.
 tournamentSnapshot(result){
  if(this.tournament&&this.room&&result?.players)this.tournament.record(this.room);
  if(result?.players&&this.tournament)return {...result,tournament:this.tournament.snapshot(this.room)};
  return result;
 }
 configureTournament(key,data){
  if(this.room.kind==='football'||this.room.phase!=='lobby'||this.tournament?.locked)throw Error('Tournament events can only be chosen before the first event.');
  if(data.events===null||Array.isArray(data.events)&&data.events.length===0){this.tournament=null;return this.room.snapshot(key)}
  const events=tournamentEvents(data.events);
  requireTournamentPlayers([...this.room.players.values()],events);
  this.room.act(key,'config',{...events[0],maxPlayers:data.maxPlayers??this.room.maxPlayers});
  for(const p of this.room.players.values())p.ready=false;
  this.tournament=new TournamentSeries(events);return this.room.snapshot(key);
 }
 tournamentNext(key){
  if(!this.tournament)throw Error('No tournament is active.');
  const old=this.room,football=old.kind==='football';
  this.tournament.ensureEnough(old);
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
  if(this.tournament){this.tournament.record(this.room);this.tournament.ensureEnough(this.room)}
 }
 message(ws,raw){
  const c=this.sockets.get(ws);if(!c)return;
  const now=Date.now();
  if(now-c.bucketAt>=1000){c.bucketAt=now;c.count=0}
  if(++c.count>45){closeSocket(ws,4008,'Too many game updates');this.drop(ws);return}
  if(typeof raw!=='string'||raw.length>4096){closeSocket(ws,4003,'Invalid game packet');this.drop(ws);return}
  let msg;try{msg=JSON.parse(raw)}catch{closeSocket(ws,4003,'Invalid game packet');this.drop(ws);return}
  if(!msg||!Number.isSafeInteger(msg.id)||msg.id<=c.lastId||typeof msg.action!=='string'||!msg.data||typeof msg.data!=='object'||Array.isArray(msg.data)){closeSocket(ws,4003,'Invalid game packet');this.drop(ws);return}
  c.lastId=msg.id;c.last=now;let result;
  try{
   if(now-this.createdAt>=MAX_ROOM_MS&&this.room){this.finish('Room timed out after two hours. Create a new room.');return}
   if(!c.joined){
    if(msg.action==='host'){
     if(this.room)throw err('Room code already in use.','unavailable-id');
     const events=msg.data.tournamentEvents===undefined?null:tournamentEvents(msg.data.tournamentEvents);
     if(events){if(msg.data.footballProtocol===1)throw Error('Host tournaments from the main game lobby.');requireTournamentPlayers([msg.data],events)}
     const r=msg.data.footballProtocol===1?new FootballRoom(c.code,Date.now,msg.data):new Room(c.code,Date.now,{...msg.data,...(events?events[0]:{}),mode:'online'});
     result=r.register(c.key,msg.data,true);this.room=r;this.tournament=events?new TournamentSeries(events):null;this.createdAt=now;c.joined=true;
    }else if(msg.action==='join'){
     if(!this.room)throw err('Room not found. Check the code and keep the host game open.','room-not-found');
     if(normalizeOnlineCode(msg.data.code)!==c.code)throw err('Invalid room code.','invalid-code');
     if(this.tournament){
      if(this.tournament.locked)throw Error('Tournament already underway. Join before the first event starts.');
      requireTournamentPlayers([msg.data],this.tournament.events);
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
     if(['poll','continue'].includes(msg.action))result=this.room.snapshot(c.key,msg.data.replayTick);
     else throw Error('Wait for the host to move the tournament on.');
    }else if(msg.action==='return-lobby'){
     if(this.tournament)throw Error('Finish the tournament football event before returning.');
     if(this.room.kind!=='football'||!this.room.integrated)throw err('This is not an integrated Car Football room.','wrong-mode');
     this.room=this.room.toRacing(c.key);result=this.room.snapshot(c.key);
    }else{
     if(this.tournament&&msg.action==='config'&&this.room.kind!=='football')throw Error('Tournament events are locked. Use tournament settings before the first event.');
     if(this.tournament&&msg.action==='reset')throw Error('Tournament events cannot be reset.');
     if(this.tournament&&msg.action==='start'&&this.room.kind!=='football')requireTournamentPlayers([...this.room.players.values()],this.tournament.events);
     result=this.room.act(c.key,msg.action,msg.data);
     if(this.tournament&&msg.action==='start'&&this.room.kind!=='football')this.tournament.begin(this.room);
     if(msg.action==='start'&&this.room.kind!=='football'&&this.room.track==='football'){
      this.room=FootballRoom.fromRacing(this.room);result=this.room.snapshot(c.key);
     }
    }
   }
   result=this.tournamentSnapshot(result);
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

