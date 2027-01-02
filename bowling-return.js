// Cosmetic deterministic return: every viewer derives the same movement
// from the already-validated bumper impact and the lane's match clock.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t),smoother=t=>t*t*t*(10+t*(-15+6*t));
export const BOWLING_RETURN_MS=2900;
export function bowlingReturnPose(impact,home,elapsed){
 if(!impact||!Number.isFinite(impact.x)||!Number.isFinite(impact.z))return home;
 const ms=Math.max(0,elapsed),brakeMs=180,reverseAt=240,push=Math.min(.82,Math.max(0,impact.speed||0)*.09);
 if(ms<brakeMs){const t=ms/brakeMs;return {...home,x:impact.x,z:impact.z+push*(1-(1-t)*(1-t)),yaw:0,speed:2*push*(1-t)/(brakeMs/1000),steer:0,returning:true}}
 if(ms<reverseAt)return {...home,x:impact.x,z:impact.z+push,yaw:0,speed:0,steer:0,returning:true};
 if(ms>=BOWLING_RETURN_MS)return home;
 const seconds=(BOWLING_RETURN_MS-reverseAt)/1000,q=clamp((ms-reverseAt)/(BOWLING_RETURN_MS-reverseAt),0,1),fromZ=impact.z+push,dx=home.x-impact.x,dz=home.z-fromZ;
 // The quintic lateral curve has zero lateral velocity and acceleration
 // at both ends; the car starts and ends facing straight down its lane.
 const vx=dx*30*q*q*(1-q)*(1-q)/seconds,vz=dz*6*q*(1-q)/seconds;
 const x=impact.x+dx*smoother(q),maxYaw=Math.asin(clamp((2.94-Math.abs(x)-home.width*.5)/(home.length*.5),0,1)),yaw=clamp(Math.atan2(-vx,-vz),-maxYaw,maxYaw);
 return {...home,x,z:fromZ+dz*smooth(q),yaw,speed:-Math.hypot(vx,vz),steer:-clamp(Math.sign(impact.x)*Math.cos(Math.PI*q)*Math.min(1,Math.abs(impact.x)*.75),-1,1),returning:true};
}
export const reverseActive=pose=>Number(pose?.speed)<-.06;

// Show the return after the uninterrupted ball/replay/pinsetter cameras.
// While those cameras are active the car brakes and waits at the contact
// point; it never disappears or teleports to the next launch position.
export function bowlingReturnStart(lane){
 return lane.readyAt-BOWLING_RETURN_MS;
}
export function bowlingReturnElapsed(lane,shot,t){
 const first=Math.max(0,t-shot.at),start=bowlingReturnStart(lane);
 return t<start?Math.min(first,240):240+(BOWLING_RETURN_MS-240)*clamp((t-start)/BOWLING_RETURN_MS,0,1);
}
// Offline opponents move from the same ready pose to their chosen aim
// and run-up before driving, rather than spawning at the target.
export function bowlingBotSetupPose(home,target,progress){
 const q=clamp(progress,0,1),s=smooth(q);
 return {...target,x:home.x+(target.x-home.x)*s,z:home.z+(target.z-home.z)*s,ballX:(target.ballX||0)*s,speed:0,yaw:0,steer:0};
}
