// Camera headings are calculated independently of authoritative car physics.
// Keep the ball-facing heading through close contact, and turn by the shortest
// angle rather than jumping across the car when the ball crosses it.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const DEFAULT_CAMERA='ball';
export function nextCamera(mode,supportsCockpit=true){return mode==='ball'?'chase':mode==='chase'&&supportsCockpit?'cockpit':'ball'}
export function cameraLabel(mode){return mode==='ball'?'BALL CAM':mode==='cockpit'?'COCKPIT':'FREE VIEW'}
// Goal presentation, replays, pauses, results and the overhead fallback must
// retain their existing views instead of showing dashboard artwork.
export function footballRenderCamera(mode,{matching,paused,exitOpen,rotationBlocked,replay,phase,hasLocal,supportsCockpit=true}){
 if(replay)return 'replay';
 if(mode==='cockpit'&&(!matching||paused||exitOpen||rotationBlocked||!hasLocal||!supportsCockpit||!['countdown','play'].includes(phase)))return 'chase';
 return mode;
}
export class FootballCameraHeading{
 constructor(){this.clear()}
 clear(){this.yaw=null;this.ballYaw=null;this.tracking=false}
 update(mode,car,ball,dt,reset=false){
  const dx=ball.x-car.x,dz=ball.z-car.z,dist=Math.hypot(dx,dz);
  if(reset)this.clear();
  if(mode==='ball'){
   if(dist>=3.3||this.tracking&&dist>=2.15){this.ballYaw=Math.atan2(dx,dz);this.tracking=true}
   else this.tracking=false;
  }
  const target=mode==='ball'?(this.ballYaw??car.yaw):car.yaw;
  if(this.yaw===null){this.yaw=target;return this.yaw}
  const step=clamp(dt,0,.1),turn=delta(this.yaw,target);
  this.yaw+=clamp(turn*(1-Math.exp(-step*10)),-step*5.4,step*5.4);
  return this.yaw
 }
}
// Driver-eye ball focus is a bounded look, not the free orbit used by BALL CAM.
// Relative yaw is smoothed; behind-car and close-contact angles fade rather
// than snapping across the bonnet. Steering and physics never use this value.
export const COCKPIT_BALL_MAX_YAW=Math.PI/6;
export class FootballCockpitFocus{
 constructor(){this.clear()}
 clear(){this.offset=0}
 update(car,ball,dt,reset=false){
  if(reset)this.clear();
  const dx=ball?.x-car?.x,dz=ball?.z-car?.z,dist=Math.hypot(dx,dz);
  let target=0;
  if(Number.isFinite(dist)&&Number.isFinite(car.yaw)&&dist>.05){
   const angle=delta(car.yaw,Math.atan2(dx,dz)),abs=Math.abs(angle);
   const range=clamp((dist-1.2)/2.0,0,1);
   // Ball beyond the side windows: ease towards forward view and let the
   // existing HUD ball-direction marker guide the driver around.
   const front=clamp((Math.PI-abs)/(Math.PI/2),0,1);
   const fade=front*front*(3-2*front);
   target=clamp(angle,-COCKPIT_BALL_MAX_YAW,COCKPIT_BALL_MAX_YAW)*range*fade;
  }
  const step=clamp(Number.isFinite(dt)?dt:0,0,.1);
  this.offset+=clamp((target-this.offset)*(1-Math.exp(-step*7)),-step*2.4,step*2.4);
  return this.offset;
 }
}
// Adjust only drawing resolution after sustained slow frames. Game rules,
// latency, frame-independent effects and controller input are unaffected.
export class FrameQuality{
 constructor(max=1){this.max=Math.max(.8,max);this.ratio=this.max;this.ceiling=this.max;this.floor=Math.min(.9,this.max);this.average=1/60;this.slow=0;this.fast=0}
 setCrowded(crowded){
  this.ceiling=crowded?Math.min(1.15,this.max):this.max;this.floor=Math.min(crowded?.8:.9,this.max);
  if(this.ratio>this.ceiling){this.ratio=this.ceiling;this.slow=this.fast=0;return this.ratio}
  return null;
 }
 update(dt,playing){
  if(!playing||dt<=0||dt>.3){this.slow=this.fast=0;return null}
  this.average+=.07*(dt-this.average);
  this.slow=this.average>1/39?this.slow+dt:Math.max(0,this.slow-dt*2);
  this.fast=this.average<1/54?this.fast+dt:0;
  if(this.slow>2.1&&this.ratio>this.floor+.01){this.ratio=Math.max(this.floor,Math.round((this.ratio-.16)*100)/100);this.slow=this.fast=0;return this.ratio}
  if(this.fast>8&&this.ratio<this.ceiling-.01){this.ratio=Math.min(this.ceiling,Math.round((this.ratio+.08)*100)/100);this.slow=this.fast=0;return this.ratio}
  return null
 }
}
