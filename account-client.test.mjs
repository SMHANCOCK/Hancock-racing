import assert from 'node:assert/strict';
class Store{
 constructor(){this.data=new Map()}
 getItem(k){return this.data.get(k)??null}
 setItem(k,v){this.data.set(k,String(v))}
 removeItem(k){this.data.delete(k)}
}
globalThis.localStorage=new Store();globalThis.sessionStorage=new Store();
const emitted=[];globalThis.dispatchEvent=e=>{emitted.push(e.detail);return true};
let requestMode='success',calls=[],profile={id:'id-1',username:'Racer_1',cupWins:2,unlocks:['sunset-cup'],garage:{car:'mini',color:'#123456',skin:'sunset-cup'}};
globalThis.fetch=async (url,o)=>{
 const action=url.split('/').at(-1),data=JSON.parse(o.body);calls.push({action,data});
 if(requestMode==='offline')throw Error('network unavailable');
 if(requestMode==='locked')return {ok:false,status:403,json:async()=>({ok:false,error:'Skin is locked'})};
 if(requestMode==='expired')return {ok:false,status:401,json:async()=>({ok:false,error:'Invalid session'})};
 if(action==='save')profile={...profile,garage:{...profile.garage,...data.profile}};
 if(action==='logout')return {ok:true,status:200,json:async()=>({ok:true})};
 return {ok:true,status:200,json:async()=>({ok:true,profile,...(['register','login','recover'].includes(action)?{token:'secret-token-'+action}:{}),...(action==='register'||action==='recover'?{recoveryCode:'private-code'}:{})})};
};
const m=await import('./account-client.js');
assert.equal(m.accountToken(),null);assert.equal(m.currentAccount(),null);assert.equal(m.accountStatus(),'guest');
const sign=await m.registerAccount('Racer_1','password-test-123',true);
assert.equal(sign.recoveryCode,'private-code');assert.equal(m.accountToken(),'secret-token-register');assert.equal(m.accountStatus(),'online');
const key='hancock-racing.account.v1';
assert.ok(localStorage.getItem(key).includes('secret-token-register'));assert.equal(sessionStorage.getItem(key),null);
assert.ok(!localStorage.getItem(key).includes('password-test-123'));assert.ok(!localStorage.getItem(key).includes('private-code'));assert.ok(!JSON.stringify(emitted).includes('secret-token-register'));
const remembered=await import('./account-client.js?reload=remembered');
assert.equal(remembered.currentAccount().username,'Racer_1');assert.equal(remembered.accountStatus(),'offline');await remembered.refreshAccount();assert.equal(remembered.accountStatus(),'online');
requestMode='offline';assert.equal((await m.refreshAccount()).id,'id-1');assert.equal(m.accountStatus(),'offline');
await assert.rejects(m.saveAccountProfile({skin:'sunset-cup'}));assert.equal(m.currentAccount().garage.skin,'sunset-cup');
requestMode='success';await m.refreshAccount();await Promise.all([m.saveAccountProfile({color:'#ffffff',password:'must-not-send'}),m.saveAccountProfile({roofColor:'#000000'})]);
assert.equal(m.currentAccount().garage.color,'#ffffff');assert.equal(m.currentAccount().garage.roofColor,'#000000');assert.ok(!calls.find(c=>c.action==='save'&&c.data.profile.password));
requestMode='locked';await assert.rejects(m.saveAccountProfile({skin:'locked-cup'}));assert.equal(m.accountToken(),'secret-token-register');assert.equal(m.currentAccount().username,'Racer_1');
requestMode='expired';assert.equal(await m.refreshAccount(),null);assert.equal(m.accountToken(),null);assert.equal(localStorage.getItem(key),null);
requestMode='success';await m.loginAccount('Racer_1','password-test-123',false);assert.equal(localStorage.getItem(key),null);assert.ok(sessionStorage.getItem(key).includes('secret-token-login'));
const session=await import('./account-client.js?reload=session');assert.equal(session.currentAccount().id,'id-1');
await m.recoverAccount('Racer_1','private-code','new-password-test-123',false);assert.equal(calls.at(-1).data.recoveryCode,'private-code');assert.ok(!sessionStorage.getItem(key).includes('private-code'));
requestMode='offline';await m.logoutAccount();assert.equal(m.currentAccount(),null);assert.equal(sessionStorage.getItem(key),null);
console.log('PASS guest, remembered/session reload, offline cache, save allowlist+serialization, auth expiry, recovery, offline sign-out, sensitive data excluded from storage/events.');
