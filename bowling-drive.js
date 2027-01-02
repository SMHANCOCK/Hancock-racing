// Shared 60-Hz launch-lane car simulation. The same input batches drive the
// local prediction and the relay, so clients never choose puck velocity or
// directly submit a shot. Units are world metres and seconds.
import {roadCollisionDims} from './vehicle-scale.js';
import {BOWLING_LANE as BOARD} from './bowling-engine.js?v=13';
export const BOWLING_DRIVE_VERSION=17, DRIVE_STEP=1/60;
export const DRIVE_KEYS=Object.freeze({LEFT:1,RIGHT:2,GAS:4,BRAKE:8});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const BOWLING_APPROACH=16,BOWLING_RUNUP=10,BOWLING_ACCEL=13.1,BOWLING_IMPACT_SPEED=10.45,BOWLING_COAST=.24;
// The narrow green window is flanked by amber near misses and red misses.
export const BOWLING_AMBER_MIN=.75,BOWLING_SWEET_MIN=.81,BOWLING_SWEET_MAX=.84,BOWLING_AMBER_MAX=.91;
export function bowlingPowerQuality(power){
 if(power>=BOWLING_SWEET_MIN&&power<=BOWLING_SWEET_MAX)return 'sweet';
 if(power>=BOWLING_AMBER_MIN&&power<=BOWLING_AMBER_MAX)return 'near';
 return power<BOWLING_AMBER_MIN?'underhit':'overhit';
}
export const BALL_X_LIMIT=BOARD.width/2-BOARD.radius-.17;
export function newLaunchCar(car='fiesta',placeBall=false){
 const [w,l]=roadCollisionDims(car),halfLength=l*.5;
 return {x:0,z:BOARD.launch-BOARD.radius-halfLength-BOWLING_RUNUP,yaw:0,speed:0,steer:0,width:w,length:l,steps:0,hit:null,ballX:0,placingBall:placeBall,releaseGas:false};
}
export function launchIntent(pose){
 const power=clamp(Math.max(0,pose.speed)/BOWLING_IMPACT_SPEED,.05,1),offset=pose.hit?.offset??0,startX=pose.ballX||0;
 // Misses curve progressively on either side of the green zone.
 // Low and high power have opposite, learnable timing hooks. Deliberate
 // offset still determines the initial angle and dominates extreme spin.
 const under=power<BOWLING_SWEET_MIN,delta=under?BOWLING_SWEET_MIN-power:power-BOWLING_SWEET_MAX;
 const q=clamp(delta/(under?.13:1-BOWLING_SWEET_MAX),0,1);
 const direction=(Math.sign(Math.abs(offset)>.02?offset:startX)||1)*(under?-1:1);
 const extraSpin=(under?.60:.65)*Math.pow(q,.8)*Math.pow(1-Math.abs(offset),4);
 return {aim:clamp(offset*.55+offset*offset*offset*.20,-1,1),power,spin:clamp(offset*.9+direction*extraSpin,-1,1),startX};
}
export function canAlignCar(p){return !!p&&!p.hit&&!p.placingBall&&Math.abs(p.speed)<.08&&p.z<=BOARD.launch-p.length*.5-.25}
export function bowlingAlignment(p){
 if(!p)return {valid:false,offset:0};
 return {valid:Math.abs((p.ballX||0)-p.x)<=p.width*.5+BOARD.radius*.65,offset:clamp(((p.ballX||0)-p.x)/Math.max(.4,p.width*.5),-1,1)};
}
export function stepLaunchCar(p,mask,dt=DRIVE_STEP){
 if(p.hit)return p;
 const steer=Number(!!(mask&DRIVE_KEYS.RIGHT))-Number(!!(mask&DRIVE_KEYS.LEFT)),gas=!!(mask&DRIVE_KEYS.GAS),brake=!!(mask&DRIVE_KEYS.BRAKE);
 const halfL=p.length*.5,halfW=p.width*.5,bx=Math.max(.2,BOARD.width/2-halfW-.06);
 // Place the ball horizontally and confirm with throttle. Release it
 // before moving the car, so confirming cannot trigger an accidental shot.
 if(p.placingBall){
  if(gas){p.placingBall=false;p.releaseGas=true}
  else if(steer)p.ballX=clamp(p.ballX+steer*1.65*dt,-BALL_X_LIMIT,BALL_X_LIMIT);
  p.steps++;return p;
 }
 if(p.releaseGas){if(gas){p.steps++;return p}p.releaseGas=false}
 // Shuffleboard-style alignment: slide the stopped car, then run straight.
 // Only actual off-centre bumper contact produces the ball's spin and aim.
 if(!gas&&!brake&&steer&&canAlignCar(p)){
  p.speed=0;p.yaw=0;p.steer=0;p.x=clamp(p.x+steer*1.15*dt,-bx,bx);p.steps++;return p;
 }
 if(brake)p.speed=Math.max(-3.1,p.speed-(p.speed>0?11:5.0)*dt);
 // Cancel the diminishing remaining-runup coast penalty at each step.
 // This makes the predicted impact power charge at a constant rate, rather
 // than dropping to a slower acceleration band just before the green.
 else if(gas)p.speed=Math.min(13.5,p.speed+(BOWLING_ACCEL-BOWLING_COAST*p.speed)*dt/(1+BOWLING_COAST*dt));
 else p.speed*=Math.exp(-dt*BOWLING_COAST);
 if(Math.abs(p.speed)<.012)p.speed=0;
 p.yaw=0;p.steer=0;p.z+=p.speed*dt;
 const zmin=-BOWLING_APPROACH+halfL,zmax=4.6-halfL,x=clamp(p.x,-bx,bx),z=clamp(p.z,zmin,zmax);
 if(x!==p.x||z!==p.z)p.speed*=.2;
 p.x=x;p.z=z;p.steps++;
 const along=BOARD.launch-p.z,contact=bowlingAlignment(p);
 if(p.speed>.12&&along>=halfL-.36&&along<=halfL+BOARD.radius+.055&&contact.valid){p.hit={offset:contact.offset};p.speed=Math.max(.12,p.speed)}
 return p;
}
export function drivePose(p){return {x:p.x,z:p.z,yaw:p.yaw,speed:p.speed,steer:p.steer,steps:p.steps,ballX:p.ballX,placingBall:p.placingBall,releaseGas:p.releaseGas}}
export function packDrive(inputs,from=0,limit=180){
 const runs=[];for(const m of inputs.slice(0,limit)){const last=runs[runs.length-1];if(last&&last[0]===m&&last[1]<180)last[1]++;else runs.push([m,1])}return {from,runs};
}
export function validateDriveBatch(batch){
 if(!batch||!Number.isSafeInteger(batch.from)||batch.from<0||!Array.isArray(batch.runs)||!batch.runs.length||batch.runs.length>180)return null;
 let count=0;for(const r of batch.runs){if(!Array.isArray(r)||r.length!==2||!Number.isInteger(r[0])||r[0]<0||r[0]>15||!Number.isInteger(r[1])||r[1]<1||r[1]>180)return null;count+=r[1];if(count>180)return null;}
 return count;
}
export function applyLaunchBatch(p,batch,maxSteps){
 const count=validateDriveBatch(batch);if(count===null)throw Error('Invalid bowling driving input.');
 if(batch.from>p.steps)throw Error('Driving input gap. Resync your turn.');
 if(batch.from+count<=p.steps)return p; // duplicate retry
 if(batch.from+count>maxSteps)throw Error('Driving input is ahead of the match clock.');
 let index=batch.from;
 for(const [mask,count] of batch.runs){for(let i=0;i<count;i++,index++){if(index<p.steps)continue;stepLaunchCar(p,mask);if(p.hit)return p}}
 return p;
}

// Speed at the bumper if the player lifts now. On a flat approach with
// exponential rolling drag, dv/dx=-drag, so this preview is exact to a tick.
export function bowlingCoastPower(p){
 if(!p||p.placingBall||p.releaseGas)return 0;
 const distance=Math.max(0,BOARD.launch-p.length*.5-BOARD.radius-.055-p.z);
 return clamp((Math.max(0,p.speed)-BOWLING_COAST*distance)/BOWLING_IMPACT_SPEED,0,1);
}
