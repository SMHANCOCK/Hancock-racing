// Authoritative, bounded online Motorway Mayhem contact events. Raw client
// survival scores and poses remain untouched; clients apply the event delta once.
import {resolveMotorwayContacts,motorwayContactBounds,motorwayContactEntry} from '../motorway-contact.js';
const FRESH_MS=260,POSE_SKEW_MS=150,CLOCK_SKEW_MS=600,EVENT_TTL_MS=2500,MAX_EVENTS=48;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Actual bounding-box dimensions in game units, derived from the roster's
// rawVehicleFaces and createVehicleVisual's .89 scale, not client claims.
export const MOTORWAY_COLLISION_DIMS=Object.freeze({"gt40":[1.6429,3.8028],"shelbygt500":[1.6187,4.2844],"enzo":[1.8103,4.2764],"chiron":[1.9794,4.1377],"mclarenf1":[1.7230,3.8979],"veyron":[1.8120,4.0654],"porsche911":[1.5326,3.7433],"countach":[1.8102,3.7211],"etype":[1.4738,4.0472],"db9":[1.8245,4.2347],"modely":[1.873,4.345],"mx5":[1.666,3.599],"mini":[1.393,2.857],"clio":[1.598,3.389],"zx":[1.63,3.712],"sport":[1.905,4.36],"mr2":[1.695,3.778],"estate":[1.905,4.405],"fiesta":[1.705,3.635],"focus":[1.841,3.951],"p406":[1.752,4.208],"synergy":[1.764,4.05],"galaxy":[1.905,4.372],"tiguan":[1.848,4.027],"midget":[1.339,3.135],"aygo":[1.641,3.124],"impreza":[1.707,3.960],"a1":[1.712,3.637],"f40":[1.817,3.948],"skyline":[1.729,4.209]});
const pairKey=(a,b)=>[a.id,b.id].sort().join('|');
function aligned(p,elapsed){
 const q=p.contactPose,lead=clamp((elapsed-q.elapsed)/1000,0,POSE_SKEW_MS/1000),[width,length]=MOTORWAY_COLLISION_DIMS[p.car]||[1.8,4.2];
 const decay=Math.exp(-2.35*lead);
 return {id:p.id,x:q.offset+q.steer*lead+q.bump*(1-decay)/2.35,s:q.distance+q.speed*lead,speed:q.speed,steer:q.steer,bump:q.bump*decay,stun:0,width,length};
}
function fresh(p,now,elapsed){
 const q=p.contactPose;
 return !p.disconnected&&p.finish===null&&q&&now-q.sampleAt<=FRESH_MS&&Math.abs(elapsed-q.elapsed)<=CLOCK_SKEW_MS;
}
const copy=r=>({...r});
function overlap(a,b){const d=motorwayContactBounds(a,b);return Math.abs(b.x-a.x)<d.x&&Math.abs(b.s-a.s)<d.s}
// Check a short continuous interval too: a fast rear approach can cross a
// short car between two 40-100 ms network samples. Reject implausible jumps
// rather than manufacturing a collision from reordered or teleported poses.
function sweptPair(prev,a,b,elapsed){
 if(!prev||elapsed<=prev.elapsed||elapsed-prev.elapsed>200)return null;
 const dt=(elapsed-prev.elapsed)/1000;
 for(const [old,cur] of [[prev.a,a],[prev.b,b]]){
  if(Math.abs(cur.s-old.s)>(Math.max(old.speed,cur.speed)+10)*dt+.8||
     Math.abs(cur.x-old.x)>(Math.max(Math.abs(old.steer+old.bump),Math.abs(cur.steer+cur.bump))+2)*dt+.6)return null;
 }
 return motorwayContactEntry(prev.a,prev.b,a,b);
}
const rounded=x=>Math.round(x*1000)/1000;
function effect(before,after,sampleElapsed,solid){return {id:before.id,dx:rounded(clamp(after.x-before.x,-3,3)),ds:rounded(clamp(after.s-before.s,solid?-20:-8,solid?20:8)),dv:rounded(clamp(after.speed-before.speed,solid?-75:-24,solid?75:24)),dbump:rounded(after.bump-before.bump),stun:rounded(after.stun),sampleElapsed}}
export class MotorwayRoomContacts{
 constructor(){this.sequence=0;this.reset()}
 reset(){this.cooldowns=new Map();this.lastImpact=new Map();this.history=new Map();this.events=[]}
 read(now){this.events=this.events.filter(e=>now-e.at<=EVENT_TTL_MS);return this.events}
 // Spectators still need an unacknowledged correction for either car. Once
 // both poses acknowledge it, no client needs the old event in its packet.
 forObservers(now,players){
  const byId=new Map([...players].map(p=>[p.id,p]));
  return this.read(now).filter(e=>e.effects.some(q=>{
   const p=byId.get(q.id);return p&&!p.disconnected&&p.finish===null&&(p.state?.contactAck??0)<e.id;
  }));
 }
 detect(players,now,raceElapsed,round){
  this.read(now);
  const live=players.filter(p=>fresh(p,now,raceElapsed));
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
   const left=live[i],right=live[j],aTime=left.contactPose.elapsed,bTime=right.contactPose.elapsed;
   if(Math.abs(aTime-bTime)>POSE_SKEW_MS)continue;
   const key=pairKey(left,right),previous=this.lastImpact.get(key);
   // Both players must have supplied a newer sample after an impact. A fast
   // poller cannot repeatedly push against the other player's old frame.
   if(previous&&(aTime<=previous.a||bTime<=previous.b||left.contactPose.contactAck!==undefined&&left.contactPose.contactAck<previous.id||right.contactPose.contactAck!==undefined&&right.contactPose.contactAck<previous.id))continue;
   const elapsed=Math.max(aTime,bTime);let a=aligned(left,elapsed),b=aligned(right,elapsed);
   const prev=this.history.get(key);
   this.history.set(key,{elapsed,a:copy(a),b:copy(b)});
   // Prefer first entry into the contact box if the cars crossed between
   // samples; the final overlap alone can give the opposite approach sign.
   const swept=prev&&!overlap(prev.a,prev.b)?sweptPair(prev,a,b,elapsed):null;
   if(!swept&&!overlap(a,b))continue;
   const beforeA=copy(a),beforeB=copy(b);
   const [impact]=resolveMotorwayContacts([a,b],now/1000,this.cooldowns,swept);
   // During a sustained squeeze the pair still needs solid separation,
   // but only fresh hits incur the speed/steering penalty. Older clients
   // retain the original impact-only event semantics.
   const correction=!impact&&left.motorwayContactVersion===2&&right.motorwayContactVersion===2&&Math.max(Math.abs(a.x-beforeA.x),Math.abs(b.x-beforeB.x),Math.abs(a.s-beforeA.s),Math.abs(b.s-beforeB.s))>.18;
   if(!impact&&!correction)continue;
   this.lastImpact.set(key,{a:aTime,b:bTime,id:this.sequence+1});
   this.events.push({id:++this.sequence,at:now,round,attacker:impact?.attacker??null,victim:impact?.victim??null,axis:impact?.axis??(Math.abs(a.x-beforeA.x)>0?'side':'rear'),kind:correction?'separation':'impact',effects:[effect(beforeA,a,aTime,left.motorwayContactVersion===2),effect(beforeB,b,bTime,right.motorwayContactVersion===2)]});
   if(this.events.length>MAX_EVENTS)this.events.splice(0,this.events.length-MAX_EVENTS);
  }
 }
}
