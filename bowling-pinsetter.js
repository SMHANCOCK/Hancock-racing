// Timed presentation derived from the authoritative lane and its same replay.
// No extra network traffic, no scoring mutations.
import {BOWLING_LANE as BOARD,BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_RESET_MS,newPins} from './bowling-engine.js?v=12';
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),lerp=(a,b,t)=>a+(b-a)*t,smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export const SWEEP_FRONT=BOARD.head-1.45,SWEEP_BACK=BOARD.length+.52;
export const PARKED_SWEEP=Object.freeze({z:SWEEP_FRONT,y:3.25,angle:-.88});
// Two equal-length links between the stationary upper pivot and moving
// sweep axle. Keep both rods connected throughout the full cycle.
export function sweepLinkage(bar=PARKED_SWEEP){
 const anchor={y:3.65,z:BOARD.head+2.3},end={y:bar.y+.16*Math.cos(bar.angle),z:bar.z+.16*Math.sin(bar.angle)};
 const dy=end.y-anchor.y,dz=end.z-anchor.z,d=Math.hypot(dy,dz),length=2.96;
 const h=Math.sqrt(Math.max(0,length*length-d*d/4));
 const joint={y:(anchor.y+end.y)/2+Math.abs(dz)/Math.max(d,.0001)*h,z:(anchor.z+end.z)/2-(Math.sign(dz)||1)*dy/Math.max(d,.0001)*h};
 return {anchor,joint,end,length};
}
export function pinsetterFrame(lane,animation,time){
 const shot=animation?.shot;if(!lane?.next||!shot||shot.serial!==lane.serial)return null;
 const begin=shot.at+BOWLING_ROLL_MS+(shot.replay?BOWLING_REPLAY_MS:0);
 if(time<begin||time>=begin+BOWLING_RESET_MS)return null;
 const q=clamp((time-begin)/BOWLING_RESET_MS),keep=lane.next==='keep',rack=keep?lane.pins:newPins(),end=animation.frames.at(-1).pins,raised=2.85;
 const front=SWEEP_FRONT,back=SWEEP_BACK;
 const sweep=smooth((q-.28)/.38);
 // As in an enclosed free-fall machine: the guard drops in front
 // of the rack; once the standing pins are lifted, the sweep moves rearward.
 // It then tilts up and returns to its parked position above the opening.
 const down=smooth(q/.18),up=smooth((q-.66)/.16),returning=smooth((q-.82)/.18);
 const bar={z:q<.28?front:q<.66?lerp(front,back,sweep):lerp(back,front,returning),
  y:q<.28?lerp(3.25,.52,down):q<.66?.52:lerp(.52,3.25,up),
  angle:q<.28?lerp(-.88,0,down):q<.66?0:lerp(0,-.88,up)};
 let pins=[];
 if(q<.66){
  for(const p of end){
   if(keep&&!p.down){const target=rack.find(v=>v.id===p.id)||p,h=smooth((q-.08)/.14);pins.push({...p,x:lerp(p.x,target.x,sweep),z:lerp(p.z,target.z,sweep),y:lerp(.36,raised,h),fall:0,down:false});continue}
   // The descending sweep catches fallen pins and pulls them into the pit.
   const swept=q<.28?p.z:Math.max(p.z,bar.z-.28),sink=smooth((swept-(BOARD.length-.25))/.6);
   if(q>.28&&sink>=.98)continue;
   pins.push({...p,z:swept,y:.36-sink*1.05});
  }
 }else{
  const h=smooth((q-.72)/.19);
  pins=rack.map(p=>({...p,y:lerp(raised,.36,h),fall:0,down:false}));
 }
 // Lower gripper table to meet standing pin tops, lift the spare rack
 // before sweeping, then lower with the new/respot rack.
 const tableY=q<.08?lerp(4.6,2.17,smooth(q/.08)):q<.22?lerp(2.17,raised+1.81,smooth((q-.08)/.14)):q<.72?raised+1.81:q<.91?lerp(raised+1.81,2.17,smooth((q-.72)/.19)):lerp(2.17,4.6,smooth((q-.91)/.09));
 const cups=newPins().map(p=>{
  // Before a spare is lifted, grippers move to the displaced upright pins;
  // once lifted, they re-centre with the rack for respotting.
  const upright=keep?end.find(v=>v.id===p.id&&!v.down):null;
  return upright?{id:p.id,x:lerp(upright.x,p.x,sweep),z:lerp(upright.z,p.z,sweep)}:p;
 });
 return {pins,bar,tableY,cups,progress:q};
}
