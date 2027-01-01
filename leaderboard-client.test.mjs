import test from 'node:test';import assert from 'node:assert/strict';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
globalThis.localStorage=store();globalThis.sessionStorage=store();
const id='abc-account',profile={id,username:'Steve',unlocks:[],cupWins:0,garage:{}};
const auth=await import('./account-client.js?v=8');
let authRequests=0,posts=[],getRequests=0,fail=false,reject=false;
globalThis.fetch=async(url,opts={})=>{
 const u=new URL(url);
 if(u.pathname.startsWith('/v1/accounts/')){authRequests++;return Response.json({ok:true,token:'test-token',profile})}
 if(u.pathname.endsWith('/score')){
  const d=JSON.parse(opts.body);posts.push(d);assert.equal(opts.headers.Authorization,'Bearer test-token');
  assert.ok(!Object.hasOwn(d,'accountId'));if(fail)throw Error('offline');
  if(reject)return Response.json({error:'Invalid score'},{status:400});
  return Response.json({ok:true,recorded:1,season:'account-1'});
 }
 getRequests++;return Response.json({season:'account-1',entries:[],mine:{value:77,rank:120}});
};
const L=await import('./leaderboard-client.js?v=10');
test('guest read only, account-scoped run, persistent queue, rejected score not reported as saved, own rank beyond first 100',async()=>{
 assert.equal(L.newRankedRun(),null);assert.equal(await L.submitRankedScore(null,'motorway_solo',10),false);assert.equal(posts.length,0);
 assert.deepEqual(await L.fetchLeaderboard('motorway_solo'),[]);assert.match(L.rankedStatus(),/unranked/);
 await auth.loginAccount('Steve','test-password',true);
 const run=L.newRankedRun();assert.equal(run.accountId,id);assert.equal(await L.submitRankedScore(run,'motorway_solo',10),true);
 reject=true;assert.equal(await L.submitRankedScore(L.newRankedRun(),'motorway_solo',-1),false);reject=false;
 fail=true;const offline=L.newRankedRun();assert.equal(await L.submitRankedScore(offline,'motorway_solo',25),false);
 assert.match(localStorage.getItem('hancock-ranked-queue-account-1'),/25/);
 fail=false;await L.flushRankedScores();assert.equal(JSON.parse(localStorage.getItem('hancock-ranked-queue-account-1')).length,0);
 assert.equal(await L.loadRankedPersonalBest('motorway_solo'),77);assert.match(L.rankingLocalKey('x'),/abc-account/);
 await auth.logoutAccount();assert.equal(await L.submitRankedScore(run,'motorway_solo',99),false);assert.match(L.rankingLocalKey('x'),/guest/);
 assert.ok(posts.every(p=>p.value!==99));assert.ok(getRequests>=2);
});
