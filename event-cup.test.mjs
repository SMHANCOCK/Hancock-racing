import test from 'node:test';import assert from 'node:assert/strict';
import {drawEventCupEvents,EVENT_CUP_TRACKS,cupBadge,cupName} from './event-cup.js';
import {tournamentEvents} from './online-relay/tournament.js';
import {createOfflineCup,readyOfflineCup,beginOfflineCup,recordOfflineCup,advanceOfflineCup,offlineCupTournament,cupEventURL} from './offline-cup.js';
import {createBowlingMatch} from './bowling-engine.js';
import {createBombTag} from './bomb-tag-engine.js';
import {createShuffleMatch} from './shuffleboard-engine.js';
import {partyCupRows} from './party-cup.js';
import {cupEventSchedule,cupEventLabel} from './tournament-ui.js';
test('draw is uniform across Fisher Yates permutations and never repeats an event',()=>{
 const choices=new Set();for(let a=0;a<4;a++)for(let b=0;b<3;b++)for(let c=0;c<2;c++){const random=[(a+.1)/4,(b+.1)/3,(c+.1)/2];const events=drawEventCupEvents(()=>random.shift());assert.equal(events.length,3);assert.equal(new Set(events.map(v=>v.track)).size,3);assert.ok(events.every(v=>EVENT_CUP_TRACKS.includes(v.track)&&v.laps===1));choices.add(events.map(e=>e.track).join(','));assert.deepEqual(tournamentEvents(events,'event'),events)}assert.equal(choices.size,24);
 assert.throws(()=>tournamentEvents(['football','football','bowling'],'event'),/different/);assert.throws(()=>tournamentEvents(['football','bowling'],'event'),/exactly three/);assert.throws(()=>tournamentEvents(['football','bowling','sunset'],'event'),/valid/);
});
test('offline Event Cup uses saved garage roster, real match rankings, paired teams and stable idempotent results',()=>{
 const cup=createOfflineCup({name:'Steve',car:'fiesta'},'event','test');assert.equal(cup.events.length,3);cup.events=['bowling','shuffleboard','bombtag'].map(track=>({track,laps:1}));
 const p=cup.players,ids=p.map(v=>v.id);
 for(const [i,track] of cup.events.map(e=>e.track).entries()){
  assert.ok(readyOfflineCup(cup,true));assert.ok(beginOfflineCup(cup));let m;
  if(track==='bowling'){m=createBowlingMatch(p);m.finished=true;for(let j=0;j<4;j++)m.frames[ids[j]]=Array.from({length:10},()=>[7-j,1]);}
  if(track==='shuffleboard'){m=createShuffleMatch(p);m.finished=true;m.winner='red';m.scores={red:14,blue:8}}
  if(track==='bombtag'){m=createBombTag(p,0,1);m.finished=true;m.winner=ids[0];m.cars.forEach((c,j)=>c.place=j+1)}
  const {rows,extra}=partyCupRows(track,m,p);assert.ok(recordOfflineCup(cup,track,rows,extra));assert.equal(recordOfflineCup(cup,track,rows,extra),false);
  assert.match(cupEventURL(cup,'https://example.com/play.html'),new RegExp(track==='bombtag'?'bomb-tag.html':track==='bowling'?'car-bowling.html':'car-shuffleboard.html'));
  if(i<2)assert.ok(advanceOfflineCup(cup));
 }
 const t=offlineCupTournament(cup);assert.equal(t.cupType,'event');assert.equal(t.finished,true);assert.deepEqual(t.standings.map(v=>v.points),[30,18,16,8]);assert.deepEqual(t.winners,[ids[0]]);assert.equal(cupName(t),'Event Cup');assert.match(cupBadge(t),/event-cup-logo/);assert.equal(cupEventLabel(t),'EVENT CUP · EVENT 3 / 3');assert.deepEqual(cupEventSchedule(t).map(e=>e.detail),['10 frames','First to 14','Last car standing']);
});
