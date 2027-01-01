// Browser LAN and private internet rooms. The local path stays direct-only; online
// uses NAT traversal and an optional short-lived TURN credential endpoint.
import {getOnlineIceServers} from './online-network.js?v=1';
const PREFIX='hancock-wifi-v8-';
const ONLINE_PREFIX='hancock-family-v1-',CODE_CHARS='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function normalizeOnlineCode(value){const code=String(value??'').toUpperCase().replace(/[\s-]/g,'');return /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(code)?code:null}
export function createOnlineCode(){return Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>CODE_CHARS[b%CODE_CHARS.length]).join('')}
const onlineId=code=>ONLINE_PREFIX+code;
const TRACKS=new Set(['sunset','london','cliff','topgear','heathfield']);
const validLaps=n=>Number.isInteger(n)&&n>=1&&n<=10;
function raceConfig(d={}){if(!TRACKS.has(d.track)||!validLaps(d.laps))throw Error('Choose a valid circuit and 1–10 laps.');const maxPlayers=d.maxPlayers??4;if(!Number.isInteger(maxPlayers)||maxPlayers<2||maxPlayers>4)throw Error('Choose 2–4 racers.');return {track:d.track,laps:d.laps,maxPlayers}}
const SLOTS=4;
const CARS=new Set(['original','mx5','mini','clio','zx','sport','mr2','estate','fiesta','focus','p406','synergy','galaxy','tiguan','midget','a1','modely','mclarenf1','veyron','porsche911','countach','etype','db9','gt40','shelbygt500','enzo','chiron']);
const slotId=(tag,slot)=>PREFIX+tag+'-'+slot;
let tagPromise=null,tagAt=0;
export function networkTag(){
 // Group candidate hosts by their shared public IPv4; no raw IP is stored.
 // A direct WebRTC handshake is still required before any match is listed.
 if(!tagPromise||Date.now()-tagAt>60000){tagAt=Date.now();tagPromise=(async()=>{
  const res=await fetch('https://api.ipify.org?format=json',{cache:'no-store',signal:AbortSignal.timeout(8000),referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('Could not identify your Wi-Fi connection.');
  const {ip}=await res.json();if(typeof ip!=='string'||!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip))throw Error('No shared IPv4 connection detected.');
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('hancock-wifi-v4:'+ip));
  return Array.from(new Uint8Array(hash).slice(0,12),b=>b.toString(16).padStart(2,'0')).join('');
 })().catch(e=>{tagPromise=null;throw e});}
 return tagPromise;
}
function randomId(){return Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('')}
let loading;
export function loadPeer(){
 if(globalThis.Peer)return Promise.resolve(globalThis.Peer);
 if(!loading)loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';script.async=true;
  const timeout=setTimeout(()=>{script.remove();reject(Error('Connection service did not load. Check your internet connection.'))},12000);
  script.onload=()=>{clearTimeout(timeout);globalThis.Peer?resolve(globalThis.Peer):reject(Error('Connection library unavailable.'))};
  script.onerror=()=>{clearTimeout(timeout);script.remove();reject(Error('Unable to load connection service.'))};document.head.append(script);
 }).catch(e=>{loading=null;throw e});
 return loading;
}
const liveryPaint=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value:'#ffffff';
function miniLivery(car,d={}){return car==='mini'?{roofColor:liveryPaint(d.roofColor),stripeColor:liveryPaint(d.stripeColor)}:{}}
function profile(d){
 const name=String(d.name??'').trim().slice(0,24);if(!name)throw Error('Enter your racer name.');
 return {name,car:CARS.has(d.car)?d.car:'mx5',color:typeof d.color==='string'&&/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#dd2222',...miniLivery(d.car,d)};
}
export class Room {
 constructor(code,clock=Date.now,config={track:'sunset',laps:3}){Object.assign(this,raceConfig(config));this.code=code;this.mode=config.mode==='online'?'online':'lan';this.clock=clock;this.phase='lobby';this.startAt=0;this.returnAt=0;this.finishCount=0;this.round=0;this.players=new Map();this.host=null}
 register(key,d,host=false){
  if(this.phase!=='lobby')throw Error('Race already underway.');if(this.players.size>=this.maxPlayers)throw Error('Match full ('+this.maxPlayers+' players).');
  if(this.players.has(key))throw Error('Already joined.');
  const used=new Set([...this.players.values()].map(p=>p.slot)),slot=Array.from({length:this.maxPlayers},(_,i)=>i).find(s=>!used.has(s));
  const p={...profile(d),rosterVersion:[8,9,10,11,12,13].includes(d.rosterVersion)?d.rosterVersion:0,id:randomId(),slot,ready:false,state:null,finish:null,finishPlace:null,bestLap:null,continued:false,disconnected:false,seen:this.clock()};this.players.set(key,p);if(host)this.host=key;
  return this.snapshot(key);
 }
 snapshot(key){
  if(!this.players.has(key))throw Error('Session ended. Please rejoin.');
  return {code:this.code,mode:this.mode,phase:this.phase,startAt:this.startAt,returnAt:this.returnAt,round:this.round,players:[...this.players].map(([k,p])=>({id:p.id,name:p.name,car:p.car,color:p.color,...miniLivery(p.car,p),slot:p.slot,rosterVersion:p.rosterVersion,ready:p.ready,state:p.state,finish:p.finish,finishPlace:p.finishPlace,bestLap:p.bestLap,continued:p.continued,disconnected:p.disconnected,host:k===this.host})),you:this.players.get(key).id,host:key===this.host,serverTime:this.clock(),track:this.track,laps:this.laps,maxPlayers:this.maxPlayers};
 }
 drop(key){const p=this.players.get(key);if(this.phase==='race'&&p){p.disconnected=true;this.advance(this.clock())}else this.players.delete(key)}
 advance(t){
  if(this.phase!=='race')return;
  if(!this.returnAt&&[...this.players.values()].every(p=>p.finish!==null||p.disconnected))this.returnAt=t+12000;
  if(this.returnAt&&t>=this.returnAt){this.phase='lobby';this.startAt=0;this.returnAt=0;for(const [k,p] of this.players){if(p.disconnected)this.players.delete(k);else{p.ready=false;p.state=null;p.finish=null;p.finishPlace=null;p.bestLap=null;p.continued=false}}}
 }
 act(key,action,d={}){
  const p=this.players.get(key);if(!p)throw Error('Session ended. Please rejoin.');
  const t=this.clock();p.seen=t;this.advance(t);
  if(action==='ready'){if(this.phase!=='lobby')throw Error('Race already started.');if(d.ready===true&&(d.track!==this.track||d.laps!==this.laps))throw Error('Race settings changed. Wait for the new circuit to load.');p.ready=d.ready===true}
  else if(action==='loadout'){if(this.phase!=='lobby')throw Error('Cars are locked during the race.');if(!CARS.has(d.car)||typeof d.color!=='string'||!/^#[0-9a-f]{6}$/i.test(d.color))throw Error('Invalid vehicle or paint.');p.car=d.car;p.color=d.color;delete p.roofColor;delete p.stripeColor;Object.assign(p,miniLivery(d.car,d));p.ready=false}
  else if(action==='config'){if(key!==this.host||this.phase!=='lobby')throw Error('Only the host can change race settings in the lobby.');const next=raceConfig({...d,maxPlayers:d.maxPlayers??this.maxPlayers});if(next.maxPlayers<this.players.size)throw Error('Cannot set fewer slots than connected racers.');if(next.track!==this.track||next.laps!==this.laps||next.maxPlayers!==this.maxPlayers){Object.assign(this,next);if([...this.players.values()].some(v=>v.slot>=this.maxPlayers))[...this.players.values()].sort((a,b)=>a.slot-b.slot).forEach((v,i)=>v.slot=i);for(const v of this.players.values())v.ready=false}}
  else if(action==='start'){
   if(key!==this.host||this.phase!=='lobby')throw Error('Only the host can start a lobby.');
   if(this.players.size<2||![...this.players.values()].every(v=>v.ready))throw Error('At least two ready racers are required.');
   if([...this.players.values()].some(v=>!CARS.has(v.car)))throw Error('A retired vehicle is selected. Choose another car.');
   if([...this.players.values()].some(v=>['gt40','shelbygt500','enzo','chiron'].includes(v.car))&&[...this.players.values()].some(v=>(v.rosterVersion??0)<13))throw Error('Everyone must open the latest game link to race the new classic and exotic models.');
   if([...this.players.values()].some(v=>['mclarenf1','veyron','porsche911','countach','etype','db9'].includes(v.car))&&[...this.players.values()].some(v=>(v.rosterVersion??0)<12))throw Error('Everyone must open the latest game link to race the new classic and exotic cars.');
   if([...this.players.values()].some(v=>v.car==='modely')&&[...this.players.values()].some(v=>(v.rosterVersion??0)<11))throw Error('Everyone must open the latest game link to race the Tesla Model Y.');
   if([...this.players.values()].some(v=>v.car==='a1')&&[...this.players.values()].some(v=>(v.rosterVersion??0)<9))throw Error('Everyone must open the latest game link to race the Audi A1.');
   if([...this.players.values()].some(v=>v.car==='midget')&&[...this.players.values()].some(v=>(v.rosterVersion??0)<8))throw Error('Everyone must open the latest game link to race the MG Midget.');
   this.phase='race';this.startAt=t+4500;this.returnAt=0;this.finishCount=0;this.round++;for(const v of this.players.values()){v.state=null;v.finish=null;v.finishPlace=null;v.bestLap=null;v.continued=false}
  }else if(action==='reset'){
   if(key!==this.host||this.phase!=='race'||!this.returnAt)throw Error('Wait for all racers to finish.');this.advance(this.returnAt)
  }else if(action==='continue'){if(this.phase!=='race'||!this.returnAt)throw Error('Wait for all racers to finish.');p.continued=true;if([...this.players.values()].every(v=>v.continued||v.disconnected)){this.returnAt=t;this.advance(t)}}else if(action==='poll'){
   if(this.phase==='race'&&d.round===this.round&&t>=this.startAt&&p.finish===null&&d.state&&typeof d.state==='object'){
    const s=d.state,out={};for(const [k,lo,hi] of [['x',-1000,1000],['y',-100,100],['z',-1000,1000],['yaw',-100000,100000],['roll',-2,2],['progress',0,this.laps+.999]]){
     const v=s[k];if(!Number.isFinite(v)||v<lo||v>hi)throw Error('Invalid race state.');out[k]=v;
    }
    out.boost=s.boost===true;out.drifting=s.drifting===true;out.braking=s.braking===true;out.sampleAt=t;p.state=out;if(Number.isFinite(s.bestLap)&&s.bestLap>=1000&&s.bestLap<=t-this.startAt+1000)p.bestLap=Math.min(p.bestLap??Infinity,Math.round(s.bestLap));if(s.finished===true&&out.progress>=this.laps){p.finish=t-this.startAt;p.finishPlace=++this.finishCount;this.advance(t)}
   }
  }else if(action==='leave'){this.drop(key);return {ok:true}}
  else throw Error('Unknown action.');
  return this.snapshot(key);
 }
}
function waitEvent(obj,event,timeout,description){
 return new Promise((resolve,reject)=>{let finished=false;const done=(err,value)=>{if(finished)return;finished=true;clearTimeout(timer);obj.off?.(event,onOpen);obj.off?.('error',onError);obj.off?.('close',onClose);err?reject(err):resolve(value)};const onOpen=v=>done(null,v),onError=e=>{const err=Error(e?.message||description);err.type=e?.type;done(err)},onClose=()=>done(Error(description));const timer=setTimeout(()=>done(Error(description)),timeout);obj.on(event,onOpen);obj.on('error',onError);obj.on('close',onClose)});
}
export function createTransport({loader=loadPeer,clock=Date.now,tagger=networkTag,onlineIce=getOnlineIceServers}={}){
 let peer=null,conn=null,room=null,hostKey=null,kind=null,activeMode='lan',sequence=0,epoch=0,janitor=0;
 const waiting=new Map(),clients=new Map();
 function close(){
  epoch++;clearInterval(janitor);janitor=0;
  for(const v of waiting.values()){clearTimeout(v.timer);v.reject(Error('Match disconnected.'))}waiting.clear();
  const oldPeer=peer,oldConn=conn;peer=null;conn=null;room=null;hostKey=null;kind=null;activeMode='lan';
  for(const c of clients.values())try{c.close()}catch{}clients.clear();
  try{oldConn?.close()}catch{}try{oldPeer?.destroy()}catch{}
 }
 async function init(id,mode='lan'){
  const generation=epoch,[Peer,iceServers]=await Promise.all([loader(),mode==='online'?onlineIce():Promise.resolve([])]);if(epoch!==generation)throw Error('Connection cancelled.');
  const options={host:'0.peerjs.com',port:443,secure:true,path:'/',debug:0,config:{iceServers,iceTransportPolicy:'all',sdpSemantics:'unified-plan'}};
  const p=id?new Peer(id,options):new Peer(options);peer=p;
  p.on('error',()=>{});p.on('disconnected',()=>{if(peer===p&&!p.destroyed)try{p.reconnect()}catch{}});
  try{await waitEvent(p,'open',12000,'Connection service unavailable. Please try again.');if(epoch!==generation)throw Error('Connection cancelled.');return p}
  catch(e){try{p.destroy()}catch{}if(peer===p)peer=null;throw e}
 }
 function bindHost(c){
  if(!room||clients.size>=8){c.close();return}
  const key=randomId();clients.set(key,c);let joined=false,last=clock(),lastAnswer=0;
  const discard=()=>{clients.delete(key);room?.drop(key)};
  c.on('close',discard);c.on('error',discard);
  c.on('data',msg=>{
   if(!room||clients.get(key)!==c||!msg||!Number.isSafeInteger(msg.id)||typeof msg.action!=='string'||typeof msg.data!=='object'||!msg.data)return;
   if(msg.id<=lastAnswer)return;lastAnswer=msg.id;last=clock();
   let result,error;
   try{
    if(JSON.stringify(msg).length>4096)throw Error('Request too large.');
    if(!joined){
     if(msg.action==='discover'){
      if(room.mode==='online')throw Error('Private room. Enter its invitation code.');
      const host=room.players.get(room.host);result={available:room.phase==='lobby'&&room.players.size<room.maxPlayers,host:host.name,count:room.players.size,maxPlayers:room.maxPlayers,track:room.track,laps:room.laps,match:room.code};
     }else{if(msg.action!=='join')throw Error('Join the match first.');if(room.mode==='online'){if(normalizeOnlineCode(msg.data.code)!==room.code)throw Error('Invalid room code.')}else if(msg.data.match!==room.code||msg.data.track!==room.track||msg.data.laps!==room.laps)throw Error('Match changed. Refresh the list.');result=room.register(key,msg.data);joined=true}
    }
    else{if(!['ready','loadout','poll','leave','continue'].includes(msg.action))throw Error('Host-only action.');result=room.act(key,msg.action,msg.data)}
   }catch(e){error=e.message}
   try{if(c.open)c.send({id:msg.id,result,error})}catch{discard()}
   if(msg.action==='discover'||msg.action==='leave'&&joined)setTimeout(()=>{discard();try{c.close()}catch{}},50);
  });
  c._hancockLast=()=>last;
 }
 function remoteRequest(action,data){
  if(!conn?.open)return Promise.reject(Error('Host disconnected. Please rejoin.'));
  return new Promise((resolve,reject)=>{
   const id=++sequence,timer=setTimeout(()=>{waiting.delete(id);reject(Error('Host did not respond.'))},activeMode==='online'?5500:3500);
   waiting.set(id,{resolve,reject,timer});
   try{conn.send({id,action,data})}catch(e){clearTimeout(timer);waiting.delete(id);reject(e)}
  });
 }
 async function probe(p,tag,slot,generation){
  const id=slotId(tag,slot),c=p.connect(id,{serialization:'json',reliable:false});
  c.on('error',()=>{});
  try{
   const response=await new Promise((resolve,reject)=>{
    let finished=false;
    const done=(err,value)=>{if(finished)return;finished=true;clearTimeout(timer);p.off?.('error',onError);err?reject(err):resolve(value)};
    const onError=e=>{if(e?.type==='peer-unavailable'&&String(e.message).includes(id))done(Error('No host in this slot'))};
    const timer=setTimeout(()=>done(Error('No direct response')),6500);
    p.on('error',onError);
    c.on('open',()=>{try{c.send({id:1,action:'discover',data:{}})}catch(e){done(e)}});
    c.on('data',m=>{if(m?.id===1)done(m.error?Error(m.error):null,m.result)});
    c.on('close',()=>done(Error('Host disconnected')));c.on('error',e=>done(e));
   });
   if(epoch!==generation||!response?.available||typeof response.match!=='string'||!Number.isInteger(response.count)||response.count<1||!Number.isInteger(response.maxPlayers)||response.maxPlayers<2||response.maxPlayers>4||response.count>=response.maxPlayers)return null;
   if(!TRACKS.has(response.track)||!validLaps(response.laps))return null;
   return {slot,match:response.match,host:String(response.host).slice(0,24),count:response.count,maxPlayers:response.maxPlayers,track:response.track,laps:response.laps};
  }catch{return null}finally{try{c.close()}catch{}}
 }
 async function request(action,data={}){
  if(action==='rooms'){
   close();const generation=epoch;
   try{
    const tag=await tagger();if(epoch!==generation)throw Error('Search cancelled.');
    const p=await init();const found=await Promise.all(Array.from({length:SLOTS},(_,slot)=>probe(p,tag,slot,generation)));
    if(epoch!==generation)throw Error('Search cancelled.');return {rooms:found.filter(Boolean)}
   }finally{if(epoch===generation)close()}
  }
  if(action==='host'){
   const mode=data.mode==='online'?'online':'lan',config=raceConfig(data);close();const generation=epoch;
   try{
    let p=null,code=null;
    if(mode==='online'){
     // The invitation code is random (40 bits), with no IP-based discovery.
     for(let attempt=0;attempt<4;attempt++){code=createOnlineCode();try{p=await init(onlineId(code),mode);break}catch(e){if(e.type!=='unavailable-id')throw e}}
     if(!p)throw Error('Could not reserve a private room code. Please try again.');
    }else{
     const tag=await tagger();if(epoch!==generation)throw Error('Connection cancelled.');
     for(let slot=0;slot<SLOTS;slot++){try{p=await init(slotId(tag,slot));break}catch(e){if(e.type!=='unavailable-id')throw e}}
     if(!p)throw Error('All four local hosting slots are occupied. Join a match instead.');
    }
    if(epoch!==generation)throw Error('Connection cancelled.');
    activeMode=mode;room=new Room(code||randomId(),clock,{...config,mode});hostKey=randomId();kind='host';
    p.on('connection',bindHost);
    janitor=setInterval(()=>{for(const [key,c] of clients){if(clock()-c._hancockLast()>20000){clients.delete(key);room?.drop(key);try{c.close()}catch{}}}},3000);
    return room.register(hostKey,data,true)
   }catch(e){if(epoch===generation)close();throw e}
  }
  if(action==='join'){
   const mode=data.mode==='online'?'online':'lan';let code=null;
   if(mode==='online'){code=normalizeOnlineCode(data.code);if(!code)throw Error('Enter the 8-character room code.')}
   else{raceConfig(data);if(!Number.isInteger(data.slot)||data.slot<0||data.slot>=SLOTS||typeof data.match!=='string')throw Error('Choose a match from the list.')}
   close();const generation=epoch;
   try{
    const target=mode==='online'?onlineId(code):slotId(await tagger(),data.slot);
    if(epoch!==generation)throw Error('Connection cancelled.');
    const p=await init(undefined,mode);if(epoch!==generation)throw Error('Connection cancelled.');
    const c=p.connect(target,{serialization:'json',reliable:mode==='online'});conn=c;kind='guest';activeMode=mode;
    c.on('error',()=>{});c.on('data',msg=>{if(conn!==c||!msg||!Number.isSafeInteger(msg.id))return;const w=waiting.get(msg.id);if(!w)return;waiting.delete(msg.id);clearTimeout(w.timer);msg.error?w.reject(Error(msg.error)):w.resolve(msg.result)});
    c.on('close',()=>{if(conn===c)for(const [id,w] of waiting){clearTimeout(w.timer);w.reject(Error('Host left the match.'));waiting.delete(id)}});
    if(mode==='online'){
     let missing;
     try{
      await Promise.race([waitEvent(c,'open',22000,'Could not connect. Check the code and keep the host game open. Your network may need a relay.'),new Promise((_,reject)=>{missing=e=>{if(e?.type==='peer-unavailable'&&String(e.message).includes(target))reject(Error('Room not found. Check the code and ask the host to keep the game open.'))};p.on('error',missing)})]);
     }finally{if(missing)p.off?.('error',missing)}
    }else await waitEvent(c,'open',12000,'Could not reach host. Refresh the list and check Wi-Fi.');
    if(epoch!==generation)throw Error('Connection cancelled.');
    return await remoteRequest('join',mode==='online'?{...data,code}:data)
   }catch(e){if(epoch===generation)close();throw e}
  }
  if(kind==='host'){if(action==='leave'){close();return {ok:true}}return room.act(hostKey,action,data)}
  if(kind==='guest'){if(action==='leave'){const generation=epoch;try{return await remoteRequest(action,data)}finally{if(epoch===generation)close()}}return remoteRequest(action,data)}
  throw Error('Not connected to a match.');
 }
 return {request,close}
}
