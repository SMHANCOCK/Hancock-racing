import test from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {AccountStore,accountRoute,verifyAccount,grantCupReward,grantAchievement,recordRaceCompletion,recordOfflineGPWin,recordOfflineMotorwayRun,recordCircuitLaunchBoost,PASSWORD_ITERATIONS} from './accounts.js';
const origin='https://smhancock.github.io',base='https://relay.test';
const pw='correct horse battery 92',nextPw='a different password 39';
const digest=s=>createHash('sha256').update(s).digest('hex');
function fixture(db=new DatabaseSync(':memory:')){
 const storage={sql:{exec(q,...a){const st=db.prepare(q);if(/^(?:SELECT|PRAGMA)\b/i.test(q.trim()))return {toArray:()=>st.all(...a)};const r=st.run(...a);return {rowsWritten:r.changes,toArray:()=>[]}}},transactionSync(f){db.exec('BEGIN');try{const result=f();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}};
 const store=new AccountStore({storage},{});
 const env={ACCOUNTS:{idFromName:n=>n,get:()=>({fetch:r=>store.fetch(r)})}};
 async function call(action,data={},opts={}){
  const headers={'Origin':origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...opts.headers};
  const r=await accountRoute(new Request(base+'/v1/accounts/'+action,{method:opts.method||'POST',headers,...(opts.method==='GET'||opts.method==='OPTIONS'?{}:{body:opts.body??JSON.stringify(data)})}),env);
  return {status:r.status,headers:r.headers,...(r.status===204?{}:await r.json())};
 }
 return {db,env,call,close(){db.close()}};
}
const register=(f,name,remember=false)=>f.call('register',{username:name,password:pw,remember});
const userKeys=['circuitGpWins','circuitLaunchBoosts','cupWins','eventCupWins','garage','id','motorwayBestOvertakes','onlineCircuitLastPlaces','onlineCircuitWins','onlineRacesCompleted','unlocks','username'];
test('registration, private hashes and session expiration; case-insensitive uniqueness and sanitized profile',async()=>{
 const f=fixture();try{
  assert.equal(PASSWORD_ITERATIONS,600000);
  const r=await register(f,'Steve');assert.equal(r.status,201);assert.equal(r.ok,true);assert.equal(r.profile.username,'Steve');assert.deepEqual(Object.keys(r.profile).sort(),userKeys);
  assert.deepEqual(r.profile.unlocks,[]);assert.equal(r.profile.cupWins,0);assert.equal(r.profile.garage.skin,'default');
  assert.match(r.token,/^[A-Za-z0-9_-]{43}$/);assert.match(r.recoveryCode,/^[A-Za-z0-9_-]{32}$/);
  assert.equal(r.headers.get('access-control-allow-origin'),origin);assert.equal(r.headers.get('cache-control'),'no-store');
  const a=f.db.prepare('SELECT * FROM accounts').get(),s=f.db.prepare('SELECT * FROM account_sessions').get();
  assert.equal(a.username_key,'steve');assert.match(a.salt,/^[0-9a-f]{32}$/);assert.match(a.password_hash,/^[0-9a-f]{64}$/);assert.notEqual(a.password_hash,pw);
  assert.equal(a.recovery_hash,digest(r.recoveryCode));assert.equal(s.token_hash,digest(r.token));assert.equal(s.expires_at-s.created_at,86400000);
  const duplicate=await register(f,'sTeVe');assert.equal(duplicate.status,409);
  const remembered=await register(f,'Josie',true);assert.equal(remembered.status,201);
  const p2=f.db.prepare('SELECT * FROM accounts WHERE username_key=?').get('josie'),s2=f.db.prepare('SELECT * FROM account_sessions WHERE account_id=?').get(remembered.profile.id);
  assert.notEqual(p2.salt,a.salt);assert.notEqual(p2.password_hash,a.password_hash,'same password distinct salts');assert.equal(s2.expires_at-s2.created_at,45*86400000);
  assert.deepEqual(await verifyAccount(f.env,r.token),r.profile);
  f.db.prepare('UPDATE account_sessions SET expires_at=? WHERE token_hash=?').run(Date.now()-1,digest(r.token));
  assert.equal(await verifyAccount(f.env,r.token),null);assert.equal((await f.call('profile',{token:r.token})).status,401);
 }finally{f.close()}
});
test('password login, independent logout, recovery rotates code and revokes every old session',async()=>{
 const f=fixture();try{
  const r=await register(f,'Family1');
  const bad=await f.call('login',{username:'FAMILY1',password:'wrong password 45'});assert.equal(bad.status,401);
  const login=await f.call('login',{username:'family1',password:pw,remember:true});assert.equal(login.status,200);assert.equal(login.recoveryCode,undefined);assert.notEqual(login.token,r.token);
  assert.equal((await f.call('logout',{token:r.token})).ok,true);assert.equal(await verifyAccount(f.env,r.token),null);assert.equal((await verifyAccount(f.env,login.token)).id,r.profile.id);
  const recover=await f.call('recover',{username:'family1',recoveryCode:r.recoveryCode,password:nextPw,remember:false});assert.equal(recover.status,200);
  assert.notEqual(recover.recoveryCode,r.recoveryCode);assert.notEqual(recover.token,login.token);
  assert.equal(await verifyAccount(f.env,login.token),null);assert.deepEqual(await verifyAccount(f.env,recover.token),recover.profile);
  assert.equal((await f.call('recover',{username:'Family1',recoveryCode:r.recoveryCode,password:pw})).status,401);
  assert.equal((await f.call('login',{username:'Family1',password:pw})).status,401);
  // Six attempts in this window now reached; rate limiting is authoritative.
  assert.equal((await f.call('login',{username:'Family1',password:nextPw})).status,429);
  const row=f.db.prepare('SELECT * FROM accounts WHERE id=?').get(r.profile.id);assert.equal(row.recovery_hash,digest(recover.recoveryCode));assert.equal(row.credential_version,2);
 }finally{f.close()}
});
test('garage validation, authenticated persist, server-only idempotent reward, locked skin and no overposting',async()=>{
 const f=fixture();try{
  const r=await register(f,'Champion'),token=r.token,id=r.profile.id;
  assert.equal((await f.call('save',{token,profile:{cupWins:99,unlocks:['sunset-cup']}})).status,400);
  assert.equal((await f.call('save',{token,profile:{skin:'sunset-cup'}})).status,403);
  assert.equal((await f.call('save',{token,profile:{car:'bogus',color:'#ffffff'}})).status,400);
  assert.equal((await f.call('save',{token,profile:{color:'red'}})).status,400);
  const changed=await f.call('save',{token,profile:{car:'mini',color:'#ABCDEF',roofColor:'#123456',stripeColor:'#FEDCBA',skin:''}});
  assert.deepEqual(changed.profile.garage,{car:'mini',color:'#abcdef',roofColor:'#123456',stripeColor:'#fedcba',skin:'default',paintFinish:'standard'});
  assert.equal((await f.call('grant',{accountId:id,cupResultId:'cup-result-0001'})).status,404);
  const award=await grantCupReward(f.env,id,'cup-result-0001');assert.equal(award.cupWins,1);assert.deepEqual(award.unlocks,['sunset-cup']);
  const again=await Promise.all([grantCupReward(f.env,id,'cup-result-0001'),grantCupReward(f.env,id,'cup-result-0001')]);assert.ok(again.every(x=>x.cupWins===1));
  assert.equal((await grantCupReward(f.env,id,'cup-result-0002')).cupWins,2);
  assert.equal((await f.call('save',{token,profile:{skin:'sunset-cup'}})).profile.garage.skin,'sunset-cup');
  const saved=await f.call('profile',{token});assert.equal(saved.profile.cupWins,2);assert.equal(saved.profile.garage.skin,'sunset-cup');assert.equal(saved.profile.garage.car,'mini');
  assert.equal(await grantCupReward(f.env,'00000000-0000-0000-0000-000000000000','cup-result-0003'),null);
  assert.equal((await f.call('save',{token:'x'.repeat(43),profile:{car:'fiesta'}})).status,401);
  const other=await register(f,'OtherDriver');assert.equal(other.profile.cupWins,0);assert.equal(other.profile.garage.skin,'default');
 }finally{f.close()}
});
test('strict origin, CORS, JSON request size/schema, method and private path isolation',async()=>{
 const f=fixture();try{
  assert.equal(await accountRoute(new Request(base+'/health'),f.env),null);
  const bad=await f.call('register',{}, {headers:{Origin:'https://other.test'}});assert.equal(bad.status,403);assert.equal(bad.headers.get('access-control-allow-origin'),null);
  assert.equal((await f.call('register',{}, {method:'OPTIONS'})).status,204);
  assert.equal((await f.call('register',{}, {method:'GET'})).status,405);
  assert.equal((await f.call('verify',{})).status,404);assert.equal((await f.call('grant',{})).status,404);
  assert.equal((await f.call('register?token=x',{})).status,404);
  assert.equal((await f.call('register',{}, {headers:{'Content-Type':'text/plain'}})).status,415);
  assert.equal((await f.call('register',{}, {body:'x'.repeat(4097)})).status,413);
  assert.equal((await f.call('register',{}, {body:'{invalid'})).status,400);
  assert.equal((await f.call('register',{username:'A B',password:pw})).status,400);
  assert.equal((await f.call('register',{username:'Valid',password:'short'})).status,400);
  assert.equal(await verifyAccount(f.env,'not-a-token'),null);
 }finally{f.close()}
});
test('persistent rate limits by normalized username and IP; identifiers are keyed hashes, global ceiling bounded',async()=>{
 const f=fixture();try{
  for(let i=0;i<6;i++){const j=await f.call('login',{username:i%2?'THROTTLE':'Throttle',password:'short'},{headers:{'CF-Connecting-IP':'198.51.100.'+(i+1)}});assert.equal(j.status,401)}
  const blocked=await f.call('login',{username:'throttle',password:pw},{headers:{'CF-Connecting-IP':'198.51.100.100'}});assert.equal(blocked.status,429);assert.equal(blocked.headers.get('retry-after'),'900');
  for(let i=0;i<30;i++){const j=await f.call('login',{username:'Test'+i,password:'short'},{headers:{'CF-Connecting-IP':'203.0.113.50'}});assert.equal(j.status,401)}
  assert.equal((await f.call('login',{username:'Another',password:pw},{headers:{'CF-Connecting-IP':'203.0.113.50'}})).status,429);
  const rows=f.db.prepare('SELECT * FROM account_rates').all();assert.ok(rows.every(x=>x.k.startsWith('global-')||/^[0-9a-f]{64}$/.test(x.k)));assert.ok(!JSON.stringify(rows).includes('203.0.113.50'));
  f.db.prepare('UPDATE account_rates SET attempts=? WHERE k=?').run(300,'global-credential');
  assert.equal((await f.call('login',{username:'Fresh',password:pw},{headers:{'CF-Connecting-IP':'203.0.113.99'}})).status,429);
  // Next fixed window: expiry is automatic, not a permanent account/IP lock.
  f.db.prepare('UPDATE account_rates SET bucket=bucket-1').run();
  assert.equal((await f.call('login',{username:'throttle',password:'short'},{headers:{'CF-Connecting-IP':'203.0.113.50'}})).status,401);
 }finally{f.close()}
});
test('concurrent registration and recovery cannot create duplicate identities or reuse a recovery code',async()=>{
 const f=fixture();try{
  const [a,b]=await Promise.all([register(f,'Concurrent'),register(f,'CONCURRENT')]);assert.deepEqual([a.status,b.status].sort(),[201,409]);const created=a.ok?a:b;
  const data={username:'CONCURRENT',recoveryCode:created.recoveryCode,password:nextPw};
  const results=await Promise.all([f.call('recover',data),f.call('recover',data)]);assert.deepEqual(results.map(x=>x.status).sort(),[200,401]);assert.equal(f.db.prepare('SELECT count(*) AS n FROM accounts').get().n,1);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM account_sessions').get().n,1);
  assert.equal(await verifyAccount(f.env,created.token),null);const winner=results.find(x=>x.ok);assert.equal((await verifyAccount(f.env,winner.token)).username,created.profile.username);
 }finally{f.close()}
});

test('football 10-goal achievement is trusted-server-only, idempotent, account-specific and unlocks its exact garage skin',async()=>{
 const f=fixture();try{
  const r=await register(f,'GoalScorer'),other=await register(f,'OtherScorer'),token=r.token,id=r.profile.id;
  assert.equal((await f.call('save',{token,profile:{skin:'football-10'}})).status,403);
  assert.equal((await f.call('save',{token,profile:{unlocks:['football-10']}})).status,400);
  assert.equal((await f.call('grant-achievement',{accountId:id,achievementId:'football-10'})).status,404);
  await assert.rejects(grantAchievement(f.env,id,'unapproved-award'),/Invalid achievement identity/);
  assert.equal(await grantAchievement(f.env,'00000000-0000-0000-0000-000000000000','football-10'),null);
  const duplicate=await Promise.all([grantAchievement(f.env,id,'football-10'),grantAchievement(f.env,id,'football-10')]);
  assert.ok(duplicate.every(p=>p.cupWins===0&&p.unlocks.length===1&&p.unlocks[0]==='football-10'));
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM account_achievements').get().n,1);
  const footballSkin=await f.call('save',{token,profile:{skin:'football-10'}});assert.equal(footballSkin.profile.garage.skin,'football-10');
  assert.equal((await f.call('save',{token,profile:{skin:'sunset-cup'}})).status,403);
  const both=await grantCupReward(f.env,id,'cup-football-001');assert.deepEqual(both.unlocks,['sunset-cup','football-10']);assert.equal(both.cupWins,1);assert.equal(both.garage.skin,'football-10');
  assert.equal((await f.call('save',{token,profile:{skin:'sunset-cup'}})).profile.garage.skin,'sunset-cup');
  assert.equal((await f.call('save',{token,profile:{skin:''}})).profile.garage.skin,'default');
  assert.deepEqual((await verifyAccount(f.env,other.token)).unlocks,[]);assert.equal((await f.call('save',{token:other.token,profile:{skin:'football-10'}})).status,403);
 }finally{f.close()}
});

test('metallic paint at fifth completed race only, unique retry, account isolation, recovery and anti-forgery',async()=>{
 const f=fixture();try{
  const r=await register(f,'Finisher'),other=await register(f,'OtherFinisher'),{token}=r,id=r.profile.id;
  assert.equal(r.profile.onlineRacesCompleted,0);assert.equal(r.profile.garage.paintFinish,'standard');
  assert.equal((await f.call('save',{token,profile:{paintFinish:'metallic'}})).status,403);
  assert.equal((await f.call('save',{token,profile:{paintFinish:'gold'}})).status,403);
  assert.equal((await f.call('save',{token,profile:{onlineRacesCompleted:5}})).status,400);
  assert.equal((await f.call('record-race-completion',{accountId:id,eventId:'race-completion-001'})).status,404);
  await assert.rejects(grantAchievement(f.env,id,'metallic-paint'),/Invalid achievement identity/);
  await assert.rejects(recordRaceCompletion(f.env,id,'invalid id'),/Invalid race completion identity/);
  assert.equal(await recordRaceCompletion(f.env,'00000000-0000-0000-0000-000000000000','race-completion-001'),null);
  for(let i=1;i<=4;i++){
   const p=await recordRaceCompletion(f.env,id,'race-completion-00'+i);assert.equal(p.onlineRacesCompleted,i);assert.ok(!p.unlocks.includes('metallic-paint'));
  }
  assert.equal((await f.call('save',{token,profile:{paintFinish:'metallic'}})).status,403);
  const duplicates=await Promise.all([recordRaceCompletion(f.env,id,'race-completion-005'),recordRaceCompletion(f.env,id,'race-completion-005')]);
  assert.ok(duplicates.every(p=>p.onlineRacesCompleted===5&&p.unlocks.includes('metallic-paint')));
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM account_race_completions').get().n,5);
  const otherResult=await recordRaceCompletion(f.env,other.profile.id,'race-completion-005');assert.equal(otherResult.onlineRacesCompleted,1);assert.ok(!otherResult.unlocks.includes('metallic-paint'));
  assert.equal((await recordRaceCompletion(f.env,id,'race-completion-006')).onlineRacesCompleted,6);
  assert.equal((await f.call('save',{token,profile:{paintFinish:'metallic'}})).profile.garage.paintFinish,'metallic');
  assert.equal((await f.call('save',{token,profile:{skin:'metallic-paint'}})).status,400);
  const recovery=await f.call('recover',{username:'Finisher',recoveryCode:r.recoveryCode,password:nextPw});
  assert.equal(recovery.profile.garage.paintFinish,'metallic');assert.equal(recovery.profile.onlineRacesCompleted,6);
  const login=await f.call('login',{username:'Finisher',password:nextPw});assert.equal(login.profile.onlineRacesCompleted,6);assert.equal(login.profile.garage.paintFinish,'metallic');
  assert.equal((await f.call('save',{token:login.token,profile:{paintFinish:'standard'}})).profile.garage.paintFinish,'standard');
  assert.equal((await verifyAccount(f.env,other.token)).onlineRacesCompleted,1);
 }finally{f.close()}
});

test('additive metallic migrations restore existing scrypt account, sessions and earned legacy rewards',async()=>{
 const f=fixture();try{
  const r=await register(f,'ExistingDriver');await grantCupReward(f.env,r.profile.id,'legacy-cup-001');await grantAchievement(f.env,r.profile.id,'football-10');
  await f.call('save',{token:r.token,profile:{skin:'football-10',car:'mini',color:'#234567'}});
  f.db.exec('ALTER TABLE accounts DROP COLUMN online_races_completed; ALTER TABLE accounts DROP COLUMN paint_finish; DROP TABLE account_race_completions;');
  const upgraded=fixture(f.db),p=await verifyAccount(upgraded.env,r.token);
  assert.equal(p.onlineRacesCompleted,0);assert.equal(p.garage.paintFinish,'standard');assert.equal(p.garage.skin,'football-10');assert.deepEqual(p.unlocks,['sunset-cup','football-10']);assert.equal(p.garage.color,'#234567');
  assert.equal((await upgraded.call('login',{username:'ExistingDriver',password:pw})).status,200);
  assert.equal((await recordRaceCompletion(upgraded.env,r.profile.id,'new-race-001')).onlineRacesCompleted,1);
  const reopened=fixture(f.db);assert.equal((await verifyAccount(reopened.env,r.token)).onlineRacesCompleted,1);
 }finally{f.close()}
});

test('25-goal unlock allows exact three team kits, persists with football-10 and metallic through recovery, no public grants',async()=>{
 const f=fixture();try{
  const r=await register(f,'TeamKits'),other=await register(f,'OtherTeamKits'),{token}=r,id=r.profile.id;
  const kits=['football-red-kit','football-blue-kit','football-yellow-kit'];
  for(const skin of kits)assert.equal((await f.call('save',{token,profile:{skin}})).status,403);
  await grantAchievement(f.env,id,'football-10');
  for(const skin of kits)assert.equal((await f.call('save',{token,profile:{skin}})).status,403);
  for(let i=0;i<5;i++)await recordRaceCompletion(f.env,id,'team-kit-race-00'+i);
  assert.equal((await f.call('save',{token,profile:{paintFinish:'metallic',skin:'football-10'}})).status,200);
  assert.equal((await f.call('grant-achievement',{accountId:id,achievementId:'football-25'})).status,404);
  await assert.rejects(grantAchievement(f.env,id,'football-red-kit'),/Invalid achievement identity/);
  const earned=await Promise.all([grantAchievement(f.env,id,'football-25'),grantAchievement(f.env,id,'football-25')]);
  assert.ok(earned.every(p=>p.unlocks.join(',')==='football-10,football-25,metallic-paint'));
  assert.equal(f.db.prepare("SELECT count(*) AS n FROM account_achievements WHERE achievement_id='football-25'").get().n,1);
  for(const skin of kits){const saved=await f.call('save',{token,profile:{skin}});assert.equal(saved.status,200);assert.equal(saved.profile.garage.skin,skin);assert.equal(saved.profile.garage.paintFinish,'metallic')}
  assert.equal((await f.call('save',{token,profile:{skin:'football-25'}})).status,400);
  assert.equal((await f.call('save',{token:other.token,profile:{skin:kits[0]}})).status,403);
  const recovery=await f.call('recover',{username:'TeamKits',recoveryCode:r.recoveryCode,password:nextPw});
  assert.equal(recovery.profile.garage.skin,kits.at(-1));assert.equal(recovery.profile.garage.paintFinish,'metallic');assert.equal(await verifyAccount(f.env,token),null);
  const login=await f.call('login',{username:'TeamKits',password:nextPw});
  assert.equal(login.profile.garage.skin,kits.at(-1));assert.equal(login.profile.onlineRacesCompleted,5);
  f.db.prepare('UPDATE account_sessions SET expires_at=? WHERE token_hash=?').run(Date.now()-1,digest(login.token));
  assert.equal(await verifyAccount(f.env,login.token),null);
  assert.equal((await f.call('save',{token:login.token,profile:{skin:kits[0]}})).status,401);
  assert.equal((await verifyAccount(f.env,recovery.token)).garage.skin,kits.at(-1));
 }finally{f.close()}
});

test('five online football wins entitlement gates Aygo exactly, remains account-specific and survives recovery',async()=>{
 const f=fixture();try{
  const r=await register(f,'AygoWinner'),other=await register(f,'OtherAygo'),{token}=r,id=r.profile.id;
  assert.equal((await f.call('save',{token,profile:{car:'aygo'}})).status,403);
  await grantAchievement(f.env,id,'football-25');
  assert.equal((await f.call('save',{token,profile:{car:'aygo'}})).status,403);
  assert.equal((await f.call('grant-achievement',{accountId:id,achievementId:'football-wins-5'})).status,404);
  await assert.rejects(grantAchievement(f.env,id,'aygo'),/Invalid achievement identity/);
  const awards=await Promise.all([grantAchievement(f.env,id,'football-wins-5'),grantAchievement(f.env,id,'football-wins-5')]);
  assert.ok(awards.every(p=>p.unlocks.includes('football-wins-5')));
  assert.equal(f.db.prepare("SELECT count(*) AS n FROM account_achievements WHERE achievement_id='football-wins-5'").get().n,1);
  assert.equal((await f.call('save',{token,profile:{car:'aygo',skin:'football-yellow-kit'}})).profile.garage.car,'aygo');
  assert.equal((await f.call('save',{token:other.token,profile:{car:'aygo'}})).status,403);
  f.db.prepare('UPDATE accounts SET car=? WHERE id=?').run('aygo',other.profile.id);
  assert.equal((await verifyAccount(f.env,other.token)).garage.car,'mx5');
  const recovery=await f.call('recover',{username:'AygoWinner',recoveryCode:r.recoveryCode,password:nextPw});
  assert.equal(recovery.profile.garage.car,'aygo');assert.equal(recovery.profile.garage.skin,'football-yellow-kit');
  assert.equal((await verifyAccount(f.env,recovery.token)).garage.car,'aygo');assert.equal(await verifyAccount(f.env,token),null);
  const login=await f.call('login',{username:'AygoWinner',password:nextPw});assert.equal(login.profile.garage.car,'aygo');
  for(const car of ['mini','mx5','aygo'])assert.equal((await f.call('save',{token:login.token,profile:{car}})).profile.garage.car,car);
 }finally{f.close()}
});

test('Impreza requires ten distinct trusted circuit wins; previous completed races and duplicate retries cannot count',async()=>{
 const f=fixture();try{
  const r=await register(f,'CircuitKing'),other=await register(f,'OtherCircuit'),{token}=r,id=r.profile.id;
  await recordRaceCompletion(f.env,id,'prior-race-001');await grantAchievement(f.env,id,'football-wins-5');
  f.db.exec('ALTER TABLE accounts DROP COLUMN online_circuit_wins;');
  const upgraded=fixture(f.db),p=await verifyAccount(upgraded.env,token);
  assert.equal(p.onlineCircuitWins,0);assert.equal(p.onlineRacesCompleted,1);assert.ok(p.unlocks.includes('football-wins-5'));
  assert.equal((await upgraded.call('save',{token,profile:{car:'impreza'}})).status,403);
  await assert.rejects(grantAchievement(upgraded.env,id,'circuit-wins-10'),/Invalid achievement identity/);
  assert.equal((await upgraded.call('record-race-completion',{accountId:id,eventId:'forged-race-001',wonCircuit:true})).status,404);
  assert.equal((await upgraded.call('save',{token,profile:{onlineCircuitWins:10}})).status,400);
  assert.equal((await recordRaceCompletion(upgraded.env,id,'prior-race-001',true)).onlineCircuitWins,0);
  for(let i=0;i<9;i++){const p=await recordRaceCompletion(upgraded.env,id,'circuit-win-00'+i,true);assert.equal(p.onlineCircuitWins,i+1);assert.ok(!p.unlocks.includes('circuit-wins-10'))}
  const nonWin=await recordRaceCompletion(upgraded.env,id,'motorway-win-01',false);assert.equal(nonWin.onlineCircuitWins,9);
  assert.equal((await recordRaceCompletion(upgraded.env,id,'nonbool-win-01','true')).onlineCircuitWins,9);
  assert.equal((await upgraded.call('save',{token,profile:{car:'impreza'}})).status,403);
  const awards=await Promise.all([recordRaceCompletion(upgraded.env,id,'circuit-win-010',true),recordRaceCompletion(upgraded.env,id,'circuit-win-010',true)]);
  assert.ok(awards.every(p=>p.onlineCircuitWins===10&&p.onlineRacesCompleted===13&&p.unlocks.includes('circuit-wins-10')&&p.unlocks.includes('metallic-paint')));
  assert.equal((await upgraded.call('save',{token,profile:{car:'impreza'}})).profile.garage.car,'impreza');
  assert.equal((await upgraded.call('save',{token:other.token,profile:{car:'impreza'}})).status,403);
  const otherProgress=await recordRaceCompletion(upgraded.env,other.profile.id,'circuit-win-010',true);assert.equal(otherProgress.onlineCircuitWins,1);
  const recovery=await upgraded.call('recover',{username:'CircuitKing',recoveryCode:r.recoveryCode,password:nextPw});assert.equal(recovery.profile.garage.car,'impreza');assert.equal(recovery.profile.onlineCircuitWins,10);
  assert.equal((await upgraded.call('login',{username:'CircuitKing',password:nextPw})).profile.garage.car,'impreza');
 }finally{f.close()}
});

test('Mr Bean Mini exclusive livery at five unique online circuit last-place finishes, never wins or other finishes',async()=>{
 const f=fixture();try{
  const r=await register(f,'BeanFan'),other=await register(f,'OtherBean'),id=r.profile.id,{token}=r;
  await recordRaceCompletion(f.env,id,'before-bean-001',true);
  f.db.exec('ALTER TABLE accounts DROP COLUMN online_circuit_last_places;');
  const upgraded=fixture(f.db);
  assert.equal((await verifyAccount(upgraded.env,token)).onlineCircuitLastPlaces,0);
  assert.equal((await verifyAccount(upgraded.env,token)).onlineCircuitWins,1);
  assert.equal((await upgraded.call('save',{token,profile:{car:'mini',skin:'mr-bean-mini'}})).status,403);
  await assert.rejects(recordRaceCompletion(upgraded.env,id,'bad-win-last-01',true,true),/Invalid race completion identity/);
  await assert.rejects(grantAchievement(upgraded.env,id,'mr-bean-mini'),/Invalid achievement identity/);
  assert.equal((await upgraded.call('record-race-completion',{accountId:id,eventId:'fake-last-001',lastCircuit:true})).status,404);
  assert.equal((await upgraded.call('save',{token,profile:{onlineCircuitLastPlaces:5}})).status,400);
  assert.equal((await recordRaceCompletion(upgraded.env,id,'before-bean-001',false,true)).onlineCircuitLastPlaces,0);
  assert.equal((await recordRaceCompletion(upgraded.env,id,'other-mode-001',false,'true')).onlineCircuitLastPlaces,0);
  for(let i=1;i<=4;i++){const p=await recordRaceCompletion(upgraded.env,id,'last-circuit-00'+i,false,true);assert.equal(p.onlineCircuitLastPlaces,i);assert.ok(!p.unlocks.includes('mr-bean-mini'))}
  assert.equal((await upgraded.call('save',{token,profile:{car:'mini',skin:'mr-bean-mini'}})).status,403);
  const same=await Promise.all([recordRaceCompletion(upgraded.env,id,'last-circuit-005',false,true),recordRaceCompletion(upgraded.env,id,'last-circuit-005',false,true)]);
  assert.ok(same.every(p=>p.onlineCircuitLastPlaces===5&&p.onlineCircuitWins===1&&p.onlineRacesCompleted===7&&p.unlocks.includes('mr-bean-mini')));
  assert.equal((await upgraded.call('save',{token,profile:{car:'mx5',skin:'mr-bean-mini'}})).status,403);
  assert.equal((await upgraded.call('save',{token:other.token,profile:{car:'mini',skin:'mr-bean-mini'}})).status,403);
  assert.equal((await upgraded.call('save',{token,profile:{car:'mini',skin:'mr-bean-mini'}})).profile.garage.skin,'mr-bean-mini');
  assert.equal((await upgraded.call('save',{token,profile:{car:'mx5'}})).profile.garage.skin,'default');
  f.db.prepare('UPDATE accounts SET skin=? WHERE id=?').run('mr-bean-mini',id);assert.equal((await verifyAccount(upgraded.env,token)).garage.skin,'default');
  assert.equal((await upgraded.call('save',{token,profile:{car:'mini',skin:'mr-bean-mini'}})).profile.garage.skin,'mr-bean-mini');
  const recovered=await upgraded.call('recover',{username:'BeanFan',recoveryCode:r.recoveryCode,password:nextPw});
  assert.equal(recovered.profile.garage.skin,'mr-bean-mini');assert.equal(recovered.profile.onlineCircuitLastPlaces,5);
  const otherLast=await recordRaceCompletion(upgraded.env,other.profile.id,'last-circuit-005',false,true);assert.equal(otherLast.onlineCircuitLastPlaces,1);
 }finally{f.close()}
});
test('Audi A1 is a standard saveable car with no metallic achievement bypass',async()=>{
 const f=fixture();try{
  const r=await register(f,'AudiDriver');
  const saved=await f.call('save',{token:r.token,profile:{car:'a1',color:'#aeb8c0',paintFinish:'standard'}});
  assert.equal(saved.status,200);assert.equal(saved.profile.garage.car,'a1');assert.equal(saved.profile.garage.color,'#aeb8c0');assert.deepEqual(saved.profile.unlocks,[]);
  const denied=await f.call('save',{token:r.token,profile:{car:'a1',color:'#d92727',paintFinish:'metallic'}});
  assert.equal(denied.status,403);
  assert.equal((await verifyAccount(f.env,r.token)).garage.paintFinish,'standard');
 }finally{f.close()}
});

test('World Cup awards only winning nation, gold and completion, persisted and server-only',async()=>{
 const f=fixture();try{const r=await register(f,'WorldWinner'),other=await register(f,'WorldOther'),id=r.profile.id,token=r.token;
 await grantAchievement(f.env,id,'football-25');
 for(const skin of ['football-england-kit','football-argentina-kit','football-brazil-kit'])assert.equal((await f.call('save',{token,profile:{skin}})).status,403);
 await grantAchievement(f.env,id,'world-cup-finish');assert.equal((await f.call('save',{token,profile:{paintFinish:'gold'}})).status,403);
 const result=await grantAchievement(f.env,id,'world-cup-nation-brazil');assert.ok(result.unlocks.includes('world-cup-gold'));assert.ok(result.unlocks.includes('world-cup-finish'));assert.ok(result.unlocks.includes('world-cup-nation-brazil'));assert.ok(!result.unlocks.includes('world-cup-nation-england'));
 const saved=await f.call('save',{token,profile:{skin:'football-brazil-kit',paintFinish:'gold'}});assert.equal(saved.status,200);assert.equal(saved.profile.garage.paintFinish,'gold');assert.equal(saved.profile.garage.skin,'football-brazil-kit');
 assert.equal((await f.call('save',{token,profile:{skin:'football-england-kit'}})).status,403);assert.equal((await f.call('save',{token:other.token,profile:{skin:'football-brazil-kit',paintFinish:'gold'}})).status,403);
 assert.equal((await f.call('grant-achievement',{accountId:other.profile.id,achievementId:'world-cup-gold'})).status,404);assert.equal((await verifyAccount(f.env,token)).garage.paintFinish,'gold');
 }finally{f.close()}
});

test('World Cup Elite is a separate server-only online championship entitlement',async()=>{
 const f=fixture();try{const r=await register(f,'WorldElite'),other=await register(f,'WorldSolo'),id=r.profile.id,token=r.token,skin='world-cup-online-champion';
 await grantAchievement(f.env,id,'world-cup-nation-brazil');await grantAchievement(f.env,other.profile.id,'world-cup-nation-japan');
 assert.equal((await f.call('save',{token,profile:{skin}})).status,403);
 assert.equal((await f.call('grant-achievement',{accountId:id,achievementId:skin})).status,404);
 const result=await grantAchievement(f.env,id,skin);assert.ok(result.unlocks.includes(skin));assert.ok(result.unlocks.includes('world-cup-gold'));assert.ok(result.unlocks.includes('world-cup-nation-brazil'));
 assert.equal((await f.call('save',{token,profile:{skin,paintFinish:'gold'}})).status,200);
 assert.equal((await verifyAccount(f.env,token)).garage.skin,skin);
 assert.equal((await f.call('save',{token:other.token,profile:{skin}})).status,403);
 const retry=await grantAchievement(f.env,id,skin);assert.equal(retry.unlocks.filter(v=>v===skin).length,1);
 }finally{f.close()}
});

test('Ferrari F40 combines persisted online circuit wins and deduplicated solo GP wins, with no Impreza or metallic cross-credit',async()=>{
 const f=fixture();try{const a=await register(f,'F40Driver'),b=await register(f,'F40Other'),id=a.profile.id,token=a.token;
 assert.equal(a.profile.circuitGpWins,0);
 assert.equal((await f.call('save',{token,profile:{car:'f40'}})).status,403);
 assert.equal((await f.call('save',{token,profile:{circuitGpWins:10,unlocks:['circuit-gp-wins-10']}})).status,400);
 assert.equal((await f.call('record-offline-gp-win',{accountId:id,runId:'forged-result'})).status,404);
 for(let i=0;i<4;i++)await recordRaceCompletion(f.env,id,'f40-online-'+i,true);
 await recordRaceCompletion(f.env,id,'f40-motorway-win',false);
 for(let i=0;i<5;i++)await recordOfflineGPWin(f.env,id,'f40-offline-'+i);
 let p=await verifyAccount(f.env,token);assert.equal(p.circuitGpWins,9);assert.equal(p.onlineCircuitWins,4);assert.equal(p.onlineRacesCompleted,5);assert.ok(!p.unlocks.includes('circuit-gp-wins-10'));
 assert.equal((await f.call('save',{token,profile:{car:'f40'}})).status,403);
 const awards=await Promise.all([recordOfflineGPWin(f.env,id,'f40-offline-final'),recordOfflineGPWin(f.env,id,'f40-offline-final')]);
 assert.ok(awards.every(p=>p.circuitGpWins===10&&p.unlocks.includes('circuit-gp-wins-10')&&!p.unlocks.includes('circuit-wins-10')));
 assert.equal((await f.call('save',{token,profile:{car:'f40',color:'#cc0000'}})).profile.garage.car,'f40');
 assert.equal((await verifyAccount(f.env,b.token)).circuitGpWins,0);assert.equal((await f.call('save',{token:b.token,profile:{car:'f40'}})).status,403);
 const recovered=await f.call('recover',{username:'F40Driver',recoveryCode:a.recoveryCode,password:nextPw});assert.equal(recovered.profile.circuitGpWins,10);assert.equal(recovered.profile.garage.car,'f40');
 }finally{f.close()}
});

test('Skyline unlock requires a single 100-raw-overtake run, dedupes events, survives reload, and rejects profile forgery',async()=>{
 const f=fixture();try{
  const a=await register(f,'SkylineDriver'),b=await register(f,'SkylineGuest'),id=a.profile.id,token=a.token;
  assert.equal(a.profile.motorwayBestOvertakes,0);
  assert.equal((await f.call('save',{token,profile:{car:'skyline'}})).status,403);
  assert.equal((await f.call('save',{token,profile:{motorwayBestOvertakes:100,unlocks:['motorway-overtakes-100']}})).status,400);
  assert.equal((await f.call('record-offline-motorway-run',{token,accountId:id,runId:'fake-run-012',overtakes:100})).status,404);
  await assert.rejects(recordOfflineMotorwayRun(f.env,id,'solo-bad-010',99.5));
  await assert.rejects(recordRaceCompletion(f.env,id,'online-bad-010',true,false,100));
  assert.equal((await recordOfflineMotorwayRun(f.env,id,'solo-run-001',68)).motorwayBestOvertakes,68);
  const dup=await recordOfflineMotorwayRun(f.env,id,'solo-run-001',100);assert.equal(dup.motorwayBestOvertakes,68);
  assert.equal((await recordRaceCompletion(f.env,id,'online-run-001',false,false,99)).motorwayBestOvertakes,99);
  const before=await recordOfflineMotorwayRun(f.env,id,'solo-run-002',63);assert.equal(before.motorwayBestOvertakes,99);assert.ok(!before.unlocks.includes('motorway-overtakes-100'));
  assert.equal(before.onlineRacesCompleted,1);assert.equal(before.onlineCircuitWins,0);assert.equal(before.circuitGpWins,0);
  const reached=await recordOfflineMotorwayRun(f.env,id,'solo-run-003',100);
  assert.equal(reached.motorwayBestOvertakes,100);assert.ok(reached.unlocks.includes('motorway-overtakes-100'));
  assert.equal((await f.call('save',{token,profile:{car:'skyline',color:'#aebbc3'}})).status,200);
  const again=await verifyAccount(f.env,token);assert.equal(again.garage.car,'skyline');assert.equal(again.motorwayBestOvertakes,100);
  assert.equal((await verifyAccount(f.env,b.token)).motorwayBestOvertakes,0);assert.equal((await f.call('save',{token:b.token,profile:{car:'skyline'}})).status,403);
  const recovered=await f.call('recover',{username:'SkylineDriver',recoveryCode:a.recoveryCode,password:nextPw});assert.equal(recovered.profile.motorwayBestOvertakes,100);assert.equal(recovered.profile.garage.car,'skyline');
 }finally{f.close()}
});

test('Model Y requires twenty distinct validated circuit starts, mixed solo GP and online, no public grant',async()=>{
 const f=fixture();try{const a=await register(f,'LaunchDriver'),b=await register(f,'LaunchOther'),id=a.profile.id,token=a.token,achievement='circuit-launch-boosts-20';
 assert.equal(a.profile.circuitLaunchBoosts,0);assert.equal((await f.call('save',{token,profile:{car:'modely'}})).status,403);
 assert.equal((await f.call('save',{token,profile:{circuitLaunchBoosts:20,unlocks:[achievement]}})).status,400);
 assert.equal((await f.call('record-circuit-launch-boost',{accountId:id,eventId:'client-forged-001',mode:'online',track:'sunset'})).status,404);
 await assert.rejects(grantAchievement(f.env,id,achievement),/Invalid achievement/);
 for(const mode of ['trial','football','motorway','lan',undefined])await assert.rejects(recordCircuitLaunchBoost(f.env,id,'mode-forged-001',{mode,track:'sunset'}),/Invalid circuit launch/);
 for(const track of ['motorway','football','unknown'])await assert.rejects(recordCircuitLaunchBoost(f.env,id,'track-forged-001',{mode:'online',track}),/Invalid circuit launch/);
 // Existing online participation/GP/motorway wins do not count.
 await recordOfflineGPWin(f.env,id,'ordinary-gp-001');await recordRaceCompletion(f.env,id,'ordinary-online-001',true,false);
 assert.equal((await verifyAccount(f.env,token)).circuitLaunchBoosts,0);
 for(let i=0;i<10;i++)await recordCircuitLaunchBoost(f.env,id,'trusted-online-'+i,{mode:'online',track:'sunset'});
 for(let i=0;i<9;i++)await recordCircuitLaunchBoost(f.env,id,'trusted-solo-gp-'+i,{mode:'offline-gp',track:'cliff'});
 const before=await verifyAccount(f.env,token);assert.equal(before.circuitLaunchBoosts,19);assert.ok(!before.unlocks.includes(achievement));
 assert.equal((await recordCircuitLaunchBoost(f.env,id,'trusted-online-5',{mode:'online',track:'london'})).circuitLaunchBoosts,19,'track change cannot count same run twice');
 const pending=await Promise.all(Array.from({length:5},()=>recordCircuitLaunchBoost(f.env,id,'trusted-solo-gp-9',{mode:'offline-gp',track:'cliff'})));
 assert.ok(pending.every(p=>p.circuitLaunchBoosts===20&&p.unlocks.includes(achievement)));
 assert.equal((await f.call('save',{token,profile:{car:'modely',color:'#cf2222'}})).status,200);
 const after=await verifyAccount(f.env,token);assert.equal(after.garage.car,'modely');assert.equal(after.circuitLaunchBoosts,20);
 assert.equal((await verifyAccount(f.env,b.token)).circuitLaunchBoosts,0);assert.equal((await f.call('save',{token:b.token,profile:{car:'modely'}})).status,403);
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM account_circuit_launch_boosts WHERE account_id=?').get(id).n,20);
 }finally{f.close()}
});
test('existing Tesla favourite is safely hidden until launch achievement, without erasing stored garage',async()=>{
 const f=fixture();try{const a=await register(f,'LegacyTesla');f.db.prepare('UPDATE accounts SET car=?,color=? WHERE id=?').run('modely','#aabbcc',a.profile.id);
 const p=await verifyAccount(f.env,a.token);assert.equal(p.garage.car,'mx5');assert.equal(p.garage.color,'#c42128');
 assert.equal(f.db.prepare('SELECT car FROM accounts WHERE id=?').get(a.profile.id).car,'modely');
 for(let i=0;i<20;i++)await recordCircuitLaunchBoost(f.env,a.profile.id,'old-tesla-run-'+i,{mode:'online',track:'london'});
 const q=await verifyAccount(f.env,a.token);assert.equal(q.garage.car,'modely');assert.equal(q.garage.color,'#aabbcc');
 }finally{f.close()}
});

test('authenticated solo GP launch timing bounds, dedupe, rate and mode isolation',async()=>{
 const f=fixture();try{const a=await register(f,'SoloLaunchQA'),token=a.token;
 const proof={token,eventId:'offline-launch-001',mode:'offline-gp',track:'sunset',pressOffsetMs:-450,heldAtGreen:true};
 assert.equal((await f.call('launch-boost',{...proof,token:'invalid'})).status,401);
 for(const patch of [{mode:'online'},{mode:'time-trial'},{track:'motorway'},{pressOffsetMs:-601},{pressOffsetMs:0},{heldAtGreen:false}])assert.equal((await f.call('launch-boost',{...proof,...patch})).status,400);
 const saved=await f.call('launch-boost',proof);assert.equal(saved.status,200);assert.equal(saved.profile.circuitLaunchBoosts,1);
 assert.equal((await f.call('launch-boost',{...proof,track:'cliff'})).profile.circuitLaunchBoosts,1);
 assert.equal((await f.call('launch-boost',{...proof,eventId:'offline-launch-002'})).status,429);
 assert.equal((await verifyAccount(f.env,token)).circuitLaunchBoosts,1);
 }finally{f.close()}
});
test('ten new ordinary cars persist as account favourites with no secret reward requirement',async()=>{
 const f=fixture();try{
  const a=await register(f,'ExoticGarageQA');
  for(const car of ['mclarenf1','veyron','porsche911','countach','etype','db9','gt40','shelbygt500','enzo','chiron']){
   const result=await f.call('save',{token:a.token,profile:{car,color:'#aabbcc'}});
   assert.equal(result.status,200,car);assert.equal(result.profile.garage.car,car);
   const saved=await verifyAccount(f.env,a.token);assert.equal(saved.garage.car,car);
  }
  assert.equal((await f.call('save',{token:a.token,profile:{car:'modely'}})).status,403,'Tesla still requires unlock');
 }finally{f.close()}
});
test('free car-specific reference liveries persist across account sign-in and cannot be assigned to another model',async()=>{
 const f=fixture();try{
  const a=await register(f,'CarLiveryQA');
  for(const [car,skin] of [['gt40','gt40-gulf'],['veyron','veyron-black-orange'],['veyron','veyron-blue-black'],['mini','mini-rally-26'],['porsche911','porsche-carrera-green']]){
   const result=await f.call('save',{token:a.token,profile:{car,skin}});
   assert.equal(result.status,200,car+' '+skin);assert.equal(result.profile.garage.skin,skin);
   assert.equal((await verifyAccount(f.env,a.token)).garage.skin,skin);
   assert.equal((await f.call('save',{token:a.token,profile:{car:'mx5',skin}})).status,403);
   const moved=await f.call('save',{token:a.token,profile:{car:'mx5'}});
   assert.equal(moved.status,200);assert.equal(moved.profile.garage.skin,'default');
  }
 }finally{f.close()}
});
test('Event Cup wins migrate safely, count once per champion and never grant Sunset paint',async()=>{
 const f=fixture();try{
  const r=await register(f,'EventChampion'),id=r.profile.id,token=r.token;
  assert.equal(r.profile.eventCupWins,0);
  assert.equal((await f.call('save',{token,profile:{eventCupWins:99}})).status,400);
  assert.equal((await f.call('grant',{accountId:id,cupResultId:'event-cup-win-1',cupType:'event'})).status,404);
  const p=await grantCupReward(f.env,id,'event-cup-win-1','event');assert.equal(p.eventCupWins,1);assert.equal(p.cupWins,0);assert.deepEqual(p.unlocks,[]);
  const retries=await Promise.all([grantCupReward(f.env,id,'event-cup-win-1','event'),grantCupReward(f.env,id,'event-cup-win-1','event')]);assert.ok(retries.every(x=>x.eventCupWins===1&&x.cupWins===0));
  const sunset=await grantCupReward(f.env,id,'event-cup-win-1');assert.equal(sunset.cupWins,1);assert.equal(sunset.eventCupWins,1);assert.deepEqual(sunset.unlocks,['sunset-cup']);
  const next=await grantCupReward(f.env,id,'event-cup-win-2','event');assert.equal(next.eventCupWins,2);
  assert.equal((await verifyAccount(f.env,token)).eventCupWins,2);
  // Existing tables are migrated additively in the constructor.
  const other=await register(f,'LegacyCup');await grantCupReward(f.env,other.profile.id,'legacy-cup-1');
  f.db.exec('ALTER TABLE accounts DROP COLUMN event_cup_wins;');
  const upgraded=fixture(f.db),legacy=await verifyAccount(upgraded.env,other.token);assert.equal(legacy.eventCupWins,0);assert.equal(legacy.cupWins,1);assert.deepEqual(legacy.unlocks,['sunset-cup']);
 }finally{f.close()}
});
