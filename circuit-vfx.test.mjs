import assert from 'node:assert/strict';
import {makeCircuitVfxState,raceVfxFlags,sampleRaceVfx} from './circuit-vfx.js';
import {Room} from './online-relay/room-state.js';
import {Room as LocalRoom} from './garage-transport.js';
import {pushPose,samplePose} from './lan-motion.js';
import {createOnlineMotion,pushOnlinePose,sampleOnlinePose} from './online-motion.js';
let p={speed:40,vfxBoost:true,vfxDrifting:false,vfxBraking:false};
assert.deepEqual(raceVfxFlags(p),{boost:true,drifting:false,braking:false});assert(!raceVfxFlags(p,true).boost);assert(!raceVfxFlags({...p,speed:0}).boost);assert(!raceVfxFlags({...p,cliffFalling:1}).boost);
const v=makeCircuitVfxState(),a={id:'a',x:0,z:10,y:0,yaw:0,half:.9,rear:1.2,boost:true,drifting:false,braking:false,vx:0,vz:40};
v.step(.03,[a]);v.step(.03,[{...a,z:11.2}]);const trails=v.drivers.get('a').ribbon;assert.equal(trails.length,2);assert(trails[0].left.x<0&&trails[0].right.x>0&&trails[0].left.z<10);
for(let j=0;j<30;j++)v.step(.03,[{...a,z:12+j*.9,boost:false}]);assert.equal(v.drivers.get('a').ribbon.length,0);
v.step(.03,[{...a,z:40,boost:false,drifting:true}]);assert.equal(v.smoke.length,2);assert(v.smoke.every(p=>p.kind==='skid'));
v.step(.03,[{...a,z:41,boost:false,braking:true}]);assert(v.smoke.some(p=>p.kind==='brake'));
for(let j=0;j<60;j++)v.step(.03,Array.from({length:4},(_,i)=>({...a,id:i,z:42+j,boost:true,braking:true})));assert(v.smoke.length<=120);assert([...v.drivers.values()].every(d=>d.ribbon.length<=14));
v.step(.03,[{...a,id:0,z:999,boost:false}]);assert.equal(v.smoke.length,0);v.reset();assert.equal(v.drivers.size,0);
let out={braking:true};assert.deepEqual(sampleRaceVfx(out,{boost:true},0,1000),{braking:false,boost:false,drifting:false});
const pose={x:0,y:0,z:0,yaw:0,roll:0,progress:0,boost:false,braking:true,drifting:false,sampleAt:1000};
const h=[];pushPose(h,pose,1000);pushPose(h,{...pose,z:2,braking:false,drifting:true,sampleAt:1100},1100);
assert(samplePose(h,1065,{}).braking);assert(samplePose(h,1165,{}).drifting);assert(!samplePose(h,2000,{}).drifting);
const m=createOnlineMotion();pushOnlinePose(m,pose,1010);pushOnlinePose(m,{...pose,z:2,braking:false,drifting:true,sampleAt:1100},1110);
assert(sampleOnlinePose(m,1120,{}).braking);assert(!sampleOnlinePose(m,2000,{}).braking);
for(const R of [Room,LocalRoom]){
 let now=1000;const room=new R('CIRCUIT1',()=>now,{mode:'online',track:'sunset',laps:1,maxPlayers:2});
 for(const [key,name] of [['a','Steve'],['b','Guest']]){room.register(key,{name,car:'mini',color:'#c42128'},key==='a');room.act(key,'ready',{ready:true,track:'sunset',laps:1})}
 room.act('a','start');now=room.startAt+500;
 room.act('a','poll',{round:room.round,state:pose});let snapshot=room.snapshot('b');let received=snapshot.players.find(p=>p.name==='Steve').state;assert(received.braking&&!received.drifting);
 room.act('a','poll',{round:room.round,state:{...pose,boost:true,braking:'true',drifting:true}});snapshot=room.snapshot('b');received=snapshot.players.find(p=>p.name==='Steve').state;assert(received.boost&&received.drifting&&!received.braking);
}
console.log('PASS paired tyre origins, blue burst expiry, smoke caps and teleport cleanup, genuine flags, stale/legacy handling, local/Worker relay flags.');
