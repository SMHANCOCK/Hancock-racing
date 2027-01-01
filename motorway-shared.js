import {MOTORWAY_MAX_SPEED} from './motorway-distance-race.js?v=3';
// Online-only shared motorway world. Every car is a pure function of room seed,
// absolute race time and a stable traffic ID. Querying a different camera window
// or running a different frame rate cannot influence another vehicle's path.
const LANE=3.55,CYCLE=1600,FLOW=25.5,SPACING=46;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n)};
const mix=(a,b,t)=>a+(b-a)*t;
const part=s=>((s%CYCLE)+CYCLE)%CYCLE;
const shoulder=s=>2.85*Math.min(smooth((part(s)-180)/85),smooth((940-part(s))/75));
export function sharedRampCenter(s){const t=part(s),base=-LANE*1.5-shoulder(s)-LANE*.5+.16;
 return t<=465?base-175*(1-smooth((t-40)/265))+LANE*smooth((t-390)/75):base+LANE*(1-smooth((t-625)/65))-235*Math.pow(clamp((t-750)/720,0,1),1.4);
}
function random(seed,index,salt){let n=(seed^Math.imul(index,0x9e3779b1)^Math.imul(salt,0x85ebca6b))>>>0;n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296}
const colors=[0xd5d7d5,0xc1c5c8,0xe6e7e2,0xf2f1eb,0x252b31,0x30353b,0x555e65,0x757e85,0x344557,0x294c74,0x4b7892,0x823b39,0x9b2932,0x49675b,0x8a8073,0xcdb34a,0x45494c];
const models=['fiesta','focus','estate','sport','zx','clio','synergy','galaxy','galaxy','mini','p406','mx5','mr2' ,'zx'];
function spec(seed,n,j,dual,tiguanTraffic,midgetTraffic){
 const r=k=>random(seed,n*2+j,k),roll=r(2),type=roll<.18?'lorry':roll<.30?'van':'car',profile=type==='car'&&r(3)<.19?'cautious':r(4)<.32?'erratic':'normal';
 const modelId=type==='car'&&profile!=='cautious'&&r(5)<.33?(midgetTraffic&&r(20)<.12?'midget':tiguanTraffic&&r(18)<.17?'tiguan':models[Math.floor(r(6)*models.length)]):null;
 const lane=j===1?2:dual?Math.floor(r(8)*2):Math.floor(r(8)*3);
 return {id:'v'+n+':'+j,type,profile,modelId,color:modelId==='tiguan'&&r(19)<.55?0xbfc5c9:type==='lorry'&&r(9)<.4?0xe2e4df:colors[Math.floor(r(10)*colors.length)],lane,
  junction:j===0&&lane===0&&r(11)<.20,change:j===0&&r(12)<(profile==='erratic'?.84:profile==='cautious'?.12:.46),
  direction:lane===0?1:lane===2?-1:dual?-1:r(13)<.5?-1:1,
  phase:r(14)*Math.PI*2,period:profile==='erratic'?11+r(15)*4:17+r(15)*8,amp:profile==='cautious'?9:profile==='erratic'?8:5,shift:(r(16)-.5)*8+(j===1?1.8:0),laneShift:r(17)*16};
}
function location(o,base,t,dual){
 let omega=2*Math.PI/o.period,s=base+o.shift+o.amp*Math.sin(t*omega+o.phase),speed=FLOW+o.amp*omega*Math.cos(t*omega+o.phase),p=part(s),cycle=Math.floor(s/CYCLE);
 let x=(o.lane-1)*LANE,indicator=0,yaw=0,id=o.id;
 if(o.junction){
  if(p<40||p>=1460||s<0)return null;
  id+=':j'+cycle;
  if(p<465){const a=smooth((p-325)/130);x=mix(sharedRampCenter(s),-LANE,a);indicator=p>=285&&p<455?1:0}
  else if(p>=625){x=mix(-LANE,sharedRampCenter(s),smooth((p-680)/70));indicator=p<750?-1:0}
  else x=-LANE;
  yaw=-Math.atan2(sharedRampCenter(s+1)-sharedRampCenter(s-1),2)*(p<325||p>750?1:.12);
  return {id,s,x,yaw,indicator,speed,kind:'junction'};
 }
 if(o.change){
  // Signal before the manoeuvre, hold the new lane, then signal and move back.
  const interval=o.profile==='erratic'?11:17,a=(t+o.laneShift)%interval,move=o.profile==='erratic'?1.05:1.65,signal=o.profile==='erratic'?.65:1.15,back=interval-4;
  let f=0;
  if(a>=signal&&a<signal+move)f=smooth((a-signal)/move);
  else if(a>=signal+move&&a<back+signal)f=1;
  else if(a>=back+signal&&a<back+signal+move)f=1-smooth((a-back-signal)/move);
  if(a<signal+move)indicator=o.direction;
  else if(a>=back&&a<back+signal+move)indicator=-o.direction;
  x+=o.direction*LANE*f;
  if(a>signal&&a<signal+move)yaw=-o.direction*.11*Math.sin(Math.PI*(a-signal)/move);
  if(a>back+signal&&a<back+signal+move)yaw=o.direction*.11*Math.sin(Math.PI*(a-back-signal)/move);
 }
 if(o.profile==='erratic')x+=.16*Math.sin(t*2.1+o.phase);
 // Left-lane traffic always merges around the same closed lane. In paired
 // waves the right lane is reserved for the second car, leaving room to merge.
 if(cycle>0&&p>960&&p<1300&&x<0){
  const f=Math.min(smooth((p-975)/105),smooth((1300-p)/90));
  if(p<1080&&f<1)indicator=1;
  else if(p>1210&&f<1)indicator=-1;
  x=mix(x,0,f);
 }
 return {id,s,x,yaw,indicator,speed,kind:'normal'};
}
// The seed and roster determine static traffic specs, never simulation time.
// Keep a short bounded cache across the physics/AI samples of a room.
let specCacheSeed,specCacheTiguan,specCacheMidget;
const trafficSpecs=new Map();
function cachedSpec(seed,n,j,dual,tiguanTraffic,midgetTraffic){
 if(seed!==specCacheSeed||tiguanTraffic!==specCacheTiguan||midgetTraffic!==specCacheMidget){trafficSpecs.clear();specCacheSeed=seed;specCacheTiguan=tiguanTraffic;specCacheMidget=midgetTraffic}
 const key=n*2+j;let row=trafficSpecs.get(key);
 if(!row){row=spec(seed,n,j,dual,tiguanTraffic,midgetTraffic);if(trafficSpecs.size>=192)trafficSpecs.delete(trafficSpecs.keys().next().value);trafficSpecs.set(key,row)}
 return row;
}
export function sampleSharedTraffic(seed,t,around,back=95,ahead=470,tiguanTraffic=false,midgetTraffic=false){
 t=Math.max(0,t);const first=Math.floor((around-back-90-FLOW*t)/SPACING)-1,last=Math.ceil((around+ahead-60-FLOW*t)/SPACING)+1,rows=[];
 const include=row=>{if(row.s>=around-back&&row.s<=around+ahead)rows.push(row)};
 for(let n=first;n<=last;n++){
  if(n===-1||n===-2)continue; // safe start grid; never spawn traffic on top of racers
  const base=77+n*SPACING+FLOW*t,dual=random(seed,n,21)<(n>35?.60:n>10?.43:.28);
  for(let j=0;j<(dual?2:1);j++){
   const o=cachedSpec(seed,n,j,dual,tiguanTraffic,midgetTraffic),pos=location(o,base,t,dual);if(!pos||pos.s<-30)continue;
   include({...o,...pos,stationary:false});
  }
 }
 for(let n=Math.max(0,Math.floor((around-back)/CYCLE));n<=Math.floor((around+ahead)/CYCLE);n++){
  if(random(seed,n,71)<.63){const s=n*CYCLE+525;include({id:'park'+n,s,x:-LANE*1.5-shoulder(s)*.52,yaw:0,type:'van',profile:'normal',modelId:null,color:0xb4b9bc,kind:'parked',indicator:0,speed:0,stationary:true})}
 }
 return rows;
}
// Room slot IDs can be sparse after a racer leaves. Place cars by their rank
// among the original round's occupied slots, not by slot ID / player count.
// Disconnected racers remain in race snapshots, so the grid does not shift.
export function sharedGrid(slot,players){
 // Old cached pages pass a player count. Use the fixed four-slot grid in
 // that case; never extrapolate a position past the outer lanes.
 if(Number.isInteger(players)&&players>=1&&players<=4)return Number.isInteger(slot)&&slot>=0&&slot<4?mix(-LANE,LANE,slot/3):0;
 const slots=Array.isArray(players)?[...new Set(players.map(p=>p?.slot).filter(n=>Number.isInteger(n)&&n>=0&&n<4))].sort((a,b)=>a-b):[];
 const rank=slots.indexOf(slot);
 if(rank<0||slots.length<=1)return 0;
 return clamp(mix(-LANE,LANE,rank/(slots.length-1)),-LANE,LANE);
}
export function validMotorwayPose(p){return !!p&&Number.isFinite(p.distance)&&p.distance>=0&&p.distance<=600000&&Number.isFinite(p.offset)&&Math.abs(p.offset)<=300&&Number.isFinite(p.speed)&&p.speed>=0&&p.speed<=MOTORWAY_MAX_SPEED&&Number.isFinite(p.steer)&&Math.abs(p.steer)<=12}
export function predictMotorwayPose(p,elapsed,maxLead=.48){
 const lead=clamp((elapsed-p.elapsed)/1000,0,maxLead),bump=Number.isFinite(p.bump)?clamp(p.bump,-6,6):0;
 const shove=bump*(1-Math.exp(-2.35*lead))/2.35;
 return {s:p.distance+p.speed*lead,x:clamp(p.offset+p.steer*Math.min(lead,.22)+shove,-300,300),speed:p.speed,steer:p.steer+bump*Math.exp(-2.35*lead)};
}
export function smoothMotorwayPose(current,next,dt){
 if(!current||Math.abs(current.s-next.s)>45||Math.abs(current.x-next.x)>10)return {...next};
 const a=1-Math.exp(-Math.max(0,dt)*12);
 // Advance the displayed car at its velocity before easing the error.
 // Otherwise a 60 m/s car visually trails its actual collision box by ~5 m.
 const step=Math.max(0,dt);
 const advance=(from,to,velocity)=>from+Math.sign(to-from)*Math.min(Math.abs(to-from),Math.max(0,Math.sign(to-from)*velocity*step));
 return {s:mix(advance(current.s,next.s,current.speed),next.s,a),x:mix(advance(current.x,next.x,current.steer),next.x,a),speed:mix(current.speed,next.speed,a),steer:mix(current.steer,next.steer,a)};
}

// A draft is a narrow wake behind another moving racer, not adjacent traffic.
// Strength fades at the edges, and an eased boost never snaps the speed.
export const MOTORWAY_ENHANCED_DRAFT_RANGE=34;
export function motorwayDraftLinks(racers,enhanced=false){
 const range=enhanced?MOTORWAY_ENHANCED_DRAFT_RANGE:32,width=enhanced?1.8:1.65,ramp=enhanced?10:12;
 const links=[];
 for(const follower of racers){
  if(follower.out||follower.speed<20)continue;
  let best=null;
  for(const leader of racers){
   if(leader.id===follower.id||leader.out||leader.speed<20)continue;
   const gap=leader.s-follower.s,lateral=Math.abs(leader.x-follower.x);
   if(gap<5||gap>=range||lateral>=width)continue;
   const strength=smooth((range-gap)/ramp)*smooth((width-lateral)/(enhanced?1.0:.85));
   if(strength>0&&(!best||strength>best.strength))best={follower,leader,gap,strength};
  }
  if(best)links.push(best);
 }
 return links;
}
export function motorwayDraftEase(current,target,dt){return mix(current,clamp(target,0,1),1-Math.exp(-Math.max(0,dt)*(target>current?3.2:1.15)))}
// Preserve the original draft in mixed-version rooms. With all updated
// clients the larger speed gain and short earned carry make a pass possible
// after steering out of the wake, rather than losing the boost immediately.
export function motorwayDraftSpeed(strength,braking,enhanced=false){return braking?0:(enhanced?14.5:3.1)*clamp(strength,0,1)}
export function motorwayDraftAcceleration(strength,enhanced=false){return 7+clamp(strength,0,1)*(enhanced?5:1.6)}
export function motorwayDraftStep(strength,hold,target,dt,braking,enhanced=false){
 if(braking)return {strength:0,hold:0};
 if(!enhanced)return {strength:motorwayDraftEase(strength,target,dt),hold:0};
 strength=clamp(strength,0,1);target=clamp(target,0,1);dt=Math.max(0,dt);hold=Math.max(0,hold-dt);
 // Charge rapidly once in a useful wake. Only a substantial, sustained
 // wake refreshes carry; brushing its edge cannot keep the boost forever.
 if(target>=strength-.035&&target>=.30){
  strength=mix(strength,target,1-Math.exp(-dt*4.6));
  if(strength>=.38&&target>=.38)hold=2.25;
 }else if(target>strength){
  strength=mix(strength,target,1-Math.exp(-dt*4.6));
 }else if(hold<=0){
  strength=mix(strength,target,1-Math.exp(-dt*.88));
  if(strength<.015)strength=0;
 }
 return {strength,hold};
}
// Two long, continuous slipstream rails per leading car, anchored beside
// its rear corners. Multiple followers never stack extra rails on one leader.
// Draw only the local driver's draft link, while all racers still receive
// their computed physics. Spectator and unrelated racer wakes stay hidden.
export function motorwayDriverWakeLinks(links,driverId){return links.filter(link=>link.follower?.id===driverId)}
export function motorwayWakeSegments(links){
 const leaders=new Map();
 for(const link of links){
  if(!link||link.strength<=0)continue;
  const current=leaders.get(link.leader.id);
  if(!current||link.gap>current.gap)leaders.set(link.leader.id,link);
 }
 const segments=[];
 for(const {leader,gap} of leaders.values()){
  const halfLength=clamp((leader.length??4.2)/2,1.15,2.8);
  const spread=clamp((leader.width??1.85)/2+.10,.70,1.35);
  const s=leader.s-halfLength-.09;
  const endS=leader.s-Math.max(12,Math.min(50,gap+8));
  for(const side of [-1,1]){
   segments.push({leaderId:leader.id,side,s,x:leader.x+side*spread,y:.50,endS,endX:leader.x+side*(spread+.10),endY:.36});
  }
 }
 return segments;
}
