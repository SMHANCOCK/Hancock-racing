// Local presentation only; scores, shot physics and readyAt are unchanged.
import {BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_RESET_MS} from './bowling-engine.js?v=13';
export const TV_CAMERA_LEAD_MS=430,TV_CAMERA_HOLD_MS=1650,TV_CAMERA_RETURN_MS=600;
export function bowlingTvCamera(shot,time){
 if(!shot||!Number.isFinite(shot.at))return null;
 const resetEnd=shot.at+BOWLING_ROLL_MS+(shot.replay?BOWLING_REPLAY_MS:0)+BOWLING_RESET_MS;
 const start=resetEnd-TV_CAMERA_LEAD_MS,holdEnd=resetEnd+TV_CAMERA_HOLD_MS,end=holdEnd+TV_CAMERA_RETURN_MS;
 if(time<start||time>=end)return null;
 return {phase:time<holdEnd?'screen':'return',start,holdEnd,end,elapsed:time-start};
}
