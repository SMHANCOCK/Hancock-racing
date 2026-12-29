import {Room,normalizeOnlineCode} from './room-state.js';
import {FootballRoom} from './football-room.js';

const ORIGIN='https://smhancock.github.io';
const IDLE_MS=30000,MAX_ROOM_MS=2*60*60*1000,MAX_SOCKETS=6;
const ACTIONS=new Set(['ready','loadout','poll','leave','continue','config','start','reset','team','return-lobby']);
const HOST_ACTIONS=new Set(['config','start','reset','return-lobby']);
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
 if(request.method==='GET'&&(url.pathname==='/'||url.pathname==='/health'))return json({service:'hancock-racing-relay',version:4,rosterVersion:8,sharedMotorway:true,motorwayBonusVersion:1,motorwayDraftVersion:2,motorwayContactVersion:1,footballProtocol:1,footballHandoff:1,footballDriveVersion:2,transport:'websocket',motorway:true,maxPlayers:4});
 const code=roomCode(url.pathname);
 if(!code)return json({error:'Not found'},404);
 if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'WebSocket required'},426);
 if(request.headers.get('Origin')!==ORIGIN)return json({error:'Use the Hancock Racing game to connect.'},403);
 const stub=env.FAMILY_ROOMS.get(env.FAMILY_ROOMS.idFromName(code));
 return stub.fetch(request);
}};

export class FamilyRoom {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.room=null;this.sockets=new Map();this.createdAt=0;this.janitor=0}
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
     const r=msg.data.footballProtocol===1?new FootballRoom(c.code,Date.now,msg.data):new Room(c.code,Date.now,{...msg.data,mode:'online'});result=r.register(c.key,msg.data,true);this.room=r;this.createdAt=now;c.joined=true;
    }else if(msg.action==='join'){
     if(!this.room)throw err('Room not found. Check the code and keep the host game open.','room-not-found');
     if(normalizeOnlineCode(msg.data.code)!==c.code)throw err('Invalid room code.','invalid-code');
     const standaloneFootball=this.room.kind==='football'&&!this.room.integrated;
     if(this.room.integrated){if(msg.data.footballHandoff!==1||msg.data.footballProtocol===1)throw err('Use the latest main Hancock Racing game to join this Car Football room.','wrong-mode')}
     else if(standaloneFootball!==(msg.data.footballProtocol===1))throw err('This room is for a different game mode.','wrong-mode');
     result=this.room.register(c.key,msg.data);c.joined=true;
    }else throw err('Join the room first.','not-joined');
   }else{
    if(!this.room)throw err('Room ended. Create or join another room.','room-ended');
    if(!ACTIONS.has(msg.action))throw err('Unknown game action.','invalid-action');
    if(HOST_ACTIONS.has(msg.action)&&this.room.host!==c.key)throw err('Only the host can control race settings.','host-only');
    if(msg.action==='return-lobby'){
     if(this.room.kind!=='football'||!this.room.integrated)throw err('This is not an integrated Car Football room.','wrong-mode');
     this.room=this.room.toRacing(c.key);result=this.room.snapshot(c.key);
    }else{
     result=this.room.act(c.key,msg.action,msg.data);
     if(msg.action==='start'&&this.room.kind!=='football'&&this.room.track==='football'){
      this.room=FootballRoom.fromRacing(this.room);result=this.room.snapshot(c.key);
     }
    }
   }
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
  if(c.joined&&this.room){if(c.key===this.room.host){this.finish('Host left the room.');return}this.room.drop(c.key)}
  if(!this.sockets.size){clearInterval(this.janitor);this.janitor=0;this.room=null;this.createdAt=0}
 }
 sweep(){
  const now=Date.now();
  if(this.room&&now-this.createdAt>=MAX_ROOM_MS){this.finish('Room timed out after two hours. Create a new room.');return}
  for(const [ws,c] of this.sockets)if(now-c.last>(c.joined?IDLE_MS:10000)){closeSocket(ws,4001,'Room connection inactive');this.drop(ws)}
 }
 finish(reason){
  for(const ws of this.sockets.keys())closeSocket(ws,4001,reason);
  this.sockets.clear();this.room=null;this.createdAt=0;clearInterval(this.janitor);this.janitor=0;
 }
}

