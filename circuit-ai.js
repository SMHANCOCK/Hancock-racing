// Competitive single-player drivers. The planner never teleports or applies
// collision impulses: caller integrates these outputs, then resolves contacts.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=t=>((t%1)+1)%1;
const gapT=(a,b)=>wrap(b-a+.5)-.5;
const sign=x=>x<0?-1:1;
const finite=(v,f)=>Number.isFinite(v)?v:f;

// Geometry: length(t) = local world distance per unit normalized t;
// bend(t) = signed tangent turn in radians over t±.004 (positive is
// toward positive lateral offset); width = full driveable road width.
// State in aiState is per vehicle and reset at start of every race.
export function planCircuitBot(bot,rivals,geometry,dt,time,assistance=null){
 const step=clamp(finite(dt,0),0,.1),now=finite(time,0);
 const skill=clamp(finite(bot.skill,1),.86,1.12);
 const t=wrap(finite(bot.t,0)),offset=finite(bot.offset,0),speed=clamp(finite(bot.speed,0),0,assistance?73:70);
 const len=Math.max(30,finite(geometry.length(t),1000)),dynamic=typeof geometry.width==='function',halfAt=q=>dynamic?Math.max(.25,Math.min(geometry.centerLimit?.(q)??30,finite(geometry.width(q),28)*.5-1.25)):clamp(finite(geometry.width,28)*.5-2.2,2,30),half=halfAt(t);
 const single=geometry.singleFile?.(t)||geometry.singleFile?.(wrap(t+27/len));
 const two=geometry.twoLane?.(t)||geometry.twoLane?.(wrap(t+21/len));
 const state=bot.aiState&&now>=bot.aiState.lastTime?{...bot.aiState}:{
  nextPlan:0,targetLane:offset,targetSpeed:58,lateral:0,commitUntil:0,defendUntil:0,defendCooldown:0,defendUsed:false,passSide:sign(offset||1),lastTime:now
 };
 const cap=clamp(58+(skill-1)*19,55.5,60.2);
 const obstacles=(rivals||[]).filter(r=>r&&r!==bot&&!r.cliffFalling)
 .map(r=>({gap:gapT(t,finite(r.t,t))*len,offset:finite(r.offset,0),speed:finite(r.speed,0)}))
 .filter(r=>Math.abs(r.gap)<65);
 if(now>=state.nextPlan){
  // Braking horizon follows true world distance rather than normalized spline
  // progress. The driver's speed is not rubber-banded to player rank.
  let curveCap=cap,inside=0,weight=0;
  for(const d of [3,12,23,37,53]){
   const q=wrap(t+d/len),b=finite(geometry.bend(q),0),l=Math.max(45,finite(geometry.length(q),len));
   const curvature=Math.abs(b)/(l*.008);
   // Reserve grip on sharper bends; no impossible apex speed.
   const apex=clamp(Math.sqrt(84/Math.max(.018,curvature)),34,cap);
   curveCap=Math.min(curveCap,Math.sqrt(apex*apex+2*32*Math.max(0,d-9)));
   const w=(1-d/65)*Math.min(1,Math.abs(b)*3);
   inside+=sign(b)*w;weight+=w;
  }
  const turn=weight>0?inside/Math.max(weight,.6):0;
  const preferred=clamp(turn*2.5,-half,half);
  const lead=obstacles.filter(r=>r.gap>3&&r.gap<Math.max(26,Math.min(48,speed*.88))&&Math.abs(r.offset-offset)<3.5&&r.speed<speed+4).sort((a,b)=>a.gap-b.gap)[0];
  const pursuer=obstacles.filter(r=>r.gap < -8&&r.gap > -27&&r.speed>speed+2).sort((a,b)=>b.gap-a.gap)[0];
  let desired=preferred;
  // Score a handful of reachable lines. Near/alongside cars carry high
  // penalties; clear road and an inside apex are preferred. Never dart
  // across a rival who already has overlap.
  const candidates=[offset,state.targetLane,preferred,preferred-3.6,preferred+3.6,-5.2,5.2,-8,8];
  if(lead)candidates.push(lead.offset-3.8,lead.offset+3.8);
  function occupancy(lane){
   let cost=0;
   for(const r of obstacles){
    const future=r.gap+(r.speed-speed)*.80;
    const near=Math.min(Math.abs(r.gap),Math.abs(future));
    const clearance=Math.abs(r.offset-lane);
    if(clearance<3.05){
     const ahead=r.gap>0&&r.gap<40&&r.speed<cap;
     const alongside=near<7,closing=near<14;
     if(alongside)cost+=45*(1-clearance/3.25);
     else if(closing)cost+=13*(1-clearance/3.25);
     else if(ahead)cost+=(1-r.gap/42)*12*(1-clearance/3.25);
    }
    // A diagonal lane change must not sweep through an overlapping car.
    if(near<7&&r.offset>Math.min(offset,lane)-1.65&&r.offset<Math.max(offset,lane)+1.65)cost+=25;
   }
   return cost;
  }
  if(lead){
   // Keep the selected passing side for a short commitment period rather
   // than flip-flop while approaching a slower car.
   let best=Infinity;
   for(const raw of candidates){
    const lane=clamp(raw,-half,half);
    const side=sign(lane-lead.offset);
    const penalty=state.commitUntil>now&&side!==state.passSide?7:0;
    const score=Math.abs(lane-preferred)*.21+Math.abs(lane-offset)*.26+occupancy(lane)+penalty+
     Math.max(0,3.4-Math.abs(lane-lead.offset))*5;
    if(score<best){desired=lane;best=score;}
   }
   if(Math.abs(desired-lead.offset)>2.9&&now>=state.commitUntil){
    state.passSide=sign(desired-lead.offset);state.commitUntil=now+1.35;
   }
  }else if(state.commitUntil>now){
   desired=state.targetLane;
  }else if(pursuer&&now>=state.defendCooldown&&!state.defendUsed&&Math.abs(turn)<.7){
   const defend=clamp(pursuer.offset,-half,half);
   if(Math.abs(defend-offset)<4.1&&occupancy(defend)<3){
    desired=defend;state.defendUntil=now+.95;state.defendCooldown=now+6;state.defendUsed=true;
   }
  }else if(state.defendUntil>now)desired=state.targetLane;
  else{
   if(!pursuer||Math.abs(pursuer.gap)>24)state.defendUsed=false;
   let best=Infinity;
   for(const raw of candidates){
    const lane=clamp(raw,-half,half);
    const score=Math.abs(lane-preferred)*.55+Math.abs(lane-offset)*.32+occupancy(lane);
    if(score<best){desired=lane;best=score;}
   }
  }
  // Cars exchange room in corners, braking if the chosen path is blocked.
  let desiredSpeed=curveCap;
  for(const r of obstacles){
   if(r.gap<=0||r.gap>40)continue;
   const laneReach=offset+clamp(desired-offset,-4,4);
   const sameNow=Math.abs(r.offset-offset)<2.75,sameFuture=Math.abs(r.offset-laneReach)<2.75;
   if(!sameFuture&&(!sameNow||r.gap>10))continue;
   const safeGap=4.8+Math.max(0,speed-r.speed)*.40;
   if(r.gap<safeGap+10){
    desiredSpeed=Math.min(desiredSpeed,Math.max(5,r.speed+clamp((r.gap-safeGap)*2.8,-18,16)));
   }
  }
  if(two&&!single){
   // Reserve one of two reachable lateral lines before the wooded pinch.
   // The old single-file centring made overtakes impossible even when the
   // road was wider. Retain a conservative speed cap; brake for a leader
   // only if they are on the selected passing line.
   const narrowHalf=Math.min(half,halfAt(wrap(t+21/len)),1.52);
   const lanes=[-narrowHalf,narrowHalf];
   let best=Infinity,chosen=clamp(offset,-narrowHalf,narrowHalf);
   for(const lane of lanes){
    let cost=Math.abs(lane-offset)*1.15+Math.abs(lane-state.targetLane)*.40;
    for(const r of obstacles){
     if(r.gap< -8||r.gap>35)continue;
     const separation=Math.abs(r.offset-lane);
     if(separation<2.45){
      const proximity=Math.min(Math.abs(r.gap),Math.abs(r.gap+(r.speed-speed)*.75));
      if(proximity<7)cost+=55*(1-separation/2.5);
      else if(r.gap>0&&r.speed<29)cost+=16*(1-r.gap/39)*(1-separation/2.5);
     }
     // Don't sweep into an already overlapping rival while switching sides.
     if(Math.abs(r.gap)<5.5&&Math.abs(r.offset-offset)>1.15&&r.offset>Math.min(lane,offset)-1.0&&r.offset<Math.max(lane,offset)+1.0)cost+=35;
    }
    if(cost<best){best=cost;chosen=lane;}
   }
   desired=chosen;
   desiredSpeed=Math.min(curveCap,28+(skill-1)*4);
   for(const r of obstacles){
    if(r.gap<=0||r.gap>35)continue;
    const sameFuture=Math.abs(r.offset-desired)<2.45,sameNow=Math.abs(r.offset-offset)<2.2;
    if(!sameFuture&&(!sameNow||r.gap>10))continue;
    const safe=5.5+Math.max(0,speed-r.speed)*.38;
    if(r.gap<safe+10)desiredSpeed=Math.min(desiredSpeed,Math.max(0,r.speed+(r.gap-safe)*2.7));
   }
   state.commitUntil=0;state.defendUntil=0;
  }
  if(single){
   // Queue early rather than choosing an impossible passing line at the pinch.
   desired=0;desiredSpeed=Math.min(desiredSpeed,28);
   for(const r of obstacles)if(r.gap>0&&r.gap<40){const safe=6.2+Math.max(0,speed-r.speed)*.48;desiredSpeed=Math.min(desiredSpeed,Math.max(0,r.speed+(r.gap-safe)*2.5));}
   state.commitUntil=0;state.defendUntil=0;
  }
  state.targetLane=clamp(desired,-half,half);
  state.targetSpeed=clamp(desiredSpeed,0,cap);
  state.nextPlan=now+.20+(1.08-skill)*.10;
 }
 // Smooth, speed-limited steering and acceleration with no positional snap.
 // A real player still accelerates harder (36) and can boost to 69.
 const lateralTarget=clamp((state.targetLane-offset)*1.40,-5.8,5.8)*clamp(speed/14,0,1);
 state.lateral=clamp(state.lateral+clamp(lateralTarget-state.lateral,-13*step,13*step),-5.8,5.8);
 let nextOffset=clamp(offset+state.lateral*step,-half,half);
 if(nextOffset!==offset+state.lateral*step)state.lateral=0;
 const acceleration=32+(skill-1)*18,braking=47;
 const assist=assistance?.(bot,state.targetSpeed,cap,{two,single,step})||null;
 const nextSpeed=speed+clamp(state.targetSpeed+(assist?.boost||0)-speed,-braking*step,(acceleration+(assist?.acceleration||0))*step);
 // At the edge of bends, use actual traveled path so cutting an inside
 // corner is an earned advantage but doesn't generate artificial speed.
 const curvature=finite(geometry.bend(t),0)/(len*.008);
 const pathScale=clamp(1-curvature*nextOffset,.84,1.16);
 const nextT=wrap(t+nextSpeed*step/(len*pathScale));
 if(dynamic)nextOffset=clamp(nextOffset,-halfAt(nextT),halfAt(nextT));
 const lap=finite(bot.lap,1)+(nextT<t&&nextSpeed>0&&step>0?1:0);
 const targetAngle=-Math.atan2(state.lateral,Math.max(8,nextSpeed));
 const angle=finite(bot.angle,0)+(targetAngle-finite(bot.angle,0))*(1-Math.exp(-step*7));
 state.lastTime=now;
 return {t:nextT,offset:nextOffset,speed:nextSpeed,lap,angle,aiState:state,...(assistance?{circuitAssist:assist}:{})};
}
