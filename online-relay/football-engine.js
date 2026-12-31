import {wirePose} from './wire-pose.js';
import {WORLD_CUP_COLOURS} from './world-cup.js';
// Car Football: shared fixed-step match logic. Browser solo and relay use
// this exact simulation; renderers are read-only. Units: metres/seconds.
export const FIELD=Object.freeze({halfWidth:27,halfLength:41,goalHalf:9,goalDepth:5,ballRadius:1.65});
export const FOOTBALL_TEAM_PALETTE=Object.freeze({red:'#e82032',blue:'#196de3',yellow:'#f1c42b',...WORLD_CUP_COLOURS});
// Compatibility for existing clients; internal side IDs are always red/blue.
export const TEAM_COLOURS=Object.freeze({red:FOOTBALL_TEAM_PALETTE.red,blue:FOOTBALL_TEAM_PALETTE.blue});
const validColour=c=>typeof c==='string'&&Object.hasOwn(FOOTBALL_TEAM_PALETTE,c);
export function normaliseTeamColours(choices={}){
 const red=validColour(choices?.red)?choices.red:'red';
 const blue=validColour(choices?.blue)&&choices.blue!==red?choices.blue:['blue','red','yellow'].find(c=>c!==red);
 return {red,blue};
}
export function teamColour(team,choices){return FOOTBALL_TEAM_PALETTE[normaliseTeamColours(choices)[team==='blue'?'blue':'red']]}
export function numberTeam(members){
 const captain=members.find(p=>p.captain)||members[0];
 return new Map([captain,...members.filter(p=>p!==captain)].filter(Boolean).map((p,i)=>[p.id,i<2?i+1:null]));
}
export const STEP=1/60;
// Circuit v19.061 drift values, scaled to the compact football pitch.
const CIRCUIT_SPEED=59,FOOTBALL_SPEED=27,DRIVE_SCALE=FOOTBALL_SPEED/CIRCUIT_SPEED;
// Bots deliberately reverse more cautiously in tight ball-planning manoeuvres.
const AI_REVERSE_SPEED=15*DRIVE_SCALE;
// Small human-control refinement: launch a little more eagerly, but blend
// completely back to the established acceleration before cruising speed.
const PLAYER_LAUNCH_BONUS=.09,PLAYER_LAUNCH_TAPER=12,PLAYER_TURN_RESPONSE=1.04,PLAYER_FLICK_BONUS=.12;
export const FOOTBALL_DRIVE=Object.freeze({speed:FOOTBALL_SPEED,boostSpeed:69*DRIVE_SCALE,acceleration:36*DRIVE_SCALE,boostAcceleration:65*DRIVE_SCALE,boostSeconds:.68,blueMin:68,blueMax:84,chargeRate:158,steerCharge:33,liftWindow:.65,minDriftSpeed:15*DRIVE_SCALE,exitDriftSpeed:12*DRIVE_SCALE,driftSpeed:36*DRIVE_SCALE,overheatSpeed:23*DRIVE_SCALE,reverseSpeed:13.5,brakeAcceleration:78*DRIVE_SCALE,coastAcceleration:25*DRIVE_SCALE,coastDrop:16*DRIVE_SCALE,driftAcceleration:48*DRIVE_SCALE});
export const NET_FLIGHT_SECONDS=1.1;
const NET_STEPS=Math.round(NET_FLIGHT_SECONDS/STEP);
export const FOOTBALL_PROTOCOL=1;
// Record 4 seconds of authoritative positions at 15 Hz. The score stays
// frozen for a brief celebration and a slightly slowed cinematic replay.
export const GOAL_ANNOUNCE_SECONDS=1.4;
export const GOAL_REPLAY_SECONDS=4.7;
export const REPLAY_LOOKBACK_SECONDS=4;
const BALL_HIT_COOLDOWN=12,BALL_HIT_LIVE_TICKS=42,BALL_HIT_HISTORY_MAX=96;
const REPLAY_STRIDE=4, REPLAY_MAX_FRAMES=Math.ceil(REPLAY_LOOKBACK_SECONDS/STEP/REPLAY_STRIDE)+1;
export const DURATIONS=[60,120,180,300];
const TAU=2*Math.PI,clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n)),hyp=Math.hypot;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const norm=(x,z)=>{const l=hyp(x,z);return l>1e-8?[x/l,z/l]:[0,1]};
const opposite=t=>t==='red'?'blue':'red',direction=t=>t==='red'?1:-1;
export const neutral=()=>({steer:0,throttle:0,brake:false});
export function sanitiseInput(o={}){
 if(!o||typeof o!=='object')o={};
 return {steer:Number.isFinite(o.steer)?clamp(o.steer,-1,1):0,throttle:Number.isFinite(o.throttle)?clamp(o.throttle,-1,1):0,brake:o.brake===true};
}
const forward=c=>[Math.sin(c.yaw),Math.cos(c.yaw)],side=c=>[Math.cos(c.yaw),-Math.sin(c.yaw)];
const dot=(a,b,x,z)=>a*x+b*z;
const limit=(a,max)=>{const l=hyp(a.vx,a.vz);if(l>max){a.vx*=max/l;a.vz*=max/l}};
const goalSign=t=>direction(t);
const freshDrift=()=>({drifting:false,driftDirection:0,driftHold:0,driftTwist:0,charge:0,boost:0,overheat:0,liftWindow:0,wasGas:false,skid:0});
const freshBall=()=>({x:0,z:0,vx:0,vz:0,rollX:0,rollZ:0,netBack:0,netSide:0,netX:0,netZ:0});
const dimensions={gt40:[1.9014,0.8215],shelbygt500:[2.1422,0.8093],enzo:[2.1382,0.9051],chiron:[2.0689,0.9897],mclarenf1:[1.9489,0.8615],veyron:[2.0327,0.9060],porsche911:[1.8717,0.7663],countach:[1.8605,0.9051],etype:[2.0236,0.7369],db9:[2.1174,0.9122],modely:[2.1725,.9365],skyline:[2.104,.865],f40:[1.974,.909],a1:[1.82,.856],impreza:[2.02,.88],aygo:[1.70,.77],fiesta:[1.85,.80],focus:[1.98,.88],sport:[2.12,.9],estate:[2.13,.9],mini:[1.70,.78],clio:[1.82,.84],mg:[1.63,.74],midget:[1.63,.74],mx5:[1.87,.82],mr2:[1.90,.82],zx:[1.84,.82],p406:[2.07,.85],synergy:[2.02,.90],galaxy:[2.11,.91],tiguan:[1.96,.87]};
export const FOOTBALL_CARS=Object.freeze(Object.keys(dimensions).filter(x=>x!=='mg'));
function player(p,choices,number){
 const car=FOOTBALL_CARS.includes(p.car)?p.car:'fiesta',team=p.team==='blue'?'blue':'red',dim=dimensions[car];
 return {id:String(p.id),name:String(p.name||'Racer').slice(0,24),car,team,color:teamColour(team,choices),number,skin:'',bot:!!p.bot,captain:number===1,
  x:0,z:0,yaw:0,vx:0,vz:0,hl:dim[0],hw:dim[1],input:neutral(),goals:0,touches:0,...freshDrift()};
}
export function makeTeams(humans,teamSize=2,choices={}){
 const colours=normaliseTeamColours(choices);
 const result=humans.map(p=>({...p,bot:false}));
 for(const team of ['red','blue']){
  const n=result.filter(p=>p.team===team).length;
  for(let i=n;i<teamSize;i++)result.push({id:'bot-'+team+'-'+i,name:colours[team][0].toUpperCase()+colours[team].slice(1)+' Bot '+(i+1),car:i%2?'clio':'fiesta',team,bot:true,captain:n===0&&i===0});
 }
 for(const team of ['red','blue']){
  const numbers=numberTeam(result.filter(p=>p.team===team));
  for(const p of result.filter(p=>p.team===team)){p.number=numbers.get(p.id);p.captain=p.number===1;p.color=teamColour(team,colours);p.skin=''}
 }
 return result;
}
// Kickoff slots are measured from midfield in one team's attacking
// direction. Every alternate kickoff rotates the lead/defensive assignment;
// the opponent gets the exact same layout rotated 180 degrees. Keep the
// solo racer and both defenders near the direct ball-to-own-goal corridor.
const SOLO_RESTARTS=[[-2.4,15],[2.4,15],[0,16.5],[-1.6,14.5],[1.6,14.5]];
const TEAM_RESTARTS=[
 [[-4,14.5],[0,23]],
 [[4,14.5],[0,23]],
 [[-2.5,15.5],[1,22]],
 [[2.5,15.5],[-1,22]]
];
function resetPositions(s,nextKickoff=false){
 if(nextKickoff)s.kickoffIndex++;
 Object.assign(s.ball,freshBall());s.lastTouch=null;s.ballHits=[];s.ballHitTicks=new Map();if(s.cupEscapes)s.cupEscapes.clear();s.history=[];s.ballPath=[];s.replay=null;s.goalFlight=null;
 for(const team of ['red','blue']){
  const members=s.cars.filter(c=>c.team===team).sort((a,b)=>a.number-b.number),d=direction(team);
  members.forEach((c,i)=>{
   if(s.kickoffIndex===0){
    // Preserve the familiar opening kickoff positions and facing.
    c.x=members.length===1?0:(i===0?-6:6)*d;
    c.z=-(i===0?13:22)*d;c.yaw=d===1?0:Math.PI;
   }else{
    const n=s.kickoffIndex-1;
    const slot=members.length===1?SOLO_RESTARTS[n%SOLO_RESTARTS.length]:TEAM_RESTARTS[n%TEAM_RESTARTS.length][(i+s.kickoffIndex)%2];
    c.x=slot[0]*d;c.z=-slot[1]*d;
    // Facing midfield gives both sides equal turn-in and approach to the ball.
    c.yaw=Math.atan2(-c.x,-c.z);
   }
   c.vx=c.vz=0;Object.assign(c,freshDrift());c.input=neutral();
  });
 }
}
export function createMatch(players,{duration=180,teamSize=2,teamColours={},difficulty='standard'}={}){
 if(!DURATIONS.includes(duration))duration=180;
 teamSize=teamSize===1?1:2;
 if(!Array.isArray(players)||players.length<2||players.length>4||new Set(players.map(p=>p.id)).size!==players.length||['red','blue'].some(t=>players.filter(p=>p.team===t).length!==teamSize))throw Error('Both teams must have equal numbers of cars.');
 teamColours=normaliseTeamColours(teamColours);
 const numbers=new Map(['red','blue'].flatMap(team=>[...numberTeam(players.filter(p=>p.team===team))]));
 const s={teamColours,difficulty:difficulty==='world-cup'?'world-cup':'standard',phase:'countdown',phaseTime:3,remaining:duration,duration,teamSize,overtime:false,score:{red:0,blue:0},winner:null,tick:0,kickoffIndex:0,
  goal:null,lastTouch:null,history:[],replay:null,goalFlight:null,ball:freshBall(),cars:players.map(p=>player(p,teamColours,numbers.get(p.id)))};
 resetPositions(s);return s;
}
export function setInput(s,id,input){const c=s.cars.find(c=>c.id===id&&!c.bot);if(c)c.input=sanitiseInput(input)}
// AI moves to a point behind the ball to aim into the opponent goal.
// A second bot covers a central defensive lane instead of chasing blindly.
export function botInput(s,c){
 if(s.difficulty==='world-cup')return worldCupBotInput(s,c);
 const b=s.ball,d=direction(c.team),mates=s.cars.filter(p=>p.id!==c.id&&p.team===c.team);
 const dist=hyp(c.x-b.x,c.z-b.z);
 const teammateCloser=mates.some(p=>hyp(p.x-b.x,p.z-b.z)<dist-2);
 let tx,tz,desiredSpeed;
 if(teammateCloser&&b.z*d> -FIELD.halfLength*.35){
  tx=clamp(b.x*.34,-12,12);tz=clamp(b.z-13*d,-32,32);desiredSpeed=12;
 }else{
  const [ax,az]=norm(-b.x,goalSign(c.team)*(FIELD.halfLength+5)-b.z);
  const behind=4.4, bx=b.x-ax*behind,bz=b.z-az*behind;
  const along=dot(ax,az,c.x-b.x,c.z-b.z);
  const cross=Math.abs((c.x-b.x)*az-(c.z-b.z)*ax);
  if(along>-1.2&&dist<12){
   // Circle outside the ball rather than pushing it towards our own net.
   const sign=(c.x-b.x)*az-(c.z-b.z)*ax>=0?1:-1;
   tx=bx+az*sign*5.7;tz=bz-ax*sign*5.7;desiredSpeed=11;
  }else if(along<-.4&&(cross<2.8||dist<4.5)){
   tx=b.x+ax*2.4+b.vx*.15;tz=b.z+az*2.4+b.vz*.15;desiredSpeed=FOOTBALL_DRIVE.speed;
  }else{
   tx=bx+b.vx*.12;tz=bz+b.vz*.12;desiredSpeed=dist>12?24:12;
  }
 }
 tx=clamp(tx,-FIELD.halfWidth+2,FIELD.halfWidth-2);tz=clamp(tz,-FIELD.halfLength+2,FIELD.halfLength-2);
 const err=wrap(Math.atan2(tx-c.x,tz-c.z)-c.yaw),v=dot(...forward(c),c.vx,c.vz);
 const reverse=Math.abs(err)>2.42&&hyp(tx-c.x,tz-c.z)<9;
 const angle=reverse?wrap(err+Math.PI):err;
 const throttle=reverse?(v> -AI_REVERSE_SPEED+.2?-1:0):(Math.abs(angle)>1.05?(v>7?0:.5):(v<desiredSpeed?1:0));
 return {steer:clamp(-angle*1.65,-1,1),throttle,brake:!reverse&&(Math.abs(angle)>1.18&&v>10||hyp(tx-c.x,tz-c.z)<1.4&&Math.abs(v)>5)};
}
// Fictional national football tactics, confined to World Cup bots. Each
// style has tradeoffs, not a hidden handicap or different collision rules.
export const WORLD_CUP_TRAITS=Object.freeze({
 england:Object.freeze({label:'Strong & consistent',description:'Balanced cover, decisive challenges and reliable finishing.'}),
 argentina:Object.freeze({label:'Aggressive & skilful',description:'Early pressure, sharp attacks and ambitious challenges.'}),
 spain:Object.freeze({label:'Skilful & delicate',description:'Patient build-up, precise angles and careful shot selection.'}),
 brazil:Object.freeze({label:'Skill & flair',description:'Creative angles, agile drifts and adventurous attacks.'}),
 italy:Object.freeze({label:'Defensive',description:'Deep cover, disciplined positioning and timely clearances.'}),
 france:Object.freeze({label:'Athletic & pacy',description:'Quick acceleration, long runs and rapid counterattacks.'}),
 japan:Object.freeze({label:'Fast & agile',description:'Quick turns, rapid movement and coordinated positioning.'}),
 germany:Object.freeze({label:'Organised press',description:'Compact support and coordinated pressure on the ball.'}),
 portugal:Object.freeze({label:'Attacking finishers',description:'Advanced support and precise shots towards open corners.'})
});
const CUP_BALANCED=Object.freeze({look:.64,cover:1,press:.18,wide:.48,shot:3.2,reach:5.2,behind:3.3,corner:4.5,aim:.12,turn:2,pace:1,approach:19,flair:0,launch:1,agility:1});
// Distinct but restrained tuning within the shared football speed cap.
const CUP_STYLES=Object.freeze({
 england:{cover:1.12,defensiveCoverOnly:true},
 argentina:{look:.68,cover:.90,press:.13,shot:3.5,reach:5.4,turn:2.08,approach:20,launch:1.025,agility:1.025},
 spain:{look:.69,cover:1.00,wide:.52,shot:2.95,reach:4.9,behind:3.45,corner:4.8,aim:.15,turn:1.98,approach:18.5,agility:1.025},
 brazil:{corner:5.0,flair:1,agility:1.035},
 italy:{cover:1.30,defensiveCoverOnly:true},
 france:{approach:20,launch:1.055},
 japan:{look:.67,launch:1.065,agility:1.075},
 germany:{look:.67,cover:.90,press:.22,wide:.43,shot:3.25,approach:19.5,turn:2.03,launch:1.015},
 portugal:{look:.65,cover:.87,wide:.52,shot:3,reach:5,corner:5.2,aim:.16,approach:19.5,turn:2.04,agility:1.015}
});
const CUP_PROFILES=Object.fromEntries(Object.entries(CUP_STYLES).map(([nation,style])=>[nation,Object.freeze({...CUP_BALANCED,...style})]));
const cupStyle=(s,c)=>CUP_PROFILES[s.teamColours?.[c.team]]||CUP_BALANCED;
// World Cup bots play the same physical game, but anticipate the ball's
// motion and split into a challenger and covering player by arrival time.
// No hidden ball forces, teleporting, speed cap changes, or auto-goals.
function cupPrediction(b,seconds){
 const drag=(1-Math.exp(-.31*seconds))/.31,W=FIELD.halfWidth-FIELD.ballRadius,L=FIELD.halfLength-FIELD.ballRadius;
 let x=b.x+b.vx*drag,z=b.z+b.vz*drag;
 if(x>W)x=W-(x-W)*.72;else if(x<-W)x=-W+(-W-x)*.72;
 if(Math.abs(x)>FIELD.goalHalf-FIELD.ballRadius){
  if(z>L)z=L-(z-L)*.71;else if(z<-L)z=-L+(-L-z)*.71;
 }
 return {x:clamp(x,-W,W),z:clamp(z,-FIELD.halfLength,FIELD.halfLength)};
}
function cupArrival(c,x,z){
 const dist=hyp(x-c.x,z-c.z),err=Math.abs(wrap(Math.atan2(x-c.x,z-c.z)-c.yaw));
 const velocity=dot(Math.sin(c.yaw),Math.cos(c.yaw),c.vx,c.vz);
 return dist/Math.max(12,Math.min(26,17+velocity*.30))+err*.32;
}
function worldCupBotInput(s,c){
 const b=s.ball,d=direction(c.team),dist=hyp(b.x-c.x,b.z-c.z),style=cupStyle(s,c);
 const attack=goalSign(c.team),ownGoal=-d*FIELD.halfLength;
 const intercept=cupPrediction(b,clamp(cupArrival(c,b.x,b.z)*style.look,.10,1.25));
 const mates=s.cars.filter(p=>p.id!==c.id&&p.team===c.team);
 const danger=b.z*d<-15&&b.vz*d<-2;
 const emergency=danger&&b.z*d<-24;
 const goalLineTime=danger?(Math.abs(ownGoal-b.z)/Math.max(2,Math.abs(b.vz))):Infinity;
 const predictedGoal=goalLineTime<1.5?cupPrediction(b,goalLineTime):null;
 const challenger=!mates.some(p=>{
  const mine=cupArrival(c,intercept.x,intercept.z),other=cupArrival(p,intercept.x,intercept.z);
  return other<mine-style.press||Math.abs(other-mine)<=style.press&&p.number<c.number;
 });
 let tx,tz,desiredSpeed,shoot=false;
 // A corner scrum cannot be won by endlessly holding the throttle against
 // the wall. The nearest challenger backs out to create a new approach;
 // its teammate stays available for a rebound. Store only internal AI state.
 const corner=Math.abs(b.x)>FIELD.halfWidth-5&&Math.abs(b.z)>FIELD.halfLength-5&&hyp(b.vx,b.vz)<2.5;
 const escapes=s.cupEscapes||(s.cupEscapes=new Map()),escape=escapes.get(c.id);
 if(escape&&escape.until<=s.tick)escapes.delete(c.id);
 if(corner&&challenger&&dist<5&&!escape){
  escapes.set(c.id,{until:s.tick+72,x:Math.sign(b.x)*12,z:b.z-Math.sign(b.z)*10});
 }
 const retreat=escapes.get(c.id);
 if(retreat){
  tx=retreat.x;tz=retreat.z;desiredSpeed=23;
 }else if(!challenger){
  // A teammate contests the ball; remain goal-side, intercept a threatening
  // shot, or occupy a central passing lane instead of both cars chasing.
  if(predictedGoal&&Math.abs(predictedGoal.x)<FIELD.goalHalf+2){
   tx=clamp(predictedGoal.x,-FIELD.goalHalf+1,FIELD.goalHalf-1);tz=ownGoal+d*4.5;desiredSpeed=27;
  }else{
   tx=clamp(intercept.x*style.wide,-13,13);tz=clamp(intercept.z-d*(danger?10:intercept.z*d>5?8:12)*(style.defensiveCoverOnly&&intercept.z*d>0?1:style.cover),-33,33);desiredSpeed=dist>12?27:20;
  }
 }else{
  // Aim at the open half of the goal; near own goal, choose a clearance
  // away from the goal mouth rather than potentially scoring an own goal.
  const keeper=s.cars.filter(p=>p.team!==c.team).sort((a,b)=>Math.abs(a.z-attack*41)-Math.abs(b.z-attack*41))[0];
  const targetX=emergency?Math.sign(intercept.x||c.x||1)*16:keeper&&Math.abs(keeper.z-attack*41)<17?(keeper.x>0?-style.corner:style.corner):clamp(-intercept.x*style.aim,-3,3);
  const targetZ=emergency?intercept.z+d*18:attack*(FIELD.halfLength+3);
  const [ax,az]=norm(targetX-intercept.x,targetZ-intercept.z);
  const bx=intercept.x-ax*style.behind,bz=intercept.z-az*style.behind;
  const along=dot(ax,az,c.x-intercept.x,c.z-intercept.z),cross=(c.x-intercept.x)*az-(c.z-intercept.z)*ax;
  const wallBlocked=Math.abs(bx)>FIELD.halfWidth-2.2||Math.abs(bz)>FIELD.halfLength-1.2;
  if(emergency&&dist<9&&along<2.5||wallBlocked&&dist<8||along<-.5&&(Math.abs(cross)<style.shot||dist<style.reach)){
   tx=intercept.x+ax*2;tz=intercept.z+az*2;desiredSpeed=27;shoot=true;
  }else if(along>-.8&&dist<11){
   const sign=cross>=0?1:-1;
   tx=bx+az*sign*4.6;tz=bz-ax*sign*4.6;desiredSpeed=20;
   // Choose the inside route when a wall blocks the outside turn.
   if(Math.abs(tx)>FIELD.halfWidth-1.5)tx=bx-az*sign*4;
  }else{
   tx=bx;tz=bz;desiredSpeed=dist>9?27:style.approach;
  }
 }
 tx=clamp(tx,-FIELD.halfWidth+1.8,FIELD.halfWidth-1.8);tz=clamp(tz,-FIELD.halfLength+1.6,FIELD.halfLength-1.6);
 const err=wrap(Math.atan2(tx-c.x,tz-c.z)-c.yaw),v=dot(...forward(c),c.vx,c.vz),range=hyp(tx-c.x,tz-c.z);
 const reverse=!shoot&&Math.abs(err)>2.50&&range<7.5;
 const angle=reverse?wrap(err+Math.PI):err,steer=clamp(-angle*style.turn,-1,1);
 if(reverse)return {steer,throttle:v>-10.5? -1:0,brake:false};
 // Use the existing blue drift charge and release, never an invented boost.
 if(c.drifting&&c.charge>=FOOTBALL_DRIVE.blueMin)return {steer,throttle:1,brake:false};
 const turn=Math.abs(angle);
 const speedTarget=(turn>1.12?Math.min(desiredSpeed,10):turn>.68?Math.min(desiredSpeed,style.approach):desiredSpeed)*style.pace;
 // Flair plans the ordinary drift/boost release on a safe angled approach.
 // It still must earn the same blue meter; never award a free boost.
 if(style.flair&&c.wasGas&&!c.drifting&&c.boost<=0&&v>10&&turn>.63&&turn<.82&&range>12&&!shoot)return {steer,throttle:0,brake:false};
 const brake=!shoot&&(turn>1.4&&v>13||range<1.3&&Math.abs(v)>6);
 const throttle=brake?0:v<speedTarget?1:0;
 return {steer,throttle,brake};
}
// Circuit lift-off timing and charge model; speed and acceleration are
// proportionally scaled for the arena, with world-space ice momentum retained.
function drive(c,u,dt,elite=null){
 const d=FOOTBALL_DRIVE,oldForward=forward(c),reverseLimit=c.bot?(elite?10.5:AI_REVERSE_SPEED):d.reverseSpeed;
 let v=dot(...oldForward,c.vx,c.vz);
 const steerSign=Math.abs(u.steer)>.45?Math.sign(u.steer):0;
 const gas=u.throttle>.15&&!u.brake,reverse=u.throttle<-.15,brake=reverse||u.brake;
 c.boost=Math.max(0,c.boost-dt);c.overheat=Math.max(0,c.overheat-dt);
 if(c.wasGas&&!gas)c.liftWindow=d.liftWindow;
 if(gas||brake)c.liftWindow=0;else c.liftWindow=Math.max(0,c.liftWindow-dt);
 if(!c.drifting&&!gas&&!brake&&c.liftWindow>0&&steerSign&&v>d.minDriftSpeed){
  c.drifting=true;c.driftDirection=steerSign;c.driftHold=0;c.driftTwist=0;c.charge=0;c.overheat=0;c.liftWindow=0;
 }
 if(c.drifting){
  c.driftHold+=dt;
  const into=u.steer*c.driftDirection;
  c.driftTwist=clamp(c.driftTwist+(into>.35?1.65*into:into<-.2?2.5*into:-1)*dt,0,1.25);
  if(!gas&&!brake&&steerSign)c.charge=Math.min(100,c.charge+dt*(d.chargeRate+Math.abs(u.steer)*d.steerCharge));
  const exit=brake||v<d.exitDriftSpeed||gas||(!steerSign&&c.driftHold>.22);
  if(exit){
   if(!brake&&c.charge>d.blueMax){c.overheat=c.charge/(gas?300:145);c.boost=0;v=Math.min(v,d.overheatSpeed)}
   else if(!brake&&c.charge>=d.blueMin&&c.charge<=d.blueMax){c.boost=d.boostSeconds}
   c.drifting=false;
  }
 }
 if(!c.drifting){c.charge=Math.max(0,c.charge-dt*(gas?300:145));c.driftTwist=Math.max(0,c.driftTwist-dt*3);c.driftHold=0;if(c.charge===0)c.overheat=0}
 if(brake){c.boost=0;c.drifting=false;c.charge=0}
 c.wasGas=gas;
 let target=gas?d.speed:reverse?-reverseLimit:Math.max(0,v-d.coastDrop);
 let acceleration=gas?d.acceleration:brake?d.brakeAcceleration:d.coastAcceleration;
 if((!c.bot||elite)&&gas&&v>=0&&c.boost<=0&&!c.drifting)acceleration*=(1+PLAYER_LAUNCH_BONUS*clamp(1-v/PLAYER_LAUNCH_TAPER,0,1))*(elite?.launch??1);
 if(c.boost>0&&!brake){target=d.boostSpeed;acceleration=d.boostAcceleration}
 if(c.drifting&&!brake&&c.boost<=0){target=Math.min(target,d.driftSpeed);acceleration=Math.max(acceleration,d.driftAcceleration)}
 if(u.brake&&!reverse)target=0;
 v+=clamp(target-v,-acceleration*dt,acceleration*dt);
 v=clamp(v,-reverseLimit,d.boostSpeed);
 // Like circuit mode, steering responds immediately at low speed rather
 // than vanishing while the car stops. Arena turns are tighter, with
 // authority tapering at higher speeds to avoid twitchy full-throttle turns.
 const speed=Math.abs(v),low=Math.min(1,speed/4),high=clamp((speed-6)/(d.speed-6),0,1);
 // A short steering tap in a lift-off skid should rotate the nose quickly,
 // not feel less responsive than turning under grip. Give the opening
 // .30s extra turn-in, then taper to a steady skid authority. Both directions
 // (including countersteer) stay proportional to input, never auto-spin on
 // release; reverse steering and the boost meter stay unchanged.
 // The existing bot planner was tuned around its original skid radius;
 // this is a responsiveness adjustment to player input, not AI difficulty.
 const skidTurn=c.drifting?(c.bot&&!elite?.79:1.06+.14*clamp(1-c.driftHold/.30,0,1)):1;
 // The slight extra forward steering response is for ordinary human
 // driving only; keep reverse, skidding, boosted handling and AI unchanged.
 // Sharpen a decisive full-button flick without changing gentle analogue or
 // keyboard/gamepad fine steering. Fade the extra authority at cruising speed.
 const flick=clamp((Math.abs(u.steer)-.35)/.65,0,1)*(1-.45*high);
 const response=(!c.bot||elite)&&!reverse&&v>=0&&!c.drifting&&c.boost<=0?PLAYER_TURN_RESPONSE*(1+PLAYER_FLICK_BONUS*flick):1;
 const turn=(.62+2.4*low)*(1-.45*high)*skidTurn*response*(1+((elite?.agility??1)-1)*clamp(1-v/24,0,1));
 const travelSign=Math.abs(v)>.05?Math.sign(v):reverse?-1:1;
 c.yaw=wrap(c.yaw-u.steer*turn*travelSign*dt);
 const [fx,fz]=forward(c),[sx,sz]=side(c);
 // Retain world-space lateral momentum and smoothly blend toward drift
 // slip. No per-frame orientation snapping or loss of steering control.
 let lateral=dot(sx,sz,c.vx,c.vz);
 const desiredSlip=c.drifting?clamp(c.driftDirection*(.18+c.driftTwist*.64)+u.steer*.035,-.9,.9):0;
 const wanted=Math.tan(desiredSlip)*Math.max(0,v)*.78;
 lateral+=(wanted-lateral)*(1-Math.exp(-dt*(c.drifting?5:8)));
 c.skid=Math.atan2(lateral,Math.max(2,Math.abs(v)));
 c.vx=fx*v+sx*lateral;c.vz=fz*v+sz*lateral;limit(c,d.boostSpeed);
 c.x+=c.vx*dt;c.z+=c.vz*dt;carWalls(c);
}
// Render-only single-car prediction. The browser simulates the same drive
// law on a private copy, with no ball/car contacts, score or input writes.
export function predictFootballCar(car,input,seconds){
 const dim=dimensions[car.car]||dimensions.fiesta,c={...freshDrift(),...car,hl:dim[0],hw:dim[1],bot:false,input:sanitiseInput(input)};
 let left=clamp(Number.isFinite(seconds)?seconds:0,0,.20);
 while(left>1e-8){const dt=Math.min(STEP,left);drive(c,c.input,dt);left-=dt}
 return c;
}

function carWalls(c){
 const [fx,fz]=forward(c),[sx,sz]=side(c),ex=Math.abs(fx)*c.hl+Math.abs(sx)*c.hw,ez=Math.abs(fz)*c.hl+Math.abs(sz)*c.hw;
 const {halfWidth:W,halfLength:L,goalHalf:G,goalDepth:D}=FIELD;
 // The playable floor is the pitch plus both goal recesses. Conservative
 // oriented-body extents keep the complete car inside the posts/side net,
 // rather than clamping only its centre. Resolve the nearest edge when
 // straddling a goal corner, so a car can slide along a post or net wall.
 const postRadius=.34,sideLimit=G-postRadius-ex,endLimit=L-postRadius-ez;
 let x=clamp(c.x,-W+ex,W-ex),z=clamp(c.z,-L-D+ez,L+D-ez);
 if(Math.abs(z)>endLimit&&Math.abs(x)>sideLimit){
  const dx=Math.abs(x)-sideLimit,dz=Math.abs(z)-endLimit;
  if(dx<dz)x=Math.sign(x)*sideLimit;
  else z=Math.sign(z)*endLimit;
 }
 function bounce(axis,next){
  const pos=c[axis],vel=axis==='x'?'vx':'vz';
  if(next!==pos&&(pos-next)*c[vel]>0){
   if(Math.abs(c[vel])>4){c.boost=0;c.drifting=false;c.charge=0}
   c[vel]*=-.22;
  }
 }
 bounce('x',x);bounce('z',z);c.x=x;c.z=z;
}
function overlapCars(a,b){
 const af=forward(a),as=side(a),bf=forward(b),bs=side(b),dx=b.x-a.x,dz=b.z-a.z;
 let depth=Infinity,nx=0,nz=0;
 for(const [x,z] of [af,as,bf,bs]){
  const ar=Math.abs(dot(...af,x,z))*a.hl+Math.abs(dot(...as,x,z))*a.hw,br=Math.abs(dot(...bf,x,z))*b.hl+Math.abs(dot(...bs,x,z))*b.hw,v=dot(x,z,dx,dz),o=ar+br-Math.abs(v);
  if(o<=0)return;
  if(o<depth){depth=o;nx=x*(v<0?-1:1);nz=z*(v<0?-1:1)}
 }
 const sep=(depth+.008)*.5;a.x-=nx*sep;a.z-=nz*sep;b.x+=nx*sep;b.z+=nz*sep;
 const relative=dot(nx,nz,b.vx-a.vx,b.vz-a.vz);
 if(relative<0){const k=-relative*.63;a.vx-=k*nx;a.vz-=k*nz;b.vx+=k*nx;b.vz+=k*nz}
}
function carBall(s,c){
 const b=s.ball,r=FIELD.ballRadius,[fx,fz]=forward(c),[sx,sz]=side(c),dx=b.x-c.x,dz=b.z-c.z;
 const u=dot(fx,fz,dx,dz),v=dot(sx,sz,dx,dz),a=clamp(u,-c.hl,c.hl),q=clamp(v,-c.hw,c.hw);
 let du=u-a,dv=v-q,dist=hyp(du,dv),penetration;
 if(dist>=r)return;
 if(dist<1e-8){
  const end=c.hl-Math.abs(u),flank=c.hw-Math.abs(v);
  if(end<flank){du=u<0?-1:1;dv=0;penetration=r+end}
  else{du=0;dv=v<0?-1:1;penetration=r+flank}dist=1;
 }else penetration=r-dist;
 const nx=(du*fx+dv*sx)/dist,nz=(du*fz+dv*sz)/dist;
 b.x+=nx*penetration*.88;b.z+=nz*penetration*.88;c.x-=nx*penetration*.12;c.z-=nz*penetration*.12;
 const closing=dot(nx,nz,c.vx-b.vx,c.vz-b.vz);
 if(closing>0){
  // Visual-only, authoritative contact point. Debounce both solver passes and
  // sustained pushing; visual payload is a bounded recent event list.
  if(closing>.75&&s.tick-(s.ballHitTicks.get(c.id)??-Infinity)>=BALL_HIT_COOLDOWN){
   s.ballHitTicks.set(c.id,s.tick);
   s.ballHits.push([s.tick,rounded(b.x-nx*r),rounded(b.z-nz*r),rounded(nx),rounded(nz),rounded(clamp(closing/18,.15,1))]);
   if(s.ballHits.length>BALL_HIT_HISTORY_MAX)s.ballHits.shift();
  }
  const impulse=closing*1.40;b.vx+=nx*impulse;b.vz+=nz*impulse;c.vx-=nx*impulse*.18;c.vz-=nz*impulse*.18;
  // Record a new meaningful touch rather than counting every contact tick.
  if(closing>1.0&&(s.lastTouch?.id!==c.id||s.tick-s.lastTouch.tick>30)){c.touches++;s.lastTouch={id:c.id,team:c.team,tick:s.tick}}
  else if(closing>.12&&s.lastTouch?.id!==c.id){s.lastTouch={id:c.id,team:c.team,tick:s.tick}}
 }
 limit(b,42);limit(c,FOOTBALL_DRIVE.boostSpeed);
}
function post(b,x,z){
 const dx=b.x-x,dz=b.z-z,r=FIELD.ballRadius+.34,l=hyp(dx,dz);
 if(l>=r)return;const [nx,nz]=norm(dx,dz);b.x=x+nx*r;b.z=z+nz*r;
 const speed=dot(nx,nz,b.vx,b.vz);if(speed<0){b.vx-=1.67*speed*nx;b.vz-=1.67*speed*nz}
}
function ballWalls(b){
 const {halfWidth:W,halfLength:L,goalHalf:G,ballRadius:R}=FIELD;
 if(Math.abs(b.x)>W-R){b.x=Math.sign(b.x)*(W-R);if(b.x*b.vx>0)b.vx*=-.72}
 for(const z of [-L,L])for(const x of [-G,G])post(b,x,z);
 if(Math.abs(b.z)>L-R&&Math.abs(b.x)>=G-R){
  const d=Math.sign(b.z);b.z=d*(L-R);if(b.vz*d>0)b.vz*=-.71;
 }
}
// Goal mouth stays open. Once the entire ball crosses the line we freeze
// cars, keep the ball rolling into the net, and simulate elastic fabric.
// The same deterministic flight samples drive live celebration and replay.
export function stepGoalNet(b,dir,dt=STEP){
 const {halfLength:L,goalDepth:D,goalHalf:G,ballRadius:R}=FIELD;
 b.vx*=Math.exp(-1.2*dt);b.vz*=Math.exp(-1.2*dt);
 b.x+=b.vx*dt;b.z+=b.vz*dt;
 const depth=dir*b.z,backRest=L+D-R,sideRest=G-R;
 const back=Math.max(0,depth-backRest);
 const edge=Math.max(0,Math.abs(b.x)-sideRest);
 if(back>0){
  const outward=dir*b.vz;
  b.vz-=dir*Math.max(0,185*back+19*outward)*dt;
  b.netBack=Math.max(b.netBack||0,Math.min(1.65,back));b.netX=clamp(b.x,-G+.4,G-.4);
  if(depth>backRest+1.55){b.z=dir*(backRest+1.55);if(dir*b.vz>0)b.vz*=-.17}
 }
 if(edge>0){
  const side=Math.sign(b.x),outward=side*b.vx;
  b.vx-=side*Math.max(0,185*edge+19*outward)*dt;
  b.netSide=side*Math.max(Math.abs(b.netSide||0),Math.min(1.35,edge));b.netZ=clamp(b.z,dir>0?L:L*-1-D,dir>0?L+D:-L);
  if(edge>1.2){b.x=side*(sideRest+1.2);if(side*b.vx>0)b.vx*=-.17}
 }
 if(dir*b.z<L+R){b.z=dir*(L+R);if(dir*b.vz<0)b.vz=0}
 // Residual flex dies away instead of snapping the fabric to its rest pose.
 if(!back)b.netBack=(b.netBack||0)*Math.exp(-5.7*dt);
 else b.netBack=Math.min(1.65,Math.max(back,(b.netBack||0)*Math.exp(-5.7*dt)));
 if(!edge)b.netSide=(b.netSide||0)*Math.exp(-5.7*dt);
 else b.netSide=Math.sign(b.x)*Math.min(1.35,Math.max(edge,Math.abs(b.netSide||0)*Math.exp(-5.7*dt)));
 b.rollX+=b.vz*dt/R;b.rollZ-=b.vx*dt/R;
 return b;
}
const ballFields=['x','z','rollX','rollZ','netBack','netSide','netX','netZ'];
const rounded=n=>Math.round((n||0)*1000)/1000;
function replayFrame(s,tick=s.tick,ball=s.ball){
 return {tick,ball:ballFields.map(k=>rounded(ball[k])),
  cars:s.cars.map(c=>[c.x,c.z,c.yaw,c.skid,c.charge,c.boost,Number(c.drifting),c.overheat].map(rounded))};
}
function compileGoalFlight(s,team){
 const dir=direction(team),b={...s.ball},flight=[{...b}],frames=s.history.slice();
 // Simulate the post-score flight exactly once on the authority.
 for(let i=1;i<=NET_STEPS;i++){
  stepGoalNet(b,dir);if(i===NET_STEPS){b.vx=b.vz=0}
  flight.push({...b});
  if(i%REPLAY_STRIDE===0||i===NET_STEPS)frames.push(replayFrame(s,s.tick+i,b));
 }
 const cutoff=s.tick+NET_STEPS-REPLAY_LOOKBACK_SECONDS/STEP;
 return {flight,frames:frames.filter(f=>f.tick>=cutoff).slice(-REPLAY_MAX_FRAMES)};
}
function finish(s,winner){s.phase='finished';s.winner=winner;s.phaseTime=0;for(const c of s.cars)c.input=neutral()}
// Small numeric arrays are deliberate: they avoid retransmitting names,
// car geometry, velocity and other match state with every replay frame.
// Short authoritative per-tick ball history for live clients. No new physics,
// replay frames, or network requests: only the missing interior samples of
// a poll are returned, so a fast impact cannot be skipped by a slow phone.
function recordBallPath(s){
 if(!s.trackBallPath)return;
 const b=s.ball;s.ballPath.push([s.tick,rounded(b.x),rounded(b.z),rounded(b.rollX),rounded(b.rollZ)]);
 if(s.ballPath.length>24)s.ballPath.shift();
}
function recordReplayFrame(s,force=false){
 if(!force&&s.tick%REPLAY_STRIDE!==0)return;
 const frame=replayFrame(s);
 if(s.history.at(-1)?.tick===s.tick)s.history[s.history.length-1]=frame;
 else s.history.push(frame);
 while(s.history.length>REPLAY_MAX_FRAMES||s.tick-s.history[0].tick>REPLAY_LOOKBACK_SECONDS/STEP)s.history.shift();
}
function score(s,team){
 s.score[team]++;
 const p=s.cars.find(c=>c.id===s.lastTouch?.id);
 const ownGoal=!!p&&p.team!==team;
 if(p&&!ownGoal)p.goals++;
 s.goal={team,scorer:p?.name||null,scorerId:p?.id||null,scorerTeam:p?.team||null,scorerCar:p?.car||null,scorerSkin:'',scorerColor:p?.color||null,scorerNumber:p?.number??null,ownGoal,tick:s.tick};
 recordReplayFrame(s,true);
 for(const c of s.cars){c.vx=c.vz=0;c.input=neutral();c.boost=0;c.drifting=false;c.charge=0;c.skid=0}
 const {flight,frames}=compileGoalFlight(s,team);
 s.goalFlight=flight;s.replay={tick:s.tick,carIds:s.cars.map(c=>c.id),frames,ballHits:s.ballHits.filter(h=>h[0]>=frames[0].tick-30)};
 s.phase='goal';s.phaseTime=GOAL_ANNOUNCE_SECONDS+GOAL_REPLAY_SECONDS;
}
function finishGoal(s){
 if(s.overtime){finish(s,s.goal.team);return}
 if(s.remaining<=1e-6){
  if(s.score.red!==s.score.blue){finish(s,s.score.red>s.score.blue?'red':'blue');return}
  s.overtime=true;s.remaining=90;
 }
 resetPositions(s,true);s.phase='countdown';s.phaseTime=3;
}
// Render-only historical interpolation. The live match state is never mutated.
// The camera and replay clock are shared by both solo and online clients.
export function sampleGoalReplay(state,replay,progress){
 if(!replay?.frames?.length||replay.tick!==state.goal?.tick)return state;
 const frames=replay.frames,first=frames[0],last=frames.at(-1);
 const tick=first.tick+(last.tick-first.tick)*clamp(progress,0,1);
 let i=1;while(i<frames.length&&frames[i].tick<tick)i++;
 const a=frames[Math.max(0,i-1)],b=frames[Math.min(i,frames.length-1)];
 const t=b.tick===a.tick?0:clamp((tick-a.tick)/(b.tick-a.tick),0,1);
 const mix=(x,y)=>x+(y-x)*t,angle=(x,y)=>x+wrap(y-x)*t;
 const cars=state.cars.map(c=>{
  const k=replay.carIds.indexOf(c.id);if(k<0||!a.cars[k]||!b.cars[k])return c;
  const x=a.cars[k],y=b.cars[k];return {...c,x:mix(x[0],y[0]),z:mix(x[1],y[1]),yaw:angle(x[2],y[2]),skid:mix(x[3]||0,y[3]||0),charge:mix(x[4]||0,y[4]||0),boost:mix(x[5]||0,y[5]||0),drifting:!!(t<.5?x[6]:y[6]),overheat:mix(x[7]||0,y[7]||0)};
 });
 const ball={...state.ball};for(let j=0;j<ballFields.length;j++)ball[ballFields[j]]=mix(a.ball[j]||0,b.ball[j]||0);
 return {...state,tick,ball,cars,ballHits:replay.ballHits||[],replayProgress:clamp(progress,0,1)};
}
function advanceClock(s,dt){
 s.remaining=Math.max(0,s.remaining-dt);
 if(s.remaining>1e-6)return;
 if(s.overtime){finish(s,null);return}
 if(s.score.red!==s.score.blue){finish(s,s.score.red>s.score.blue?'red':'blue');return}
 s.overtime=true;s.remaining=90;s.phase='countdown';s.phaseTime=3;resetPositions(s,true);
}
export function stepMatch(s,dt=STEP){
 if(s.phase==='finished')return s;
 s.tick++;
 if(s.phase==='countdown'||s.phase==='goal'){
  s.phaseTime=Math.max(0,s.phaseTime-dt);
  if(s.phase==='goal'&&s.goalFlight)Object.assign(s.ball,s.goalFlight[Math.min(s.goalFlight.length-1,s.tick-s.goal.tick)]);
  if(s.phaseTime<=1e-6){
   if(s.phase==='goal'){finishGoal(s)}
   else {s.phase='play';s.goal=null;s.history=[];s.replay=null;recordBallPath(s);recordReplayFrame(s,true)}
  }
  return s;
 }
 while(s.ballHits.length&&s.tick-s.ballHits[0][0]>REPLAY_LOOKBACK_SECONDS/STEP+30)s.ballHits.shift();
 for(const c of s.cars)drive(c,c.bot?botInput(s,c):c.input,dt,c.bot&&s.difficulty==='world-cup'?cupStyle(s,c):null);
 // Two collision passes distribute contact forces and prevent interpenetration.
 for(let pass=0;pass<2;pass++){
  for(let i=0;i<s.cars.length;i++)for(let j=i+1;j<s.cars.length;j++)overlapCars(s.cars[i],s.cars[j]);
  for(const c of s.cars){carBall(s,c);carWalls(c)}
 }
 const b=s.ball;b.vx*=Math.exp(-.31*dt);b.vz*=Math.exp(-.31*dt);
 if(hyp(b.vx,b.vz)<.035)b.vx=b.vz=0;
 b.x+=b.vx*dt;b.z+=b.vz*dt;
 b.rollX+=b.vz*dt/FIELD.ballRadius;b.rollZ-=b.vx*dt/FIELD.ballRadius;
 ballWalls(b);
 const eligible=Math.abs(b.x)<FIELD.goalHalf-FIELD.ballRadius;
 // A goal only counts once the entire ball crosses the goal line.
 if(eligible&&Math.abs(b.z)>=FIELD.halfLength+FIELD.ballRadius){
  s.remaining=Math.max(0,s.remaining-dt);score(s,b.z>0?'red':'blue');return s;
 }
 recordBallPath(s);recordReplayFrame(s);advanceClock(s,dt);return s;
}
const mixPath=(a,b,t)=>a+(b-a)*t;
function missingBallPath(s,since){
 if(s.phase!=='play'||!Number.isInteger(since)||since<0||since>=s.tick-1)return undefined;
 const samples=s.ballPath.filter(f=>f[0]>=since);
 if(samples.length<2)return undefined;
 // A straight, steady roll already interpolates well. Only send extra
 // samples when they actually describe a material change in trajectory
 // (a bounce, contact or abrupt acceleration), keeping ordinary polls small.
 const first=samples[0],last=samples.at(-1);
 if(first[0]===since&&last[0]===s.tick){
  const span=last[0]-first[0];
  const changed=samples.some(f=>{const t=(f[0]-first[0])/span;return Math.hypot(f[1]-mixPath(first[1],last[1],t),f[2]-mixPath(first[2],last[2],t))>.008||Math.hypot(f[3]-mixPath(first[3],last[3],t),f[4]-mixPath(first[4],last[4],t))>.008});
  if(!changed)return undefined;
 }
 const path=samples.filter(f=>f[0]>since&&f[0]<s.tick);return path.length?path:undefined;
}
export function matchSnapshot(s,knownReplayTick=null,{compact=false,ballPathSince=null}={}){
 const ballPath=missingBallPath(s,ballPathSince);
 return {teamColours:{...s.teamColours},phase:s.phase,phaseTime:rounded(s.phaseTime),remaining:rounded(s.remaining),duration:s.duration,overtime:s.overtime,tick:s.tick,
  score:{...s.score},winner:s.winner,goal:s.goal&&{...s.goal},replay:s.phase==='goal'&&s.replay&&knownReplayTick!==s.replay.tick?s.replay:undefined,ball:wirePose(s.ball),
  ...(ballPath?{ballPath}:{}),
  ballHits:s.ballHits.filter(h=>s.tick-h[0]<=BALL_HIT_LIVE_TICKS).slice(-8),
  cars:s.cars.map(({input,hl,hw,...c})=>{if(compact&&s.phase==='play'){const {driftDirection,driftHold,driftTwist,liftWindow,wasGas,...render}=c;return wirePose(render)}return wirePose(c)}),lastTouch:s.lastTouch&&{...s.lastTouch}};
}
