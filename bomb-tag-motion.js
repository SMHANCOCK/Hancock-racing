// Client-only presentation. The room's fixed-step clock and collision/tag
// outcomes remain authoritative. Prediction is rebased once per new sample,
// never pulled back towards the same stale yaw/speed every render frame.
import {STEP,driveBombCar,bombDrivingObstacles} from './bomb-tag-engine.js?v=8';
import {createOnlineMotion,pushOnlinePose,sampleOnlinePose} from './online-motion.js?v=5';
const STEP_MS=STEP*1000,MAX_LEAD=300,HISTORY_MS=2000;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const mix=(a,b,k)=>a+(b-a)*k;
export function createBombMotion(){
 return {pose:null,at:null,sourceAt:null,active:false,inputs:[],correction:{x:0,z:0,yaw:0},peers:new Map(),lastRender:null};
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
 return clamp(now,state.sourceAt,state.sourceAt+MAX_LEAD);
}
function advance(state,match,mask,now){
 if(!state.pose)return null;
 const target=targetTime(state,now),obstacles=bombDrivingObstacles(match);
 // The same fixed-step driving path as the room. Bound speculative work if
 // a handset resumes after being backgrounded or the socket falls behind.
 while(state.at+STEP_MS<=target+.001){
  state.at+=STEP_MS;driveBombCar(state.pose,controlAt(state,state.at,mask),STEP,null,obstacles);
 }
 // The 30 Hz authority is sampled at render rate without mutating its
 // simulated tick. A fractional clone also respects static collision walls.
 const p={...state.pose},rest=clamp((target-state.at)/1000,0,STEP);
 if(rest>0)driveBombCar(p,mask,rest,null,obstacles);
 return p;
}
function resetLocal(state,car,at,active){
 state.pose={...car};state.at=state.sourceAt=at;state.active=active;
 state.correction={x:0,z:0,yaw:0};state.lastRender=null;
}
function capCorrection(c,dx,dz,dyaw){
 const mag=Math.hypot(dx,dz),limit=Math.min(1,5/Math.max(.001,mag));
 c.x=dx*limit;c.z=dz*limit;c.yaw=clamp(dyaw,-1.1,1.1);
}
// Rebuild speculation using the controls retained since the authoritative
// physics timestamp; preserve the current rendered pose as a separate offset.
export function reconcileBombMotion(state,match,you,now,mask=0){
 const car=match?.cars.find(c=>c.id===you),at=Number(match?.at);
 if(!car||!Number.isFinite(at))return false;
 const active=car.alive&&!match.finished&&!match.nextAt&&now>=match.startAt;
 recordBombControls(state,now,mask);
 if(!state.pose||!active||!state.active||at-state.sourceAt>900){
  resetLocal(state,car,at,active);
 }else if(at>state.sourceAt){
  const before=advance(state,match,mask,now),c=state.correction;
  const display={x:before.x+c.x,z:before.z+c.z,yaw:before.yaw+c.yaw};
  state.pose={...car};state.sourceAt=state.at=at;
  const predicted=advance(state,match,mask,now);
  capCorrection(c,display.x-predicted.x,display.z-predicted.z,angle(predicted.yaw,display.yaw));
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
 const p=advance(state,match,mask,now),c=state.correction,step=clamp(dt,0,.1);
 const k=1-Math.exp(-step*10),mag=Math.hypot(c.x,c.z);
 const f=Math.min(k,12*step/Math.max(.001,mag));
 c.x*=1-f;c.z*=1-f;c.yaw-=Math.sign(c.yaw)*Math.min(Math.abs(c.yaw)*k,4*step);
 p.x+=c.x;p.z+=c.z;p.yaw+=c.yaw;state.lastRender=p;
 return p;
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
