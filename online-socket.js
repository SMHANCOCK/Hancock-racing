// WebSocket transport for the free Cloudflare Workers relay. It uses the same
// request/snapshot protocol as the LAN Room, so the game UI needs no redesign.
export const ONLINE_SOCKET_ENDPOINT='https://hancock-racing-relay.stevemhanco.workers.dev'; // Verified free Workers relay.
const ALPHABET='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const normal=value=>{const s=String(value??'').toUpperCase().replace(/[\s-]/g,'');return /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(s)?s:null};
const makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>ALPHABET[b%ALPHABET.length]).join('');
export function relayOrigin(endpoint){
 const url=new URL(endpoint);if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!url.hostname.endsWith('.workers.dev'))throw Error('Enter the HTTPS workers.dev relay address.');return url.origin;
}
export function createSocketTransport({endpoint=ONLINE_SOCKET_ENDPOINT,WebSocketClass=globalThis.WebSocket,timeout=7500}={}){
 let socket=null,epoch=0,sequence=0,connected=false,lastError='Online room disconnected.';
 const pending=new Map();
 function fail(message){for(const [id,w] of pending){clearTimeout(w.timer);w.reject(Error(message));pending.delete(id)}}
 function close(){epoch++;connected=false;const old=socket;socket=null;fail('Online room disconnected.');try{old?.close()}catch{}}
 async function open(code){
  if(!WebSocketClass)throw Error('This browser does not support WebSockets.');
  const origin=relayOrigin(typeof endpoint==='function'?endpoint():endpoint);
  const url=origin.replace(/^https:/,'wss:')+'/v1/rooms/'+code;const generation=epoch;
  const ws=new WebSocketClass(url);socket=ws;lastError='Online room disconnected.';
  await new Promise((resolve,reject)=>{
   let settled=false;const timer=setTimeout(()=>done(Error('Relay connection timed out. Check internet access or try again later.')),timeout);
   function done(e){if(settled)return;settled=true;clearTimeout(timer);e?reject(e):resolve()}
   ws.addEventListener('open',()=>done());
   ws.addEventListener('error',()=>done(Error('Cannot reach online relay. The free usage limit may have been reached.')));
   ws.addEventListener('close',e=>{if(socket===ws){connected=false;lastError=e.reason||'Online room disconnected. Create or join another room.';fail(lastError)}done(Error(e.reason||'The relay closed the connection.'))});
   ws.addEventListener('message',e=>{if(socket!==ws||generation!==epoch||typeof e.data!=='string')return;let msg;try{msg=JSON.parse(e.data)}catch{return}const w=pending.get(msg?.id);if(!w)return;clearTimeout(w.timer);pending.delete(msg.id);if(msg.error){const error=Error(msg.error);error.type=msg.type;w.reject(error)}else w.resolve(msg.result)});
  });
  if(epoch!==generation||socket!==ws)throw Error('Connection cancelled.');connected=true;
 }
 function rpc(action,data){
  if(!connected||socket?.readyState!==1)return Promise.reject(Error(lastError));
  const ws=socket,id=++sequence;
  return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error('Online room did not respond.'))},timeout);pending.set(id,{resolve,reject,timer});try{ws.send(JSON.stringify({id,action,data}))}catch(e){clearTimeout(timer);pending.delete(id);reject(e)}});
 }
 async function request(action,data={}){
  if(action==='host'||action==='join'){
   close();const generation=epoch;const host=action==='host';const code=host?null:normal(data.code);if(!host&&!code)throw Error('Enter the 8-character room code.');
   for(let attempt=0;attempt<(host?4:1);attempt++){
    const chosen=code||makeCode();try{await open(chosen);if(epoch!==generation)throw Error('Connection cancelled.');return await rpc(action,{...data,mode:'online',code:chosen})}catch(e){
     if(epoch!==generation)throw e;
     const old=socket;socket=null;connected=false;fail('Connection closed.');try{old?.close()}catch{}
     if(host&&e.type==='unavailable-id'&&attempt<3)continue;throw e;
    }
   }
   throw Error('Could not create room. Try again.');
  }
  if(action==='leave'){const generation=epoch;try{return await rpc(action,data)}finally{if(epoch===generation)close()}}
  return rpc(action,data);
 }
 return {request,close};
}
