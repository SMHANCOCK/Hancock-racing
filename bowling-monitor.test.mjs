import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {bowlingMonitorModel,bowlingSplit,bowlingMonitorEvent,MONITOR_EVENT_MS,MONITOR_REPLAY_EVENT_MS,paintBowlingScoreboard,paintBowlingCelebration} from './bowling-monitor.js';
import {newPins,BOWLING_REVEAL_MS,bowlingScore} from './bowling-engine.js';
const rack=newPins(),leave=(...ids)=>({before:rack,fallen:rack.filter(p=>!ids.includes(p.id)).map(p=>p.id),at:1000,serial:4});
test('monitor uses authoritative official frame marks, pending bonuses, tenth-frame balls and total',()=>{
 const frames=[[10],[7,3],[8,1],[],[],[],[],[],[],[10,10,10]],m=bowlingMonitorModel({name:'STEVE',lane:2,frame:3,frames});
 assert.deepEqual(m.marks.slice(0,3),[['X'],['7','/'],['8','1']]);assert.equal(m.totals[0],20);assert.equal(m.totals[1],38);assert.equal(m.totals[2],47);assert.deepEqual(m.marks[9],['X','X','X']);assert.equal(m.total,bowlingScore(frames).total);
});
test('actual split definitions: 7-10, 3-10 and 5-6; not a one-pin spare, headpin leave or a cluster',()=>{
 for(const pins of [[7,10],[3,10],[5,6]])assert.equal(bowlingSplit(leave(...pins)),true);
 for(const pins of [[7],[1,10],[2,4,7],[4,7,8]])assert.equal(bowlingSplit(leave(...pins)),false);
 assert.equal(bowlingSplit({...leave(7,10),before:rack.slice(1)}),false);
});
test('result art appears only after the shot reveal and always restores the correct lane score',()=>{
 const t=1000+BOWLING_REVEAL_MS;
 for(const [shot,kind] of [[{...leave(),strike:true},'strike'],[{...leave(),spare:true},'spare'],[leave(7,10),'split']]){
  assert.equal(bowlingMonitorEvent(shot,t-1),null);assert.equal(bowlingMonitorEvent(shot,t).kind,kind);
  assert.equal(bowlingMonitorEvent(shot,t+MONITOR_EVENT_MS),null);
  const f=fs.readFileSync(new URL('./bowling-monitor-'+kind+'.webp',import.meta.url));assert.equal(f.subarray(8,12).toString(),'WEBP');assert.ok(f.length<100000);
 }
 assert.equal(bowlingMonitorEvent(leave(7),t),null);
 const replay={...leave(),strike:true,replay:true};assert.equal(bowlingMonitorEvent(replay,t+MONITOR_EVENT_MS).kind,'strike');assert.equal(bowlingMonitorEvent(replay,t+MONITOR_REPLAY_EVENT_MS),null);
});
test('all four displays share actual lane frame scores and limited event texture refreshes',()=>{
 const src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');
 assert.match(src,/for\(const \[i,x\] of LANE_X.entries\(\)\)/);assert.match(src,/frames=visibleFrames\[id\]\|\|\[\]/);assert.match(src,/nowMs-lastHallAnimation>=125/);assert.match(src,/if\(key===screen.key\)continue/);
 const calls=[],g=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:()=>({width:40}),fillText:(...args)=>calls.push(args[0]),drawImage:()=>calls.push('art')},{get:(obj,k)=>k in obj?obj[k]:()=>{}});
 paintBowlingScoreboard(g,bowlingMonitorModel({name:'STEVE',lane:2,frame:2,frames:[[10],[7,3]]}));
 assert.ok(calls.includes('STEVE')&&calls.includes('X')&&calls.includes('/')&&calls.includes('20'));
 paintBowlingCelebration(g,{kind:'strike',elapsed:400},{complete:true,naturalWidth:768});assert.ok(calls.includes('art'));
});

test('shared lane TV includes every player and real score, while individual HUD keeps its own card',async()=>{
 const {paintBowlingSharedScoreboard}=await import('./bowling-monitor.js');
 const calls=[],g=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:()=>({width:40}),fillText:(...args)=>calls.push(args[0]),drawImage(){}},{get:(obj,k)=>k in obj?obj[k]:()=>{}});
 const models=['STEVE','EDITH','EVIE','JOSIE'].map((name,i)=>bowlingMonitorModel({name,lane:i+1,frame:2,frames:[[i+2,3]]}));
 paintBowlingSharedScoreboard(g,models);for(const m of models){assert.ok(calls.includes(m.name));assert.ok(calls.includes(String(m.total)))}
 const src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');assert.match(src,/paintBowlingSharedScoreboard\(sharedScoreCanvas/);assert.match(src,/paintBowlingScoreboard\(hud.getContext\('2d'\),ownRow.model\)/);
});
