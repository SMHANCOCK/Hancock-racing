// Local opponents for Motorway Mayhem. The same deterministic traffic,
// drafting and leader bonus rules are used as the online race.
import {sampleSharedTraffic,sharedRampCenter,motorwayDraftLinks,motorwayDraftStep,motorwayDraftSpeed,motorwayDraftAcceleration} from './motorway-shared.js?v=8';
const LANE=3.55, LANES=[-LANE,0,LANE], ROAD=LANE*1.5;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const part=s=>((s%1600)+1600)%1600;
const closes=s=>s>1600&&part(s)>=1090&&part(s)<=1210;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
function onPavedRoad(r){const t=part(r.s),shoulder=2.85*Math.min(smooth((t-180)/85),smooth((940-t)/75)),edge=-ROAD-shoulder,center=sharedRampCenter(r.s),connected=((t>=40&&t<465)||(t>=625&&t<1470))&&center+LANE*.5>=edge-.12,extra=connected?Math.max(0,edge-(center-LANE*.5)):0;return !r.stationary&&Math.abs(r.x)<=ROAD+shoulder+extra}
const closingAhead=(s,l)=>l===0&&[0,28,55,90].some(d=>closes(s+d));
const lengthByModel={mini:3.05,fiesta:3.95,focus:4.35,estate:4.8,sport:4.55,zx:4.07,clio:3.75,synergy:4.45,galaxy:4.65,p406:4.6,mx5:3.95,mr2:4.17,tiguan:4.5,midget:3.5};
export const MOTORWAY_BOT_PROFILES=Object.freeze([
 {id:'ai-riley',name:'RILEY · AI',car:'clio',color:'#457dcb',lane:1,s:18,pace:47.5,reaction:.20,look:58},
 {id:'ai-morgan',name:'MORGAN · AI',car:'p406',color:'#a82939',lane:2,s:8,pace:51.8,reaction:.29,look:49},
 {id:'ai-casey',name:'CASEY · AI',car:'mx5',color:'#21845e',lane:0,s:12,pace:45.8,reaction:.17,look:64}
]);
export function createMotorwayBots(){
 return MOTORWAY_BOT_PROFILES.map(p=>({...p,x:LANES[p.lane],speed:45.6,steer:0,width:1.88,length:lengthByModel[p.car]||4.3,points:0,passed:0,seen:new Set(),out:false,finish:null,draftStrength:0,draftHold:0,decision:0}));
}
function dimensions(v){return [v.type==='lorry'?2.45:v.type==='van'?2.06:1.88,v.type==='lorry'?10.8:v.type==='van'?5.1:lengthByModel[v.modelId]||4.3]}
export function motorwayOfflineLeader(racers){
 const active=racers.filter(r=>!r.out&&Number.isFinite(r.s)).sort((a,b)=>b.s-a.s);
 return active.length>=2&&active[0].s-active[1].s>.5?active[0].id:null;
}
export function motorwayOfflinePassPoints(passes,id,leader){return passes*(id===leader?1.5:1)}
export function rankMotorwayOffline(racers,elapsed){
 return racers.map(r=>({...r,elapsed:r.finish??elapsed})).sort((a,b)=>b.points-a.points||b.elapsed-a.elapsed||b.s-a.s||a.id.localeCompare(b.id));
}
function nearestInLane(bot,lane,rows){
 let front=null,gap=Infinity,rear=Infinity;
 for(const r of rows){
  const [w,len]=dimensions(r),target=r.x+(r.indicator||0)*LANE*.42;
  if(Math.min(Math.abs(r.x-LANES[lane]),Math.abs(target-LANES[lane]))>(w+bot.width)*.56)continue;
  const d=r.s-bot.s-(len+bot.length)*.5;
  if(r.s>=bot.s&&d<gap){gap=d;front=r}
  if(r.s<bot.s)rear=Math.min(rear,bot.s-r.s-(len+bot.length)*.5);
 }
 return {front,gap,rear};
}
function laneValue(bot,lane,rows,others){
 if(closingAhead(bot.s,lane))return -1000;
 const g=nearestInLane(bot,lane,rows);
 // A car alongside blocks lane changes even if it is moving more slowly.
 if(g.rear<5||g.gap<8)return -800;
 let value=Math.min(g.gap,120)-(lane===bot.lane?0:9);
 if(g.front)value-=Math.max(0,bot.speed-g.front.speed)*1.25;
 for(const o of others)if(o.id!==bot.id&&!o.out&&Math.abs(o.x-LANES[lane])<1.2&&Math.abs(o.s-bot.s)<8)value-=24;
 return value;
}
function crashed(bot,rows){
 if(closes(bot.s)&&bot.x<-LANE/2-bot.width*.10)return true;
 if(Math.abs(bot.x)+bot.width*.435>ROAD)return true;
 return rows.some(r=>{let [w,len]=dimensions(r);return Math.abs(r.s-bot.s)<(len+bot.length)*.445&&Math.abs(r.x-bot.x)<(w+bot.width)*.455});
}
export function stepMotorwayBots(bots,player,seed,time,dt,{sample=sampleSharedTraffic}={}){
 const difficulty=clamp(time/180,0,1),active=[player,...bots].filter(r=>!r.out);
 const links=motorwayDraftLinks(active,true),passes=new Map();
 for(const b of bots){
  if(b.out)continue;
  const rows=sample(seed,time,b.s,95,185,true,true),oldS=b.s;
  const current=clamp(Math.round(b.x/LANE)+1,0,2),front=nearestInLane(b,b.lane,rows);
  b.decision-=dt;
  if(b.decision<=0&&Math.abs(b.x-LANES[b.lane])<.28){
   b.decision=b.reaction;
   if(front.gap<b.look+Math.max(0,b.speed-45)*.6||closingAhead(b.s,b.lane)){
    const choices=[b.lane,b.lane-1,b.lane+1].filter(l=>l>=0&&l<3).sort((a,c)=>laneValue(b,c,rows,active)-laneValue(b,a,rows,active));
    const chosen=choices[0];if(chosen!==undefined&&laneValue(b,chosen,rows,active)>laneValue(b,b.lane,rows,active)+5)b.lane=chosen;
   }
  }
  const steering=clamp((LANES[b.lane]-b.x)*2.5,-1,1);
  b.steer=mix(b.steer,steering*(5.7+difficulty*.45),1-Math.exp(-dt*12));
  let target=b.pace+difficulty*11;
  const laneFront=nearestInLane(b,current,rows);
  // Braking distance plus a buffer lets the AI choose a safe gap rather than
  // jumping sideways or driving through a traffic car.
  const changing=Math.abs(b.x-LANES[b.lane])>.30;
  if(laneFront.front){
   const closing=Math.max(0,b.speed-laneFront.front.speed),brakingDistance=closing*closing/24+8;
   if(laneFront.gap<brakingDistance+(changing?8:4))target=Math.min(target,Math.max(15,laneFront.front.speed+(laneFront.gap-10)*.18));
  }
  if(closingAhead(b.s,current)&&b.lane===current)target=Math.min(target,24);
  const link=links.find(l=>l.follower.id===b.id),braking=target<b.speed-1;
  const draft=motorwayDraftStep(b.draftStrength,b.draftHold,link?.strength??0,dt,braking,true);
  b.draftStrength=draft.strength;b.draftHold=draft.hold;
  target+=motorwayDraftSpeed(b.draftStrength,braking,true);
  b.speed+=clamp(target-b.speed,-12*dt,motorwayDraftAcceleration(b.draftStrength,true)*dt);
  b.x+=b.steer*dt;b.s+=b.speed*dt;
  const after=sample(seed,time,b.s,95,185,true,true);
  if(crashed(b,after)){b.out=true;b.finish=time;continue}
  let passed=0;
  for(const r of after){
   const [,len]=dimensions(r);
   if(b.seen.has(r.id)||r.s+len*.5>=b.s-b.length*.5)continue;
   b.seen.add(r.id);
   // Ignore traffic already behind the starting grid or entering the sample
   // window behind the bot. Award each genuine crossing only once.
   if(onPavedRoad(r)&&r.s+len*.5-r.speed*dt>=oldS-b.length*.5-.02)passed++;
  }
  b.passed+=passed;passes.set(b.id,passed);
 }
 const leader=motorwayOfflineLeader([player,...bots]);
 for(const b of bots)b.points+=motorwayOfflinePassPoints(passes.get(b.id)||0,b.id,leader);
 return leader;
}
