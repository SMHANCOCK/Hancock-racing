// Responsive arcade cornering. No steering is injected: the player still
// chooses the line, direction and braking. All gains taper to the established
// high-speed physics, and the lift/boost timing remains unchanged.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
export const CIRCUIT_TURN_BLEND_END=50;
export function lowSpeedTurnWeight(speed){
 const v=Math.abs(speed);
 return (1-smooth((v-32)/(CIRCUIT_TURN_BLEND_END-32)))*(.45+.55*smooth(v/7));
}
export function circuitSteeringPower(speed,drifting=false,offroad=false){
 const old=(drifting?.79:1.03)*(.25+Math.min(1,Math.abs(speed)/38));
 if(offroad||speed<0)return old;
 return old+lowSpeedTurnWeight(speed)*(drifting?.98:.74);
}
export function circuitGripWashout(stress,speed,offroad=false){
 const old=clamp((stress-.18)/1.10,0,.72);
 return offroad||speed<0?old:old*(1-.52*lowSpeedTurnWeight(speed));
}
export function circuitDriftDeceleration(speed,overheated=false){
 return overheated?90:speed<0?48:48-18*lowSpeedTurnWeight(speed);
}
export function circuitDriftSlipMultiplier(speed,offroad=false){
 return offroad||speed<0?1:1-.36*lowSpeedTurnWeight(speed);
}
// Progressive throttle shaping only when the driver deliberately holds a
// substantial into-corner steering input on a genuinely tight bend, already
// below racing speed. This never decelerates the car, overrides the player's
// steering, or caps a successful boost: heavy throttle otherwise runs wide.
export function tightCornerThrottleTarget(target,speed,steer,curvature,signedTurn,boosted=false){
 if(boosted||speed<0||speed>=CIRCUIT_TURN_BLEND_END||target<=speed||steer*signedTurn<=0)return target;
 const tight=smooth((curvature-.022)/.045),intent=smooth((Math.abs(steer)-.30)/.58);
 const weight=tight*intent*(1-smooth((speed-46)/4));
 const apexSpeed=29-3*smooth((curvature-.085)/.065);
 const cap=target-(target-apexSpeed)*weight;
 return Math.min(target,Math.max(speed,cap));
}
// Build a signed physical-curvature lookahead once from the existing cached
// 600 samples. Strong nearby bends contribute, but not turns on the other
// crossing branch. No extra spline sampling or allocations in physics ticks.
export function buildCornerProfile(samples,horizon=28){
 const n=samples.length,curvature=new Float32Array(n),steps=new Float32Array(n),left=new Float32Array(n),right=new Float32Array(n);
 for(let i=0;i<n;i++){
  const p=samples[i],a=samples[(i-2+n)%n],b=samples[(i+2)%n],q=samples[(i+1)%n];
  const ux=p.x-a.x,uz=p.z-a.z,vx=b.x-p.x,vz=b.z-p.z;
  curvature[i]=Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz)/Math.max(.1,(Math.hypot(ux,uz)+Math.hypot(vx,vz))*.5);
  steps[i]=Math.hypot(q.x-p.x,q.z-p.z);
 }
 for(let i=0;i<n;i++)for(let j=0,d=0;j<n&&d<=horizon;j++){
  const k=(i+j)%n,c=curvature[k]*(1-.35*d/horizon);
  if(c>0)right[i]=Math.max(right[i],c);else left[i]=Math.max(left[i],-c);d+=steps[k];
 }
 return {left,right};
}
export function approachingCurvature(profile,t,steer){
 if(!steer)return 0;
 const n=profile.left.length,i=Math.floor(((t%1+1)%1)*n)%n;
 return steer>0?profile.right[i]:profile.left[i];
}
// Dunsfold: broad airfield runoff gives grass clipping a gradual rather than
// instantaneous speed penalty. The 24-unit racing corridor is not widened;
// ordered checkpoints and the branch-aware progress window remain intact.
export function circuitSurface(offset,width,dunsfold=false,out={}){
 const beyond=Math.abs(offset)-width/2;
 const hard=dunsfold?8:3;
 const runoff=dunsfold?smooth((beyond-3)/5):0;
 out.offroad=beyond>hard;out.runoff=dunsfold&&beyond>3&&beyond<=hard?runoff:0;
 out.recovery=beyond>(dunsfold?10:5);out.checkpointAllowed=!dunsfold||beyond<=7.5;return out;
}
export function grassRunoffTarget(target,runoff){
 if(runoff<=0||target<0)return target;
 return Math.min(target,50-17*runoff);
}
