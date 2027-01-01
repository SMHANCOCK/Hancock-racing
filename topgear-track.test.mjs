import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {DUNSFOLD_POINTS,TOP_GEAR_WIDTH,DUNSFOLD_SECTORS,nearestDunsfoldProgress} from './topgear-track.js';
import {planCircuitBot} from './circuit-ai.js';
import {Room} from './online-relay/room-state.js';
import {validCircuitTrack} from './online-relay/circuit-launch-evidence.js';
import {OFFLINE_CUPS} from './offline-cup.js';
const n=DUNSFOLD_POINTS.length,wrap=t=>((t%1)+1)%1;
function sample(t){const f=wrap(t)*n,i=Math.floor(f),u=f-i,a=DUNSFOLD_POINTS[(i-1+n)%n],b=DUNSFOLD_POINTS[i],c=DUNSFOLD_POINTS[(i+1)%n],d=DUNSFOLD_POINTS[(i+2)%n];const p=[0,1].map(k=>.5*(2*b[k]+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u));return{x:p[0],z:p[1]}}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),samples=Array.from({length:600},(_,i)=>sample(i/600));
const delta=(b,a)=>wrap(b-a+.5)-.5;
test('registered UK figure-eight has correct direction, length and crossing branch continuity',()=>{
 const len=samples.reduce((l,p,i)=>l+dist(p,samples[(i+1)%600]),0);assert.ok(len>1250&&len<1600);
 const start=samples[0],early=samples[10];assert.ok(early.x<start.x);
 const crossings=[];
 for(let i=0;i<600;i++)for(let j=i+60;j<Math.min(i+540,600);j++)if(dist(samples[i],samples[j])<2)crossings.push([i,j]);
 assert.ok(crossings.length>0);
 for(const [a,b] of crossings){const near=samples[a];assert.ok(Math.abs(delta(nearestDunsfoldProgress(near,a/600,samples),a/600))<.035);assert.ok(Math.abs(delta(nearestDunsfoldProgress(near,b/600,samples),b/600))<.035)}
 let guess=0,lap=0,flags=DUNSFOLD_SECTORS.map(()=>false);
 for(let i=1;i<=1200;i++){const prev=guess;guess=nearestDunsfoldProgress(samples[i%600],guess,samples);assert.ok(Math.abs(delta(guess,prev))<.012);assert.ok(Math.abs(delta(guess,i/600))<.012);
  for(let k=0;k<flags.length;k++)if(!flags[k]&&prev<=DUNSFOLD_SECTORS[k]&&guess>=DUNSFOLD_SECTORS[k]&&(k===0||flags[k-1]))flags[k]=true;
  if(prev>.925&&guess<.075){assert.ok(flags.every(Boolean));flags.fill(false);lap++}
 }
 assert.equal(lap,2);
});
test('single-player AI follows the same tight runway route without projection jumps',()=>{
 const geometry={width:TOP_GEAR_WIDTH,length(t){return 1000*dist(sample(t-.0005),sample(t+.0005))},bend(t){const angle=v=>{const a=sample(v-.0002),b=sample(v+.0002);return Math.atan2(b.x-a.x,b.z-a.z)};const d=angle(t+.004)-angle(t-.004);return Math.atan2(Math.sin(d),Math.cos(d))}};
 const bots=[{t:.012,offset:-3,speed:0,lap:1,skill:1},{t:.010,offset:3,speed:0,lap:1,skill:1.04},{t:.006,offset:0,speed:0,lap:1,skill:.96}];let maxSpeed=0;
 for(let i=0;i<5400;i++){const next=bots.map(a=>planCircuitBot(a,bots,geometry,1/60,i/60));for(let j=0;j<bots.length;j++){assert.ok(Math.abs(delta(next[j].t,bots[j].t))<.020);assert.ok(Math.abs(next[j].offset)<TOP_GEAR_WIDTH/2);maxSpeed=Math.max(maxSpeed,next[j].speed);Object.assign(bots[j],next[j])}}
 assert.ok(bots.every(b=>b.lap>=3));assert.ok(maxSpeed>=55);
});
test('online relay allows Dunsfold standalone race and gates legacy peers; Sunset Cup unchanged',()=>{
 const profile={name:'A',car:'mx5',topgearCircuit:1,circuitContactVersion:1,circuitFinishView:1,rosterVersion:13,footballHandoff:1};
 const make=(old=false)=>{let t=10000;const r=new Room('TOPGEAR1',()=>t,{track:'topgear',laps:1,mode:'online'});r.register('a',profile,true);r.register('b',{...profile,name:'B',topgearCircuit:old?0:1});for(const k of ['a','b'])r.act(k,'ready',{ready:true,track:'topgear',laps:1});return {r,set:n=>t=n}};
 const old=make(true);assert.throws(()=>old.r.act('a','start'),/latest game link/);
 const c=make();const start=c.r.act('a','start');assert.equal(start.track,'topgear');assert.equal(start.phase,'race');assert.equal(start.circuitContacts,true);assert.equal(start.manualCircuitResults,true);
 c.set(start.startAt+20000);
 for(const k of ['a','b'])c.r.act(k,'poll',{round:c.r.round,state:{x:0,y:0,z:0,yaw:0,roll:0,progress:1,finished:true,vx:0,vz:0,circuitElapsed:20000,bestLap:20}});
 const lobby=c.r.act('a','continue');const final=c.r.act('b','continue');assert.equal(final.phase,'lobby');
 assert.ok(validCircuitTrack('topgear'));assert.deepEqual(OFFLINE_CUPS[0].events,['sunset','london','cliff','motorway','football']);
 const server=readFileSync('online-relay/leaderboards.js','utf8');assert.match(server,/TRACKS=new Set\(\['sunset','london','cliff','topgear','heathfield'\]\)/);
});
