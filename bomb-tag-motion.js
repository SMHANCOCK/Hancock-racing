// Client-only presentation. The room's fixed-step clock and collision/tag
// outcomes remain authoritative. Prediction is rebased once per new sample,
// never pulled back towards the same stale yaw/speed every render frame.
import {STEP,driveBombCar,bombDrivingObstacles} from './bomb-tag-engine.js?v=8';
import {createOnlineMotion,pushOnlinePose,sampleOnlinePose} from './online-motion.js?v=5';
const STEP_MS=STEP*1000,MAX_LEAD=1800,HISTORY_MS=4000;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const mix=(a,b,k)=>a+(b-a)*k;
export function createBombMotion(){
 return {pose:null,at:null,sourceAt:null,active:false,inputs:[],correction:{x:0,z:0,yaw:0},peers:new Map(),lastRender:null,lead:0,visual:null,obstacles:null};
}
export function recordBombControls(state,now,mask){
 if(!Number.isFinite(now))return;
 const history=state.inputs,last=history.at(-1);if(last&&now<last.at)now=last.at;
 if(!last||last.mask!==mask)history.push({at:now,mask});
 // Keep one entry before the history horizon for lookup continuity.
 while(history.length>1&&history[1].at<now-HISTORY_MS)history.shift();
}
function controlAt(state,time,mask){
 for(let i=state.inputs.length-1;i>=0;i--)if(state.inputs[i].at<=time)return state.inputs[i].mask;
 return state.inputs[0]?.mask??mask;
}
function targetTime(state,now){
 return clamp(now+state.lead,state.sourceAt,state.sourceAt+MAX_LEAD);
}
function advance(state,match,mask,now){
 if(!state.pose)return null;
 const target=targetTime(state,now),obstacles=bombDrivingObstacles(match);
 // The same fixed-step driving path as the room. Bound speculative work if
 // a handset resumes after being backgrounded or the socket falls behind.
 while(state.at+STEP_MS<=target+.001){
  state.at+=STEP_MS;driveBombCar(state.pose,controlAt(state,state.at-state.lead,mask),STEP,null,obstacles);
 }
 // The 30 Hz authority is sampled at render rate without mutating its
 // simulated tick. A fractional clone also respects static collision walls.
 const p={...state.pose},rest=clamp((target-state.at)/1000,0,STEP);
 if(rest>0)driveBombCar(p,mask,rest,null,obstacles);
 return p;
}
function resetLocal(state,car,at,active){
 state.pose={...car};state.at=state.sourceAt=at;state.active=active;
 state.correction={x:0,z:0,yaw:0};state.lastRender=null;state.visual={...car};
}
// The local car drives on its own render clock, never on packet arrival.
// Predict the *future* authoritative pose over the estimated input travel
// time. Server control samples necessarily lag behind physical button taps;
// replaying them at receipt time makes a held turn fight its own history.
export function reconcileBombMotion(state,match,you,now,mask=0,rtt=0){
 const car=match?.cars.find(c=>c.id===you),at=Number(match?.at);
 if(!car||!Number.isFinite(at))return false;
 const active=car.alive&&!match.finished&&!match.nextAt&&now>=match.startAt;
 recordBombControls(state,now,mask);
 state.obstacles=bombDrivingObstacles(match);
 const lead=clamp(rtt*.5+(rtt>0?32:0),0,650);
 if(!state.pose||!active||!state.active){
  resetLocal(state,car,at,active);state.lead=lead;
 }else if(at>state.sourceAt){
  // Filter delay measurements. A slower connection should extend the
  // prediction horizon instead of freezing the car after 300 milliseconds.
  state.lead=mix(state.lead,lead,state.lead===0?1:.18);
  state.pose={...car};state.sourceAt=state.at=at;
  // An authoritative pass grants the same escape boost immediately,
  // without replacing the position or steering that the player is seeing.
  if((car.escapeTime||0)>(state.visual.escapeTime||0)+.15){
   state.visual.escapeTime=car.escapeTime;
   state.visual.speed=car.speed;
  }
 }
 // Timestamp histories instead of receipt-clock extrapolation. All cars
 // share this fixed-step match time, so two peers cannot independently
 // make up different interpolation clocks from the same snapshot.
 for(const p of match.cars){
  if(p.id===you)continue;
  if(!p.alive||match.nextAt||match.finished||now<match.startAt){state.peers.delete(p.id);continue}
  let peer=state.peers.get(p.id);
  if(!peer){peer={motion:createOnlineMotion(),out:{}};state.peers.set(p.id,peer)}
  pushOnlinePose(peer.motion,{...p,sampleAt:at,y:0,roll:0,vx:Math.sin(p.yaw)*p.speed,vz:Math.cos(p.yaw)*p.speed},now);
 }
 return true;
}
export function sampleBombLocal(state,match,you,now,mask=0,dt=0){
 const car=match?.cars.find(c=>c.id===you);if(!car)return null;
 recordBombControls(state,now,mask);
 if(!car.alive||match.finished||match.nextAt||now<match.startAt){
  if(state.active||!state.pose)resetLocal(state,car,match.at,false);
  return car;
 }
 if(!state.active||!state.pose)resetLocal(state,car,match.at,true);
 const target=advance(state,match,mask,now),c=state.correction;
 const p=state.visual,step=clamp(dt,0,.07),obstacles=state.obstacles||bombDrivingObstacles(match);
 // Never advance or alter the visible car from a network callback. The
 // exact same driving function responds immediately to our live input.
 if(step>0){
  let remaining=step;
  while(remaining>1e-6){const d=Math.min(STEP,remaining);driveBombCar(p,mask,d,null,obstacles);remaining-=d}
  // Slow convergence, independent of response cadence. In particular,
  // catch-up cannot turn the wheels opposite to the currently held turn,
  // or drag a moving vehicle backwards. Large errors catch up faster, but
  // remain bounded. Physical contact is still resolved by the room.
  const age=Math.max(0,now-state.sourceAt);
  if(age<MAX_LEAD-state.lead){
   const errorX=target.x-p.x,errorZ=target.z-p.z,dist=Math.hypot(errorX,errorZ);
   const steer=!!(mask&3),throttle=!!(mask&4),brake=!!(mask&8),moving=Math.abs(p.speed)>1;
   const k=1-Math.exp(-step*(dist>8?3.0:1.6));
   const limit=Math.min(k,(dist>8?8:4.5)*step/Math.max(.001,dist));
   let dx=errorX*limit,dz=errorZ*limit;
   // No backward correction faster than a quarter of forward movement.
   if(moving){
    const dir=Math.sign(p.speed),fx=Math.sin(p.yaw)*dir,fz=Math.cos(p.yaw)*dir;
    const along=dx*fx+dz*fz,min=-Math.abs(p.speed)*step*.25;
    if(along<min){dx+=(min-along)*fx;dz+=(min-along)*fz}
   }
   p.x+=dx;p.z+=dz;
   const yawError=angle(p.yaw,target.yaw),yawLimit=(steer?.32:dist>8?1.7:1.0)*step;
   p.yaw+=clamp(yawError*(1-Math.exp(-step*2.5)),-yawLimit,yawLimit);
   // Use slow speed adjustment, never overwrite the live accelerator or
   // brake. This is also important when the server sees a late release.
   const speedError=target.speed-p.speed;
   p.speed+=clamp(speedError*(1-Math.exp(-step*2)),-(throttle?3:8)*step,(brake?3:8)*step);
   // Safe projection of the small correction against the same arena solids.
   // dt=0 does not move the vehicle, but resolves overlaps.
   const projected={...p};driveBombCar(projected,mask,0,null,obstacles);p.x=projected.x;p.z=projected.z;
  }
 }
 c.x=p.x-target.x;c.z=p.z-target.z;c.yaw=angle(target.yaw,p.yaw);
 state.lastRender={...p};return state.lastRender;
}
export function sampleBombPeer(state,car,now){
 if(!car?.alive)return car;
 const peer=state.peers.get(car.id);if(!peer)return car;
 const p=sampleOnlinePose(peer.motion,now,peer.out);if(!p)return car;
 const h=peer.motion.history,a=h[0],b=h[1]||a;
 const k=a===b?0:clamp((peer.motion.cursor-a.time)/(b.time-a.time),0,1);
 p.speed=mix(a.speed,b.speed,k);p.steer=mix(a.steer,b.steer,k);
 return p;
}
