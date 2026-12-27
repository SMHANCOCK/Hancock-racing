// Timestamped LAN pose history. Interpolate at a small fixed delay and bridge
// late packets with capped extrapolation; never alter authoritative race state.
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const mix=(a,b,k)=>a+(b-a)*k;
export function pushPose(history,pose,arrival){
 const time=Number.isFinite(pose.sampleAt)?pose.sampleAt:arrival;
 const previous=history[history.length-1];
 if(previous&&time<=previous.time)return;
 // Compatibility with old hosts: don't add the same unchanged snapshot.
 if(previous&&!Number.isFinite(pose.sampleAt)&&['x','y','z','yaw','roll','progress','boost'].every(k=>pose[k]===previous[k]))return;
 history.push({...pose,time});
 if(history.length>8)history.shift();
}
export function samplePose(history,now,out={},delay=65){
 if(!history.length)return null;
 const renderAt=now-delay;
 while(history.length>2&&history[1].time<=renderAt)history.shift();
 let a=history[0],b=history[1]||a;
 if(renderAt<=a.time||a===b){Object.assign(out,a);return out}
 const span=b.time-a.time;
 if(span<=0){Object.assign(out,b);return out}
 const distance=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
 // Impacts/respawns are discrete events, not extreme velocities.
 if(distance>12+span*.11||span>400){Object.assign(out,renderAt<b.time?a:b);return out}
 let k=(renderAt-a.time)/span;
 if(k>1)k=1+Math.min(renderAt-b.time,75,distance>0?span*8/distance:75)/span;
 out.x=mix(a.x,b.x,k);out.y=mix(a.y,b.y,k);out.z=mix(a.z,b.z,k);
 out.yaw=a.yaw+angle(a.yaw,b.yaw)*Math.min(k,1.5);
 out.roll=mix(a.roll,b.roll,Math.min(k,1));
 out.boost=(k<.5?a:b).boost;
 return out;
}
