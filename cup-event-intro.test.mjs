import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cupEventIntroModel} from './cup-event-intro.js';
const events=['sunset','london','cliff','motorway','football'].map(track=>({track,laps:3}));
test('Cup preview derives the real round and type from the relay schedule',()=>{
 for(const [i,event] of events.entries()){
  const room={code:'TESTCUP',round:i+1,phase:event.track==='football'?'match':'race',duration:180,tournament:{phase:'event',index:i,events}};
  const v=cupEventIntroModel(room,6);
  assert.equal(v.index,i);assert.equal(v.total,5);assert.equal(v.track,event.track);assert.ok(v.name&&v.art&&v.type&&v.detail);
  assert.equal(cupEventIntroModel(room,3),null);assert.equal(cupEventIntroModel(room,0),null);assert.equal(cupEventIntroModel(room,-1),null);
 }
 const short={phase:'race',tournament:{phase:'event',index:1,events:[{track:'football'},{track:'sunset',laps:1}]}};
 const v=cupEventIntroModel(short,5);assert.equal(v.total,2);assert.equal(v.detail,'1 LAP');
 assert.equal(cupEventIntroModel({phase:'race'},8),null);
 for(const phase of ['lobby','results'])assert.equal(cupEventIntroModel({...short,phase},8),null);
 for(const phase of ['ready','results','complete','setup'])assert.equal(cupEventIntroModel({...short,tournament:{...short.tournament,phase}},8),null);
});
test('All three modes use the shared pre-countdown card and server start timing',()=>{
 const f=n=>readFileSync(n,'utf8');
 const circuit=f('garage-client.js'),road=f('motorway-mayhem.html'),football=f('car-football.js');
 assert.match(circuit,/cupIntro.update\(state.room,seconds,state.active&&!state.finished\)/);
 assert.match(road,/cupIntro.update\(offlineMotorwayRoom\|\|onlineRoom,countdown,online\|\|!!offlineMotorwayCup\)/);
 assert.match(football,/cupIntro.update\(room,s.phase==='countdown'\?s.phaseTime:0,\(mode==='online'\|\|!!offlineFootballCup\)&&screen==='match'\)/);
 assert.match(f('online-relay/worker.js'),/if\(msg.action==='start'\)this.room.cupIntroSeconds=this.tournament\?3:0/);
 assert.match(f('online-relay/room-state.js'),/12000:4500\+1000\*\(this.cupIntroSeconds\|\|0\)/);
 assert.match(f('online-relay/football-room.js'),/this.match.phaseTime\+=this.cupIntroSeconds\|\|0/);
});
