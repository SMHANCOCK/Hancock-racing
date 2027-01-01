// Shared 60-Hz launch-lane car simulation. The same input batches drive the
// local prediction and the relay, so clients never choose puck velocity or
// directly submit a shot. Units are world metres and seconds.
import {roadCollisionDims} from './vehicle-scale.js';
import {BOARD} from './shuffleboard-engine.js?v=7';
export const SHUFFLE_DRIVE_VERSION=7, DRIVE_STEP=1/60;
export const DRIVE_KEYS=Object.freeze({LEFT:1,RIGHT:2,GAS:4,BRAKE:8});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function newLaunchCar(car='fiesta'){
 const [w,l]=roadCollisionDims(car),halfLength=l*.5;
 return {x:0,z:BOARD.launch-BOARD.radius-halfLength-BOARD.runup,yaw:0,speed:0,steer:0,width:w,length:l,steps:0,hit:null};
}
export function launchIntent(pose){
 const s=Math.max(0,pose.speed),offset=pose.hit?.offset??0;
 return {aim:clamp(offset*.58+(pose.hit?.yaw??0)*.85,-1,1),power:clamp(s/8.65,.05,1),spin:clamp(offset,-1,1)};
}
// Stationary arrows slide the car sideways; moving arrows steer. The
// actual rotated bumper offset determines spin; heading contributes to aim.
export function canAlignCar(p){return !!p&&!p.hit&&Math.abs(p.speed)<.08&&p.z<=BOARD.launch-p.length*.5-.25}
export function alignmentInfo(p){
 if(!p)return {valid:false,offset:0};
 const yaw=p.yaw||0,dx=-p.x,dz=BOARD.launch-p.z;
 const lateral=dx*Math.cos(yaw)-dz*Math.sin(yaw),forward=dx*Math.sin(yaw)+dz*Math.cos(yaw);
 return {valid:Math.abs(lateral)<=p.width*.5+BOARD.radius*.65,offset:clamp(lateral/Math.max(.4,p.width*.5),-1,1),forward};
}
export function stepLaunchCar(p,mask,dt=DRIVE_STEP){
 if(p.hit)return p;
 const steer=Number(!!(mask&DRIVE_KEYS.RIGHT))-Number(!!(mask&DRIVE_KEYS.LEFT)),gas=!!(mask&DRIVE_KEYS.GAS),brake=!!(mask&DRIVE_KEYS.BRAKE);
 const halfL=p.length*.5,halfW=p.width*.5,bx=Math.max(.2,BOARD.width/2-halfW-.06);
 if(!gas&&!brake&&steer&&canAlignCar(p)){
  p.speed=0;p.yaw=0;p.steer=0;p.x=clamp(p.x+steer*BOARD.alignSpeed*dt,-bx,bx);p.steps++;return p;
 }
 if(brake)p.speed=Math.max(-3.1,p.speed-(p.speed>0?11:5.0)*dt);
 else if(gas)p.speed=Math.min(9.1,p.speed+BOARD.accel*dt);
 else p.speed*=Math.exp(-dt*2.6);
 if(Math.abs(p.speed)<.012)p.speed=0;
 // Responsive but bounded arcade steering; letting go straightens the
 // car so short corrections remain easy on a narrow board.
 const travel=Math.min(1,Math.abs(p.speed)/1.1),target=steer*.48*travel;
 p.yaw+=(target-p.yaw)*(1-Math.exp(-dt*6.8));
 p.steer=steer*travel;
 if(Math.abs(p.yaw)<.0001)p.yaw=0;
 p.x+=Math.sin(p.yaw)*p.speed*dt;
 p.z+=Math.cos(p.yaw)*p.speed*dt;
 const zmin=BOARD.launchMin+halfL,zmax=BOARD.launch+3.5-halfL;
 const x=clamp(p.x,-bx,bx),z=clamp(p.z,zmin,zmax);
 if(x!==p.x||z!==p.z)p.speed*=.2;
 p.x=x;p.z=z;p.steps++;
 const contact=alignmentInfo(p);
 if(p.speed>.12&&contact.forward>=halfL-.36&&contact.forward<=halfL+BOARD.radius+.055&&contact.valid){
  p.hit={offset:contact.offset,yaw:p.yaw};p.speed=Math.max(.12,p.speed);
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
