// Run after npm install in online-relay. Uses the real Cloudflare workerd
// SQLite Durable Object, with local isolated disposable persistence only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Miniflare} from 'miniflare';
const here=dirname(fileURLToPath(import.meta.url));
const fixture=`import {AccountStore,accountRoute,verifyAccount,grantCupReward,grantAchievement} from './accounts.js';
 export {AccountStore};
 export default {async fetch(request,env){
  const result=await accountRoute(request,env);if(result)return result;
  const path=new URL(request.url).pathname,data=await request.json();
  if(path==='/test-only-grant')return Response.json(await grantCupReward(env,data.accountId,data.resultId));
  if(path==='/test-only-achievement')return Response.json(await grantAchievement(env,data.accountId,data.achievementId));
  if(path==='/test-only-verify')return Response.json(await verifyAccount(env,data.token));
  return new Response(null,{status:404});
 }};`;
const pw='workerd-test password 98',newPw='new workerd password 76';
const source=readFileSync(join(here,'accounts.js'),'utf8');
function instance(persist){
 return new Miniflare({
  telemetry:{enabled:false},enableDevRegistry:false,logRequests:false,resourcePersistencePath:persist,
  workers:[{config:{name:'accounts-test',compatibilityDate:'2026-12-01',
   manifest:{mainModule:'fixture.js',modulesRoot:here,modules:{'fixture.js':{type:'esm',contents:fixture},'accounts.js':{type:'esm',contents:source}}},
   env:{ACCOUNTS:{type:'durable-object',worker:'accounts-test',exportName:'AccountStore'}},
   exports:{AccountStore:{type:'durable-object',storage:'sqlite'}}
  }}]
 });
}
async function call(mf,path,data,origin='https://smhancock.github.io'){
 const res=await mf.dispatchFetch('https://accounts.test/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.55'},body:JSON.stringify(data)});
 return {status:res.status,body:await res.json()};
}
test('actual workerd/SQLite: PBKDF2 600k, persistent accounts and sessions across restart, atomic reward and recovery',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'hancock-account-workerd-'));let mf=instance(dir);
 try{
  const a=await call(mf,'v1/accounts/register',{username:'WorkerdDriver',password:pw,remember:true});assert.equal(a.status,201);assert.ok(a.body.token);assert.ok(a.body.recoveryCode);
  const {token,recoveryCode,profile}=a.body;
  const signIn=await call(mf,'v1/accounts/login',{username:'workErddriver',password:pw});assert.equal(signIn.status,200);assert.notEqual(signIn.body.token,token);
  const save=await call(mf,'v1/accounts/save',{token,profile:{car:'mini',color:'#345678',skin:''}});assert.equal(save.status,200);assert.equal(save.body.profile.garage.car,'mini');
  const lock=await call(mf,'v1/accounts/save',{token,profile:{skin:'sunset-cup'}});assert.equal(lock.status,403);
  const reward={accountId:profile.id,resultId:'workerd-cup-result-001'};
  const awards=await Promise.all([call(mf,'test-only-grant',reward),call(mf,'test-only-grant',reward)]);assert.ok(awards.every(x=>x.body.cupWins===1));
  const achievement={accountId:profile.id,achievementId:'football-10'};
  const lockedFootball=await call(mf,'v1/accounts/save',{token,profile:{skin:'football-10'}});assert.equal(lockedFootball.status,403);
  const achievements=await Promise.all([call(mf,'test-only-achievement',achievement),call(mf,'test-only-achievement',achievement)]);assert.ok(achievements.every(x=>x.body.unlocks.includes('football-10')&&x.body.cupWins===1));
  const footballSkin=await call(mf,'v1/accounts/save',{token,profile:{skin:'football-10'}});assert.equal(footballSkin.body.profile.garage.skin,'football-10');
  await mf.dispose();mf=instance(dir);
  const restored=await call(mf,'v1/accounts/profile',{token});assert.equal(restored.status,200);assert.equal(restored.body.profile.cupWins,1);assert.equal(restored.body.profile.garage.car,'mini');assert.deepEqual(restored.body.profile.unlocks,['sunset-cup','football-10']);assert.equal(restored.body.profile.garage.skin,'football-10');
  const duplicate=await call(mf,'test-only-grant',reward);assert.equal(duplicate.body.cupWins,1);const duplicateAchievement=await call(mf,'test-only-achievement',achievement);assert.deepEqual(duplicateAchievement.body.unlocks,['sunset-cup','football-10']);
  const unlocked=await call(mf,'v1/accounts/save',{token,profile:{skin:'sunset-cup'}});assert.equal(unlocked.body.profile.garage.skin,'sunset-cup');
  const recovery=await call(mf,'v1/accounts/recover',{username:'WORKERDDRIVER',recoveryCode,password:newPw,remember:true});assert.equal(recovery.status,200);assert.notEqual(recovery.body.recoveryCode,recoveryCode);
  for(const old of [token,signIn.body.token])assert.equal((await call(mf,'test-only-verify',{token:old})).body,null);
  assert.equal((await call(mf,'v1/accounts/recover',{username:'WorkerdDriver',recoveryCode,password:pw})).status,401);
  assert.equal((await call(mf,'v1/accounts/login',{username:'WorkerdDriver',password:pw})).status,401);
  const fresh=await call(mf,'v1/accounts/login',{username:'WorkerdDriver',password:newPw});assert.equal(fresh.status,200);assert.equal(fresh.body.profile.garage.skin,'sunset-cup');
  const invalidOrigin=await call(mf,'v1/accounts/profile',{token:fresh.body.token},'https://evil.test');assert.equal(invalidOrigin.status,403);
  const forbidden=await call(mf,'v1/accounts/grant',reward);assert.equal(forbidden.status,404);assert.equal((await call(mf,'v1/accounts/grant-achievement',achievement)).status,404);
  console.log('PASS actual workerd KDF, durable persistence, reward idempotency, recovery revocation, origin gate.');
 }finally{await mf.dispose();rmSync(dir,{recursive:true,force:true})}
});
