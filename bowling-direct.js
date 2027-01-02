// Offline prototype: use the actual car as the bowling projectile.
// The established ball mode and its online rules never select this resolver.
import {BOWLING_LANE as B,advanceBowling,bowlingTurn,takeBowlingRoll} from './bowling-engine.js?v=14';
import {roadCollisionDims} from './vehicle-scale.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
const limit=(p)=>B.width/2-Math.abs(Math.cos(p.yaw))*p.width*.5-Math.abs(Math.sin(p.yaw))*p.length*.5-.05;
export const DIRECT_TOP=19.5;
export function newDirectCar(car='fiesta'){
 const [width,length]=roadCollisionDims(car);return {car,width,length,x:0,z:-7.5,yaw:0,speed:0,steer:0,steps:0,hit:null,placingBall:false,releaseGas:false,ballX:0};
}
export function stepDirectCar(p,mask,dt=1/60){
 if(p.hit)return p;
 const turn=Number(!!(mask&2))-Number(!!(mask&1)),gas=!!(mask&4),brake=!!(mask&8);
 if(!gas&&!brake&&Math.abs(p.speed)<.08&&p.z<0){p.x=clamp(p.x+turn*1.2*dt,-limit(p),limit(p));p.speed=0;p.yaw=0;p.steer=0;return p}
 p.steer=mix(p.steer,turn,Math.min(1,dt*10));
 p.yaw=mix(p.yaw,p.steer*.32*(p.speed<-.1?-1:1),Math.min(1,dt*4.6));
 p.speed=brake?Math.max(-4,p.speed-dt*(p.speed>0?17:6)):gas?Math.min(DIRECT_TOP,p.speed+dt*9.5):p.speed*Math.exp(-dt*.48);
 if(Math.abs(p.speed)<.025)p.speed=0;
 p.x+=Math.sin(p.yaw)*p.speed*dt;p.z=Math.max(-13,p.z+Math.cos(p.yaw)*p.speed*dt);p.steps++;
 if(p.z<0){p.x=clamp(p.x,-Math.max(.35,limit(p)),Math.max(.35,limit(p)))}
 else if(Math.abs(p.x)>limit(p)+.25){p.hit={gutter:true};return p}
 if(p.z+p.length*.5>=B.head-2.5)p.hit={gutter:false};
 return p;
}
export function directIntent(p){
 return {direct:true,directCar:p.car,directX:p.x,directZ:p.z,directYaw:p.yaw,directSpeed:Math.max(0,p.speed),directGutter:!!p.hit?.gutter,
  aim:clamp(p.yaw/.32,-1,1),power:clamp(p.speed/DIRECT_TOP,.05,1),spin:0,startX:0};
}
export function resolveDirectRoll(standing,impact,record=false){
 if(impact?.direct!==true||![impact.directX,impact.directZ,impact.directYaw,impact.directSpeed].every(Number.isFinite)||Math.abs(impact.directX)>4||impact.directZ<0||impact.directZ>B.head||Math.abs(impact.directYaw)>.5||impact.directSpeed<0||impact.directSpeed>DIRECT_TOP+.01)throw Error('Invalid direct bowling drive.');
 const [width,length]=roadCollisionDims(impact.directCar),car={x:impact.directX,z:impact.directZ,y:.35,yaw:impact.directYaw,speed:impact.directSpeed,gutter:!!impact.directGutter,out:false,spinYaw:0};
 const pins=standing.map(p=>({...p,down:false,vx:0,vz:0,fall:0,fallDir:0})),frames=[],hit=new Set(),dt=1/120;
 const sample=()=>({ball:{...car},pins:pins.map(({vx,vz,...p})=>({...p}))});
 const knock=(p,vx,vz,impulse)=>{if(!p.down&&impulse>=4.15){p.down=true;p.fall=.01;p.fallDir=Math.atan2(vx,vz)}};
 const contain=p=>{
  const a=p.fall*1.52,dx=Math.sin(p.fallDir)*Math.sin(a)*1.74,dz=Math.cos(p.fallDir)*Math.sin(a)*1.74;
  const lo=-2.62-Math.min(dx,0),hi=2.62-Math.max(dx,0),zmax=B.length+.01-Math.max(dz,0);
  if(p.x<lo){p.x=lo;p.vx=Math.abs(p.vx)*.22}else if(p.x>hi){p.x=hi;p.vx=-Math.abs(p.vx)*.22}
  if(p.z>zmax){p.z=zmax;p.vz=-Math.abs(p.vz)*.23}
 };
 if(record)frames.push(sample());
 let gutterTime=0;
 for(let n=0;n<1000;n++){
  if(!car.out){
   const cs=Math.cos(car.yaw),sn=Math.sin(car.yaw);
   // Committed shot coasts and slides; off-centre steering is carried
   // into the rack, not silently re-aimed at the head pin.
   car.x+=sn*car.speed*dt;car.z+=cs*car.speed*dt;car.speed=Math.max(2.8,car.speed-.8*dt);
   if(!car.gutter&&Math.abs(car.x)+Math.abs(cs)*width*.5+Math.abs(sn)*length*.5>B.width/2+.25)car.gutter=true;
   if(car.gutter){gutterTime+=dt;car.x=mix(car.x,Math.sign(car.x||sn||1)*B.gutterCenter,Math.min(1,dt*4));car.y=mix(car.y,-.57,Math.min(1,dt*5));car.yaw=mix(car.yaw,0,Math.min(1,dt*3));car.speed=Math.max(8,car.speed);if(gutterTime>1.05){car.y=mix(car.y,-2.4,Math.min(1,dt*6));if(gutterTime>1.65){car.out=true;car.speed=0}}}
   if(!car.gutter&&car.z<B.length+length*.5)for(const p of pins){
    if(hit.has(p.id))continue;
    const dx=p.x-car.x,dz=p.z-car.z,rx=dx*cs-dz*sn,rz=dx*sn+dz*cs,r=p.down?.35:B.pinRadius,hw=width*.48,hl=length*.49;
    // Swept rectangle at 120 Hz, with rounded corners and contact normal
    // derived from the actual closest point on the chassis.
    const cx=clamp(rx,-hw,hw),cz=clamp(rz,-hl,hl),ex=rx-cx,ez=rz-cz;
    if(ex*ex+ez*ez>r*r)continue;
    hit.add(p.id);
    const side=clamp(rx/Math.max(.3,hw),-1,1),glance=Math.abs(side),speed=car.speed;
    const directness=1-.48*glance,transfer=speed*(.64-.23*clamp((speed-14)/5.5,0,1))*directness;
    const vx=sn*transfer+cs*side*transfer*.60,vz=cs*transfer-sn*side*transfer*.60;
    p.vx+=vx;p.vz+=vz;knock(p,vx,vz,Math.hypot(vx,vz));car.speed=Math.max(2.8,car.speed*(p.down?.85:.70));
   }
   if(car.z>B.length-length*.32){const q=clamp((car.z-(B.length-length*.32))/(length*.85),0,1);car.y=mix(.35,-2.3,q*q);if(q>=1){car.out=true;car.speed=0}}
  }
  for(const p of pins){
   const v=Math.hypot(p.vx,p.vz),next=Math.max(0,v-(p.down?6.8:5.3)*dt);if(v>0){p.vx*=next/v;p.vz*=next/v;p.x+=p.vx*dt;p.z+=p.vz*dt}
   if(p.down)p.fall=Math.min(1,p.fall+dt*5.8);
  }
  for(let i=0;i<pins.length;i++)for(let j=i+1;j<pins.length;j++){
   const a=pins[i],b=pins[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),r=(a.down?.37:B.pinRadius)+(b.down?.37:B.pinRadius);
   if(d>=r||d<1e-6)continue;const nx=dx/d,nz=dz/d,over=(r-d)*.5;a.x-=nx*over;a.z-=nz*over;b.x+=nx*over;b.z+=nz*over;
   const v=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;if(v<=0)continue;const impulse=v*.79;
   a.vx-=nx*impulse;a.vz-=nz*impulse;b.vx+=nx*impulse;b.vz+=nz*impulse;knock(a,-nx,-nz,impulse);knock(b,nx,nz,impulse);
  }
  for(const p of pins)contain(p);
  if(record&&n%4===0)frames.push(sample());
  if(car.out&&pins.every(p=>Math.hypot(p.vx,p.vz)<.02&&(!p.down||p.fall>=1)))break;
 }
 if(record)frames.push(sample());
 const fallen=pins.filter(p=>p.down).map(p=>p.id);return {knocked:fallen.length,fallen,standing:standing.filter(p=>!fallen.includes(p.id)),frames,after:sample()};
}
export function directCarFrame(a,b,f,home){
 if(!a)return home;
 return {...home,x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),z:mix(a.z,b.z,f),yaw:mix(a.yaw,b.yaw,f),speed:mix(a.speed,b.speed,f),out:a.out&&b.out,step:true};
}
// AI drives concurrently, using the same fixed-step controls and collision
// resolver. Seeded aims vary per frame; scores are never assigned directly.
const plans=new WeakMap();
export function advanceDirectBots(match,players,now){
 advanceBowling(match,now);if(match.finished)return 0;
 let map=plans.get(match);if(!map){map=new Map();plans.set(match,map)}let scored=0;
 for(const player of players){
  const l=match.lanes[player.id],t=bowlingTurn(match,player.id);if(!t||l.next||now<l.readyAt)continue;
  let plan=map.get(player.id);
  if(!plan||plan.shot!==t.shot){
   const p=newDirectCar(player.car),phase=Math.sin((l.serial+1)*12.9898+player.slot*78.23)*43758.5453,variation=phase-Math.floor(phase),target=l.pins.length<10?l.pins[(l.serial+player.slot)%l.pins.length]?.x||0:(player.slot%2?.55:-.55);
   p.x=clamp(target+(variation-.5)*1.35,-1.8,1.8);
   plan={shot:t.shot,p,at:l.readyAt+650+player.slot*300,pace:10+variation*9};map.set(player.id,plan)
  }
  const p=plan.p,due=clamp(Math.floor((now-plan.at)*.06),0,900);
  while(p.steps<due&&!p.hit)stepDirectCar(p,p.speed<plan.pace?4:0);
  l.drive={...p,player:player.id,shot:t.shot};
  if(p.hit){takeBowlingRoll(match,player.id,{shot:t.shot,...directIntent(p)},now,resolveDirectRoll);l.lastRoll.carImpact={...p};map.delete(player.id);scored++}
 }
 return scored;
}
