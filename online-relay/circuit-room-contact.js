// Relay assigns each circuit hit once to both peers. No racing score, lap,
// checkpoint or player orientation is ever authored by this contact module.
import {circuitPairContact,circuitPairKey} from '../circuit-contact.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const rounded=n=>Math.round(n*1000)/1000;
function aligned(p,t,planar=false){
 const q=p.state,dt=clamp((t-(q.circuitAt??q.sampleAt))/1000,0,.12);
 return {id:p.id,car:p.car,x:q.x+q.vx*dt,y:planar?0:q.y,z:q.z+q.vz*dt,yaw:q.yaw,vx:q.vx,vz:q.vz};
}
function fresh(p,t){return !p.disconnected&&p.finish===null&&p.state&&t-p.state.sampleAt<=250&&Number.isFinite(p.state.vx)&&Number.isFinite(p.state.vz)}
function continuous(prev,a,b,t){
 if(!prev||t<=prev.t||t-prev.t>220)return null;
 const dt=(t-prev.t)/1000;
 for(const [old,q] of [[prev.a,a],[prev.b,b]])if(Math.hypot(q.x-old.x,q.z-old.z)>Math.max(10,Math.hypot(old.vx,old.vz),Math.hypot(q.vx,q.vz))*dt+2)return null;
 return prev;
}
const wire=e=>({id:e.id,dx:rounded(clamp(e.dx,-6,6)),dz:rounded(clamp(e.dz,-6,6)),dvx:rounded(clamp(e.dvx,-34,34)),dvz:rounded(clamp(e.dvz,-34,34)),loss:rounded(clamp(e.loss,0,8))});
export class CircuitRoomContacts{
 constructor(){this.reset()}
 reset(){this.sequence=0;this.cooldowns=new Map();this.history=new Map();this.pending=new Map();this.events=[]}
 read(now){this.events=this.events.filter(e=>now-e.at<=2500);return this.events}
 // The individual driver's monotonic acknowledgement is already part of
 // the wire protocol. Never resend acknowledged impacts or unrelated
 // pairs in crowded rooms; physics and event retention remain shared.
 forPlayer(now,id,ack=0){return this.read(now).filter(e=>e.id>ack&&e.effects.some(effect=>effect.id===id))}
 detect(players,t,round,planar=false){
  this.read(t);const live=players.filter(p=>fresh(p,t));
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
   const A=live[i],B=live[j];const aAt=A.state.circuitAt??A.state.sampleAt,bAt=B.state.circuitAt??B.state.sampleAt;if(Math.abs(aAt-bAt)>150)continue;
   const key=circuitPairKey(A,B),last=this.pending.get(key);
   if(last&&t-last.at<2500&&(A.state.sampleAt<=last.a||B.state.sampleAt<=last.b||A.state.circuitContactAck<last.id||B.state.circuitContactAck<last.id))continue;
   const time=Math.max(aAt,bAt),a=aligned(A,time,planar),b=aligned(B,time,planar);
   const prev=continuous(this.history.get(key),a,b,time);
   this.history.set(key,{t:time,a,b});
   const hit=circuitPairContact(a,b,{previous:prev,now:t/1000,cooldowns:this.cooldowns});
   if(!hit||hit.kind==='separation'&&Math.max(Math.hypot(hit.a.dx,hit.a.dz),Math.hypot(hit.b.dx,hit.b.dz))<.12)continue;
   const id=++this.sequence;this.pending.set(key,{id,at:t,a:A.state.sampleAt,b:B.state.sampleAt});
   this.events.push({id,at:t,round,kind:hit.kind,strength:rounded(hit.strength),axis:hit.axis||null,attacker:hit.attacker,effects:[wire(hit.a),wire(hit.b)]});
   if(this.events.length>48)this.events.shift();
  }
 }
}
