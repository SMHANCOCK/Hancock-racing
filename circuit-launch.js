// Shared local start sequence. Press only in the final 600ms red window,
// hold through green. An early pedal attempt is a false start until reset.
export const LAUNCH_STEP_MS=600,LAUNCH_TOTAL_MS=3000,LAUNCH_STALL_SECONDS=.5,LAUNCH_BOOST_SECONDS=.68;
export function launchLights(remaining){
 if(remaining<=0)return 0;if(remaining>3)return -1;
 return Math.min(5,Math.max(1,Math.floor((3000-remaining*1000+1e-6)/LAUNCH_STEP_MS)+1));
}
export function createCircuitLaunch(){
 let first=null,held=false,early=false,armed=false,result=null;
 function observe(remaining,pedal,pulse=pedal){
  if(result||remaining>3||remaining<=0)return;
  const offset=Math.max(-3000,Math.min(-1,-Math.ceil(remaining*1000-1e-6)));
  if(pulse&&!held&&first===null){first=offset;if(offset< -600)early=true}
  if(pedal&&!held){if(first===null)first=offset;if(offset< -600)early=true;armed=!early&&offset>=-600&&first===offset}
  if(!pedal&&held)armed=false;
  held=!!pedal;
 }
 function finish(pedal){
  if(result)return result;
  const perfect=!early&&armed&&held&&pedal;
  result={kind:early?'early':perfect?'perfect':'normal',attempt:perfect?{pressOffsetMs:first,heldAtGreen:true}:null};
  return result;
 }
 // Evidence repeats only during the short pre-green sequence. An initial
 // neutral frame carries no claim; releases are explicitly represented.
 function evidence(){return {pressed:held,pressOffsetMs:first}}
 return {observe,finish,evidence};
}
