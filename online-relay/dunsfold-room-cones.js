// Only the first plausible strike of each fixed Dunsfold cone is recorded.
// The finite per-race log is acknowledged by each client. No debris poses,
// broadcasts, or extra requests; all peers simulate the same tiny event.
import {planDunsfoldCones,dunsfoldConeReferenceFrame,DUNSFOLD_CONE_ANGLE_STEPS} from '../topgear-track.js';
import {HEATHFIELD_CLOSURE_CONES} from '../heathfield-cone-sites.js';
import {heathfieldElevation} from '../heathfield-route.js';
export const DUNSFOLD_RELAY_CONES=Object.freeze(planDunsfoldCones(dunsfoldConeReferenceFrame).map(Object.freeze));
export const HEATHFIELD_RELAY_CONES=HEATHFIELD_CLOSURE_CONES;
export class DunsfoldRoomCones{
 constructor(){this.reset()}
 reset(){this.events=[];this.hit=new Set()}
 snapshot(ack=0){return {coneSync:true,...(ack<this.events.length?{coneFrom:ack,coneEvents:this.events.slice(ack)}:{})}}
 receive(hits,pose,previous,now,startAt,track='topgear'){
  const sites=track==='heathfield'?HEATHFIELD_RELAY_CONES:track==='topgear'?DUNSFOLD_RELAY_CONES:null;
  const nearGround=p=>p&&Number.isFinite(p.y)&&Math.abs(p.y-(track==='heathfield'?heathfieldElevation(p.x,p.z):0))<=1.1;
  if(!sites||!Array.isArray(hits)||!nearGround(pose))return;
  for(const row of hits.slice(0,8)){
   if(!Array.isArray(row)||row.length!==4)continue;
   const [id,angle,pace,elapsed]=row;
   if(!Number.isInteger(id)||!sites[id]||this.hit.has(id)||!Number.isInteger(angle)||angle<0||angle>=DUNSFOLD_CONE_ANGLE_STEPS||!Number.isInteger(pace)||pace<1||pace>55||!Number.isSafeInteger(elapsed)||elapsed<0)continue;
   const at=startAt+elapsed;if(at>now+120||at<now-1800)continue;
   const cone=sites[id];
   // Position evidence includes the current pose and previous recent pose.
   // Allow up to a quarter-second of motion (plus the contact footprint)
   // for paced/queued polls, but disallow striking a cone across the map.
   const close=p=>nearGround(p)&&Math.hypot(p.x-cone.x,p.z-cone.z)<=20;
   if(!close(pose)&&!(previous&&now-previous.sampleAt<=350&&close(previous)))continue;
   this.hit.add(id);this.events.push([id,angle,pace,Math.min(now,at)]);
  }
 }
}
