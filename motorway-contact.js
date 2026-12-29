// Soft racer-to-racer contact in track coordinates. The same pure resolver
// can later be run on a room authority; a contact never eliminates a racer.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mass=r=>clamp((r.width??1.8)*(r.length??4.2)/7.6,.65,1.65);
const pairKey=(a,b)=>[String(a.id),String(b.id)].sort().join('|');
export const decayMotorwayBump=(v,dt)=>Math.abs(v)<.015?0:v*Math.exp(-Math.max(0,dt)*2.35);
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
  const n=Math.sign(lateral?dx:ds)||Math.sign(va-vb)||1,closing=(va-vb)*n;
  const towardA=Math.max(0,va*n),towardB=Math.max(0,-vb*n);
  // Identify the initiating car from directional approach, rather than
  // assuming the human was at fault. Simultaneous mutual impacts share cost.
  const attacker=lateral?(towardA>towardB+.45?a:towardB>towardA+.45?b:null):(n>0?a:b),
        victim=attacker===a?b:attacker===b?a:null,key=pairKey(a,b),
        fresh=now-(contacts.get(key)??-Infinity)>=.38&&closing>=.12;
  // Bias the contact separation toward the car being barged. Continue to
  // separate by mass during cooldown so cars cannot overlap or stick.
  const shareA=fresh&&victim?(victim===b?wa*.48:1-wb*.48):wa;
  const shareB=1-shareA,separation=(lateral?overlapX:overlapS)+.012;
  if(lateral){a.x-=n*separation*shareA;b.x+=n*separation*shareB}
  else{a.s=Math.max(0,a.s-n*separation*shareA);b.s=Math.max(0,b.s+n*separation*shareB)}
  if(!fresh)continue;
  contacts.set(key,now);
  let speedLoss=0;
  if(lateral){
   // The target gets a visible directional shove and briefly reduced lateral
   // authority. The initiator recoils much less, but pays a speed penalty.
   const shove=clamp(2.0+closing*.78+Math.abs(a.speed-b.speed)*.065,2.0,7.5);
   a.bump=clamp((a.bump||0)-n*shove*shareA,-6.0,6.0);
   b.bump=clamp((b.bump||0)+n*shove*shareB,-6.0,6.0);
   if(victim){
    const shift=clamp(.16+closing*.035,.16,.38),direction=victim===b?n:-n;
    victim.x+=direction*shift;attacker.x-=direction*shift*.14;
    victim.stun=Math.max(victim.stun||0,clamp(.23+closing*.012,.23,.34));
    speedLoss=clamp(2.3+closing*.42,2.3,5.2);
    attacker.speed=Math.max(15,attacker.speed-speedLoss);
    victim.speed=Math.max(15,victim.speed-clamp(.35+closing*.07,.35,1.0));
   }else{
    speedLoss=clamp(1.2+closing*.25,1.2,3.0);
    a.speed=Math.max(15,a.speed-speedLoss);b.speed=Math.max(15,b.speed-speedLoss);
   }
  }else{
   // Rear contact transfers speed into the leading car; the faster trailing
   // car loses additional speed. Off-centre hits gently deflect the leader.
   const impulse=clamp(closing*1.08,0,17);
   const before=attacker.speed;
   a.speed=clamp(a.speed-n*impulse*shareA,15,85);b.speed=clamp(b.speed+n*impulse*shareB,15,85);
   attacker.speed=Math.max(15,attacker.speed-clamp(1.0+closing*.13,1.0,2.6));speedLoss=before-attacker.speed;
   victim.s+=clamp(closing*.012,.04,.18);
   if(Math.abs(dx)>.25&&closing>1){const slide=Math.sign(dx)*Math.min(2.0,closing*.12);
    a.bump=clamp((a.bump||0)-slide*shareA,-6,6);b.bump=clamp((b.bump||0)+slide*shareB,-6,6)}
  }
  impacts.push({a:a.id,b:b.id,attacker:attacker?.id??null,victim:victim?.id??null,axis:lateral?'side':'rear',strength:Math.max(0,closing),speedLoss,time:now});
 }
 return impacts;
}
