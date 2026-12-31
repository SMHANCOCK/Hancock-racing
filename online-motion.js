import {sampleRaceVfx} from './circuit-vfx.js?v=1';
// Online Family only: paced position updates, independent of request RTT.
// Limit outstanding requests so a slow socket cannot accumulate stale poses.
// Larger rooms carry more poses per response. Match the proven motorway
// cadence without changing the responsive two-player mode. RTT backpressure
// prevents queued, obsolete controls on congested mobile connections.
export function multiplayerCadence(mode,players=2,rtt=0){
 const crowded=players>=3,base=crowded||mode==='motorway'?85:mode==='football'?40:60;
 const interval=Math.max(base,Math.min(140,Math.round((Number.isFinite(rtt)?rtt:0)/2.5)));
 return {interval,maxInFlight:crowded?3:mode==='circuit'?6:5};
}
export function createRaceStream({send,onSnapshot,onError,interval=60,maxInFlight=6,pacing}){
 let run=null;
 function stop(){if(!run)return;clearTimeout(run.timer);run=null}
 function start(){
  if(run)return;
  const r={timer:0,inFlight:0,issued:0,accepted:0};run=r;
  function tick(){
   if(run!==r)return;
   const limits=pacing?.()||{interval,maxInFlight};
   r.timer=setTimeout(tick,limits.interval);
   if(r.inFlight>=limits.maxInFlight)return;
   const seq=++r.issued;r.inFlight++;
   Promise.resolve().then(()=>run===r?send():null).then(snapshot=>{
    if(run!==r||!snapshot||seq<=r.accepted)return;
    r.accepted=seq;onSnapshot(snapshot);
   }).catch(error=>{
    if(run!==r||seq<r.accepted)return;
    r.accepted=seq;onError(error);
   }).finally(()=>{r.inFlight--});
  }
  tick();
 }
 return {start,stop,get active(){return !!run},get inFlight(){return run?.inFlight||0}};
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,k)=>a+(b-a)*k;
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function createOnlineMotion(){return {history:[],gap:65,jitter:0,age:35,ageJitter:0,delay:135,cursor:null,lastNow:null,rate:1,sourceClock:false,lastArrival:null,worstArrivalGap:0,worstSourceGap:0}}
export function pushOnlinePose(m,pose,arrival){
 const source=Number.isFinite(pose.circuitAt)&&Number.isFinite(pose.vx)&&Number.isFinite(pose.vz);
 // Sender time reflects when the car actually moved, unlike relay receipt
 // time which varies with upstream congestion. Once a peer sends source
 // timestamps, ignore relay packets that lost their timestamp on reordering.
 if(m.sourceClock&&!source)return false;
 const time=source?pose.circuitAt:Number.isFinite(pose.sampleAt)?pose.sampleAt:arrival;
 const last=m.history[m.history.length-1];
 if(last&&time<=last.time)return false;
 if(source)m.sourceClock=true;
 if(last){m.worstArrivalGap=Math.max(m.worstArrivalGap,arrival-(m.lastArrival??arrival));m.worstSourceGap=Math.max(m.worstSourceGap,time-last.time)}
 m.lastArrival=arrival;
 const age=clamp(arrival-time,0,500);
 if(last)m.ageJitter=mix(m.ageJitter,Math.abs(age-m.age),.20);
 m.age=last?mix(m.age,age,.16):age;
 if(last){
  const gap=clamp(time-last.time,10,500);
  m.jitter=mix(m.jitter,Math.abs(gap-m.gap),.18);
  m.gap=mix(m.gap,gap,.20);
 }
 const target=clamp(m.age+1.4*m.gap+1.5*m.jitter+1.6*m.ageJitter+15,100,420);
 m.delay=mix(m.delay,target,target>m.delay?.3:.08);
 m.history.push({...pose,time});if(m.history.length>24)m.history.shift();return true;
}
function validVelocity(p){return Number.isFinite(p.vx)&&Number.isFinite(p.vz)&&Math.hypot(p.vx,p.vz)<=85}
// Continuous cubic interpolation honours transmitted velocity on curves and
// acceleration instead of introducing a new straight-line speed each packet.
// Inconsistent endpoints (impacts, teleports and stale/legacy velocity) use
// the original linear bridge.
function hermite(a,b,k,span,out){
 const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),sec=span*.001;
 if(!validVelocity(a)||!validVelocity(b)||d<.02||
    (a.vx*dx+a.vz*dz)<0||(b.vx*dx+b.vz*dz)<0||
    Math.hypot(a.vx,a.vz)*sec>d*2||Math.hypot(b.vx,b.vz)*sec>d*2)return false;
 const t2=k*k,t3=t2*k,h01=3*t2-2*t3,h10=t3-2*t2+k,h11=t3-t2;
 out.x=a.x+dx*h01+sec*(a.vx*h10+b.vx*h11);
 out.z=a.z+dz*h01+sec*(a.vz*h10+b.vz*h11);return true;
}
// Continuous, rate-limited playback clock. Delay estimates alter playback
// speed gradually instead of translating jitter directly into car velocity.
export function sampleOnlinePose(m,now,out={}){
 const h=m.history;if(!h.length)return null;
 const desired=now-m.delay;
 const elapsed=m.lastNow===null?0:Math.max(0,now-m.lastNow);
 if(m.cursor===null||elapsed>1000){m.cursor=desired;m.rate=1}
 else if(elapsed>0){
  const error=desired-m.cursor-elapsed;
  const rate=clamp(1+error/450,.72,1.20);
  m.rate=mix(m.rate,rate,1-Math.exp(-elapsed/180));
  m.cursor+=elapsed*m.rate;
 }
 m.lastNow=now;const t=m.cursor;
 while(h.length>2&&h[1].time<=t)h.shift();
 const a=h[0],b=h[1]||a;
 if(t<=a.time||a===b){Object.assign(out,a);return sampleRaceVfx(out,a,h.at(-1).time,now)}
 const span=b.time-a.time,d=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
 if(span<=0||span>500||d>12+span*.11){const pose=t<b.time?a:b;Object.assign(out,pose);return sampleRaceVfx(out,pose,h.at(-1).time,now)}
 const k=(t-a.time)/span;
 if(k>1){
  const cap=clamp(m.gap*1.3+m.jitter+60,100,200),seconds=Math.min(t-b.time,cap)*.001;
  const vx=validVelocity(b)?b.vx:(b.x-a.x)*1000/span,vz=validVelocity(b)?b.vz:(b.z-a.z)*1000/span;
  const factor=Math.min(seconds,10/Math.max(.01,Math.hypot(vx,vz)));
  out.x=b.x+vx*factor;out.z=b.z+vz*factor;out.y=b.y;out.yaw=b.yaw+angle(a.yaw,b.yaw)*Math.min(.45,seconds*1000/span);out.roll=b.roll;
 }else{
  if(!hermite(a,b,k,span,out)){out.x=mix(a.x,b.x,k);out.z=mix(a.z,b.z,k)}
  out.y=mix(a.y,b.y,k);out.yaw=a.yaw+angle(a.yaw,b.yaw)*k;out.roll=mix(a.roll,b.roll,k);
 }
 return sampleRaceVfx(out,k<.5?a:b,h.at(-1).time,now);
}
// Near contact, reconcile the buffered remote pose with the current-time
// contact estimate gradually. Age and distance fade continuously rather than
// dropping the raw pose at a single packet-age or proximity threshold.
export function circuitContactView(state,base,latest,local,now,dt,out={}){
 let tx=0,tz=0,ty=0,ta=0;
 const at=latest?.circuitAt??latest?.sampleAt;
 if(latest&&local&&Number.isFinite(at)&&validVelocity(latest)){
  const age=Math.max(0,now-at),sec=clamp(age/1000,0,.12),x=latest.x+latest.vx*sec,z=latest.z+latest.vz*sec;
  const dist=Math.hypot(x-local.x,z-local.z),w=clamp((14-dist)/6,0,1)*clamp((300-age)/120,0,1);
  tx=(x-base.x)*w;tz=(z-base.z)*w;ty=(latest.y-base.y)*w;ta=angle(base.yaw,latest.yaw)*w;
  // Never use the current-time contact estimate to chase a teleport.
  const mag=Math.hypot(tx,tz);if(mag>14){tx*=14/mag;tz*=14/mag}
 }
 const step=clamp(dt,0,.1),k=1-Math.exp(-step*9);
 const dx=(tx-(state.x||0))*k,dz=(tz-(state.z||0))*k;
 // Reconciliation cannot translate the model several metres in one
 // rendered frame. This is a cosmetic correction velocity, not a car force.
 const limit=Math.min(1,18*step/Math.max(.0001,Math.hypot(dx,dz)));
 state.x=(state.x||0)+dx*limit;state.z=(state.z||0)+dz*limit;
 state.y=mix(state.y||0,ty,k);state.yaw=mix(state.yaw||0,ta,k);
 Object.assign(out,base);out.x+=state.x;out.z+=state.z;out.y+=state.y;out.yaw+=state.yaw;return out;
}
