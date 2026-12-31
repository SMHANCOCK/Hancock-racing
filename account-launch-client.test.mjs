import assert from 'node:assert/strict';
class Store{data=new Map();getItem(k){return this.data.get(k)??null}setItem(k,v){this.data.set(k,String(v))}removeItem(k){this.data.delete(k)}}
globalThis.localStorage=new Store();globalThis.sessionStorage=new Store();
let profile={id:'fixture-account',username:'LaunchQA',unlocks:[],garage:{}},network=true;
const accepted=new Set(),calls=[];
globalThis.fetch=async (url,opts)=>{
 const action=url.split('/').at(-1),body=JSON.parse(opts.body);calls.push({action,body});
 if(!network)throw Error('offline');
 if(action==='launch-boost'){assert.equal(body.token,'token-fixture');assert.equal(body.mode,'offline-gp');accepted.add(body.eventId);profile={...profile,circuitLaunchBoosts:accepted.size};}
 return Response.json({ok:true,profile,...(action==='login'?{token:'token-fixture'}:{})});
};
const m=await import('./account-client.js');
const event={eventId:'fixture-gp-001',track:'sunset',pressOffsetMs:-350,heldAtGreen:true};
await m.submitOfflineCircuitLaunch(event);assert.equal(calls.length,0);
await m.loginAccount('LaunchQA','password',true);
await m.submitOfflineCircuitLaunch({...event,pressOffsetMs:0});assert.equal(accepted.size,0);
network=false;await m.submitOfflineCircuitLaunch(event);
const queued=JSON.parse(localStorage.getItem('hancock-racing.launch-queue.v1'));
assert.equal(queued[0].proof.eventId,event.eventId);assert.ok(!JSON.stringify(queued).includes('token-fixture'));
network=true;await m.submitOfflineCircuitLaunch(event);
assert.equal(m.currentAccount().circuitLaunchBoosts,1);assert.equal(accepted.size,1);
assert.deepEqual(JSON.parse(localStorage.getItem('hancock-racing.launch-queue.v1')),[]);
await m.submitOfflineCircuitLaunch(event);assert.equal(m.currentAccount().circuitLaunchBoosts,1);
console.log('Offline retry uses the same run ID and account; counter comes only from authenticated profile.');
