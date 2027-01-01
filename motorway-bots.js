import {laneTargetScrub,laneSpeedScrub,trafficImpactSpeed,capMotorwaySpeed,MOTORWAY_IMPACT_COOLDOWN,MOTORWAY_IMPACT_STUN} from './motorway-distance-race.js?v=3';
import {ROAD_COLLISION_DIMS,roadCollisionDims} from './vehicle-scale.js?v=2';
// Local opponents for Motorway Mayhem. The same deterministic traffic,
// drafting and leader bonus rules are used as the online race.
import {sampleSharedTraffic,sharedRampCenter,MOTORWAY_ENHANCED_DRAFT_RANGE,motorwayDraftLinks,motorwayDraftStep,motorwayDraftSpeed,motorwayDraftAcceleration} from './motorway-shared.js?v=14';
import {resolveMotorwayContacts,decayMotorwayBump} from './motorway-contact.js?v=5';
const LANE=3.55, LANES=[-LANE,0,LANE], ROAD=LANE*1.5;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const part=s=>((s%1600)+1600)%1600;
const closes=s=>s>1600&&part(s)>=1090&&part(s)<=1210;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
function roadExtra(s){const t=part(s),shoulder=2.85*Math.min(smooth((t-180)/85),smooth((940-t)/75)),edge=-ROAD-shoulder,center=sharedRampCenter(s),connected=((t>=40&&t<465)||(t>=625&&t<1470))&&center+LANE*.5>=edge-.12;return shoulder+(connected?Math.max(0,edge-(center-LANE*.5)):0)}
function onPavedRoad(r){return !r.stationary&&Math.abs(r.x)<=ROAD+roadExtra(r.s)}
const closingAhead=(s,l)=>l===0&&[0,28,55,90].some(d=>closes(s+d));
export const MOTORWAY_BOT_PROFILES=Object.freeze([
 {id:'ai-riley',name:'RILEY · AI',car:'clio',color:'#457dcb',lane:1,s:18,pace:62.0,reaction:.13,look:142,aggression:.64},
 {id:'ai-morgan',name:'MORGAN · AI',car:'p406',color:'#a82939',lane:2,s:8,pace:64.0,reaction:.12,look:132,aggression:.95},
 {id:'ai-casey',name:'CASEY · AI',car:'mx5',color:'#21845e',lane:0,s:12,pace:60.5,reaction:.15,look:150,aggression:.43}
]);
export function createMotorwayBots(){
 return MOTORWAY_BOT_PROFILES.map(p=>({...p,x:LANES[p.lane],speed:45.6,steer:0,width:roadCollisionDims(p.car)[0],length:roadCollisionDims(p.car)[1],points:0,passed:0,seen:new Set(),out:false,finish:null,draftStrength:0,draftHold:0,decision:0,laneHoldUntil:0,bump:0,stun:0,attackUntil:3.2,targetSpeed:0,pedal:"gas",pressureAt:4.3+p.reaction*3,maneuver:"cruise"}));
}
function dimensions(v){return ROAD_COLLISION_DIMS[v.modelId]||[v.type==='lorry'?2.45:v.type==='van'?2.06:1.88,v.type==='lorry'?10.8:v.type==='van'?5.1:4.3]}
export function motorwayOfflineLeader(racers){
 const active=racers.filter(r=>!r.out&&Number.isFinite(r.s)).sort((a,b)=>b.s-a.s);
 return active.length>=2&&active[0].s-active[1].s>.5?active[0].id:null;
}
export function motorwayOfflinePassPoints(passes,id,leader){return passes*(id===leader?1.5:1)}
export function rankMotorwayOffline(racers,elapsed){
 return racers.map(r=>({...r,elapsed:r.finish??elapsed})).sort((a,b)=>b.points-a.points||b.elapsed-a.elapsed||b.s-a.s||a.id.localeCompare(b.id));
}
function nearestInLane(bot,lane,rows){
 let front=null,gap=Infinity,rear=Infinity,rearCar=null;
 for(const r of rows){
  const [w,len]=dimensions(r),target=r.x+(r.indicator||0)*LANE*.78;
  if(Math.min(Math.abs(r.x-LANES[lane]),Math.abs(target-LANES[lane]))>(w+bot.width)*.56)continue;
  const d=r.s-bot.s-(len+bot.length)*.5;
  if(r.s>=bot.s&&d<gap){gap=d;front=r}
  if(r.s<bot.s){const back=bot.s-r.s-(len+bot.length)*.5;if(back<rear){rear=back;rearCar=r}}
 }
 return {front,gap,rear,rearCar};
}
function laneSafeToMove(bot,lane,rows){
 if(lane<0||lane>2||closingAhead(bot.s,lane))return false;
 const g=nearestInLane(bot,lane,rows),closing=Math.max(0,bot.speed-(g.front?.speed??bot.speed)),rearClosing=Math.max(0,(g.rearCar?.speed??bot.speed)-bot.speed);
 return g.rear>3+rearClosing*.5&&g.gap>Math.max(16,closing*closing/34+9);
}
// A two-lane overtake is allowed only when the intermediate lane is clear
// for the brief crossing window AND the destination has a safe braking gap.
function laneSafeToCross(bot,lane,rows){
 if(lane<0||lane>2||closingAhead(bot.s,lane))return false;
 const g=nearestInLane(bot,lane,rows),closing=Math.max(0,bot.speed-(g.front?.speed??bot.speed)),rearClosing=Math.max(0,(g.rearCar?.speed??bot.speed)-bot.speed);
 return g.gap>Math.max(14,closing*.64+9)&&g.rear>4+rearClosing*.65;
}
function canReachLane(bot,dest,rows,others=[]){
 const from=clamp(Math.round(bot.x/LANE)+1,0,2);
 if(!laneSafeToMove(bot,dest,rows))return false;
 const path=Math.abs(dest-from)===2?[from+Math.sign(dest-from),dest]:[dest];
 if(path.length===2&&!laneSafeToCross(bot,path[0],rows))return false;
 // Look at neighbouring racers' actual motion and committed lane before
 // changing lanes. AI cars still collide and can deliberately pressure one
 // another, but no longer repeatedly dive into the same occupied gap.
 for(const o of others){
  if(o.id===bot.id||o.out)continue;
  const delta=o.s-bot.s,closing=Math.max(0,delta>=0?bot.speed-o.speed:o.speed-bot.speed);
  if(Math.abs(delta)>5.8+closing*.28)continue;
  for(const l of path){if(Math.min(Math.abs(o.x-LANES[l]),Math.abs(o.x+(o.steer||0)*.28-LANES[l]))<1.6||o.lane===l&&Math.abs(o.x-LANES[l])<3.4)return false}
 }
 return true;
}
function laneValue(bot,lane,rows,others){
 if(closingAhead(bot.s,lane))return -1000;
 const g=nearestInLane(bot,lane,rows);
 // A car alongside blocks lane changes even if it is moving more slowly.
 if(g.rear<3||g.gap<8)return -800;
 let value=Math.min(g.gap,180)-Math.abs(lane-bot.lane)*6;
 if(g.front)value-=Math.max(0,bot.speed-g.front.speed)*1.25;
 for(const o of others)if(o.id!==bot.id&&!o.out&&Math.abs(o.x-LANES[lane])<1.2&&Math.abs(o.s-bot.s)<8)value-=24;
 return value;
}
// Use the actual shared-world traffic trajectories for the throttle decision.
// A signal alone is not an obstacle. A vehicle leaving our driving corridor
// before we reach it should not keep a bot on the brakes after its lane pass.
function throttleHazard(bot,rows,future){
 const projected=bot.x+clamp(LANES[bot.lane]-bot.x,-4.1,4.1);
 let nearest=null,gap=Infinity;
 const ahead=new Map(future.map(v=>[v.id,v]));
 for(const v of rows){
  if(v.s<bot.s)continue;
  const [w,len]=dimensions(v),width=(w+bot.width)*.55,g=v.s-bot.s-(len+bot.length)*.5,closing=Math.max(0,bot.speed-v.speed);
  const current=Math.abs(v.x-bot.x)<width,next=ahead.get(v.id),upcoming=!!next&&Math.abs(next.x-projected)<width;
  const ttc=g/Math.max(.1,closing);
  if(!upcoming&&(!current||ttc>.55))continue;
  if(!current&&upcoming&&g>closing*.75+35)continue; // not yet an urgent merge
  if(g<gap){gap=g;nearest=v}
 }
 return {front:nearest,gap};
}
function crashed(bot,rows){
 if(closes(bot.s)&&bot.x<-LANE/2-bot.width*.10)return true;
 if(bot.x-bot.width*.435<-ROAD-roadExtra(bot.s)||bot.x+bot.width*.435>ROAD)return true;
 return rows.some(r=>{let [w,len]=dimensions(r);return Math.abs(r.s-bot.s)<(len+bot.length)*.445&&Math.abs(r.x-bot.x)<(w+bot.width)*.455});
}
// Find a real moving race rival rather than drafting ordinary traffic.
function racerTactics(b,rows,active,link,time){
 const safe=l=>canReachLane(b,l,rows,active)&&laneValue(b,l,rows,active)>-150;
 const adjacent=[b.lane-1,b.lane+1].filter(safe);
 const slowerRival=active.find(o=>o.id!==b.id&&!o.out&&Math.abs(o.x-b.x)<1.4&&o.s-b.s>5&&o.s-b.s<27&&b.pace>o.speed+1.2);
 if(adjacent.length&&((link&&b.draftStrength>.37&&link.gap<24)||slowerRival)){
  adjacent.sort((a,c)=>laneValue(b,c,rows,active)-laneValue(b,a,rows,active));
  b.maneuver='pass';return adjacent[0];
 }
 // Seek a wake in an adjacent lane, then stay tucked behind until charged.
 const candidate=active.filter(o=>o.id!==b.id&&!o.out&&o.speed>=20&&o.s-b.s>=10&&o.s-b.s<=MOTORWAY_ENHANCED_DRAFT_RANGE)
  .sort((a,c)=>Math.abs(a.x-b.x)-Math.abs(c.x-b.x)||(a.s-b.s)-(c.s-b.s))[0];
 if(candidate&&!link&&b.draftHold<.2){
  const dest=clamp(Math.round(candidate.x/LANE)+1,0,2),lane=b.lane+Math.sign(dest-b.lane);
  if(lane!==b.lane&&safe(lane)&&laneValue(b,lane,rows,active)>laneValue(b,b.lane,rows,active)-35){b.maneuver='draft';return lane}
 }
 // A nearby rival in the adjacent lane is a chance to lean on them. Only
 // aggressive drivers choose the manoeuvre, and only if traffic leaves room.
 if(time>=b.pressureAt&&b.aggression>=.6){
  const rival=active.filter(o=>o.id!==b.id&&!o.out&&Math.abs(o.s-b.s)<4.0&&Math.abs(o.x-b.x)>1.5&&Math.abs(o.x-b.x)<4.5)
   .sort((a,c)=>Math.abs(a.s-b.s)-Math.abs(c.s-b.s))[0];
  if(rival){const lane=b.lane+Math.sign(rival.x-b.x),g=nearestInLane(b,lane,rows);
   if(canReachLane(b,lane,rows)&&g.gap<100){b.pressureAt=time+3.1+(1-b.aggression)*2;b.maneuver='pressure';return lane}}
 }
 return b.lane;
}
export function stepMotorwayBots(bots,player,seed,time,dt,{sample=sampleSharedTraffic,contacts=new Map(),onImpact=()=>{},distanceRace=false,targetDistance=Infinity}={}){
 const difficulty=clamp(time/180,0,1),active=[player,...bots].filter(r=>!r.out);
 const links=motorwayDraftLinks(active,true),passes=new Map(),moved=[];
 for(const b of bots){
  if(b.out)continue;
  const rows=sample(seed,time,b.s,95,225,true,true),oldS=b.s,link=links.find(l=>l.follower.id===b.id);
  const current=clamp(Math.round(b.x/LANE)+1,0,2),front=nearestInLane(b,b.lane,rows);
  b.decision-=dt;
  // Once a car chooses a gap, keep the intended lane through the manoeuvre
  // and a short settling period. A genuinely closing traffic hazard can still
  // override the commitment; a marginally better gap cannot cause ping-pong.
  const laneSettled=Math.abs(b.x-LANES[b.lane])<.32;
  const frontClosing=Math.max(0,b.speed-(front.front?.speed??b.speed));
  const urgent=front.gap<Math.max(15,frontClosing*frontClosing/34+9)||closingAhead(b.s,b.lane);
  if(b.decision<=0&&((laneSettled&&(time>=(b.laneHoldUntil||0)||urgent))||front.gap<12)){
   b.decision=b.reaction;b.maneuver='cruise';
   const initialLane=b.lane,closing=Math.max(0,b.speed-(front.front?.speed??b.speed));
   const emergency=front.gap<closing*closing/34+20||closingAhead(b.s,b.lane);
   const rivalAhead=active.some(o=>o.id!==b.id&&!o.out&&o.s>b.s&&o.s-b.s<31&&Math.abs(o.x-b.x)<1.5&&b.pace>o.speed+.7);
   // Prioritise an available race-rival pass, even on a busy road. Before,
   // ordinary traffic lookahead prevented this branch on most of the course.
   if(!emergency&&(rivalAhead||link&&b.draftStrength>.30)){
    b.lane=racerTactics(b,rows,active,link,time);
   }
   if(b.lane===initialLane&&(front.gap<b.look+Math.max(0,b.speed-45)*.65||closingAhead(b.s,b.lane))){
    const choices=[b.lane,...[0,1,2].filter(l=>l!==b.lane&&canReachLane(b,l,rows,active))].sort((a,c)=>laneValue(b,c,rows,active)-laneValue(b,a,rows,active));
    const chosen=choices[0];if(chosen!==undefined&&laneValue(b,chosen,rows,active)>laneValue(b,b.lane,rows,active)+(emergency?3:11)){b.lane=chosen;b.maneuver='traffic'}
   }else if(b.lane===initialLane&&!emergency)b.lane=racerTactics(b,rows,active,link,time);
   if(b.lane!==initialLane){b.laneHoldUntil=time+.55+.39*Math.abs(b.lane-initialLane)-.10*b.aggression;if(b.maneuver==='pass'||b.maneuver==='traffic')b.attackUntil=time+2.6;}
  }
  const edgeRisk=(b.x>ROAD-b.width*.435-.50&&(b.bump||0)>0)||(b.x<-ROAD-roadExtra(b.s)+b.width*.435+.50&&(b.bump||0)<0);
 if(edgeRisk){const inward=b.x>0?Math.max(0,current-1):Math.min(2,current+1);if(canReachLane(b,inward,rows))b.lane=inward}
 b.stun=Math.max(0,(b.stun||0)-dt);const steering=clamp((LANES[b.lane]-b.x)*4.1,-1,1)*(b.stun>0?.52:1);
  b.steer=mix(b.steer,steering*(8.25+b.aggression*.95+difficulty*.45),1-Math.exp(-dt*15.5));
  // Full pedal on open road, with an extra short push during a committed
  // pass. Brakes override this only for actual predicted obstacles.
  const attacking=time<(b.attackUntil||0);
  const baseTarget=b.pace+10+difficulty*18+(attacking?6.0:3.5);let target=baseTarget;
  const predicted=sample(seed,time+.45,b.s,95,225,true,true),laneFront=throttleHazard(b,rows,predicted),changing=Math.abs(b.x-LANES[b.lane])>.30;
  if(laneFront.front){
   const closing=Math.max(0,b.speed-laneFront.front.speed),brakingDistance=closing*closing/34+7;
   const escaping=changing&&current!==b.lane&&canReachLane(b,b.lane,rows)&&laneFront.gap>closing*.46+9;
   if(!escaping&&laneFront.gap<brakingDistance+(changing?12:8))target=Math.min(target,Math.max(15,laneFront.front.speed+(laneFront.gap-8)*.21));
  }
  if(closingAhead(b.s,current)&&b.lane===current)target=Math.min(target,24);
  const racerAhead=active.filter(o=>o.id!==b.id&&!o.out&&o.s>b.s&&o.s-b.s<10&&Math.abs(o.x-b.x)<1.25).sort((a,c)=>a.s-c.s)[0];
  if(racerAhead&&!changing&&b.maneuver!=='pass')target=Math.min(target,Math.max(20,racerAhead.speed+(racerAhead.s-b.s-6)*.48));
  const braking=target<baseTarget-.1&&target<b.speed-.5,draft=motorwayDraftStep(b.draftStrength,b.draftHold,link?.strength??0,dt,braking,true);
  b.draftStrength=draft.strength;b.draftHold=draft.hold;target=capMotorwaySpeed(target+motorwayDraftSpeed(b.draftStrength,braking,true));if(!braking)target-=laneTargetScrub(b.steer);
  const acceleration=braking?10:15.8+b.aggression*3.3+(attacking?2.2:0)+Math.max(0,b.draftStrength)*3.6;
  b.targetSpeed=target;b.pedal=braking?'brake':target>b.speed+.2?'gas':'hold';
  b.speed+=clamp(target-b.speed,-17*dt,acceleration*dt*(b.stun>0?(distanceRace?.80:.55):1));
  b.speed=capMotorwaySpeed(laneSpeedScrub(b.speed,b.steer,dt));b.bump=decayMotorwayBump(b.bump||0,dt);b.x+=(b.steer+b.bump)*dt;b.s+=b.speed*dt;
  moved.push({b,oldS});
 }
 // The player and bots have all advanced to the same simulation timestamp.
 // Separate and impart bumps first; traffic/edge checks then determine outs.
 for(const impact of resolveMotorwayContacts([player,...bots],time,contacts))onImpact(impact);
 for(const {b,oldS} of moved){
  const after=sample(seed,time,b.s,95,225,true,true);
  if(crashed(b,after)){
   if(!distanceRace){b.out=true;b.finish=time;continue}
   if(time>=(b.impactUntil||0)){b.speed=trafficImpactSpeed(b.speed);b.impactUntil=time+MOTORWAY_IMPACT_COOLDOWN;b.stun=MOTORWAY_IMPACT_STUN;b.draftHold=0;b.draftStrength=0}
   b.x=clamp(b.x,-ROAD-roadExtra(b.s)+b.width*.45,ROAD-b.width*.45);
   if(closes(b.s)&&b.x<-LANE/2)b.x=-LANE/2+b.width*.18;
  }
  if(distanceRace&&b.s>=targetDistance){b.finish=time-dt*(b.s-targetDistance)/Math.max(.001,b.s-oldS);b.s=targetDistance;b.out=true;continue}
  let passed=0;
  for(const r of after){
   const [,len]=dimensions(r);
   if(b.seen.has(r.id)||r.s+len*.5>=b.s-b.length*.5)continue;
   b.seen.add(r.id);
   if(onPavedRoad(r)&&r.s+len*.5-r.speed*dt>=oldS-b.length*.5-.02)passed++;
  }
  b.passed+=passed;if(passed>0)b.attackUntil=Math.max(b.attackUntil||0,time+1.6);passes.set(b.id,passed);
 }
 const leader=motorwayOfflineLeader([player,...bots]);
 for(const b of bots)b.points+=motorwayOfflinePassPoints(passes.get(b.id)||0,b.id,leader);
 return leader;
}
