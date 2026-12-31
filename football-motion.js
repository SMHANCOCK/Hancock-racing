// Render-only interpolation of fixed-step and network poses.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>(a||0)+((b||0)-(a||0))*t;
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export const captureMatchPose=s=>({phase:s.phase,tick:s.tick,ball:{...s.ball},cars:s.cars.map(c=>({...c}))});
export function interpolateMatchPose(a,b,t,base=b){
 if(!a||a.phase!==b.phase)return b===base?b:{...base,ball:b.ball,cars:b.cars,tick:b.tick};
 t=clamp(t,0,1);
 const ball={...b.ball};
 for(const k of ['x','z','rollX','rollZ','netBack','netSide','netX','netZ'])ball[k]=lerp(a.ball[k],b.ball[k],t);
 const cars=b.cars.map(c=>{
  const p=a.cars.find(q=>q.id===c.id);if(!p)return c;
  const r={...c,yaw:angle(p.yaw,c.yaw,t)};
  for(const k of ['x','z','vx','vz','skid','boost','charge','overheat'])r[k]=lerp(p[k],c[k],t);
  return r;
 });
 return {...base,tick:lerp(a.tick,b.tick,t),ball,cars};
}
export class SnapshotInterpolator{
 constructor(){this.clear()}
 clear(){this.samples=[];this.tick=null;this.lastTime=null;this.arrival=0;this.jitter=0;this.gap=3;this.delay=4.5;this.maxArrivalGap=0}
 push(s,now){
  let last=this.samples.at(-1);
  // Round changes are cleared by caller; stale snapshots cannot rewind.
  if(last&&s.tick<last.tick)return;
  if(last&&s.phase!==last.phase){this.clear();last=null}
  if(last?.tick===s.tick)return;
  if(last){
   this.maxArrivalGap=Math.max(this.maxArrivalGap,now-this.arrival);
   const spacing=(s.tick-last.tick)*1000/60;
   const variation=Math.min(120,Math.abs(now-this.arrival-spacing));
   this.jitter+=.18*(variation-this.jitter);
   this.gap+=.22*((s.tick-last.tick)-this.gap);
   const wanted=clamp(Math.max(4,this.gap+1.5)+this.jitter*.12,4,14);
   this.delay+=(wanted>this.delay?.35:.08)*(wanted-this.delay);
  }
  this.samples.push(s);if(this.samples.length>24)this.samples.shift();
  this.arrival=now;
 }
 sample(now){
  const list=this.samples,b=list.at(-1);if(!b)return null;
  if(this.tick===null){this.tick=Math.max(list[0].tick,b.tick-this.delay);this.lastTime=now}
  const dt=clamp((now-this.lastTime)/1000,0,.15);this.lastTime=now;
  // Advance the render clock between snapshots; adaptive buffer absorbs
  // jitter while positions always remain within authoritative samples.
  const elapsed=clamp((now-this.arrival)*.06,0,Math.max(9,this.delay+this.gap));
  const target=b.tick+elapsed-this.delay;
  const buffered=Math.max(0,b.tick-this.tick);
  const pace=clamp(1+(target-this.tick)*.04,.84,1.16);
  // As the buffer drains, slow progressively rather than sprinting into
  // the newest packet and freezing until another arrives.
  const reserve=3+Math.min(2,Math.max(this.jitter/18,(now-this.arrival-this.gap*1000/60)/45));
  const speed=Math.min(pace,buffered/reserve);
  this.tick=clamp(this.tick+dt*60*speed,list[0].tick,b.tick);
  let i=1;while(i<list.length&&list[i].tick<this.tick)i++;
  const p=list[Math.max(0,i-1)],q=list[Math.min(i,list.length-1)];
  return interpolateMatchPose(p,q,p.tick===q.tick?0:(this.tick-p.tick)/(q.tick-p.tick),b);
 }
}
