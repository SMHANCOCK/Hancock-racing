import test from 'node:test';import assert from 'node:assert/strict';
import {drawEventCupEvents,EVENT_CUP_TRACKS} from './event-cup.js';
import {eventCupRoulettePlan} from './event-cup-roulette.js';
import {cupEventSchedule} from './tournament-ui.js';
test('each random draw reveals the server-selected event with no previous event in the reel',()=>{
 const keys=new Set();
 for(let a=0;a<4;a++)for(let b=0;b<3;b++)for(let c=0;c<2;c++){
  const random=[(a+.1)/4,(b+.1)/3,(c+.1)/2],events=drawEventCupEvents(()=>random.shift()),cupId=a+'-'+b+'-'+c;
  for(let i=0;i<3;i++){
   const t={cupId,cupType:'event',phase:i?'ready':'setup',events,index:i,completed:i},room={code:'ROOM0001',phase:'lobby',tournament:t};
   const p=eventCupRoulettePlan(room);assert.equal(p.selected,events[i].track);assert.equal(p.tiles[p.stop],p.selected);assert.equal(p.remaining.length,4-i);
   assert.ok(p.stop>p.start);assert.deepEqual(new Set(p.tiles),new Set(EVENT_CUP_TRACKS.filter(id=>!events.slice(0,i).some(e=>e.track===id))));
   assert.equal(eventCupRoulettePlan({...room,you:'guest'}).key,p.key);assert.ok(!keys.has(p.key));keys.add(p.key);
   const list=cupEventSchedule(t);assert.equal(list[i].id,events[i].track);assert.ok(list.slice(i+1).every(e=>e.id==='mystery'&&e.name==='Mystery event'));
   assert.equal(eventCupRoulettePlan({...room,phase:'race'}),null);
   assert.equal(eventCupRoulettePlan({...room,tournament:{...t,finished:true}}),null);
  }
 }
 assert.equal(keys.size,72);assert.equal(eventCupRoulettePlan({phase:'lobby',tournament:{cupType:'sunset'}}),null);
});
