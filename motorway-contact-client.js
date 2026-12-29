// Online contacts are awarded once by the room authority. The browser only
// applies its own bounded effect and keeps local steering responsive.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createMotorwayContactInbox(){
 let roomKey=null,lastId=0;
 function reset(){roomKey=null;lastId=0}
 function take(snapshot,now=Date.now()){
  if(snapshot?.motorwayContacts!==true)return [];
  const key=String(snapshot.code??'')+'|'+String(snapshot.round??'');
  if(key!==roomKey){roomKey=key;lastId=0}
  const events=Array.isArray(snapshot.motorwayContactEvents)?snapshot.motorwayContactEvents.slice().sort((a,b)=>a.id-b.id):[],out=[];
  for(const e of events){
   if(!Number.isSafeInteger(e?.id)||e.id<=lastId)continue;
   lastId=e.id;
   if(e.round!==undefined&&e.round!==snapshot.round)continue;
   if(!Number.isFinite(e.at)||e.at<(snapshot.startAt??0)||e.at>now+1000||now-e.at>2500)continue;
   const v=Array.isArray(e.effects)?e.effects.find(x=>x.id===snapshot.you):null;
   if(!v)continue;
   const valid=[['dx',3],['ds',8],['dv',24],['dbump',12],['stun',.6]].every(([k,limit])=>Number.isFinite(v[k])&&Math.abs(v[k])<=limit);
   if(!valid||v.stun<0)continue;
   out.push({...v,eventId:e.id,at:e.at,axis:e.axis,attacker:e.attacker===snapshot.you,age:clamp((now-e.at)/1000,0,2.5)});
  }
  return out;
 }
 return {reset,take};
}
export function applyMotorwayContactEffect(pose,e){
 // Positional separation is small, speed loss/transfer happens once. On a
 // delayed packet the temporary lateral kick has already partly decayed.
 const age=clamp(e.age??0,0,2.5);
 return {distance:clamp(pose.distance+e.ds,0,600000),offset:clamp(pose.offset+e.dx,-300,300),
  speed:clamp(pose.speed+e.dv,15,85),bump:clamp((pose.bump||0)+e.dbump*Math.exp(-age*2.35),-6,6),
  stun:Math.max(pose.stun||0,e.stun-age,0)};
}
