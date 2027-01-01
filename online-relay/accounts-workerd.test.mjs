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
const fixture=`import {AccountStore,accountRoute,verifyAccount,grantCupReward,grantAchievement,recordRaceCompletion,recordOfflineGPWin,recordOfflineMotorwayRun,recordCircuitLaunchBoost} from './accounts.js';
 export {AccountStore};
 export default {async fetch(request,env){
  const result=await accountRoute(request,env);if(result)return result;
  const path=new URL(request.url).pathname,data=await request.json();
  if(path==='/test-only-grant')return Response.json(await grantCupReward(env,data.accountId,data.resultId));
  if(path==='/test-only-achievement')return Response.json(await grantAchievement(env,data.accountId,data.achievementId));
  if(path==='/test-only-race')return Response.json(await recordRaceCompletion(env,data.accountId,data.eventId,data.wonCircuit,data.lastCircuit,data.motorwayOvertakes));
  if(path==='/test-only-offline-gp')return Response.json(await recordOfflineGPWin(env,data.accountId,data.runId));
  if(path==='/test-only-offline-motorway')return Response.json(await recordOfflineMotorwayRun(env,data.accountId,data.runId,data.overtakes));
  if(path==='/test-only-launch')return Response.json(await recordCircuitLaunchBoost(env,data.accountId,data.eventId,{mode:data.mode,track:data.track}));
  if(path==='/test-only-verify')return Response.json(await verifyAccount(env,data.token));
  return new Response(null,{status:404});
 }};`;
const pw='workerd-test password 98',newPw='new workerd password 76';
const source=readFileSync(join(here,'accounts.js'),'utf8');
function instance(persist){
 return new Miniflare({
  telemetry:{enabled:false},enableDevRegistry:false,logRequests:false,resourcePersistencePath:persist,
  workers:[{config:{name:'accounts-test',compatibilityDate:'2026-12-01',
   manifest:{mainModule:'online-relay/fixture.js',modulesRoot:dirname(here),modules:{'online-relay/fixture.js':{type:'esm',contents:fixture},'online-relay/accounts.js':{type:'esm',contents:source},'online-relay/circuit-launch-evidence.js':{type:'esm',contents:readFileSync(join(here,'circuit-launch-evidence.js'),'utf8')},'world-cup-rewards.js':{type:'esm',contents:readFileSync(join(here,'..','world-cup-rewards.js'),'utf8')},'vehicle-exclusive-livery.js':{type:'esm',contents:readFileSync(join(here,'..','vehicle-exclusive-livery.js'),'utf8')}}},
   env:{ACCOUNTS:{type:'durable-object',worker:'accounts-test',exportName:'AccountStore'}},
   exports:{AccountStore:{type:'durable-object',storage:'sqlite'}}
  }}]
 });
}
async function call(mf,path,data,origin='https://smhancock.github.io'){
 const res=await mf.dispatchFetch('https://accounts.test/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.55'},body:JSON.stringify(data)});
 return {status:res.status,body:await res.json()};
}
test('actual workerd/SQLite: scrypt, persistent accounts and sessions across restart, atomic reward and recovery',async()=>{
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
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{paintFinish:'metallic'}})).status,403);
  for(let i=1;i<=4;i++){const result=await call(mf,'test-only-race',{accountId:profile.id,eventId:'workerd-race-00'+i});assert.equal(result.body.onlineRacesCompleted,i);assert.ok(!result.body.unlocks.includes('metallic-paint'))}
  const race={accountId:profile.id,eventId:'workerd-race-005'};
  const raceAwards=await Promise.all([call(mf,'test-only-race',race),call(mf,'test-only-race',race)]);assert.ok(raceAwards.every(x=>x.body.onlineRacesCompleted===5&&x.body.unlocks.includes('metallic-paint')));
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{paintFinish:'metallic'}})).body.profile.garage.paintFinish,'metallic');
  const teamKit={accountId:profile.id,achievementId:'football-25'};
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{skin:'football-yellow-kit'}})).status,403);
  const teamKitGrants=await Promise.all([call(mf,'test-only-achievement',teamKit),call(mf,'test-only-achievement',teamKit)]);
  assert.ok(teamKitGrants.every(x=>x.body.unlocks.includes('football-25')));
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{skin:'football-yellow-kit'}})).body.profile.garage.skin,'football-yellow-kit');
  const aygoGrant={accountId:profile.id,achievementId:'football-wins-5'};
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{car:'aygo'}})).status,403);
  assert.ok((await call(mf,'test-only-achievement',aygoGrant)).body.unlocks.includes('football-wins-5'));
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{car:'aygo'}})).body.profile.garage.car,'aygo');
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{car:'impreza'}})).status,403);
  for(let i=0;i<9;i++){const result=await call(mf,'test-only-race',{accountId:profile.id,eventId:'workerd-circuit-00'+i,wonCircuit:true});assert.equal(result.body.onlineCircuitWins,i+1);assert.ok(!result.body.unlocks.includes('circuit-wins-10'))}
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{car:'f40'}})).status,403);
  const gp={accountId:profile.id,runId:'workerd-offline-gp-001'};
  const gpAwards=await Promise.all([call(mf,'test-only-offline-gp',gp),call(mf,'test-only-offline-gp',gp)]);
  assert.ok(gpAwards.every(x=>x.body.circuitGpWins===10&&x.body.onlineCircuitWins===9&&x.body.unlocks.includes('circuit-gp-wins-10')&&!x.body.unlocks.includes('circuit-wins-10')));
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{car:'f40'}})).body.profile.garage.car,'f40');
  const circuitWin={accountId:profile.id,eventId:'workerd-circuit-010',wonCircuit:true};
  const wins=await Promise.all([call(mf,'test-only-race',circuitWin),call(mf,'test-only-race',circuitWin)]);
  assert.ok(wins.every(x=>x.body.onlineCircuitWins===10&&x.body.unlocks.includes('circuit-wins-10')));
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{car:'impreza'}})).body.profile.garage.car,'impreza');
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{car:'mini',skin:'mr-bean-mini'}})).status,403);
  for(let i=1;i<=4;i++){const result=await call(mf,'test-only-race',{accountId:profile.id,eventId:'workerd-last-00'+i,lastCircuit:true});assert.equal(result.body.onlineCircuitLastPlaces,i);assert.ok(!result.body.unlocks.includes('mr-bean-mini'))}
  const beanLast={accountId:profile.id,eventId:'workerd-last-005',lastCircuit:true};
  const lasts=await Promise.all([call(mf,'test-only-race',beanLast),call(mf,'test-only-race',beanLast)]);assert.ok(lasts.every(x=>x.body.onlineCircuitLastPlaces===5&&x.body.unlocks.includes('mr-bean-mini')));
  assert.equal((await call(mf,'v1/accounts/save',{token,profile:{car:'mini',skin:'mr-bean-mini'}})).body.profile.garage.skin,'mr-bean-mini');
  await mf.dispose();mf=instance(dir);
  const restored=await call(mf,'v1/accounts/profile',{token});assert.equal(restored.status,200);assert.equal(restored.body.profile.cupWins,1);assert.equal(restored.body.profile.garage.car,'mini');assert.deepEqual(restored.body.profile.unlocks,['sunset-cup','football-10','football-25','football-wins-5','metallic-paint','circuit-wins-10','circuit-gp-wins-10','mr-bean-mini']);assert.equal(restored.body.profile.garage.skin,'mr-bean-mini');
  assert.equal(restored.body.profile.onlineRacesCompleted,20);assert.equal(restored.body.profile.onlineCircuitWins,10);assert.equal(restored.body.profile.circuitGpWins,11);assert.equal((await call(mf,'test-only-offline-gp',gp)).body.circuitGpWins,11);assert.equal(restored.body.profile.onlineCircuitLastPlaces,5);assert.equal(restored.body.profile.garage.paintFinish,'metallic');
  assert.equal((await call(mf,'test-only-race',race)).body.onlineRacesCompleted,20);
  const duplicate=await call(mf,'test-only-grant',reward);assert.equal(duplicate.body.cupWins,1);const duplicateAchievement=await call(mf,'test-only-achievement',achievement);assert.deepEqual(duplicateAchievement.body.unlocks,['sunset-cup','football-10','football-25','football-wins-5','metallic-paint','circuit-wins-10','circuit-gp-wins-10','mr-bean-mini']);
  const unlocked=await call(mf,'v1/accounts/save',{token,profile:{skin:'sunset-cup'}});assert.equal(unlocked.body.profile.garage.skin,'sunset-cup');
  const recovery=await call(mf,'v1/accounts/recover',{username:'WORKERDDRIVER',recoveryCode,password:newPw,remember:true});assert.equal(recovery.status,200);assert.notEqual(recovery.body.recoveryCode,recoveryCode);assert.equal(recovery.body.profile.onlineRacesCompleted,20);assert.equal(recovery.body.profile.garage.paintFinish,'metallic');assert.equal(recovery.body.profile.garage.car,'mini');
  for(const old of [token,signIn.body.token])assert.equal((await call(mf,'test-only-verify',{token:old})).body,null);
  assert.equal((await call(mf,'v1/accounts/recover',{username:'WorkerdDriver',recoveryCode,password:pw})).status,401);
  assert.equal((await call(mf,'v1/accounts/login',{username:'WorkerdDriver',password:pw})).status,401);
  const fresh=await call(mf,'v1/accounts/login',{username:'WorkerdDriver',password:newPw});assert.equal(fresh.status,200);assert.equal(fresh.body.profile.garage.skin,'sunset-cup');assert.equal(fresh.body.profile.garage.paintFinish,'metallic');
  const worldCup={accountId:profile.id,achievementId:'world-cup-nation-brazil'};
  assert.equal((await call(mf,'v1/accounts/save',{token:fresh.body.token,profile:{skin:'football-brazil-kit',paintFinish:'gold'}})).status,403);
  const gold=await call(mf,'test-only-achievement',worldCup);assert.ok(gold.body.unlocks.includes('world-cup-gold'));assert.ok(gold.body.unlocks.includes('world-cup-nation-brazil'));assert.ok(!gold.body.unlocks.includes('world-cup-nation-england'));
  const goldSave=await call(mf,'v1/accounts/save',{token:fresh.body.token,profile:{skin:'football-brazil-kit',paintFinish:'gold'}});assert.equal(goldSave.status,200);assert.equal(goldSave.body.profile.garage.paintFinish,'gold');
  await mf.dispose();mf=instance(dir);const worldRestored=await call(mf,'v1/accounts/profile',{token:fresh.body.token});assert.equal(worldRestored.body.profile.garage.skin,'football-brazil-kit');assert.equal(worldRestored.body.profile.garage.paintFinish,'gold');
  const motorway={accountId:profile.id,runId:'workerd-motorway-solo-001',overtakes:99};
  assert.equal((await call(mf,'v1/accounts/save',{token:fresh.body.token,profile:{car:'skyline'}})).status,403);
  assert.equal((await call(mf,'v1/accounts/record-offline-motorway-run',motorway)).status,404);
  assert.equal((await call(mf,'test-only-offline-motorway',motorway)).body.motorwayBestOvertakes,99);
  const duplicateRun=await call(mf,'test-only-offline-motorway',{...motorway,overtakes:100});assert.equal(duplicateRun.body.motorwayBestOvertakes,99);assert.ok(!duplicateRun.body.unlocks.includes('motorway-overtakes-100'));
  const online={accountId:profile.id,eventId:'workerd-motorway-online-001',motorwayOvertakes:100};
  const sky=await call(mf,'test-only-race',online);assert.equal(sky.body.motorwayBestOvertakes,100);assert.ok(sky.body.unlocks.includes('motorway-overtakes-100'));
  assert.equal((await call(mf,'v1/accounts/save',{token:fresh.body.token,profile:{car:'skyline'}})).body.profile.garage.car,'skyline');
  await mf.dispose();mf=instance(dir);const skylineRestored=await call(mf,'v1/accounts/profile',{token:fresh.body.token});assert.equal(skylineRestored.body.profile.motorwayBestOvertakes,100);assert.equal(skylineRestored.body.profile.garage.car,'skyline');assert.ok(skylineRestored.body.profile.unlocks.includes('motorway-overtakes-100'));

  // The real authority persists one validated launch per race across a
  // restart; bypass paths and legacy account garage claims remain denied.
  assert.equal((await call(mf,'v1/accounts/save',{token:fresh.body.token,profile:{car:'modely'}})).status,403);
  for(let i=0;i<19;i++){const x=await call(mf,'test-only-launch',{accountId:profile.id,eventId:'workerd-launch-'+i,mode:i%2?'online':'offline-gp',track:'london'});assert.equal(x.body.circuitLaunchBoosts,i+1)}
  const dupLaunch=await call(mf,'test-only-launch',{accountId:profile.id,eventId:'workerd-launch-1',mode:'online',track:'cliff'});assert.equal(dupLaunch.body.circuitLaunchBoosts,19);assert.ok(!dupLaunch.body.unlocks.includes('circuit-launch-boosts-20'));
  assert.equal((await call(mf,'v1/accounts/record-circuit-launch-boost',{accountId:profile.id,eventId:'public-claim-1',mode:'online',track:'sunset'})).status,404);
  await mf.dispose();mf=instance(dir);const launchPre=await call(mf,'v1/accounts/profile',{token:fresh.body.token});assert.equal(launchPre.body.profile.circuitLaunchBoosts,19);
  const launch=await call(mf,'test-only-launch',{accountId:profile.id,eventId:'workerd-launch-19',mode:'online',track:'sunset'});assert.equal(launch.body.circuitLaunchBoosts,20);assert.ok(launch.body.unlocks.includes('circuit-launch-boosts-20'));
  assert.equal((await call(mf,'v1/accounts/save',{token:fresh.body.token,profile:{car:'modely'}})).body.profile.garage.car,'modely');
  await mf.dispose();mf=instance(dir);const launchRestored=await call(mf,'v1/accounts/profile',{token:fresh.body.token});assert.equal(launchRestored.body.profile.circuitLaunchBoosts,20);assert.equal(launchRestored.body.profile.garage.car,'modely');

  const invalidOrigin=await call(mf,'v1/accounts/profile',{token:fresh.body.token},'https://evil.test');assert.equal(invalidOrigin.status,403);
  const forbidden=await call(mf,'v1/accounts/grant',reward);assert.equal(forbidden.status,404);assert.equal((await call(mf,'v1/accounts/grant-achievement',achievement)).status,404);
  assert.equal((await call(mf,'v1/accounts/record-race-completion',race)).status,404);assert.equal((await call(mf,'v1/accounts/record-offline-gp-win',gp)).status,404);
  console.log('PASS actual workerd KDF, durable persistence, reward idempotency, recovery revocation, origin gate.');
 }finally{await mf.dispose();rmSync(dir,{recursive:true,force:true})}
});
