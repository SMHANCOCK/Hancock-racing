import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCircuitLapRecords,lapMilliseconds,LAP_CATEGORY} from './circuit-lap-records.js';
const top=(username,value)=>[{username,value}];
test('strict PB, shared world benchmark, confirmed record priority and ties',()=>{
 const s=createCircuitLapRecords({personal:62000,username:'Steve',ranked:true});s.setBoard(top('Josie',55000));
 assert.equal(s.lap(64).personalBest,false);
 assert.deepEqual(s.lap(61),{ms:61000,runBest:true,personalBest:true,recordPace:false});
 assert.equal(s.award,'PERSONAL BEST');assert.equal(s.awardTime,61000);
 assert.equal(s.lap(55).recordPace,false);assert.equal(s.candidate,null);
 assert.equal(s.lap(54.999).recordPace,true);assert.equal(s.candidate,54999);
 assert.equal(s.confirm(top('Josie',54000),54999),false);
 assert.equal(s.confirm(top('STEVE',54999),54999),true);assert.equal(s.award,'TRACK RECORD');
 assert.equal(s.confirm(top('Steve',54999),54999),false);
 assert.equal(s.lap(54).recordPace,true);assert.equal(s.awardTime,54999);
 assert.equal(s.confirm(top('Steve',54000),54000),true);assert.equal(s.awardTime,54000);
});
test('empty board is a record opportunity, unavailable board and guests are not',()=>{
 const empty=createCircuitLapRecords({username:'New',ranked:true});empty.setBoard([]);assert.equal(empty.lap(45).recordPace,true);assert.ok(empty.confirm(top('New',45000),45000));
 const offline=createCircuitLapRecords({username:'New',ranked:true});offline.lap(45);assert.equal(offline.confirm(top('New',45000),45000),false);
 const guest=createCircuitLapRecords();guest.setBoard([]);assert.equal(guest.lap(45).recordPace,false);assert.equal(guest.award,'PERSONAL BEST');assert.equal(guest.candidate,null);
});
test('late personal benchmark, invalid lap and millisecond normalization',()=>{
 const s=createCircuitLapRecords();s.setPersonal(60000);s.setPersonal(65000);
 for(const v of [0,5,NaN,Infinity,-1,3601])assert.equal(lapMilliseconds(v),null);
 assert.equal(lapMilliseconds(60.0004),60000);
 assert.equal(s.lap(60.0004).personalBest,false);assert.equal(s.award,'');
 assert.equal(s.lap(59.8).personalBest,true);
});
test('all circuit modes use the validated crossing; only solo lap submissions, online stays relay-owned',()=>{
 const index=readFileSync('index.html','utf8'),client=readFileSync('garage-client.js','utf8'),membership=readFileSync('online-relay/account-membership.js','utf8');
 assert.equal(LAP_CATEGORY,'circuit_best_lap');
 assert.match(index,/boardStartRun\(m\);mode=m/);
 assert.match(index,/p\.checkpoints\.every\(Boolean\)[\s\S]*?if\(lapTime>5\)[\s\S]*?recordCircuitLap\(lapTime,completedLaps\)/);
 assert.match(index,/if\(s\.kind!=='lan'&&s\.run&&result\.runBest\)/);
 assert.match(index,/submitRankedScore\(run,LAP_CATEGORY,result\.ms,s\.track,s\.car\)/);
 assert.match(index,/room\.returnAt\|\|!mine\?\.registered/);
 assert.match(index,/CIRCUIT · LAP TIME/);assert.doesNotMatch(index,/TIME TRIAL · FASTEST LAP/);
 assert.match(index,/offset:slot\.offset\}\)/,'online retains personal best');
 assert.match(client,/game\.lapAward\?\.\(r\)/);
 assert.match(membership,/category:'circuit_best_lap',track:room\.track,value:p\.bestLap/);
});
