// Local presentation only; scores, shot physics and readyAt are unchanged.
import {BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_RESET_MS} from './bowling-engine.js?v=13';
export const TV_CAMERA_LEAD_MS=430,TV_CAMERA_HOLD_MS=4250,TV_CAMERA_RETURN_MS=600;
export function bowlingTvCamera(shot,time){
 if(!shot||!Number.isFinite(shot.at))return null;
 const resetEnd=shot.at+BOWLING_ROLL_MS+(shot.replay?BOWLING_REPLAY_MS:0)+BOWLING_RESET_MS;
 const start=resetEnd-TV_CAMERA_LEAD_MS,holdEnd=resetEnd+TV_CAMERA_HOLD_MS,end=holdEnd+TV_CAMERA_RETURN_MS;
 if(time<start||time>=end)return null;
 return {phase:time<holdEnd?'screen':'return',start,holdEnd,end,elapsed:time-start};
}
// A local toggle pins the same in-world television camera, without
// pausing other lanes or changing any multiplayer message/timer.
export function createBowlingScoreCamera(){
 let manualStart=null,returnStart=null,skipped=null;
 const identity=shot=>shot?shot.serial+'|'+shot.at:null;
 function view(shot,time){
  if(manualStart!==null)return {phase:'screen',manual:true,start:manualStart,elapsed:Math.max(0,time-manualStart)};
  if(returnStart!==null&&time<returnStart+TV_CAMERA_RETURN_MS)return {phase:'return',manual:true,start:returnStart,holdEnd:returnStart,end:returnStart+TV_CAMERA_RETURN_MS,elapsed:Math.max(0,time-returnStart)};
  if(identity(shot)===skipped)return null;
  return bowlingTvCamera(shot,time);
 }
 return {
  view,
  isManual:()=>manualStart!==null,
  toggle(shot,time){
   if(manualStart===null){manualStart=time;returnStart=null;return true}
   // If the automatic look is currently due, don't re-open it as soon as
   // the player presses Back to lane. A later shot still gets its own reveal.
   if(bowlingTvCamera(shot,time))skipped=identity(shot);
   manualStart=null;returnStart=time;return false;
  },
  reset(){manualStart=returnStart=skipped=null}
 };
}
