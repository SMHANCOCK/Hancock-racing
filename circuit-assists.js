// Arcade circuit drafting and rubber banding, shared by humans and AI.
// Distances follow actual cumulative course metres, not projected shortcuts.
// No weather/vehicle/packet/steering state is modified by these assists.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const finite=x=>Number.isFinite(x);
export const CIRCUIT_ASSIST_VERSION=1;
export const CIRCUIT_DRAFT_RANGE=29;
export const CIRCUIT_CATCHUP_START=58;
export const CIRCUIT_CATCHUP_END=35;
export const CIRCUIT_ASSIST_SPEED_CAP=73;
export const emptyCircuitAssist=()=>({strength:0,hold:0,catching:false,catchBoost:0,boost:0,acceleration:0,link:null,kind:''});
export function circuitCourseMetres(progress,distances){
 if(!finite(progress)||distances.length<2)return NaN;
 const full=Math.floor(progress),t=progress-full,n=distances.length-1,i=Math.min(n-1,Math.floor(t*n)),f=t*n-i;
 return full*distances[n]+distances[i]+(distances[i+1]-distances[i])*f;
}
const valid=r=>r&&!r.finished&&finite(r.distance)&&finite(r.x)&&finite(r.z)&&finite(r.yaw)&&finite(r.speed)&&r.speed>=0;
export function circuitAssistStep(previous,{driver,rivals=[],dt=0,enabled=true,throttle=true,baseTarget=59}){
 if(!enabled||!throttle||!valid(driver)||driver.speed<8||!finite(baseTarget)||baseTarget<48||baseTarget>63)return emptyCircuitAssist();
 dt=clamp(dt,0,.1);
 let nearest=null,link=null,strength=0;
 const forwardX=Math.sin(driver.yaw),forwardZ=Math.cos(driver.yaw);
 for(const r of rivals){
  if(!valid(r)||r.id===driver.id)continue;
  const gap=r.distance-driver.distance;if(gap<=0)continue;
  if(!nearest||gap<nearest.gap)nearest={r,gap};
  if(gap>CIRCUIT_DRAFT_RANGE+5||r.speed<13)continue;
  const dx=r.x-driver.x,dz=r.z-driver.z,lfx=Math.sin(r.yaw),lfz=Math.cos(r.yaw),
   ahead=dx*lfx+dz*lfz,side=Math.abs(dx*lfz-dz*lfx),aligned=lfx*forwardX+lfz*forwardZ;
  // Require genuinely following the other car, not a nearby crossing,
  // a lapped opponent on another road, side-by-side or oncoming traffic.
  if(ahead<3.8||ahead>CIRCUIT_DRAFT_RANGE||side>2.7||aligned<.76||Math.abs(gap-ahead)>8)continue;
  const closeness=smooth((CIRCUIT_DRAFT_RANGE-ahead)/16),alignment=smooth((2.7-side)/1.6);
  const w=(.22+.78*closeness)*alignment;
  if(w>strength){strength=w;link={leader:r,gap:ahead};}
 }
 // The brief earned wake carries through a lane change to permit a pass.
 // Reset if the last relevant rival disappears or the driver brakes/releases.
 const hold=link? .65 : Math.max(0,(previous?.hold||0)-dt);
 if(link){strength=(previous?.strength||0)+(strength-(previous?.strength||0))*(1-Math.exp(-dt*7));}
 else if(rivals.some(r=>valid(r)&&r.id!==driver.id)){
  strength=(previous?.strength||0)*(hold>0?1:Math.exp(-dt*4.8));if(strength<.025)strength=0;
 }else strength=0;
 let catching=false,catchBoost=0;
 if(!link&&strength<.10&&nearest&&nearest.r.speed>=17&&nearest.gap>CIRCUIT_CATCHUP_END&&(previous?.catching||nearest.gap>=CIRCUIT_CATCHUP_START)){
  catching=true;
  const margin=2+8*smooth((nearest.gap-CIRCUIT_CATCHUP_END)/85);
  const desired=clamp(nearest.r.speed+margin-baseTarget,0,10.5);
  catchBoost=(previous?.catchBoost||0)+(desired-(previous?.catchBoost||0))*(1-Math.exp(-dt*(desired>(previous?.catchBoost||0)?2.2:4.2)));
 }
 const draftBoost=strength*13.5,boost=clamp(Math.max(draftBoost,catchBoost),0,CIRCUIT_ASSIST_SPEED_CAP-baseTarget);
 const kind=draftBoost>.6?'draft':catchBoost>.5?'catchup':'';
 return {strength,hold,catching,catchBoost,boost,acceleration:kind==='draft'?strength*10:catching?Math.min(5.5,catchBoost*.7):0,link,kind};
}
// Two thin white wake rails only around the car this driver follows.
export function circuitWakeRails(link){
 if(!link)return [];
 const r=link.leader,s=Math.sin(r.yaw),c=Math.cos(r.yaw),length=clamp(r.length||4.0,2.5,6.2),half=clamp((r.width||1.8)*.5+.15,.65,1.4),z0=length*.5+.12,z1=clamp(link.gap+5,10,31);
 return [-1,1].map(side=>({x:r.x-z0*s+side*half*c,z:r.z-z0*c-side*half*s,endX:r.x-z1*s+side*(half+.24)*c,endZ:r.z-z1*c-side*(half+.24)*s,y:r.y||0,side}));
}
