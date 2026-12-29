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
 clear(){this.samples=[];this.tick=null;this.lastTime=null;this.phase=null;this.arrival=0}
 push(s,now){
  const last=this.samples.at(-1);
  if(last&&(s.phase!==last.phase||s.tick<last.tick))this.clear();
  if(this.samples.at(-1)?.tick===s.tick)return;
  this.samples.push(s);if(this.samples.length>12)this.samples.shift();
  this.arrival=now;
 }
 sample(now){
  const list=this.samples,b=list.at(-1);if(!b)return null;
  if(this.tick===null){this.tick=list[0].tick;this.lastTime=now}
  const dt=clamp((now-this.lastTime)/1000,0,.15);this.lastTime=now;
  // Maintain a small interpolation buffer without restarting the blend on every packet.
  const target=b.tick+Math.min(3,Math.max(0,(now-this.arrival)*.06))-5;
  this.tick=clamp(this.tick+dt*60*clamp(1+(target-this.tick)*.045,.75,1.25),list[0].tick,b.tick);
  let i=1;while(i<list.length&&list[i].tick<this.tick)i++;
  const p=list[Math.max(0,i-1)],q=list[Math.min(i,list.length-1)];
  return interpolateMatchPose(p,q,p.tick===q.tick?0:(this.tick-p.tick)/(q.tick-p.tick),b);
 }
}
