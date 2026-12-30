import test from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {AccountStore,accountRoute,verifyAccount,grantCupReward,grantAchievement,PASSWORD_ITERATIONS} from './accounts.js';
const origin='https://smhancock.github.io',base='https://relay.test';
const pw='correct horse battery 92',nextPw='a different password 39';
const digest=s=>createHash('sha256').update(s).digest('hex');
function fixture(){
 const db=new DatabaseSync(':memory:');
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
const userKeys=['cupWins','garage','id','unlocks','username'];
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
  assert.deepEqual(changed.profile.garage,{car:'mini',color:'#abcdef',roofColor:'#123456',stripeColor:'#fedcba',skin:'default'});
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
