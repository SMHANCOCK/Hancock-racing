// Soft racer-to-racer contact in track coordinates. The same pure resolver
// can later be run on a room authority; a contact never eliminates a racer.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mass=r=>clamp((r.width??1.8)*(r.length??4.2)/7.6,.65,1.65);
const pairKey=(a,b)=>[String(a.id),String(b.id)].sort().join('|');
export const decayMotorwayBump=(v,dt)=>Math.abs(v)<.015?0:v*Math.exp(-Math.max(0,dt)*2.7);
export function resolveMotorwayContacts(racers,now,contacts=new Map()){
 const impacts=[],live=racers.filter(r=>!r.out&&Number.isFinite(r.x)&&Number.isFinite(r.s));
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j],dx=b.x-a.x,ds=b.s-a.s;
  const overlapX=((a.width??1.8)+(b.width??1.8))*.48-Math.abs(dx),
        overlapS=((a.length??4.2)+(b.length??4.2))*.46-Math.abs(ds);
  if(overlapX<=0||overlapS<=0)continue;
  const ma=1/mass(a),mb=1/mass(b),wa=ma/(ma+mb),wb=mb/(ma+mb);
  const lateral=overlapX<=overlapS,va=lateral?(a.steer||0)+(a.bump||0):a.speed,
        vb=lateral?(b.steer||0)+(b.bump||0):b.speed;
  const n=Math.sign(lateral?dx:ds)||Math.sign(va-vb)||1;
  // Mass-weighted separation even during the cooldown prevents cars
  // interpenetrating or getting locked together. No position is snapped to a lane.
  const separation=(lateral?overlapX:overlapS)+.012;
  if(lateral){a.x-=n*separation*wa;b.x+=n*separation*wb}
  else{a.s=Math.max(0,a.s-n*separation*wa);b.s=Math.max(0,b.s+n*separation*wb)}
  const key=pairKey(a,b),closing=(va-vb)*n;
  if(now-(contacts.get(key)??-Infinity)<.38)continue;
  if(closing<.12)continue;
  contacts.set(key,now);
  if(lateral){
   // A purposeful side-swipe imparts a short lateral kick and small speed
   // loss. Capped, decaying impulses make it a shove, not a pinball bounce.
   const shove=clamp(1.8+Math.max(0,closing)*.78+Math.abs(a.speed-b.speed)*.065,1.8,7.0);
   a.bump=clamp((a.bump||0)-n*shove*wa,-5.5,5.5);
   b.bump=clamp((b.bump||0)+n*shove*wb,-5.5,5.5);
   a.speed=Math.max(15,a.speed-.65);b.speed=Math.max(15,b.speed-.65);
  }else{
   // Rear-end contact gives the leading racer a nudge forward and slows the
   // follower. It does not mark either out; traffic and road edges do that.
   const impulse=clamp(Math.max(0,closing)*1.08,0,17);
   a.speed=clamp(a.speed-n*impulse*wa,15,85);b.speed=clamp(b.speed+n*impulse*wb,15,85);
   if(Math.abs(dx)>.25&&closing>1){const slide=Math.sign(dx)*Math.min(1.6,closing*.10);a.bump=clamp((a.bump||0)-slide*wa,-5.5,5.5);b.bump=clamp((b.bump||0)+slide*wb,-5.5,5.5)}
  }
  impacts.push({a:a.id,b:b.id,axis:lateral?'side':'rear',strength:Math.max(0,closing),time:now});
 }
 return impacts;
}
