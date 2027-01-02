// Presentation only: smooth spectator snapshots without delaying local driving.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const keys=['x','z','yaw','speed','steer','puckX'];
export function createShufflePoseSmoother(){
 let samples=[],lag=190,playhead=null,lastFrame=null;
 const copy=p=>({...p});
 function push(target,at){
  if(!target||!Number.isFinite(at))return;
  const latest=samples.at(-1),pose=copy(target);
  if(!latest){samples=[{pose,at}];return}
  if(at<=latest.at||Number(target.steps)<Number(latest.pose.steps))return;
  if(target.steps===latest.pose.steps&&keys.every(k=>(target[k]||0)===(latest.pose[k]||0)))return;
  const gap=at-latest.at;
  // A long packet gap must not let the next update retrospectively jump the
  // already-rendered car. Bridge from its last visible authoritative pose.
  if(gap>lag+30){const anchor=Math.max(latest.at+1,at-lag+25,(playhead??0)+1);if(anchor<at-8)samples.push({pose:latest.pose,at:anchor})}
  if(gap<500)lag=clamp(lag*.82+(gap+80)*.18,160,300);
  samples.push({pose,at});if(samples.length>32)samples.splice(0,samples.length-32);
 }
 function sample(at){
  if(!samples.length)return null;
  const desired=at-lag;
  if(playhead===null||lastFrame===null||at-lastFrame>1000)playhead=desired;
  else{const dt=Math.max(0,at-lastFrame);playhead+=dt+clamp(desired-playhead-dt,-dt*.18,dt*.22)}
  lastFrame=at;while(samples.length>2&&samples[1].at<=playhead)samples.shift();
  const a=samples[0],b=samples[1];if(!b||playhead>=b.at)return copy((b||a).pose);if(playhead<=a.at)return copy(a.pose);
  const f=clamp((playhead-a.at)/(b.at-a.at),0,1),p=copy(b.pose);
  for(const k of keys){const u=Number(a.pose[k])||0,v=Number(b.pose[k])||0;p[k]=u+(v-u)*f}
  return p;
 }
 return {push,sample,reset(){samples=[];lag=190;playhead=lastFrame=null}};
}
export function blendShuffleImpact(from,to,age,duration=140){
 if(!from||!to||age>=duration)return to;
 const q=clamp(age/duration,0,1),f=q*q*(3-2*q),p={...to};
 for(const k of keys)p[k]=(Number(from[k])||0)+((Number(to[k])||0)-(Number(from[k])||0))*f;
 return p;
}
// An impact is already shared in the authoritative shot. The sand animation
// uses that shot's origin and timestamp, with no extra network events.
export const SAND_COUNT=22,SAND_MS=900;
export function sampleShuffleSand(age,serial,x,z,positions){
 if(age<0||age>=SAND_MS)return 0;
 const t=age/SAND_MS;
 for(let i=0;i<SAND_COUNT;i++){
  const angle=i*2.39996323+serial*.43,speed=.37+((i*17+serial*3)%13)/13*.8,r=.12+speed*t;
  const j=i*3;
  positions[j]=x+Math.cos(angle)*r;
  positions[j+1]=.55+Math.sin(Math.PI*t)*(.18+((i*7)%11)/11*.4);
  positions[j+2]=z+Math.sin(angle)*r*.7+.16*t;
 }
 return .86*(1-t)**1.3;
}

// Each side has four pucks per round. Allocate turns to members in order.
export function hudPuckAllocation(teamSize,index,shotsUsed){
 const total=Math.max(0,Math.floor((4+teamSize-1-index)/teamSize));
 const used=Math.max(0,Math.min(total,Math.floor((shotsUsed+teamSize-1-index)/teamSize)));
 return {total,remaining:total-used};
}
