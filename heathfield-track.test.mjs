import test from 'node:test';import assert from 'node:assert/strict';
import {HEATHFIELD_POINTS,HEATHFIELD_LENGTH,HEATHFIELD_ALLEY,HEATHFIELD_SECTORS,heathfieldFrame,heathfieldWidth,heathfieldCenterLimit,heathfieldTwoLane,heathfieldElevation} from './heathfield-route.js';
import {ROAD_COLLISION_DIMS} from './vehicle-scale.js';
import {planCircuitBot} from './circuit-ai.js';
import {Room} from './online-relay/room-state.js';
import {validCircuitTrack} from './online-relay/circuit-launch-evidence.js';
import {OFFLINE_CUPS} from './offline-cup.js';
import fs from 'node:fs';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=t=>((t%1)+1)%1;
test('Heathfield is a smooth closed loop with genuine climbs, downhill and tight two-car width',()=>{
 assert.ok(HEATHFIELD_POINTS.length>=80&&HEATHFIELD_LENGTH>1000);
 let min=Infinity,max=-Infinity,up=0,down=0;for(let i=0;i<1200;i++){
  const f=heathfieldFrame(i/1200);min=Math.min(min,f.p.y);max=Math.max(max,f.p.y);up=Math.max(up,f.grade);down=Math.min(down,f.grade);assert.ok(Math.abs(f.grade)<.13);assert.ok(heathfieldWidth(i/1200)>=5.9-1e-8)
 }
 assert.ok(max-min>20&&up>.045&&down<-.045);
 assert.ok(dist(heathfieldFrame(0).p,heathfieldFrame(1).p)<1e-8);
 const alley=(HEATHFIELD_ALLEY.entry+HEATHFIELD_ALLEY.exit)/2,w=heathfieldWidth(alley),limit=heathfieldCenterLimit(alley),dim=Object.values(ROAD_COLLISION_DIMS).map(x=>x[0]*1.155),largest=Math.max(...dim),smallest=Math.min(...dim);
 assert.equal(w,5.9);assert.ok(2*limit>largest+.25);assert.ok(w>largest*2+.40);assert.ok(heathfieldTwoLane(alley));assert.ok(heathfieldWidth(.03)>10);
 assert.ok(HEATHFIELD_SECTORS.every((t,i)=>i===0||t>HEATHFIELD_SECTORS[i-1]));
 console.log('Street elevation range:',min.toFixed(1),max.toFixed(1),'rise',up.toFixed(3),'fall',down.toFixed(3),'largest width',largest.toFixed(2),'two-car center bounds',limit)
});
test('four bots can hold two lines and clear the wooded section without crossing a fence',()=>{
 const geometry={width:heathfieldWidth,twoLane:heathfieldTwoLane,centerLimit:heathfieldCenterLimit,length:t=>dist(heathfieldFrame(t-.0005).p,heathfieldFrame(t+.0005).p)*1000,bend:t=>{const a=heathfieldFrame(t-.004).tan,b=heathfieldFrame(t+.004).tan;return Math.atan2(a.x*b.z-a.z*b.x,a.x*b.x+a.z*b.z)}};
 const bots=Array.from({length:4},(_,i)=>({id:'b'+i,t:HEATHFIELD_ALLEY.entry+.005-Math.floor(i/2)*.006,offset:(i%2?1:-1)*1.46,speed:20,lap:1,skill:1,angle:0}));
 let paired=0,exit=0;
 for(let i=0;i<1800;i++){const plans=bots.map(b=>planCircuitBot(b,bots,geometry,1/60,i/60));bots.forEach((b,j)=>Object.assign(b,plans[j]));
  for(const b of bots)assert.ok(Math.abs(b.offset)<=heathfieldCenterLimit(b.t)+1e-6);
  if(heathfieldTwoLane(bots[0].t)&&heathfieldTwoLane(bots[1].t)&&Math.abs(bots[0].t-bots[1].t)<.004&&Math.abs(bots[0].offset-bots[1].offset)>2.5)paired++;
  if(bots.every(b=>b.t>HEATHFIELD_ALLEY.clear&&b.t<.95)){exit=i;break;}
 }
 assert.ok(exit>0);assert.ok(paired>60,'two cars remain beside each other for at least a second');
 console.log('two-line steps',paired,'all four cleared in',exit/60,'s');
});
test('the widest cars can be positioned side by side without a contact or fence overlap',async()=>{
 const {CIRCUIT_DIMS,circuitOverlap}=await import('./circuit-contact.js');
 const biggest=Object.entries(ROAD_COLLISION_DIMS).sort((a,b)=>b[1][0]-a[1][0])[0],size=biggest[1][0]*1.155;
 const offsets=[-1.57,1.57];
 for(let t=HEATHFIELD_ALLEY.entry+.001;t<HEATHFIELD_ALLEY.exit-.001;t+=.001){
  const f=heathfieldFrame(t),yaw=Math.atan2(f.tan.x,f.tan.z);
  for(const [car,w] of [[biggest[0],size],['original',CIRCUIT_DIMS.original[0]*1.155]]){
   const cars=offsets.map((offset,id)=>({id,car,x:f.p.x+f.normal.x*offset,z:f.p.z+f.normal.z*offset,y:0,yaw}));
   assert.ok(offsets.every(o=>Math.abs(o)<=heathfieldCenterLimit(t)));
   assert.ok(!circuitOverlap(cars[0],cars[1]),car);
   assert.ok(Math.abs(offsets[0])+w/2<heathfieldWidth(t)/2+.28,'wheels and body fit inside the timber fences even with the largest visual car');
  }
 }
});
test('Heathfield room capability, registration, elevated positions and four-player result return',()=>{
 let now=10000;const cfg={track:'heathfield',laps:1,mode:'online'},feature={name:'Driver',car:'mx5',heathfieldCircuit:3,circuitContactVersion:1,circuitFinishView:1,rosterVersion:13};
 const old=new Room('HEATHOLD',()=>now,cfg);old.register('a',feature,true);old.register('b',{...feature,heathfieldCircuit:2});for(const k of ['a','b'])old.act(k,'ready',{ready:true,track:'heathfield',laps:1});assert.throws(()=>old.act('a','start'),/latest game link/);
 const room=new Room('HEATHNEW',()=>now,cfg);for(let i=0;i<4;i++)room.register('p'+i,{...feature,name:'Test '+i},i===0);for(let i=0;i<4;i++)room.act('p'+i,'ready',{ready:true,track:'heathfield',laps:1});const start=room.act('p0','start');assert.equal(start.track,'heathfield');assert.equal(start.circuitContacts,true);assert.equal(start.players.length,4);
 now=start.startAt+1500;const f=heathfieldFrame(.40);assert.ok(f.p.y>10);
 const pose={x:f.p.x,y:f.p.y,z:f.p.z,yaw:0,roll:0,progress:.40,vx:0,vz:20,circuitElapsed:1500};room.act('p0','poll',{round:start.round,state:pose});room.act('p1','poll',{round:start.round,state:{...pose,z:pose.z+1,vz:0}});assert.ok(room.circuitContactState.events.length>0,'contact is enabled at hill elevation');
 now+=20000;for(let i=0;i<4;i++)room.act('p'+i,'poll',{round:start.round,state:{...pose,progress:1,finished:true}});for(let i=0;i<4;i++)room.act('p'+i,'continue');const next=room.act('p0','poll');assert.equal(next.phase,'lobby');assert.equal(next.track,'heathfield');assert.ok(validCircuitTrack('heathfield'));assert.deepEqual(OFFLINE_CUPS[0].events,['sunset','london','cliff','motorway','football']);
});
test('Heathfield public road geometry retains all four-arm junctions, actual road order and realistic grades',async()=>{
 const {HEATHFIELD_SECTIONS:s,HEATHFIELD_JUNCTIONS:j,heathfieldMainRoad}=await import('./heathfield-route.js');
 const mainDrop=heathfieldFrame(.99).p.y-heathfieldFrame(s.firwood-.02).p.y;
 const estateRise=heathfieldFrame(s.alleyEntry-.01).p.y-heathfieldFrame(s.firwood+.02).p.y;
 assert.ok(mainDrop>9&&estateRise>12,'main road descends and Firwood Rise ascends');
 assert.ok(heathfieldWidth(.12)>=16&&heathfieldWidth(.34)<12&&heathfieldWidth(.45)<6.1);
 assert.ok(heathfieldMainRoad(.10)&&!heathfieldMainRoad(.34));
 assert.ok((s.alleyEntry-s.firwood)*HEATHFIELD_LENGTH>190,'substantial housing estate before twitten');
 const alleyLength=(HEATHFIELD_ALLEY.exit-HEATHFIELD_ALLEY.entry)*HEATHFIELD_LENGTH;
 assert.ok(alleyLength>75&&alleyLength<100,'actual short footpath');
 const hks=j.find(k=>k.id==='hks'),fir=j.find(k=>k.id==='firwood'),estate=j.find(k=>k.id==='estate'),alley=j.find(k=>k.id==='alley');
 assert.equal(hks.arms.length,4);assert.equal(fir.arms.length,2);assert.equal(estate.arms.length,1);assert.equal(alley.arms.length,1);
 for(const junction of j)for(const branch of junction.arms){
  assert.ok(Math.hypot(branch.points[0][0]-junction.point[0],branch.points[0][1]-junction.point[1])<.1,'branch begins at junction center');
  assert.ok(branch.points.length>=3&&branch.width>=9);
 }
 assert.ok(hks.arms.find(a=>a.name==='Burwash Road').points.at(-1)[0]>hks.point[0]+100);assert.ok(hks.arms.find(a=>a.name==='A265 west connector').points.at(-1)[0]<hks.point[0]-40);
 assert.ok(hks.arms.find(a=>a.name==='Tower Street').points.at(-1)[1]>hks.point[1]+50);
 assert.ok(hks.arms.find(a=>a.name==='Marklye Lane').points.at(-1)[1]<hks.point[1]-100);
 console.log('Route topology:',HEATHFIELD_LENGTH.toFixed(0),'m; estate',((s.alleyEntry-s.firwood)*HEATHFIELD_LENGTH).toFixed(0),'m; twitten',alleyLength.toFixed(0),'m');
});
test('Four AI racers complete a full lap through both main junctions and the wooded ascent',()=>{
 const geometry={width:heathfieldWidth,twoLane:heathfieldTwoLane,centerLimit:heathfieldCenterLimit,length:t=>dist(heathfieldFrame(t-.0005).p,heathfieldFrame(t+.0005).p)*1000,bend:t=>{const a=heathfieldFrame(t-.004).tan,b=heathfieldFrame(t+.004).tan;return Math.atan2(a.x*b.z-a.z*b.x,a.x*b.x+a.z*b.z)}};
 const bots=Array.from({length:4},(_,i)=>({t:.03-i*.008,offset:(i%2?1:-1)*2,speed:0,lap:1,skill:1,angle:0}));
 let finish=0;
 for(let i=0;i<7200;i++){const plans=bots.map(b=>planCircuitBot(b,bots,geometry,1/60,i/60));bots.forEach((b,j)=>Object.assign(b,plans[j]));
  for(const b of bots){assert.ok(Number.isFinite(b.t));assert.ok(Math.abs(b.offset)<=heathfieldCenterLimit(b.t)+1e-6);}
  if(bots.every(b=>b.lap>=2)){finish=i/60;break;}
 }
 assert.ok(finish>20&&finish<90,'all four AI cars finish');console.log('Full four-AI lap completed',finish.toFixed(2),'s');
});
