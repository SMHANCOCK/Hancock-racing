// Presentation only: smooth spectator snapshots without delaying local driving.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const keys=['x','z','yaw','speed','steer','puckX'];
export function createShufflePoseSmoother(){
 let from=null,to=null,arrival=0,duration=200;
 function read(at){
  if(!to)return null;
  const f=clamp((at-arrival)/duration,0,1),p={...to};
  for(const k of keys){const a=Number(from[k])||0,b=Number(to[k])||0;p[k]=a+(b-a)*f}
  return p;
 }
 return {reset(){from=to=null;arrival=0;duration=200;},sample(target,at){
  if(!target)return null;
  if(!to){from=to={...target};arrival=at;return {...to}}
  if(target.steps!==to.steps||keys.some(k=>(target[k]||0)!==(to[k]||0))){
   const previous=read(at);
   duration=clamp(at-arrival,120,320);
   from=previous;to={...target};arrival=at;
  }
  return read(at);
 }};
}
// An impact is already shared in the authoritative shot. The sand animation
// uses that shot's origin and timestamp, with no extra network events.
export const SAND_COUNT=22,SAND_MS=900;
export function sampleShuffleSand(age,serial,x,z,positions){
 if(age<0||age>=SAND_MS)return 0;
 const t=age/SAND_MS;
 for(let i=0;i<SAND_COUNT;i++){
  const angle=i*2.39996323+serial*.43,speed=.37+((i*17+serial*3)%13)/13*.8,r=.12+speed*t;
  const j=i*3;
  positions[j]=x+Math.cos(angle)*r;
  positions[j+1]=.55+Math.sin(Math.PI*t)*(.18+((i*7)%11)/11*.4);
  positions[j+2]=z+Math.sin(angle)*r*.7+.16*t;
 }
 return .86*(1-t)**1.3;
}

// Each side has four pucks per round. Allocate turns to members in order.
export function hudPuckAllocation(teamSize,index,shotsUsed){
 const total=Math.max(0,Math.floor((4+teamSize-1-index)/teamSize));
 const used=Math.max(0,Math.min(total,Math.floor((shotsUsed+teamSize-1-index)/teamSize)));
 return {total,remaining:total-used};
}
