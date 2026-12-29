// Authoritative, bounded online Motorway Mayhem contact events. Raw client
// survival scores and poses remain untouched; clients apply the event delta once.
import {resolveMotorwayContacts} from '../motorway-contact.js';
const FRESH_MS=260,POSE_SKEW_MS=150,CLOCK_SKEW_MS=600,EVENT_TTL_MS=2500,MAX_EVENTS=48;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Actual bounding-box dimensions in game units, derived from the roster's
// rawVehicleFaces and createVehicleVisual's .89 scale, not client claims.
export const MOTORWAY_COLLISION_DIMS=Object.freeze({"mx5":[1.666,3.599],"mini":[1.393,2.857],"clio":[1.598,3.389],"zx":[1.63,3.712],"sport":[1.905,4.36],"mr2":[1.695,3.778],"estate":[1.905,4.405],"fiesta":[1.705,3.635],"focus":[1.841,3.951],"p406":[1.752,4.208],"synergy":[1.764,4.05],"galaxy":[1.905,4.372],"tiguan":[1.848,4.027],"midget":[1.339,3.135]});
const pairKey=(a,b)=>[a.id,b.id].sort().join('|');
function aligned(p,elapsed){
 const q=p.contactPose,lead=clamp((elapsed-q.elapsed)/1000,0,POSE_SKEW_MS/1000),[width,length]=MOTORWAY_COLLISION_DIMS[p.car]||[1.8,4.2];
 return {id:p.id,x:q.offset+(q.steer+q.bump)*lead,s:q.distance+q.speed*lead,speed:q.speed,steer:q.steer,bump:q.bump,stun:0,width,length};
}
function fresh(p,now,elapsed){
 const q=p.contactPose;
 return !p.disconnected&&p.finish===null&&q&&now-q.sampleAt<=FRESH_MS&&Math.abs(elapsed-q.elapsed)<=CLOCK_SKEW_MS;
}
const copy=r=>({...r});
function overlap(a,b){return Math.abs(b.x-a.x)<(a.width+b.width)*.48&&Math.abs(b.s-a.s)<(a.length+b.length)*.46}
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
 let lo=0,hi=1;
 for(const [axis,limit] of [['x',(a.width+b.width)*.48],['s',(a.length+b.length)*.46]]){
  const old=prev.b[axis]-prev.a[axis],delta=b[axis]-a[axis]-old;
  if(Math.abs(delta)<1e-8){if(Math.abs(old)>=limit)return null;continue}
  const t1=(-limit-old)/delta,t2=(limit-old)/delta;
  lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>=hi)return null;
 }
 const u=lo+Math.min(.08,(hi-lo)*.2);
 const at=(old,cur)=>({...cur,x:old.x+(cur.x-old.x)*u,s:old.s+(cur.s-old.s)*u});
 return [at(prev.a,a),at(prev.b,b)];
}
const rounded=x=>Math.round(x*1000)/1000;
function effect(before,after){return {id:before.id,dx:rounded(after.x-before.x),ds:rounded(after.s-before.s),dv:rounded(after.speed-before.speed),dbump:rounded(after.bump-before.bump),stun:rounded(after.stun)}}
export class MotorwayRoomContacts{
 constructor(){this.sequence=0;this.reset()}
 reset(){this.cooldowns=new Map();this.lastImpact=new Map();this.history=new Map();this.events=[]}
 read(now){this.events=this.events.filter(e=>now-e.at<=EVENT_TTL_MS);return this.events}
 detect(players,now,raceElapsed,round){
  this.read(now);
  const live=players.filter(p=>fresh(p,now,raceElapsed));
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
   const left=live[i],right=live[j],aTime=left.contactPose.elapsed,bTime=right.contactPose.elapsed;
   if(Math.abs(aTime-bTime)>POSE_SKEW_MS)continue;
   const key=pairKey(left,right),previous=this.lastImpact.get(key);
   // Both players must have supplied a newer sample after an impact. A fast
   // poller cannot repeatedly push against the other player's old frame.
   if(previous&&(aTime<=previous.a||bTime<=previous.b))continue;
   const elapsed=Math.max(aTime,bTime);let a=aligned(left,elapsed),b=aligned(right,elapsed);
   const prev=this.history.get(key);
   this.history.set(key,{elapsed,a:copy(a),b:copy(b)});
   // Prefer first entry into the contact box if the cars crossed between
   // samples; the final overlap alone can give the opposite approach sign.
   const swept=prev&&!overlap(prev.a,prev.b)?sweptPair(prev,a,b,elapsed):null;
   if(swept)[a,b]=swept;else if(!overlap(a,b))continue;
   const beforeA=copy(a),beforeB=copy(b);
   const [impact]=resolveMotorwayContacts([a,b],now/1000,this.cooldowns);
   if(!impact)continue;
   this.lastImpact.set(key,{a:aTime,b:bTime});
   this.events.push({id:++this.sequence,at:now,round,attacker:impact.attacker,victim:impact.victim,axis:impact.axis,effects:[effect(beforeA,a),effect(beforeB,b)]});
   if(this.events.length>MAX_EVENTS)this.events.splice(0,this.events.length-MAX_EVENTS);
  }
 }
}
