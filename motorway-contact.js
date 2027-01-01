import {MOTORWAY_MAX_SPEED} from './motorway-distance-race.js?v=3';
// Solid racer-to-racer contact in track coordinates. The same pure resolver
// can later be run on a room authority; a contact never eliminates a racer.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const motorwayContactBounds=(a,b)=>({x:((a.width??1.8)+(b.width??1.8))*.5,s:((a.length??4.2)+(b.length??4.2))*.5});
// Continuous AABB entry, including a whole-car crossing inside a network interval.
export function motorwayContactEntry(oldA,oldB,a,b){
 const bounds=motorwayContactBounds(a,b);let lo=0,hi=1,axis=null,normal=0;
 for(const k of ['x','s']){
  const old=oldB[k]-oldA[k],delta=b[k]-a[k]-old,limit=bounds[k];
  if(Math.abs(delta)<1e-8){if(Math.abs(old)>=limit)return null;continue}
  const t1=(-limit-old)/delta,t2=(limit-old)/delta,entry=Math.min(t1,t2);
  if(entry>=lo){lo=entry;axis=k;normal=Math.sign(old+delta*entry)}
  hi=Math.min(hi,Math.max(t1,t2));if(lo>=hi)return null;
 }
 return axis&&lo>=0&&lo<=1?{axis,normal,at:lo}:null;
}
// Draw the immediate physical contact against the same current-time poses
// used for impacts, not a delayed interpolation that lets meshes interpenetrate.
// This is visual only; the server still owns online impulses and scoring.
export function solidMotorwayRenderPose(local,remote,previous){
 const bounds=motorwayContactBounds(local,remote);
 const dx=remote.x-local.x,ds=remote.s-local.s;
 const entry=previous?motorwayContactEntry(previous.local,previous.remote,local,remote):null;
 if(!entry&&(Math.abs(dx)>=bounds.x||Math.abs(ds)>=bounds.s))return remote;
 let axis=entry?.axis??(bounds.x-Math.abs(dx)<=bounds.s-Math.abs(ds)?'x':'s');
 const n=entry?.normal||Math.sign(axis==='x'?dx:ds)||Math.sign(previous?previous.remote[axis]-previous.local[axis]:0)||1;
 // Do not pin a car that has safely cleared the other axis.
 const other=axis==='x'?'s':'x';if(Math.abs(remote[other]-local[other])>=bounds[other])return remote;
 return {...remote,[axis]:local[axis]+n*Math.max(bounds[axis]+.025,n*(remote[axis]-local[axis]))};
}
const mass=r=>clamp((r.width??1.8)*(r.length??4.2)/7.6,.65,1.65);
const pairKey=(a,b)=>[String(a.id),String(b.id)].sort().join('|');
export const decayMotorwayBump=(v,dt)=>Math.abs(v)<.015?0:v*Math.exp(-Math.max(0,dt)*2.35);
export function resolveMotorwayContacts(racers,now,contacts=new Map(),forced=null){
 const impacts=[],live=racers.filter(r=>!r.out&&Number.isFinite(r.x)&&Number.isFinite(r.s));
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j],dx=b.x-a.x,ds=b.s-a.s,bounds=motorwayContactBounds(a,b);
  const overlapX=bounds.x-Math.abs(dx),overlapS=bounds.s-Math.abs(ds);
  if(!forced&&(overlapX<=0||overlapS<=0))continue;
  const ma=1/mass(a),mb=1/mass(b),wa=ma/(ma+mb),wb=mb/(ma+mb);
  const lateral=forced?forced.axis==='x':overlapX<=overlapS,va=lateral?(a.steer||0)+(a.bump||0):a.speed,
        vb=lateral?(b.steer||0)+(b.bump||0):b.speed;
  const n=forced?.normal||Math.sign(lateral?dx:ds)||Math.sign(va-vb)||1,closing=(va-vb)*n;
  const towardA=Math.max(0,va*n),towardB=Math.max(0,-vb*n);
  // Identify the initiating car from directional approach, rather than
  // assuming the human was at fault. Simultaneous mutual impacts share cost.
  const attacker=lateral?(towardA>towardB+.45?a:towardB>towardA+.45?b:null):(n>0?a:b),
        victim=attacker===a?b:attacker===b?a:null,key=pairKey(a,b),
        fresh=now-(contacts.get(key)??-Infinity)>=.38&&closing>=.12;
  // Bias the contact separation toward the car being barged. Continue to
  // separate by mass during cooldown so cars cannot overlap or stick.
  const shareA=fresh&&victim?(lateral?(victim===b?wa*.48:1-wb*.48):(victim===b?.76:.24)):wa;
  const shareB=1-shareA,separation=Math.max(0,(lateral?bounds.x:bounds.s)-n*(lateral?dx:ds))+.045;
  if(lateral){a.x-=n*separation*shareA;b.x+=n*separation*shareB}
  else{a.s=Math.max(0,a.s-n*separation*shareA);b.s=Math.max(0,b.s+n*separation*shareB)}
  if(!fresh)continue;
  contacts.set(key,now);
  let speedLoss=0;
  if(lateral){
   // The target gets a visible directional shove and briefly reduced lateral
   // authority. The initiator recoils much less, but pays a speed penalty.
   const shove=clamp(3.0+closing*1.35+Math.abs(a.speed-b.speed)*.08,3.0,10.5);
   a.bump=clamp((a.bump||0)-n*shove*shareA,-6.0,6.0);
   b.bump=clamp((b.bump||0)+n*shove*shareB,-6.0,6.0);
   if(victim){
    const shift=clamp(.22+closing*.055,.22,.60),direction=victim===b?n:-n;
    victim.x+=direction*shift;attacker.x-=direction*shift*.14;
    victim.stun=Math.max(victim.stun||0,clamp(.32+closing*.025,.32,.55));
    speedLoss=clamp(4.0+closing*.70,4.0,9.0);
    attacker.speed=Math.max(15,attacker.speed-speedLoss);
    victim.speed=Math.max(15,victim.speed-clamp(.35+closing*.07,.35,1.0));
   }else{
    speedLoss=clamp(1.2+closing*.25,1.2,3.0);
    a.speed=Math.max(15,a.speed-speedLoss);b.speed=Math.max(15,b.speed-speedLoss);
   }
  }else{
   // Rear contact transfers speed into the leading car; the faster trailing
   // car loses additional speed. Off-centre hits gently deflect the leader.
   const impulse=clamp(closing*1.15,0,75);
   const before=attacker.speed;
   a.speed=clamp(a.speed-n*impulse*shareA,15,MOTORWAY_MAX_SPEED);b.speed=clamp(b.speed+n*impulse*shareB,15,MOTORWAY_MAX_SPEED);
   attacker.speed=Math.max(15,attacker.speed-clamp(2.0+closing*.16,2.0,6.0));speedLoss=before-attacker.speed;
   victim.s+=clamp(closing*.018,.06,.48);
   attacker.stun=Math.max(attacker.stun||0,.32);
   if(Math.abs(dx)>.25&&closing>1){const slide=Math.sign(dx)*Math.min(2.0,closing*.12);
    a.bump=clamp((a.bump||0)-slide*shareA,-6,6);b.bump=clamp((b.bump||0)+slide*shareB,-6,6)}
  }
  impacts.push({a:a.id,b:b.id,attacker:attacker?.id??null,victim:victim?.id??null,axis:lateral?'side':'rear',strength:Math.max(0,closing),speedLoss,time:now});
 }
 return impacts;
}
