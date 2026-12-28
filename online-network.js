// Low-latency direct internet routes are preferred; relay only when needed.
// Set this to your own HTTPS, rate-limited endpoint issuing SHORT-LIVED TURN
// credentials ({iceServers:[...]}); never publish permanent TURN secrets.
export const ONLINE_RELAY_ENDPOINT='';
const STUN_SERVERS=[{urls:'stun:stun.cloudflare.com:3478'},{urls:'stun:stun.l.google.com:19302'}];
export async function getOnlineIceServers({endpoint=ONLINE_RELAY_ENDPOINT,fetcher=globalThis.fetch}={}){
 const direct=STUN_SERVERS.map(x=>({...x}));if(!endpoint)return direct;
 let url;try{url=new URL(endpoint);if(url.protocol!=='https:')return direct}catch{return direct}
 try{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4500);
  try{
   const response=await fetcher(url.href,{cache:'no-store',credentials:'omit',signal:controller.signal,referrerPolicy:'no-referrer'});
   if(!response.ok)return direct;const data=await response.json(),list=Array.isArray(data)?data:data?.iceServers;
   if(!Array.isArray(list))return direct;
   for(const s of list.slice(0,8)){
    const urls=(Array.isArray(s?.urls)?s.urls:[s?.urls]).filter(x=>typeof x==='string'&&/^turns?:[^\s]+$/i.test(x)).slice(0,8);
    if(urls.length&&typeof s.username==='string'&&typeof s.credential==='string'&&s.username.length<=512&&s.credential.length<=1024)direct.push({urls,username:s.username,credential:s.credential});
   }
  }finally{clearTimeout(timeout)}
 }catch{/* Direct connection still works when a relay endpoint is temporarily unavailable. */}
 return direct;
}
