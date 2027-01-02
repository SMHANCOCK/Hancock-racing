import test from 'node:test';import assert from 'node:assert/strict';
import {FamilyRoom} from './worker.js';import {TournamentSeries} from './tournament.js';
const A='00000000-0000-4000-8000-000000000001',B='00000000-0000-4000-8000-000000000002';
test('Event Cup actual authoritative completed ranking saves only the human winner, privately, once and with no Sunset unlock',async()=>{
 const grants=[],pending=[];const env={ACCOUNTS:{idFromName:n=>n,get:()=>({fetch:async req=>{const d=await req.json();assert.equal(new URL(req.url).pathname,'/grant');grants.push(d);return Response.json({ok:true,profile:{id:d.accountId,unlocks:[],cupWins:0,eventCupWins:1}})}})}};
 const relay=new FamilyRoom({waitUntil:p=>pending.push(p)},env);
 const p=[{id:'a',name:'Alice',accountId:A},{id:'b',name:'Bob',accountId:B},{id:'c',name:'Guest'}];
 relay.room={mode:'online',phase:'race',track:'bombtag',returnAt:1000,players:new Map(p.map(x=>[x.id,x]))};
 const cup=new TournamentSeries(['football','bowling','bombtag'],'event');relay.tournament=cup;
 cup.members=new Map(p.map((x,i)=>[x.id,{id:x.id,name:x.name,points:[28,18,14][i],withdrawn:false}]));
 cup.phase='results';cup.results=[{},{}];relay.persistCompletedResults();await Promise.all(pending.splice(0));assert.equal(grants.length,0);
 cup.phase='complete';cup.results.push({});cup.index=2;relay.persistCompletedResults();relay.persistCompletedResults();await Promise.all(pending.splice(0));relay.persistCompletedResults();await Promise.all(pending.splice(0));
 assert.deepEqual(grants,[{accountId:A,cupResultId:cup.cupId,cupType:'event'}]);assert.deepEqual(relay.cupRewards.get(cup).get('a'),{eventCupWin:true});assert.equal(relay.cupRewards.get(cup).has('b'),false);
 const stopped=new TournamentSeries(['football','bowling','bombtag'],'event');stopped.phase='complete';stopped.results=[{},{}];stopped.reason='not-enough-racers';relay.tournament=stopped;relay.persistCompletedResults();await Promise.all(pending.splice(0));assert.equal(grants.length,1);
});
