// Shared 60-Hz launch-lane car simulation. The same input batches drive the
// local prediction and the relay, so clients never choose puck velocity or
// directly submit a shot. Units are world metres and seconds.
import {roadCollisionDims} from './vehicle-scale.js';
import {BOARD} from './shuffleboard-engine.js?v=5';
export const SHUFFLE_DRIVE_VERSION=5, DRIVE_STEP=1/60;
export const DRIVE_KEYS=Object.freeze({LEFT:1,RIGHT:2,GAS:4,BRAKE:8});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function newLaunchCar(car='fiesta'){
 const [w,l]=roadCollisionDims(car),halfLength=l*.5;
 return {x:0,z:BOARD.launch-BOARD.radius-halfLength-BOARD.runup,yaw:0,speed:0,steer:0,width:w,length:l,steps:0,hit:null};
}
export function launchIntent(pose){
 const s=Math.max(0,pose.speed),offset=pose.hit?.offset??0;
 return {aim:clamp(pose.yaw/.23+offset*.12,-1,1),power:clamp(s/8.65,.05,1),spin:clamp(offset*.78+pose.steer*.42,-1,1)};
}
export function stepLaunchCar(p,mask,dt=DRIVE_STEP){
 if(p.hit)return p;
 const steer=Number(!!(mask&DRIVE_KEYS.RIGHT))-Number(!!(mask&DRIVE_KEYS.LEFT)),gas=!!(mask&DRIVE_KEYS.GAS),brake=!!(mask&DRIVE_KEYS.BRAKE);
 p.steer+=(steer-p.steer)*(1-Math.exp(-dt*12));
 if(brake){p.speed=Math.max(-3.1,p.speed-(p.speed>0?11:5.0)*dt)}
 else if(gas){p.speed=Math.min(9.1,p.speed+BOARD.accel*dt)}
 else p.speed*=Math.exp(-dt*2.6);
 if(Math.abs(p.speed)<.012)p.speed=0;
 // Neutral heading is along +Z. Forward and reverse use the same steering
 // direction relative to the vehicle. Low-speed corrections remain easy.
 p.yaw=clamp(p.yaw+p.steer*(p.speed<-.04?-1:1)*Math.min(1.05,Math.max(.5,Math.abs(p.speed)*.27))*dt,-1.05,1.05);
 p.x+=Math.sin(p.yaw)*p.speed*dt;p.z+=Math.cos(p.yaw)*p.speed*dt;
 const halfL=p.length*.5,halfW=p.width*.5,side=Math.abs(Math.sin(p.yaw))*halfL+Math.abs(Math.cos(p.yaw))*halfW,long=Math.abs(Math.cos(p.yaw))*halfL+Math.abs(Math.sin(p.yaw))*halfW;
 const bx=Math.max(.2,BOARD.width/2-side),zmin=BOARD.launchMin+long,zmax=BOARD.launch+3.5-long;
 const x=clamp(p.x,-bx,bx),z=clamp(p.z,zmin,zmax);
 if(x!==p.x||z!==p.z)p.speed*=.2;
 p.x=x;p.z=z;p.steps++;
 // Front bumper only. If the driver passes beside the puck, the turn is
 // retained and reverse lets them line up another attempt.
 const dx=-p.x,dz=BOARD.launch-p.z,along=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw),lateral=dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw);
 if(p.speed>.12&&along>=halfL-.36&&along<=halfL+BOARD.radius+.055&&Math.abs(lateral)<=halfW+BOARD.radius*.65){
  const offset=clamp(lateral/Math.max(.4,halfW),-1,1);p.hit={offset};p.speed=Math.max(.12,p.speed);
 }
 return p;
}
export function drivePose(p){return {x:p.x,z:p.z,yaw:p.yaw,speed:p.speed,steer:p.steer,steps:p.steps}}
export function packDrive(inputs,from=0,limit=180){
 const runs=[];for(const m of inputs.slice(0,limit)){const last=runs[runs.length-1];if(last&&last[0]===m&&last[1]<180)last[1]++;else runs.push([m,1])}return {from,runs};
}
export function validateDriveBatch(batch){
 if(!batch||!Number.isSafeInteger(batch.from)||batch.from<0||!Array.isArray(batch.runs)||!batch.runs.length||batch.runs.length>180)return null;
 let count=0;for(const r of batch.runs){if(!Array.isArray(r)||r.length!==2||!Number.isInteger(r[0])||r[0]<0||r[0]>15||!Number.isInteger(r[1])||r[1]<1||r[1]>180)return null;count+=r[1];if(count>180)return null;}
 return count;
}
export function applyLaunchBatch(p,batch,maxSteps){
 const count=validateDriveBatch(batch);if(count===null)throw Error('Invalid shuffleboard driving input.');
 if(batch.from>p.steps)throw Error('Driving input gap. Resync your turn.');
 if(batch.from+count<=p.steps)return p; // duplicate retry
 if(batch.from+count>maxSteps)throw Error('Driving input is ahead of the match clock.');
 let index=batch.from;
 for(const [mask,count] of batch.runs){for(let i=0;i<count;i++,index++){if(index<p.steps)continue;stepLaunchCar(p,mask);if(p.hit)return p}}
 return p;
}
