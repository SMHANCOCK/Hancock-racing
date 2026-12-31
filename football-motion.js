// Render-only interpolation of fixed-step and network poses.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>(a||0)+((b||0)-(a||0))*t;
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export const captureMatchPose=s=>({phase:s.phase,tick:s.tick,ball:{...s.ball},cars:s.cars.map(c=>({...c}))});
// Interpolate the real velocity curve between authoritative ticks. Use a
// straight segment for impacts and discontinuities instead of inventing
// a curved path through the ball, wall or other cars.
function smoothPosition(a,b,t,seconds,out){
 const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
 if(!(seconds>0&&seconds<=.28&&d>.006)||![a.vx,a.vz,b.vx,b.vz].every(Number.isFinite))return;
 const va=Math.hypot(a.vx,a.vz),vb=Math.hypot(b.vx,b.vz);
 if(a.vx*dx+a.vz*dz<0||b.vx*dx+b.vz*dz<0||(a.vx*b.vx+a.vz*b.vz<0)||
    Math.max(va,vb)*seconds>d*1.9||Math.min(va,vb)*seconds<d*.25)return;
 const t2=t*t,t3=t2*t,h01=3*t2-2*t3,h10=t3-2*t2+t,h11=t3-t2;
 const x=a.x+dx*h01+seconds*(a.vx*h10+b.vx*h11),z=a.z+dz*h01+seconds*(a.vz*h10+b.vz*h11);
 const correction=Math.hypot(x-out.x,z-out.z),cap=Math.min(.35,d*.25);
 const k=correction>cap?cap/correction:1;
 out.x+=(x-out.x)*k;out.z+=(z-out.z)*k;
}
export function interpolateMatchPose(a,b,t,base=b,velocityCurve=false){
 if(!a||a.phase!==b.phase)return b===base?b:{...base,ball:b.ball,cars:b.cars,tick:b.tick};
 t=clamp(t,0,1);
 const ball={...b.ball};
 for(const k of ['x','z','rollX','rollZ','netBack','netSide','netX','netZ'])ball[k]=lerp(a.ball[k],b.ball[k],t);
 if(velocityCurve&&b.phase==='play')smoothPosition(a.ball,b.ball,t,(b.tick-a.tick)/60,ball);
 const cars=b.cars.map(c=>{
  const p=a.cars.find(q=>q.id===c.id);if(!p)return c;
  const r={...c,yaw:angle(p.yaw,c.yaw,t)};
  for(const k of ['x','z','vx','vz','skid','boost','charge','overheat'])r[k]=lerp(p[k],c[k],t);
  if(velocityCurve&&b.phase==='play')smoothPosition(p,c,t,(b.tick-a.tick)/60,r);
  return r;
 });
 return {...base,tick:lerp(a.tick,b.tick,t),ball,cars};
}
// The whole match shares one playout clock. When the relay supplies precise
// intermediate ball ticks, follow that path (including rebounds and impacts)
// instead of cutting across a collision between the wider car snapshots.
function sampleBallPath(a,b,tick,ball){
 const path=b.ballPath;if(!Array.isArray(path)||!path.length||a.phase!=='play'||b.phase!=='play')return;
 let p=[a.tick,a.ball.x,a.ball.z,a.ball.rollX||0,a.ball.rollZ||0],q=[b.tick,b.ball.x,b.ball.z,b.ball.rollX||0,b.ball.rollZ||0];
 for(const f of path){if(f[0]<=a.tick||f[0]>=b.tick)continue;if(f[0]<=tick)p=f;else{q=f;break}}
 // A missing history span is not a known path; keep the existing guarded
 // interpolation instead. Complete single-tick spans never overshoot.
 if(q[0]-p[0]>1)return;
 const t=clamp((tick-p[0])/(q[0]-p[0]),0,1);
 for(const [i,k] of [[1,'x'],[2,'z'],[3,'rollX'],[4,'rollZ']])ball[k]=lerp(p[i],q[i],t);
}
export class SnapshotInterpolator{
 constructor({boundedPlayback=false}={}){this.boundedPlayback=boundedPlayback;this.clear()}
 clear(preserveRecovery=false){if(!preserveRecovery){this.recoveries=0;this.playRecoveries=0;this.peakBuffer=0;this.lastRecovery=null}this.samples=[];this.tick=null;this.lastTime=null;this.arrival=0;this.jitter=0;this.gap=3;this.delay=5;this.maxArrivalGap=0;this.offset=null;this.rate=1;this.observed=[];this.required=[]}
 push(s,now){
  let last=this.samples.at(-1);
  // Round changes are cleared by caller; stale snapshots cannot rewind.
  if(last&&s.tick<last.tick)return;
  if(last&&s.phase!==last.phase){this.clear(true);last=null}
  if(last?.tick===s.tick)return;
  const ms=1000/60,observed=now-s.tick*ms;
  if(this.offset===null)this.offset=observed;
  this.observed.push(observed);if(this.observed.length>48)this.observed.shift();
  if(last){
   this.maxArrivalGap=Math.max(this.maxArrivalGap,now-this.arrival);
   const spacing=(s.tick-last.tick)*ms;
   const variation=Math.min(180,Math.abs(now-this.arrival-spacing));
   this.jitter+=.16*(variation-this.jitter);
   this.gap+=.18*((s.tick-last.tick)-this.gap);
   // The latest arrival minus the preceding authoritative tick is the
   // actual minimum playout lag that would have bridged that packet gap.
   this.required.push(now-last.tick*ms);if(this.required.length>48)this.required.shift();
   // If several consecutive timely packets establish that the source clock
   // moved ahead of our stale estimate, discard the old latency epoch. A
   // single early packet is not enough; normal burst jitter keeps its reserve.
   if(this.boundedPlayback&&this.observed.length>=6){
    const latest=this.observed.slice(-6),recent=[...latest].sort((a,b)=>a-b);
    if(recent.at(-1)<this.offset-55&&recent.at(-1)-recent[0]<45){
     this.offset=recent[1];this.observed=latest;this.required=this.required.slice(-5);
    }
   }
   const sorted=[...this.observed].sort((a,b)=>a-b),requirements=[...this.required].sort((a,b)=>a-b);
   const floor=sorted[Math.floor((sorted.length-1)*.15)];
   const high=requirements[Math.ceil((requirements.length-1)*.90)];
   this.offset+=clamp(floor-this.offset,-3,3)*.14;
   const wanted=clamp(Math.max(1.65*this.gap+1,(high-this.offset)/ms+1.3),5,18);
   this.delay+=(wanted>this.delay?.12:.035)*(wanted-this.delay);
  }
  this.samples.push(s);if(this.samples.length>48)this.samples.shift();
  this.arrival=now;
 }
 sample(now){
  const list=this.samples,b=list.at(-1);if(!b)return null;
  if(this.tick===null){this.tick=Math.max(list[0].tick,b.tick-this.delay);this.lastTime=now}
  const elapsed=Math.max(0,(now-this.lastTime)/1000);let dt=clamp(elapsed,0,.25);this.lastTime=now;
  if(this.boundedPlayback){
   const backlog=b.tick-this.tick;this.peakBuffer=Math.max(this.peakBuffer,backlog*1000/60);
   // After a modest rendering pause, consume the elapsed time already present
   // in the authoritative buffer instead of silently losing it to the dt cap.
   // Leave the normal reserve intact; never extrapolate or invent ball motion.
   if(elapsed>.25&&elapsed<=.55&&now-this.arrival<120&&backlog>this.delay+elapsed*60-3)dt=elapsed;
   // A resumed phone, a long queued update, or a shifted source clock can
   // leave the old playout cursor seconds behind even after ping recovers.
   // Do not spend tens of seconds catching up at 1.16x. Re-anchor once to
   // the recent authoritative clock, retaining normal interpolation reserve.
   if(backlog-(dt>.25?dt*60:0)>Math.max(30,this.delay+12)){
    const ms=1000/60,recent=list.slice(-8),offsets=this.observed.slice(-8).sort((a,b)=>a-b);
    const spacings=recent.slice(1).map((s,i)=>s.tick-recent[i].tick).sort((a,b)=>a-b);
    const gap=clamp(spacings[Math.floor(spacings.length/2)]||this.gap,1,9);
    this.gap=gap;this.delay=clamp(1.65*gap+2,5,14);this.offset=offsets[Math.floor((offsets.length-1)*.15)]??this.arrival-b.tick*ms;
    this.observed=[this.offset];this.required=[];this.jitter=0;this.rate=1;
    this.tick=Math.max(this.tick,list[0].tick,b.tick-this.delay);this.recoveries++;if(b.phase==='play')this.playRecoveries++;this.lastRecovery={phase:b.phase,frame:Math.round(elapsed*1000),gap:Math.round(this.maxArrivalGap)};dt=0;
   }
  }
  // Keep a steady independent 60 Hz playout clock; incoming packets update
  // the estimate of its offset and reserve, not the rendered position.
  const target=(now-this.offset)*.06-this.delay;
  const buffered=Math.max(0,b.tick-this.tick);
  let wanted=clamp(1+(target-this.tick-dt*60)*.025,.84,1.16);
  // Buffer occupancy is more trustworthy than an old clock estimate. With
  // healthy recent arrivals, begin a gentle catch-up well before a hard reset.
  if(this.boundedPlayback&&this.jitter<22&&now-this.arrival<Math.max(80,this.gap*1000/60*1.6)){
   const excess=buffered-this.delay-Math.max(4,this.gap*1.5);
   if(excess>0)wanted=Math.max(wanted,Math.min(1.23,1+excess*.025));
  }
  this.rate+=(wanted-this.rate)*(1-Math.exp(-dt*5));
  const reserve=1.9+Math.min(3,Math.max(this.jitter/22,(now-this.arrival-this.gap*1000/60)/50));
  let speed=Math.min(this.rate,buffered/reserve);
  if(this.boundedPlayback&&dt>.25)speed=Math.min(speed,Math.max(0,buffered-this.delay)/(dt*60));
  this.tick=clamp(this.tick+dt*60*speed,list[0].tick,b.tick);
  let i=1;while(i<list.length&&list[i].tick<this.tick)i++;
  const p=list[Math.max(0,i-1)],q=list[Math.min(i,list.length-1)];
  const pose=interpolateMatchPose(p,q,p.tick===q.tick?0:(this.tick-p.tick)/(q.tick-p.tick),b,true);
  if(p.tick!==q.tick)sampleBallPath(p,q,this.tick,pose.ball);
  return pose;
 }
}

// Optional low-latency local feedback. The actual car and every collision are
// still simulated only by the relay; these bounded offsets affect the camera
// and rendering of the receiver's own car, never its transmitted position.
export function footballTrialPacing(players,rtt=0){
 const base=players>=3?50:40;
 return {interval:Math.max(base,Math.min(140,Math.round((Number.isFinite(rtt)?rtt:0)/2.5))),maxInFlight:players>=3?3:5};
}
export function footballInputChanged(a,b){return !b||Math.abs((a.steer||0)-(b.steer||0))>.12||Math.abs((a.throttle||0)-(b.throttle||0))>.1||!!a.brake!==!!b.brake}
export class LocalFootballFeedback{
 constructor(){this.clear()}
 clear(){this.dyaw=0;this.last=null}
 sample(state,latest,you,input,now,rtt=0){
  if(!state||!latest||state.phase!=='play'||latest.phase!=='play'){this.clear();return state}
  const a=state.cars.find(c=>c.id===you),b=latest.cars.find(c=>c.id===you);if(!a||!b){this.clear();return state}
  const dt=this.last===null?1/60:clamp((now-this.last)/1000,0,.06);this.last=now;
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  // Never visually push the player into a collision or past a wall. Let the
  // authority decide contacts; even yaw anticipation is tiny near contact.
  const near=dist(a,state.ball)<5.5||dist(b,latest.ball)<5.5||state.cars.some(c=>c.id!==you&&dist(a,c)<5.5)||latest.cars.some(c=>c.id!==you&&dist(b,c)<5.5)||Math.abs(a.x)>23||Math.abs(b.x)>23||Math.abs(a.z)>37||Math.abs(b.z)>37;
  const vx=b.vx||0,vz=b.vz||0,v=vx*Math.sin(b.yaw)+vz*Math.cos(b.yaw),speed=Math.abs(v);
  const turn=(.62+2.4*Math.min(1,speed/4))*(1-.45*clamp((speed-6)/18,0,1))*(b.drifting?1.12:1);
  const sign=speed>.05?Math.sign(v):input.throttle<-.15?-1:1;
  const horizon=clamp((Number.isFinite(rtt)?rtt/2000:0)+.025,.025,.065);
  const steer=clamp(input.steer||0,-1,1),preview=-steer*turn*sign*horizon;
  const cap=near?.085:.24;
  const actual=angle(a.yaw,b.yaw,1)-a.yaw;
  const tyaw=clamp((near?0:actual*.75)+preview,-cap,cap);
  // Do not predict position. Only the nose and camera heading receive a
  // small visual lead, so the rendered contact points stay authoritative.
  const k=1-Math.exp(-dt*(near?35:25));this.dyaw+=(tyaw-this.dyaw)*k;
  this.dyaw=clamp(this.dyaw,-cap,cap);
  return {...state,cars:state.cars.map(c=>c.id===you?{...c,yaw:c.yaw+this.dyaw}:c)};
 }
}

// Predict the *release tick*: the authority advances the old input before
// applying gas, so the display must compensate both directions of the trip
// and the bounded wait for the next eligible urgent poll. This is HUD-only.
export function footballBoostGauge(latest,you,input,now,receivedAt,rtt,drive,timing={}){
 if(latest?.phase!=='play')return null;
 const me=latest.cars.find(c=>c.id===you);if(!me)return null;
 const steer=Math.abs(clamp(input.steer||0,-1,1));
 const forward=(me.vx||0)*Math.sin(me.yaw||0)+(me.vz||0)*Math.cos(me.yaw||0);
 if(!me.drifting||me.boost>0||me.overheat>0||steer<=.45||Math.abs(input.throttle||0)>.15||input.brake||forward<drive.exitDriftSpeed)return me;
 const up=Math.max(0,Number.isFinite(rtt)?rtt:0)/2;
 const down=Math.max(0,Number.isFinite(timing.snapshotRtt)?timing.snapshotRtt:rtt||0)/2;
 const wait=clamp(timing.dispatchDelay||0,0,80);
 const age=clamp(Math.max(0,now-receivedAt)+down+up+wait,0,220)/1000;
 const charge=clamp((me.charge||0)+age*(drive.chargeRate+steer*drive.steerCharge),0,100);
 return {...me,charge};
}
// The accelerator is especially time-sensitive (the blue zone spans just
// five physics ticks). Only its rising edge gets the shorter send gate;
// steering, braking, packet limits and authority stay exactly as before.
export function footballBoostDispatchDelay(now,lastPoll,pending,rtt){
 const gate=Math.max(0,16-(now-lastPoll));
 return pending>=3?Math.max(gate,clamp((Number.isFinite(rtt)?rtt:0)/2,8,65)):gate;
}
