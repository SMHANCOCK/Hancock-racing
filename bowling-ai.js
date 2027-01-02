// Shared bowling rivals: offline and online use the same real launch physics.
// The relay owns AI rolls in online matches; no client submits bot scores.
// Keep plans private (not in the wire snapshot); lane.drive is only the visible
// pose that the existing side-lane renderer already knows how to interpolate.
import {BOWLING_LANE as BOARD,advanceBowling,bowlingTurn,takeBowlingRoll} from './bowling-engine.js?v=13';
import {newLaunchCar,stepLaunchCar,drivePose,launchIntent,DRIVE_STEP,DRIVE_KEYS} from './bowling-drive.js?v=16';
import {bowlingBotSetupPose} from './bowling-return.js?v=3';
const plans=new WeakMap(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const STEP_MS=DRIVE_STEP*1000,MAX_STEPS=200;

function createPlan(match,l,bot,now,shot,centred=false){
 const c=newLaunchCar(bot.car),i=match.order.indexOf(bot.id),
 seed=Math.sin((l.serial+1)*12.9898+i*78.233)*43758.5453,variation=seed-Math.floor(seed),
 target=l.pins.length<10?l.pins[(i+l.serial)%Math.max(1,l.pins.length)]?.x||0:(i%2?.55:-.55),
 startX=centred?0:(variation-.5)*2.7,
 offset=centred?0:clamp((target-startX)/2.8+(variation-.5)*.24,-.8,.8),
 gasTicks=centred?54:Math.round(42+variation*18+i*1.4);
 c.yaw=0;c.ballX=startX;c.x=clamp(startX-offset*c.width*.5,-(BOARD.width/2-c.width*.5-.06),BOARD.width/2-c.width*.5-.06);
 const setupAt=now;
 return {shot,drive:c,home:newLaunchCar(bot.car,true),setupAt,at:setupAt+950+i*330+variation*700,gasTicks};
}

export function advanceBowlingBots(match,botPlayers,now){
 if(!match)return 0;
 advanceBowling(match,now);
 if(match.finished||!botPlayers?.length)return 0;
 let active=plans.get(match);
 if(!active){active=new Map();plans.set(match,active)}
 let scored=0;
 for(const bot of botPlayers){
  const id=bot.id,l=match.lanes[id],turn=bowlingTurn(match,id);
  if(!l||!turn||l.next||now<l.readyAt){active.delete(id);continue}
  let state=active.get(id);
  if(!state||state.shot!==turn.shot){
   // Deterministic plan and delay start when the lane becomes available.
   state=createPlan(match,l,bot,l.readyAt,turn.shot);active.set(id,state);
  }
  // AI first positions the ball and car, then commits to a fixed-tick
  // runup and coasts just like humans. Even a late poll cannot skip impact.
  if(now<state.at){
   const pose=bowlingBotSetupPose(state.home,state.drive,(now-state.setupAt)/(state.at-state.setupAt));
   l.drive={...drivePose(pose),player:id,shot:turn.shot};continue;
  }
  const due=Math.min(MAX_STEPS,Math.floor((now-state.at)/STEP_MS+1e-7));
  while(state.drive.steps<due&&!state.drive.hit)stepLaunchCar(state.drive,state.drive.steps<state.gasTicks?DRIVE_KEYS.GAS:0);
  if(state.drive.hit){
   const impact=drivePose(state.drive),intent={shot:turn.shot,...launchIntent(state.drive)};
   // Preserve replay visibility after a long sleep, while making normal
   // fixed-tick impacts independent of poll/message scheduling.
   const at=Math.min(now,Math.max(l.readyAt,now-180,Math.ceil(state.at+state.drive.steps*STEP_MS)));
   takeBowlingRoll(match,id,intent,at);l.lastRoll.carImpact=impact;l.drive=null;
   active.delete(id);scored++;continue;
  }
  if(due>=MAX_STEPS){
   // Recover if a car ever fails to contact the ball. Reposition and retry,
   // never assign a synthetic score or stall a full match forever.
   state=createPlan(match,l,bot,now,turn.shot,true);active.set(id,state);
   l.drive={...drivePose(state.home),player:id,shot:turn.shot};continue;
  }
  l.drive={...drivePose(state.drive),player:id,shot:turn.shot};
 }
 return scored;
}
