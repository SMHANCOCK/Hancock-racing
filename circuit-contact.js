// Shared arcade circuit contact: oriented mesh-sized rectangles, continuous
// entry tests, and bounded impulses. All units are the existing world units.
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
export const CIRCUIT_DIMS=Object.freeze({gt40:[1.6429,3.8028],shelbygt500:[1.6187,4.2844],enzo:[1.8103,4.2764],chiron:[1.9794,4.1377],mclarenf1:[1.7230,3.8979],veyron:[1.8120,4.0654],porsche911:[1.5326,3.7433],countach:[1.8102,3.7211],etype:[1.4738,4.0472],db9:[1.8245,4.2347],modely:[1.873,4.345],original:[2.71,3.58],mx5:[1.666,3.599],mini:[1.393,2.857],clio:[1.598,3.389],zx:[1.63,3.712],sport:[1.905,4.36],mr2:[1.695,3.778],estate:[1.905,4.405],fiesta:[1.705,3.635],focus:[1.841,3.951],p406:[1.752,4.208],synergy:[1.764,4.05],galaxy:[1.905,4.372],tiguan:[1.848,4.027],midget:[1.339,3.135],aygo:[1.641,3.124],impreza:[1.707,3.960],a1:[1.712,3.637],f40:[1.817,3.948],skyline:[1.729,4.209]});
export const circuitDims=car=>CIRCUIT_DIMS[car]||CIRCUIT_DIMS.mx5;
const radii=Object.fromEntries(Object.entries(CIRCUIT_DIMS).map(([car,[w,l]])=>[car,Math.hypot(w,l)/2]));
const contactRadius=(a,b)=>(radii[a.car]||radii.mx5)+(radii[b.car]||radii.mx5)+.05;
const axis=yaw=>({x:Math.sin(yaw),z:Math.cos(yaw)});
const dot=(a,b)=>a.x*b.x+a.z*b.z;
const right=f=>({x:f.z,z:-f.x});
const delta=(a,b)=>({x:b.x-a.x,z:b.z-a.z});
function rectangle(p){
 const [width,length]=circuitDims(p.car),f=axis(p.yaw||0),r=right(f);
 return {f,r,width,length};
}
const radius=(box,n)=>(Math.abs(dot(box.f,n))*box.length+Math.abs(dot(box.r,n))*box.width)/2;
const live=p=>p&&!p.ghost&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isFinite(p.yaw)&&Math.abs(p.y||0)<1.2;
function contactAxes(a,b){
 const A=rectangle(a),B=rectangle(b);
 return {A,B,axes:[A.r,A.f,B.r,B.f]};
}
export function circuitOverlap(a,b){
 if(!live(a)||!live(b)||Math.abs((a.y||0)-(b.y||0))>1.1)return null;
 // Broad phase before constructing any rotated axes; the same enclosing
 // circle as before, with a squared-distance comparison.
 const dx=b.x-a.x,dz=b.z-a.z,r=contactRadius(a,b);
 if(dx*dx+dz*dz>r*r)return null;
 const {A,B,axes}=contactAxes(a,b),d={x:dx,z:dz};
 let best=null;
 for(const n of axes){
  const dN=dot(d,n),depth=radius(A,n)+radius(B,n)-Math.abs(dN);
  if(depth<=0)return null;
  if(!best||depth<best.depth){const sign=Math.sign(dN)||1;best={nx:n.x*sign,nz:n.z*sign,depth}}
 }
 return best;
}
// Swept separating axes over one bounded interval. Prefer the first entry
// normal over a final overlap's opposite side after a fast head-on approach.
export function sweptCircuitContact(oldA,oldB,a,b){
 if(!live(oldA)||!live(oldB)||!live(a)||!live(b))return null;
 if(Math.abs((a.y||0)-(b.y||0))>1.1)return null;
 // Relative motion traces a line: if both endpoints are outside the same
 // side of the enclosing circle's AABB, contact is impossible throughout.
 // This also keeps fast crossings and shunts in the exact existing SAT path.
 const ox=oldB.x-oldA.x,oz=oldB.z-oldA.z,ex=b.x-a.x,ez=b.z-a.z,r=contactRadius(a,b);
 if(Math.min(ox,ex)>r||Math.max(ox,ex)<-r||Math.min(oz,ez)>r||Math.max(oz,ez)<-r)return null;
 if(circuitOverlap(oldA,oldB))return null;
 const {A,B,axes}=contactAxes(a,b),old={x:ox,z:oz},end={x:ex,z:ez},move=delta(old,end);
 let enter=0,leave=1,normal=null;
 for(const n of axes){
  const limit=radius(A,n)+radius(B,n),o=dot(old,n),v=dot(move,n);
  if(Math.abs(v)<1e-8){if(Math.abs(o)>=limit)return null;continue}
  const aT=(-limit-o)/v,bT=(limit-o)/v,t0=Math.min(aT,bT),t1=Math.max(aT,bT);
  if(t0>=enter){enter=t0;const s=Math.sign(o+v*t0)||1;normal={nx:n.x*s,nz:n.z*s,limit}}
  leave=Math.min(leave,t1);
  if(enter>=leave)return null;
 }
 if(!normal||enter<0||enter>1||leave<0)return null;
 return {nx:normal.nx,nz:normal.nz,depth:Math.max(.025,normal.limit-dot(end,{x:normal.nx,z:normal.nz})),at:enter};
}
const mass=p=>{const [w,l]=circuitDims(p.car);return clamp(w*l/6.2,.65,1.65)};
export function circuitPairKey(a,b){return [String(a.id),String(b.id)].sort().join('|')}
export function circuitPairContact(a,b,{previous=null,now=0,cooldowns=new Map(),allowImpact=true}={}){
 const overlap=circuitOverlap(a,b);
 const swept=previous?sweptCircuitContact(previous.a,previous.b,a,b):null;
 const contact=swept||overlap;if(!contact)return null;
 const {nx,nz}=contact,n={x:nx,z:nz},key=circuitPairKey(a,b);
 const va={x:a.vx||0,z:a.vz||0},vb={x:b.vx||0,z:b.vz||0};
 const towardA=dot(va,n),towardB=-dot(vb,n),closing=towardA+towardB;
 const weights=[1/mass(a),1/mass(b)],base=weights[0]/(weights[0]+weights[1]);
 const fresh=allowImpact&&closing>.65&&now-(cooldowns.get(key)??-Infinity)>=.37;
 const initiator=towardA>Math.max(0,towardB)+.8?'a':towardB>Math.max(0,towardA)+.8?'b':null;
 // The struck vehicle moves more during a genuine hit, but neither car
 // can gain speed by repeatedly grinding another's flank.
 const share=fresh&&initiator?(initiator==='a'?base*.58:1-(1-base)*.58):base;
 const d=clamp(contact.depth+.035,0,9),aD=d*share,bD=d*(1-share);
 const result={a:{id:a.id,dx:-nx*aD,dz:-nz*aD,dvx:0,dvz:0,loss:0},b:{id:b.id,dx:nx*bD,dz:nz*bD,dvx:0,dvz:0,loss:0},kind:fresh?'impact':'separation',strength:fresh?closing:0,nx,nz,attacker:initiator==='a'?a.id:initiator==='b'?b.id:null};
 if(!fresh)return result;
 cooldowns.set(key,now);
 const side=Math.min(Math.abs(dot(axis(a.yaw),n)),Math.abs(dot(axis(b.yaw),n)))<.66;
 const impulse=clamp(closing*(side?1.20:.92),0,34),ia=impulse*base,ib=impulse*(1-base);
 result.a.dvx=-nx*ia;result.a.dvz=-nz*ia;result.b.dvx=nx*ib;result.b.dvz=nz*ib;
 const penalty=clamp((side?2.4:1.5)+closing*.28,1.5,7.5),other=clamp(.25+closing*.055,.25,1.6);
 result.a.loss=initiator==='a'?penalty:initiator==='b'?other:penalty*.64;
 result.b.loss=initiator==='b'?penalty:initiator==='a'?other:penalty*.64;
 result.axis=side?'side':'rear';
 return result;
}
// Convert world impulse into the player's existing longitudinal speed and a
// short independent world-space lateral velocity, maintaining steering.
export function applyCircuitVelocity(speed,travelYaw,bumpX,bumpZ,effect){
 const f=axis(travelYaw),long=dot({x:effect.dvx||0,z:effect.dvz||0},f);
 const moved=clamp(speed+long,-15,69);
 const next=Math.sign(moved)*Math.max(0,Math.abs(moved)-(effect.loss||0));
 let x=(bumpX||0)+(effect.dvx||0)-f.x*long,z=(bumpZ||0)+(effect.dvz||0)-f.z*long;
 const mag=Math.hypot(x,z);if(mag>12){x*=12/mag;z*=12/mag}
 return {speed:next,bumpX:x,bumpZ:z};
}
export function currentCircuitPose(pose,serverNow){
 const at=pose?.circuitAt??pose?.sampleAt;
 if(!pose||!Number.isFinite(at)||serverNow-at>250||!Number.isFinite(pose.vx)||!Number.isFinite(pose.vz))return null;
 const dt=clamp((serverNow-at)/1000,0,.12);
 return {...pose,x:pose.x+pose.vx*dt,z:pose.z+pose.vz*dt};
}
export function separateCircuitRender(local,remote,previous=null){
 const swept=previous&&Math.hypot(local.x-previous.a.x,local.z-previous.a.z)<6&&Math.hypot(remote.x-previous.b.x,remote.z-previous.b.z)<6?sweptCircuitContact(previous.a,previous.b,local,remote):null;
 const c=swept||circuitOverlap(local,remote);if(!c)return remote;
 const push=clamp(c.depth+.025,0,7);
 return {...remote,x:remote.x+c.nx*push,z:remote.z+c.nz*push};
}
// A snapshot may repeat earlier impacts. Only the local player's effect is
// applied, in event order, and old hits are acknowledged without a late shove.
export function consumeCircuitContacts(events,{round,you,ack=0,serverNow,onEffect}){
 let last=ack;
 for(const hit of (Array.isArray(events)?events:[]).slice().sort((a,b)=>a.id-b.id)){
  if(hit.round!==round||!Number.isSafeInteger(hit.id)||hit.id<=last)continue;
  const effect=hit.effects?.find(e=>e.id===you);
  if(effect&&Number.isFinite(hit.at)&&serverNow-hit.at<850)onEffect?.(effect,hit);
  last=hit.id;
 }
 return last;
}
