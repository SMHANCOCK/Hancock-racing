import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCircuitLapRecords,lapMilliseconds,LAP_CATEGORY,fastestRaceLap,updateBotLapTime} from './circuit-lap-records.js';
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


test('purple box tracks exclusive race fastest lap and stops on a quicker rival or tie',()=>{
 assert.equal(fastestRaceLap(Infinity,[60000]),null);
 assert.equal(fastestRaceLap(60000,[61000,null]),60000);
 assert.equal(fastestRaceLap(60000,[59999]),null);
 assert.equal(fastestRaceLap(60000,[60000]),null);
 assert.equal(fastestRaceLap(59000,[60000]),59000);
});
test('AI lap times use the race clock, reject duplicate contact recrossings and extra laps',()=>{
 const bot={lap:1,timedLap:1,timedLapStart:0,bestLapMs:Infinity};
 assert.equal(updateBotLapTime(bot,25,3),false);
 bot.lap=2;assert.equal(updateBotLapTime(bot,62,3),true);assert.equal(bot.bestLapMs,62000);
 bot.lap=1;assert.equal(updateBotLapTime(bot,62.1,3),false);
 bot.lap=2;assert.equal(updateBotLapTime(bot,62.3,3),false);
 bot.lap=3;assert.equal(updateBotLapTime(bot,120,3),true);assert.equal(bot.bestLapMs,58000);
 bot.lap=4;assert.equal(updateBotLapTime(bot,180,3),false);
 bot.lap=5;assert.equal(updateBotLapTime(bot,225,3),false);assert.equal(bot.bestLapMs,58000);
});
test('purple timing card is under the race stats, GP samples AI laps and online consumes relay snapshots',()=>{
 const html=readFileSync('index.html','utf8'),client=readFileSync('garage-client.js','utf8');
 assert.match(html,/id="circuitTimingBox"/);assert.match(html,/#circuitTimingBox\{position:absolute;right:0;top:calc\(100% \+ 7px\)/);
 assert.match(html,/updateBotLapTime\(a,raceTime,raceLapTarget\(\)\)/);
 assert.match(html,/raceLapTimes:r=>\{updateCircuitRivalLaps\(r.players.filter\(p=>p.id!==r.you\).map\(p=>p.bestLap\)\)/);
 assert.match(client,/game.raceLapTimes\?\.\(r\)/);
 assert.match(html,/showCircuitTiming\('PB',result.ms\)/);assert.match(html,/showCircuitTiming\('TR',result.ms,true\)/);
 assert.match(html,/fastestRaceLap\(s.records.best,\[s.rivalBest\]\)/);
});
