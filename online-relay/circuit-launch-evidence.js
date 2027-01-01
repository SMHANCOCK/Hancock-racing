// Launch timing is checked against the room's own clock, never a client green time.
export const LAUNCH_WINDOW_MS=600;
export const validLaunchOffset=x=>Number.isFinite(x)&&x>=-LAUNCH_WINDOW_MS&&x<0;
export const validCircuitTrack=x=>['sunset','london','cliff','topgear','heathfield'].includes(x);
// A client clock estimate can be off by 100 ms; allow 500 ms transit. Require
// released baseline, an independently observed press, and no later release.
// This validates reported controls, not physical hardware authenticity.
export function observeCircuitLaunch(prior,startAt,now,pose){
 const state=prior||{released:false,offset:null,terminal:false};
 if(state.terminal||now<startAt-3200||now>startAt+3000)return {state,success:false};
 const evidence=pose?.launchEvidence,attempt=pose?.launchAttempt;
 if(evidence?.pressed===false){
  if(now<startAt){state.released=true;state.offset=null}
  else state.offset=null;
 }
 if(attempt?.heldAtGreen===true&&now>=startAt){
  const success=state.released&&state.offset!==null&&validLaunchOffset(attempt.pressOffsetMs)&&Math.abs(state.offset-attempt.pressOffsetMs)<=2;
  state.terminal=true;return {state,success};
 }
 if(evidence?.pressed===true&&state.released&&validLaunchOffset(evidence.pressOffsetMs)){
  const receipt=now-startAt-evidence.pressOffsetMs;
  if(state.offset===null&&receipt>=-100&&receipt<=500)state.offset=evidence.pressOffsetMs;
 }
 return {state,success:false};
}
