import {MOTORWAY_MAX_SPEED} from './motorway-distance-race.js?v=2';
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
   const valid=[['dx',3],['ds',20],['dv',75],['dbump',12],['stun',.6]].every(([k,limit])=>Number.isFinite(v[k])&&Math.abs(v[k])<=limit);
   if(!valid||v.stun<0)continue;
   out.push({...v,eventId:e.id,at:e.at,axis:e.axis,kind:e.kind,attacker:e.attacker===snapshot.you,age:clamp((now-e.at)/1000,0,2.5)});
  }
  return out;
 }
 return {reset,take,get lastId(){return lastId}};
}
export function applyMotorwayContactEffect(pose,e){
 // Positional separation is small, speed loss/transfer happens once. On a
 // delayed packet the temporary lateral kick has already partly decayed.
 const age=clamp(e.age??0,0,2.5);
 return {distance:clamp(pose.distance+e.ds,0,600000),offset:clamp(pose.offset+e.dx,-300,300),
  speed:clamp(pose.speed+e.dv,15,MOTORWAY_MAX_SPEED),bump:clamp((pose.bump||0)+e.dbump*Math.exp(-age*2.35),-6,6),
  stun:Math.max(pose.stun||0,e.stun-age,0)};
}

// Each peer acknowledges applied authoritative impulses in its next pose.
// Until that pose arrives, display the same corrected motion on observers.
export function correctedMotorwayRemoteSample(sample,events,id,now){
 if(!sample||!Number.isFinite(sample.elapsed))return sample;
 let pose={...sample};
 for(const e of events||[]){
  const v=e.effects?.find(x=>x.id===id);
  if(!v||!Number.isSafeInteger(e.id)||!Number.isFinite(e.at)||now-e.at>2500)continue;
  const ack=sample.contactAck;
  if(Number.isSafeInteger(ack)?ack>=e.id:!Number.isFinite(v.sampleElapsed)||sample.elapsed>v.sampleElapsed)continue;
  if(![['dx',3],['ds',20],['dv',75],['dbump',12],['stun',.6]].every(([k,max])=>Number.isFinite(v[k])&&Math.abs(v[k])<=max))continue;
  const age=Math.max(0,(sample.elapsed-(v.sampleElapsed??sample.elapsed))/1000);
  const corrected=applyMotorwayContactEffect({distance:pose.distance,offset:pose.offset,speed:pose.speed,bump:pose.bump,stun:0},{...v,age});
  pose={...pose,distance:corrected.distance,offset:corrected.offset,speed:corrected.speed,bump:corrected.bump};
 }
 return pose;
}
