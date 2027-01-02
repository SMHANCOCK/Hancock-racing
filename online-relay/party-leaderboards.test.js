import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {FamilyRoom} from './worker.js';import {LeaderboardStore,leaderboardRoute} from './leaderboards.js';import {completedOnlineEntries} from './account-membership.js';
const players=[{id:'a',accountId:'id-a',accountUsername:'Alice',car:'mini',slot:0},{id:'b',accountId:'id-b',accountUsername:'Bob',car:'focus',slot:1},{id:'c',accountId:'id-c',accountUsername:'Cara',car:'fiesta',slot:2},{id:'d',name:'Guest',car:'mx5',slot:3}];
const room=track=>({mode:'online',phase:'race',track,round:1,returnAt:1000,players:new Map(players.map(p=>[p.id,{...p}]))});
const fixtures={shuffleboard:{finished:true,winner:'red',teams:{red:['a','b'],blue:['c','d']}},bombtag:{finished:true,winner:'b',cars:[{id:'b',alive:true,place:1}]},bowling:{finished:true,order:['a','b','c','d','bot'],frames:{a:[...Array.from({length:9},()=>[10]),[10,10,10]],b:Array.from({length:10},()=>[6,2]),c:Array.from({length:10},()=>[9,0]),d:Array.from({length:10},()=>[9,0]),bot:[...Array.from({length:9},()=>[10]),[10,10,10]]},lanes:Object.fromEntries(['a','b','c','d','bot'].map(id=>[id,{finished:true,frame:10}])),disconnected:[]}};
const matchKey={shuffleboard:'shuffleMatch',bombtag:'bombMatch',bowling:'bowlingMatch'};
test('online party records use authoritative completed outcomes, not bots, guests, disconnected racers or unfinished lanes',()=>{
 for(const track of Object.keys(fixtures)){const r=room(track),key=matchKey[track];r[key]=structuredClone(fixtures[track]);assert.deepEqual(completedOnlineEntries({...r,mode:'lan'}),[]);assert.deepEqual(completedOnlineEntries({...r,phase:'lobby'}),[]);assert.deepEqual(completedOnlineEntries({...r,returnAt:0}),[]);r[key].finished=false;assert.deepEqual(completedOnlineEntries(r),[]);r[key].finished=true;
  if(track==='shuffleboard')assert.deepEqual(completedOnlineEntries(r).map(e=>[e.accountId,e.value]),[['id-a',1],['id-b',1]]);
  if(track==='bombtag')assert.deepEqual(completedOnlineEntries(r).map(e=>[e.accountId,e.value]),[['id-b',1]]);
  if(track==='bowling'){assert.deepEqual(completedOnlineEntries(r).map(e=>[e.accountId,e.value]),[['id-a',300],['id-b',80],['id-c',90]]);r[key].lanes.a.frame=9;assert.ok(!completedOnlineEntries(r).some(e=>e.accountId==='id-a'));r[key].lanes.a.frame=10;}
  r.players.get('b').disconnected=true;assert.ok(!completedOnlineEntries(r).some(e=>e.accountId==='id-b'));
 }
 const r=room('bombtag');r.bombMatch={finished:true,winner:'bot',cars:[{id:'bot',alive:true,place:1,bot:true}]};assert.deepEqual(completedOnlineEntries(r),[]);
});
test('real FamilyRoom persists each finished online party game once; SQLite ranks and career reflect total wins and highest score',async()=>{
 const db=new DatabaseSync(':memory:');const sql={exec(q,...args){const stmt=db.prepare(q),rows=stmt.columns().length?stmt.all(...args):(stmt.run(...args),[]);rows.toArray=()=>rows;return rows}};const ctx={storage:{sql,transactionSync(fn){db.exec('BEGIN');try{const v=fn();db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}}}};const env={};const leader=new LeaderboardStore(ctx,env);env.LEADERBOARDS={idFromName:n=>n,get:()=>({fetch:(req,init)=>leader.fetch(typeof req==='string'?new Request(req,init):req)})};
 const pending=[];const relay=new FamilyRoom({waitUntil:p=>pending.push(p)},env);for(const track of Object.keys(fixtures)){relay.room=room(track);relay.room[matchKey[track]]=structuredClone(fixtures[track]);relay.persistCompletedResults();relay.persistCompletedResults();await Promise.all(pending.splice(0));relay.persistCompletedResults();await Promise.all(pending.splice(0));}
 relay.room=room('bowling');relay.room.bowlingMatch=structuredClone(fixtures.bowling);relay.room.bowlingMatch.frames.a=Array.from({length:10},()=>[8,1]);relay.room.bowlingMatch.frames.b=Array.from({length:10},()=>[9,0]);relay.persistCompletedResults();await Promise.all(pending.splice(0));
 async function list(cat){const r=await leaderboardRoute(new Request('https://relay.test/v1/leaderboards?category='+cat),env);assert.equal(r.status,200);return (await r.json()).entries.map(e=>[e.username,e.value]);}
 assert.deepEqual((await list('shuffleboard_online_wins')).sort(),[['Alice',1],['Bob',1]]);assert.deepEqual(await list('bombtag_online_wins'),[['Bob',1]]);assert.equal((await list('bowling_online_high_score'))[0][1],300);
 const career=await (await leader.fetch(new Request('https://leaderboards.internal/career?accountId=id-b'))).json();assert.deepEqual(career.records.map(e=>[e.category,e.value]),[['bombtag_online_wins',1],['bowling_online_high_score',90],['shuffleboard_online_wins',1]]);
 const before=db.prepare('SELECT COUNT(*) n FROM events').get().n;
 const attempted=await leader.fetch(new Request('https://leaderboards.internal/record',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:'spoof',entries:[{accountId:'id-a',username:'Alice',category:'bowling_online_high_score',value:300}],server:false})}));assert.equal(attempted.status,400);assert.equal(db.prepare('SELECT COUNT(*) n FROM events').get().n,before);
 db.close();
});
