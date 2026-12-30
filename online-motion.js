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
export function createOnlineMotion(){return {history:[],gap:65,jitter:0,age:35,delay:135,cursor:null,lastNow:null}}
export function pushOnlinePose(m,pose,arrival){
 const time=Number.isFinite(pose.sampleAt)?pose.sampleAt:arrival;
 const last=m.history[m.history.length-1];
 if(last&&time<=last.time)return false;
 const age=clamp(arrival-time,0,500);
 m.age=m.history.length?mix(m.age,age,.16):age;
 if(last){
  const gap=clamp(time-last.time,10,500);
  m.jitter=mix(m.jitter,Math.abs(gap-m.gap),.18);
  m.gap=mix(m.gap,gap,.20);
 }
 const target=clamp(m.age+1.4*m.gap+2*m.jitter+15,100,350);
 m.delay=mix(m.delay,target,target>m.delay?.3:.08);
 m.history.push({...pose,time});if(m.history.length>18)m.history.shift();return true;
}
// Use a continuous playback clock: changing network delay never rewinds a car.
// A bounded prediction bridges missing updates without drifting off the circuit.
export function sampleOnlinePose(m,now,out={}){
 const h=m.history;if(!h.length)return null;
 const desired=now-m.delay;
 const elapsed=m.lastNow===null?0:Math.max(0,now-m.lastNow);
 if(m.cursor===null||elapsed>1000)m.cursor=desired;
 else if(elapsed>0)m.cursor+=clamp(desired-m.cursor,elapsed*.65,elapsed*1.25);
 m.lastNow=now;const t=m.cursor;
 while(h.length>2&&h[1].time<=t)h.shift();
 const a=h[0],b=h[1]||a;
 if(t<=a.time||a===b){Object.assign(out,a);return sampleRaceVfx(out,a,h.at(-1).time,now)}
 const span=b.time-a.time;
 const d=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
 if(span<=0||span>500||d>12+span*.11){const pose=t<b.time?a:b;Object.assign(out,pose);return sampleRaceVfx(out,pose,h.at(-1).time,now)}
 let k=(t-a.time)/span;
 if(k>1){
  const prediction=clamp(m.gap*1.2+m.jitter,90,160);
  k=1+Math.min(t-b.time,prediction,d>0?span*10/d:prediction)/span;
 }
 out.x=mix(a.x,b.x,k);out.y=mix(a.y,b.y,k);out.z=mix(a.z,b.z,k);
 out.yaw=a.yaw+angle(a.yaw,b.yaw)*Math.min(k,1.5);
 out.roll=mix(a.roll,b.roll,Math.min(k,1));return sampleRaceVfx(out,k<.5?a:b,h.at(-1).time,now);
}
