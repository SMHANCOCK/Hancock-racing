// Shared foreground simulation and optional local-only diagnostics.
// Physics never takes giant time steps after a slow frame or hidden tab.
export function framePlan(seconds,maxStep,maxCatchup){
 const elapsed=Math.max(0,Number.isFinite(seconds)?seconds:0);
 const simulated=Math.min(elapsed,maxCatchup),steps=simulated>0?Math.ceil(simulated/maxStep):0;
 return {elapsed,simulated,steps,step:steps?simulated/steps:0,dropped:elapsed-simulated};
}
export function performanceDebugEnabled(){
 try{return new URLSearchParams(location.search).get('lanStats')==='1'||sessionStorage.getItem('hancockPerfStats')==='1'}catch{return false}
}
export function createPerfMeter({enabled=performanceDebugEnabled(),parent=globalThis.document?.body}={}){
 let box=null,last=0,start=0,frames=0,slow=0,worst=0;
 function update(now,active,{rtt=0,ratio=1,queue=0,gap=null,buffer=null,recoveries=null,playRecoveries=null,peakBuffer=null,lastRecovery=null}={}){
  if(!enabled||!parent)return;
  if(!active){if(box)box.hidden=true;last=start=frames=slow=worst=0;return}
  if(!box){box=document.createElement('div');box.setAttribute('role','status');box.style.cssText='position:fixed;z-index:90;right:8px;top:8px;background:#101721e8;color:#fff;padding:4px 7px;border:1px solid #ffffff66;border-radius:5px;font:700 11px monospace;pointer-events:none;white-space:pre';parent.append(box)}
  box.hidden=false;if(!start){start=last=now;return}
  if(now-last>50)slow++;worst=Math.max(worst,now-last);frames++;last=now;
  if(now-start>=1500){box.textContent=Math.round(frames*1000/(now-start))+' FPS · '+Math.round(rtt)+'ms · '+Number(ratio).toFixed(2)+'x · '+queue+' queued'+(slow?' · '+slow+' slow':'')+(gap!==null?'\nGAP '+Math.round(gap)+'ms · BUF '+Math.round(buffer||0)+'ms · FRAME '+Math.round(worst)+'ms':'')+(recoveries!==null?'\nRESYNC '+recoveries+(playRecoveries!==null?' / PLAY '+playRecoveries:'')+' · PEAK BUF '+Math.round(peakBuffer||0)+'ms':'')+(lastRecovery?'\nLAST '+lastRecovery.phase.toUpperCase()+' · GAP '+lastRecovery.gap+'ms · FRAME '+lastRecovery.frame+'ms':'');start=now;frames=slow=worst=0}
 }
 return {update};
}
