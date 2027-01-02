// Timed presentation derived from the authoritative lane and its same replay.
// No extra network traffic, no scoring mutations.
import {BOWLING_LANE as BOARD,BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_RESET_MS,newPins} from './bowling-engine.js?v=6';
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),lerp=(a,b,t)=>a+(b-a)*t,smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export function pinsetterFrame(lane,animation,time){
 const shot=animation?.shot;if(!lane?.next||!shot||shot.serial!==lane.serial)return null;
 const begin=shot.at+BOWLING_ROLL_MS+(shot.replay?BOWLING_REPLAY_MS:0);
 if(time<begin||time>=begin+BOWLING_RESET_MS)return null;
 const q=clamp((time-begin)/BOWLING_RESET_MS),keep=lane.next==='keep',rack=keep?lane.pins:newPins(),end=animation.frames.at(-1).pins,raised=2.85;
 const front=BOARD.head-1.45,back=BOARD.length+.52;
 const sweep=smooth((q-.28)/.38);
 // The entire mechanism is concealed in the masking unit. The sweep
 // descends inside the opening, clears the deck and retracts.
 const bar={z:q<.15?lerp(back,front,smooth(q/.15)):lerp(front,back,sweep),y:q<.15?3.25:q<.28?lerp(3.25,.52,smooth((q-.15)/.13)):q>.66?lerp(.52,3.25,smooth((q-.66)/.22)):.52};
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
 return {pins,bar,tableY,progress:q};
}
