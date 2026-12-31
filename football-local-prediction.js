import {predictFootballCar,STEP,FIELD,sanitiseInput} from './online-relay/football-engine.js?v=25';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const mix=(a,b,t)=>a+(b-a)*t;
const changed=(a,b)=>!b||a.steer!==b.steer||a.throttle!==b.throttle||a.brake!==b.brake;
export class FootballLocalPrediction{
 constructor(){this.clear()}
 clear(){this.anchor=null;this.history=[];this.last=null;this.dx=this.dz=this.dyaw=0}
 record(input,now){const u=sanitiseInput(input);if(changed(u,this.history.at(-1)?.input))this.history.push({at:now,input:u});while(this.history.length>1&&this.history[1].at<now-500)this.history.shift()}
 estimate(anchor,now){
  let c=anchor.car,t=anchor.at,limit=Math.min(now+8,anchor.at+160),i=0,u=c.input||{};
  // Replay the local controls in wall-clock order, not only the most recent
  // button. This matches the same vehicle's fixed-step offline drive law.
  while(i<this.history.length&&this.history[i].at<=t){u=this.history[i++].input}
  while(t+1e-6<limit){
   while(i<this.history.length&&this.history[i].at<=t+1e-6)u=this.history[i++].input;
   const next=Math.min(limit,t+STEP*1000,this.history[i]?.at??Infinity);if(next<=t)break;
   c=predictFootballCar(c,u,(next-t)/1000);t=next;
  }
  return c;
 }
 sample(state,latest,you,input,now,receivedAt,rtt){
  if(!state||state.phase!=='play'||latest?.phase!=='play'||latest.localDrive?.id!==you){this.clear();return state}
  const a=state.cars.find(c=>c.id===you),b=latest.cars.find(c=>c.id===you);if(!a||!b){this.clear();return state}
  const dt=this.last===null?1/60:clamp((now-this.last)/1000,0,.1);this.last=now;this.record(input,now);
  const reset=this.anchor&&latest.tick<this.anchor.tick;if(reset){this.clear();this.record(input,now);this.last=now}
  const old=this.anchor?this.estimate(this.anchor,now):null;
  if(!this.anchor||this.anchor.tick!==latest.tick){
   this.anchor={tick:latest.tick,car:{...b,...latest.localDrive},at:receivedAt-clamp((Number.isFinite(rtt)?rtt:0)/2,0,90)};
   const next=this.estimate(this.anchor,now);
   if(old){this.dx+=old.x-next.x;this.dz+=old.z-next.z;this.dyaw+=angle(next.yaw,old.yaw)}
  }
  const target=this.estimate(this.anchor,now),distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  // Near another car or ball, fade the prediction out so arbitrary local
  // visual contact cannot get ahead of the shared authoritative collision.
  let nearest=Math.min(distance(a,state.ball),distance(target,latest.ball));
  for(const c of state.cars)if(c.id!==you)nearest=Math.min(nearest,distance(a,c));
  for(const c of latest.cars)if(c.id!==you)nearest=Math.min(nearest,distance(target,c));
  const weight=clamp((nearest-4.2)/3.2,0,1);
  const decay=Math.exp(-dt*15),len=Math.hypot(this.dx,this.dz);if(len>1.1){this.dx*=1.1/len;this.dz*=1.1/len}
  this.dx*=decay;this.dz*=decay;this.dyaw=clamp(this.dyaw,-.35,.35)*decay;
  // The prediction is visual only; respect the actual pitch boundaries even
  // while applying reconciliation offsets. A goal recess uses authority.
  const yaw=target.yaw+this.dyaw,hl=latest.localDrive.hl||2,hw=latest.localDrive.hw||.9,ex=Math.abs(Math.sin(yaw))*hl+Math.abs(Math.cos(yaw))*hw,ez=Math.abs(Math.cos(yaw))*hl+Math.abs(Math.sin(yaw))*hw;
  const x=clamp(target.x+this.dx,-FIELD.halfWidth+ex,FIELD.halfWidth-ex),z=clamp(target.z+this.dz,-FIELD.halfLength+ez,FIELD.halfLength-ez);
  const w=Math.abs(a.z)>FIELD.halfLength-3||Math.abs(target.z)>FIELD.halfLength-3?0:weight;
  const own={...a,x:mix(a.x,x,w),z:mix(a.z,z,w),yaw:a.yaw+angle(a.yaw,target.yaw+this.dyaw)*w,vx:mix(a.vx||0,target.vx||0,w),vz:mix(a.vz||0,target.vz||0,w)};
  return {...state,cars:state.cars.map(c=>c.id===you?own:c)};
 }
}
