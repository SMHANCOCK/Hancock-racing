import test from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {AccountStore,accountRoute,recordCircuitLaunchBoost,verifyAccount} from './accounts.js';
import worker from './worker.js';
import {LeaderboardStore,leaderboardRoute,recordOnlineResults} from './leaderboards.js';
const origin='https://smhancock.github.io',url='https://relay.test/v1/leaderboards';
function storage(db=new DatabaseSync(':memory:')){
 const sql={exec(q,...args){const stmt=db.prepare(q);let rows;if(stmt.columns().length)rows=stmt.all(...args);else{stmt.run(...args);rows=[]}rows.toArray=()=>rows;return rows}};
 return {db,ctx:{storage:{sql,transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}}}};
}
const a=storage(),b=storage(),env={};let leader=new LeaderboardStore(b.ctx,env),accounts=new AccountStore(a.ctx,env);
const binding=store=>({idFromName:n=>n,get:n=>({fetch:(req,init)=>store().fetch(typeof req==='string'?new Request(req,init):req)})});
env.LEADERBOARDS=binding(()=>leader);env.ACCOUNTS=binding(()=>accounts);
async function register(username){
 const r=await accountRoute(new Request('https://relay.test/v1/accounts/register',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({username,password:'StrongPass123!',remember:true})}),env);
 assert.equal(r.status,201);return r.json();
}
async function post(token,body,source=origin){
 const r=await leaderboardRoute(new Request(url+'/score',{method:'POST',headers:{Origin:source,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)}),env);return {status:r.status,...await r.json()};
}
async function list(category,track){
 const r=await leaderboardRoute(new Request(url+'?'+new URLSearchParams({category,...(track?{track}:{})})),env);assert.equal(r.status,200,await r.clone().text());return (await r.json()).entries;
}
test('fresh persistent season, real registered account, guest read-only, verified identity, score directions, separate tracks, offline and online',async()=>{
 assert.deepEqual(await list('circuit_best_lap','sunset'),[]);
 const A=await register('Steve'),B=await register('Josie');
 assert.equal((await post(null,{category:'motorway_solo',value:10,runId:'x'})).status,401);
 assert.equal((await post(A.token,{category:'motorway_solo',value:10,runId:'x'},'https://untrusted.test')).status,403);
 assert.equal((await post(A.token,{category:'football_online_wins',value:1,runId:'x'})).status,400);
 assert.equal((await post(A.token,{category:'motorway_online',value:5,runId:'x'})).status,400);
 assert.equal((await post(A.token,{category:'motorway_solo',value:10,car:'aygo',runId:'locked-aygo'})).status,403);
 assert.equal((await post(A.token,{category:'circuit_best_lap',track:'sunset',value:500,runId:'x'})).status,400);
 assert.equal((await post(A.token,{category:'circuit_best_lap',track:'bogus',value:5000,runId:'x'})).status,400);
 assert.equal((await post(A.token,{category:'motorway_solo',value:100,runId:'a1',username:'Forged',accountId:B.profile.id})).status,200);
 assert.equal((await post(A.token,{category:'motorway_solo',value:50,runId:'a2'})).recorded,0);
 assert.equal((await post(B.token,{category:'motorway_solo',value:120,runId:'b1'})).status,200);
 let rows=await list('motorway_solo');assert.deepEqual(rows.map(r=>[r.username,r.value]),[['Josie',120],['Steve',100]]);assert.ok(rows.every(r=>!('accountId'in r)&&!('token'in r)));
 assert.deepEqual(await list('motorway_online'),[]);
 await post(A.token,{category:'motorway_bots',value:12.5,runId:'a3'});assert.equal((await list('motorway_bots'))[0].value,12.5);
 await post(A.token,{category:'circuit_best_lap',track:'sunset',value:12000,runId:'a4'});
 await post(A.token,{category:'circuit_best_lap',track:'sunset',value:11000,runId:'a5'});
 await post(B.token,{category:'circuit_best_lap',track:'sunset',value:10500,runId:'b2'});
 assert.deepEqual((await list('circuit_best_lap','sunset')).map(r=>r.value),[10500,11000]);assert.deepEqual(await list('circuit_best_lap','london'),[]);
 const entry=(p,category,value,track)=>({accountId:p.profile.id,username:p.profile.username,category,value,...(track?{track}:{})});
 const event=[entry(A,'football_online_goals',2),entry(A,'football_online_wins',1),entry(B,'football_online_goals',3),entry(B,'motorway_online',10.5),entry(A,'circuit_best_lap',10000,'sunset')];
 assert.equal((await recordOnlineResults(env,'room-ABC-round-1',event)).recorded,5);
 assert.equal((await recordOnlineResults(env,'room-ABC-round-1',event)).recorded,0);
 await recordOnlineResults(env,'room-ABC-round-2',[entry(A,'football_online_goals',4),entry(A,'football_online_wins',1)]);
 assert.equal((await list('football_online_goals'))[0].value,6);assert.equal((await list('football_online_wins'))[0].value,2);
 assert.equal((await list('motorway_online'))[0].value,10.5);assert.equal((await list('circuit_best_lap','sunset'))[0].value,10000);
 await post(A.token,{category:'football_solo_wins',value:1,runId:'solo1'});assert.equal((await list('football_solo_wins'))[0].value,1);
 assert.equal((await list('football_online_wins'))[0].value,2);
 // Only server-authoritative online goals qualify, at exactly ten.
 assert.deepEqual((await recordOnlineResults(env,'achievement-pre',[entry(A,'football_online_goals',3)])).achievementCandidates,[]);
 const reached=[entry(A,'football_online_goals',1),entry(B,'football_online_goals',1)];
 const award=await recordOnlineResults(env,'achievement-threshold',reached);
 assert.deepEqual(award.achievementCandidates,[A.profile.id]);assert.equal(award.recorded,2);
 const repeated=await recordOnlineResults(env,'achievement-threshold',reached);
 assert.equal(repeated.recorded,0);assert.deepEqual(repeated.achievementCandidates,[A.profile.id]);assert.deepEqual(repeated.teamKitCandidates,[]);
 assert.equal((await list('football_online_goals'))[0].value,10);
 assert.deepEqual((await recordOnlineResults(env,'achievement-win-only',[entry(A,'football_online_wins',1)])).achievementCandidates,[]);
 const publicSolo=await post(B.token,{category:'football_solo_goals',value:100,runId:'offline-lots'});
 assert.equal(publicSolo.status,200);assert.equal(Object.hasOwn(publicSolo,'achievementCandidates'),false);assert.equal(Object.hasOwn(publicSolo,'teamKitCandidates'),false);assert.equal(Object.hasOwn(publicSolo,'aygoCandidates'),false);
 const publicBoard=await leaderboardRoute(new Request(url+'?category=football_online_goals'),env);
 const publicData=await publicBoard.json();assert.equal(Object.hasOwn(publicData,'achievementCandidates'),false);assert.equal(Object.hasOwn(publicData,'teamKitCandidates'),false);assert.equal(Object.hasOwn(publicData,'aygoCandidates'),false);assert.ok(publicData.entries.every(e=>!Object.hasOwn(e,'accountId')));
 // Club-kit reward requires 25 actual online goals, not offline or win count.
 const beforeKit=await recordOnlineResults(env,'team-kit-24',[entry(A,'football_online_goals',14),entry(B,'football_online_goals',0)]);
 assert.deepEqual(beforeKit.achievementCandidates,[A.profile.id]);assert.deepEqual(beforeKit.teamKitCandidates,[]);
 assert.equal((await list('football_online_goals'))[0].value,24);
 const kitEntry=[entry(A,'football_online_goals',1),entry(B,'football_online_goals',1)];
 const kit=await recordOnlineResults(env,'team-kit-25',kitEntry);
 assert.deepEqual(kit.achievementCandidates,[A.profile.id]);assert.deepEqual(kit.teamKitCandidates,[A.profile.id]);assert.equal(kit.recorded,2);
 const kitRetry=await recordOnlineResults(env,'team-kit-25',kitEntry);
 assert.equal(kitRetry.recorded,0);assert.deepEqual(kitRetry.teamKitCandidates,[A.profile.id]);
 assert.equal((await list('football_online_goals'))[0].value,25);
 const fourthWin=await recordOnlineResults(env,'kit-win-only',[entry(A,'football_online_wins',1)]);
 assert.deepEqual(fourthWin.teamKitCandidates,[]);assert.deepEqual(fourthWin.aygoCandidates,[]);
 assert.equal((await list('football_online_wins'))[0].value,4);
 // Offline wins contribute to their own table, never the Aygo entitlement.
 for(let i=0;i<6;i++)assert.equal((await post(B.token,{category:'football_solo_wins',value:1,runId:'casual-win-'+i})).status,200);
 const fifthWin=[entry(A,'football_online_wins',1),entry(B,'football_online_wins',1)];
 const aygo=await recordOnlineResults(env,'aygo-five',fifthWin);assert.deepEqual(aygo.aygoCandidates,[A.profile.id]);assert.equal(aygo.recorded,2);
 assert.deepEqual(aygo.achievementCandidates,[]);assert.deepEqual(aygo.teamKitCandidates,[]);
 const againAygo=await recordOnlineResults(env,'aygo-five',fifthWin);assert.equal(againAygo.recorded,0);assert.deepEqual(againAygo.aygoCandidates,[A.profile.id]);
 assert.equal((await list('football_online_wins'))[0].value,5);
 // Existing goal rewards don't qualify, even if a user has already earned Aygo.
 assert.deepEqual((await recordOnlineResults(env,'aygo-goals-only',[entry(A,'football_online_goals',0)])).aygoCandidates,[]);
 // A trusted result can record an eligible user's Aygo without a public client claim.
 const aygoResult=await recordOnlineResults(env,'aygo-road-result',[{...entry(A,'motorway_online',23.5),car:'aygo'}]);
 assert.equal(aygoResult.recorded,1);assert.equal((await list('motorway_online'))[0].car,'aygo');
 // Account authority grants the exact entitlement detected above. Browser
 // submits then preserve the Aygo; a different signed-in account cannot claim it.
 const accountProfile=async(token)=>worker.fetch(new Request('https://relay.test/v1/accounts/profile',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({token})}),env);
 const recovered=await accountProfile(A.token);assert.equal(recovered.status,200);
 assert.deepEqual(new Set((await recovered.json()).profile.unlocks),new Set(['football-10','football-25','football-wins-5']));
 const other=await accountProfile(B.token);assert.equal(other.status,200);assert.deepEqual((await other.json()).profile.unlocks,[]);

 const earned=await post(A.token,{category:'circuit_best_lap',track:'cliff',value:12345,car:'aygo',runId:'earned-aygo'});
 assert.equal(earned.status,200);assert.equal((await list('circuit_best_lap','cliff'))[0].car,'aygo');
 assert.equal((await post(B.token,{category:'motorway_solo',value:10,car:'aygo',runId:'other-locked-aygo'})).status,403);
 assert.equal(Object.hasOwn(earned,'aygoCandidates'),false);
 assert.deepEqual((await recordOnlineResults(env,'kit-empty',[])).teamKitCandidates,[]);assert.deepEqual((await recordOnlineResults(env,'aygo-empty',[])).aygoCandidates,[]);
 const privateCareer=await leaderboardRoute(new Request(url+'?career=1',{headers:{Authorization:'Bearer '+A.token}}),env);
 const kitCareer=await privateCareer.json();assert.equal(Object.hasOwn(kitCareer,'teamKitCandidates'),false);assert.equal(Object.hasOwn(kitCareer,'aygoCandidates'),false);assert.ok(kitCareer.records.every(e=>!Object.hasOwn(e,'accountId')));
 // The private self-record route is independent of the public top 100.
 for(let i=0;i<110;i++)b.db.prepare('INSERT INTO scores VALUES (?,?,?,?,?,?,?)').run('extra-'+i,'motorway_solo','','Racer '+i,200+i,null,Date.now());
 assert.equal((await list('motorway_solo')).length,100);
 const careerURL=url+'?career=1';
 assert.equal((await leaderboardRoute(new Request(careerURL),env)).status,401);
 const career=await leaderboardRoute(new Request(careerURL+'&accountId='+B.profile.id,{headers:{Authorization:'Bearer '+A.token}}),env);
 assert.equal(career.status,200);const careerData=await career.json();assert.equal(careerData.season,'account-1');assert.ok(careerData.records.every(r=>!('username'in r)&&!('accountId'in r)));
 assert.equal(careerData.records.find(r=>r.category==='football_online_goals').value,25);
 assert.equal(careerData.records.find(r=>r.category==='motorway_solo').value,100);
 assert.equal(careerData.records.find(r=>r.category==='circuit_best_lap'&&r.track==='sunset').value,10000);
 const ownURL=url+'?category=motorway_solo&mine=1';
 assert.equal((await leaderboardRoute(new Request(ownURL),env)).status,401);
 const own=await leaderboardRoute(new Request(ownURL,{headers:{Authorization:'Bearer '+A.token}}),env);
 assert.equal(own.status,200);const ownData=await own.json();assert.equal(ownData.mine.value,100);assert.equal(ownData.mine.rank,112);assert.equal(ownData.mine.username,'Steve');
 // Eviction/reinstantiation over the same SQLite storage cannot erase rankings.
 leader=new LeaderboardStore(b.ctx,env);assert.equal((await list('football_online_goals'))[0].value,25);assert.equal((await list('football_online_wins'))[0].value,5);
 assert.deepEqual((await recordOnlineResults(env,'aygo-five',fifthWin)).aygoCandidates,[A.profile.id]);
 assert.deepEqual((await recordOnlineResults(env,'team-kit-25',kitEntry)).teamKitCandidates,[A.profile.id]);
 assert.deepEqual((await recordOnlineResults(env,'achievement-threshold',reached)).achievementCandidates,[A.profile.id]);
 assert.equal((await recordOnlineResults(env,'room-ABC-round-1',event)).recorded,0);
 const countBefore=b.db.prepare("SELECT count(*) n FROM events WHERE account_id=?").get(A.profile.id).n;
 for(let i=0;i<32;i++)await post(A.token,{category:'motorway_solo',value:1,runId:'old-'+i});
 assert.equal(b.db.prepare("SELECT count(*) n FROM events WHERE account_id=?").get(A.profile.id).n,countBefore);
 assert.equal((await post(A.token,{category:'motorway_solo',value:1,runId:'throttle'})).status,429);
 assert.equal((await (await leaderboardRoute(new Request(ownURL,{headers:{Authorization:'Bearer '+A.token}}),env)).json()).mine.value,100);
});

test('signed-in offline circuit GP results are private, constrained to circuit/car/time and deduped against one account run',async()=>{
 const A=await register('FerrariQA'),base={category:'circuit_gp_win',track:'sunset',car:'fiesta',value:64000,runId:'test-gp-win-001'};
 assert.equal((await post(null,base)).status,401);assert.equal((await post(A.token,base,'https://untrusted.test')).status,403);
 assert.equal((await post(A.token,{...base,track:'motorway'})).status,400);
 assert.equal((await post(A.token,{...base,value:1})).status,400);
 assert.equal((await post(A.token,{...base,car:'fake'})).status,400);
 assert.equal((await post(A.token,{...base,car:'f40'})).status,403);
 let first=await post(A.token,base);assert.equal(first.status,200);assert.equal(first.circuitGpWins,1);assert.equal(first.unlocked,false);
 let retry=await post(A.token,{...base,track:'london'});assert.equal(retry.circuitGpWins,1);
 await post(A.token,{...base,category:'circuit_best_lap',value:20000});await post(A.token,{category:'football_solo_wins',runId:'different-solo-win',value:1});
 for(let i=2;i<=10;i++){const row=await post(A.token,{...base,runId:'test-gp-win-'+i});assert.equal(row.circuitGpWins,i);assert.equal(row.unlocked,i===10)}
 assert.equal((await post(A.token,{...base,car:'f40',runId:'earned-f40-gp'})).status,200);
 assert.equal((await leaderboardRoute(new Request(url+'?category=circuit_gp_win&track=sunset'),env)).status,400);
});

test('private authenticated motorway raw-run submission is independent of weighted points and replay-safe',async()=>{
 const a=await register('Skyline150QA'),b=await register('SkylineOtherQA'),base={category:'motorway_overtakes',runId:'motorway-raw-0001',car:'fiesta',value:67};
 assert.equal((await post(null,base)).status,401);
 assert.equal((await post(a.token,{...base,car:'skyline',value:100})).status,403);
 for(const bad of [{value:67.5},{value:-1},{value:100001},{car:'original'},{car:'bogus'},{track:'sunset'},{runId:'short'}])assert.equal((await post(a.token,{...base,...bad})).status,400);
 const first=await post(a.token,base);assert.equal(first.motorwayBestOvertakes,67);assert.equal(first.unlocked,false);
 const weighted=await post(a.token,{category:'motorway_bots',runId:'weighted-150',value:150,car:'fiesta'});assert.equal(weighted.status,200);
 const retry=await post(a.token,{...base,value:150});assert.equal(retry.motorwayBestOvertakes,67);assert.equal(retry.unlocked,false);
 const next=await post(a.token,{...base,runId:'motorway-raw-0002',value:99});assert.equal(next.motorwayBestOvertakes,99);assert.equal(next.unlocked,false);
 const other=await post(b.token,{...base,value:13});assert.equal(other.motorwayBestOvertakes,13);assert.equal(other.unlocked,false);
 const unlock=await post(a.token,{...base,runId:'motorway-raw-0003',value:100});assert.equal(unlock.motorwayBestOvertakes,100);assert.equal(unlock.unlocked,true);
 assert.equal((await post(a.token,{...base,runId:'motorway-raw-0004',value:40,car:'skyline'})).unlocked,true);
 const hidden=await leaderboardRoute(new Request(url+'?category=motorway_overtakes'),env);assert.equal(hidden.status,400);
});

test('Tesla cannot score online or offline until launch entitlement; public launch claim has no route',async()=>{
 const a=await register('LaunchBoardQA'),sample={category:'circuit_best_lap',track:'sunset',car:'modely',value:22000,runId:'modely-board-001'};
 assert.equal((await post(a.token,sample)).status,403);
 assert.equal((await post(a.token,{category:'circuit_launch_boost',track:'sunset',car:'fiesta',value:1,runId:'forged-launch-1'})).status,400);
 assert.equal((await verifyAccount(env,a.token)).circuitLaunchBoosts,0);
 for(let i=0;i<20;i++)await recordCircuitLaunchBoost(env,a.profile.id,'ranked-launch-'+i,{mode:i%2?'online':'offline-gp',track:'cliff'});
 assert.equal((await post(a.token,sample)).status,200);
});
