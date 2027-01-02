/* Hancock Racing account API. Tokens are opaque; no password or recovery
   secret is ever retained in storage, state, events, URLs or console logs. */
const ENDPOINT='https://hancock-racing-relay.stevemhanco.workers.dev/v1/accounts/';
const KEY='hancock-racing.account.v1';
const GARAGE_FIELDS=['car','color','roofColor','stripeColor','skin','paintFinish'];
const clone=value=>value?JSON.parse(JSON.stringify(value)):null;
const readStore=(kind)=>{try{const raw=globalThis[kind]?.getItem(KEY);if(!raw)return null;const entry=JSON.parse(raw);return typeof entry?.token==='string'&&entry.token&&entry.profile?.id&&entry.profile?.username?entry:null}catch{return null}};
const writeStore=(kind,value)=>{try{const storage=globalThis[kind];if(value)storage?.setItem(KEY,JSON.stringify(value));else storage?.removeItem(KEY)}catch{/* private mode or storage disabled: keep in memory */}};
const normalizeProfile=p=>{
 if(!p||typeof p.id!=='string'||typeof p.username!=='string'||!p.id||!p.username)throw new Error('The account service returned an incomplete profile.');
 const garage={};for(const k of GARAGE_FIELDS)if(typeof p.garage?.[k]==='string')garage[k]=p.garage[k];
 return {id:p.id,username:p.username,unlocks:Array.isArray(p.unlocks)?p.unlocks.filter(v=>typeof v==='string'):[],cupWins:Number.isFinite(p.cupWins)?Math.max(0,Math.floor(p.cupWins)):0,eventCupWins:Number.isSafeInteger(p.eventCupWins)?Math.max(0,p.eventCupWins):0,onlineRacesCompleted:Number.isFinite(p.onlineRacesCompleted)?Math.max(0,Math.floor(p.onlineRacesCompleted)):0,onlineCircuitWins:Number.isFinite(p.onlineCircuitWins)?Math.max(0,Math.floor(p.onlineCircuitWins)):0,circuitGpWins:Number.isFinite(p.circuitGpWins)?Math.max(0,Math.floor(p.circuitGpWins)):(Number.isFinite(p.onlineCircuitWins)?Math.max(0,Math.floor(p.onlineCircuitWins)):0),motorwayBestOvertakes:Number.isFinite(p.motorwayBestOvertakes)?Math.max(0,Math.floor(p.motorwayBestOvertakes)):0,circuitLaunchBoosts:Number.isSafeInteger(p.circuitLaunchBoosts)?Math.max(0,p.circuitLaunchBoosts):0,onlineCircuitLastPlaces:Number.isFinite(p.onlineCircuitLastPlaces)?Math.max(0,Math.floor(p.onlineCircuitLastPlaces)):0,garage};
};
let entry=null,storageKind=null,status='guest',revision=0,profileRevision=0,refreshPending=null,saveQueue=Promise.resolve();
function readCached(){
 const session=readStore('sessionStorage'),local=readStore('localStorage');
 const saved=session||local;if(!saved)return;
 try{entry={token:saved.token,profile:normalizeProfile(saved.profile)};storageKind=session?'sessionStorage':'localStorage';status='offline'}catch{/* no usable cache */}
}
readCached();
function announce(){
 try{globalThis.dispatchEvent?.(new CustomEvent('hancock-account-changed',{detail:{profile:currentAccount(),status}}))}catch{/* non-browser test context */}
}
function persist(next,kind){
 // A deliberately unremembered login must NEVER leave a remembered token.
 writeStore('localStorage',null);writeStore('sessionStorage',null);
 entry=next;storageKind=next?kind:null;status=next?'online':'guest';++revision;++profileRevision;
 if(next&&kind)writeStore(kind,next);
 announce();
}
function updateProfile(profile){
 if(!entry)return null;
 entry={token:entry.token,profile:normalizeProfile(profile)};status='online';++profileRevision;
 if(storageKind)writeStore(storageKind,entry);announce();return currentAccount();
}
function setStatus(next){if(status!==next){status=next;announce()}}
export function accountToken(){return entry?.token||null}
export function currentAccount(){return clone(entry?.profile)}
export function accountStatus(){return status}
class AccountError extends Error{constructor(message,statusCode=0){super(message);this.name='AccountError';this.statusCode=statusCode}}
function authExpired(e){return e?.statusCode===401||/invalid (?:or expired )?(session|token)|(?:session|token) (?:is |has )?(invalid|expired)|not authenticated|sign in again/i.test(e?.message||'')}
async function request(action,data){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  let response;
  try{response=await fetch(ENDPOINT+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'omit',cache:'no-store',signal:controller.signal})}
  catch{throw new AccountError('Cannot reach the account service. You can still race as a guest or with your cached profile.',0)}
  let result;try{result=await response.json()}catch{throw new AccountError('The account service is temporarily unavailable. Try again shortly.',response.status)}
  if(!response.ok||result?.ok!==true)throw new AccountError(typeof result?.error==='string'?result.error:'The account request was unsuccessful.',response.status);
  return result;
 }finally{clearTimeout(timer)}
}
async function authenticate(action,username,password,remember,recoveryCode){
 const attempt=++revision;
 const body={username:String(username).trim(),password:String(password),remember:!!remember};
 if(action==='recover')body.recoveryCode=String(recoveryCode).trim();
 const result=await request(action,body);
 if(attempt!==revision)throw new AccountError('This sign-in was cancelled. Please try again.');
 if(typeof result.token!=='string'||!result.token)throw new AccountError('The account service did not return a session.');
 const profile=normalizeProfile(result.profile);
 persist({token:result.token,profile},remember?'localStorage':'sessionStorage');
 // Return recovery code only to the immediate caller; never cache it.
 return {profile:currentAccount(),...(typeof result.recoveryCode==='string'&&result.recoveryCode?{recoveryCode:result.recoveryCode}:{})};
}
export const registerAccount=(username,password,remember=false)=>authenticate('register',username,password,remember);
export const loginAccount=(username,password,remember=false)=>authenticate('login',username,password,remember);
export const recoverAccount=(username,recoveryCode,password,remember=false)=>authenticate('recover',username,password,remember,recoveryCode);
export async function refreshAccount(){
 const token=accountToken(),epoch=revision,version=profileRevision;if(!token)return null;
 if(refreshPending?.token===token&&refreshPending.epoch===epoch)return refreshPending.promise;
 const promise=(async()=>{
  try{const result=await request('profile',{token});if(accountToken()===token&&revision===epoch&&profileRevision===version)return updateProfile(result.profile);return currentAccount()}
  catch(e){if(accountToken()!==token||revision!==epoch)return currentAccount();if(authExpired(e)){persist(null,null);return null}setStatus('offline');return currentAccount()}
 })();
 refreshPending={token,epoch,promise};try{return await promise}finally{if(refreshPending?.promise===promise)refreshPending=null}
}
const motorwayProgressRefreshes=new Map();
// Accept only a reason to re-read authenticated account authority. Do not
// apply progress or entitlements from a browser/relay snapshot directly.
export function syncMotorwayProgress(snapshot){
 const p=currentAccount(),value=snapshot?.accountMotorwayBestOvertakes;
 if(!p?.id||!Number.isSafeInteger(value)||value<0||value<=(p.motorwayBestOvertakes||0))return;
 const key=p.id+':'+value,now=Date.now();
 if(now-(motorwayProgressRefreshes.get(key)||0)<6000)return;
 motorwayProgressRefreshes.set(key,now);if(motorwayProgressRefreshes.size>32)motorwayProgressRefreshes.delete(motorwayProgressRefreshes.keys().next().value);
 void refreshAccount().catch(()=>{});
}
const launchProgressRefreshes=new Map();
// Private server snapshot is a refresh hint, not a grant. Only the verified
// profile response can change count/ownership.
export function syncCircuitLaunchProgress(snapshot){
 const p=currentAccount(),value=snapshot?.accountCircuitLaunchBoosts;
 if(!p?.id||!Number.isSafeInteger(value)||value<0||value<=(p.circuitLaunchBoosts||0))return;
 const key=p.id+':'+value,now=Date.now();if(now-(launchProgressRefreshes.get(key)||0)<6000)return;
 launchProgressRefreshes.set(key,now);if(launchProgressRefreshes.size>32)launchProgressRefreshes.delete(launchProgressRefreshes.keys().next().value);
 void refreshAccount().catch(()=>{});
}
// Local GP input is client calculated; authenticated authority owns the
// deduplicated counter. A temporary connection failure retains the same run ID.
const launchQueueKey='hancock-racing.launch-queue.v1';
let launchQueue=[];try{launchQueue=JSON.parse(globalThis.localStorage?.getItem(launchQueueKey)||'[]');if(!Array.isArray(launchQueue))launchQueue=[]}catch{}
let launchFlushing=null,launchRetry=0;
function storeLaunchQueue(){try{globalThis.localStorage?.setItem(launchQueueKey,JSON.stringify(launchQueue))}catch{}}
async function flushOfflineLaunches(){
 if(launchFlushing)return launchFlushing;
 const token=accountToken(),id=currentAccount()?.id,epoch=revision;if(!token||!id)return null;
 launchFlushing=(async()=>{
  for(const item of launchQueue.filter(x=>x.id===id)){
   if(accountToken()!==token||revision!==epoch)break;
   try{
    await request('launch-boost',{token,...item.proof,mode:'offline-gp'});
    launchQueue=launchQueue.filter(x=>x!==item);storeLaunchQueue();
    if(accountToken()===token&&revision===epoch)await refreshAccount();
   }catch(e){
    if(e.statusCode===400||e.statusCode===403){launchQueue=launchQueue.filter(x=>x!==item);storeLaunchQueue();continue}
    if(!e.statusCode||e.statusCode===429||e.statusCode>=500){clearTimeout(launchRetry);launchRetry=setTimeout(()=>void flushOfflineLaunches(),4000);launchRetry?.unref?.()}
    break;
   }
  }
  return currentAccount();
 })();
 try{return await launchFlushing}finally{launchFlushing=null}
}
export function submitOfflineCircuitLaunch({eventId,track,pressOffsetMs,heldAtGreen}={}){
 const id=currentAccount()?.id;
 if(!id||typeof eventId!=='string'||eventId.length<8||!['sunset','london','cliff','topgear','heathfield'].includes(track)||!Number.isFinite(pressOffsetMs)||pressOffsetMs< -600||pressOffsetMs>=0||heldAtGreen!==true)return Promise.resolve(null);
 if(!launchQueue.some(x=>x.id===id&&x.proof?.eventId===eventId)){
  launchQueue.push({id,proof:{eventId,track,pressOffsetMs,heldAtGreen}});if(launchQueue.length>100)launchQueue.shift();storeLaunchQueue();
 }
 return flushOfflineLaunches();
}
export function saveAccountProfile(patch={}){
 const token=accountToken(),epoch=revision;if(!token)return Promise.resolve(null);
 const profile={};for(const name of GARAGE_FIELDS)if(typeof patch?.[name]==='string')profile[name]=patch[name];
 if(!Object.keys(profile).length)return Promise.resolve(currentAccount());
 const task=saveQueue.catch(()=>{}).then(async()=>{
  if(accountToken()!==token||revision!==epoch)return null;
  try{const result=await request('save',{token,profile});return accountToken()===token&&revision===epoch?updateProfile(result.profile):null}
  catch(e){if(accountToken()===token&&revision===epoch){if(authExpired(e))persist(null,null);else if(!e.statusCode||e.statusCode>=500)setStatus('offline')}throw e}
 });
 saveQueue=task;return task;
}
export async function logoutAccount(){
 const token=accountToken();persist(null,null);if(!token)return;
 try{await request('logout',{token})}catch{/* local sign-out must still work offline */}
}
if(typeof globalThis.addEventListener==='function'){
 globalThis.addEventListener('storage',e=>{
  if(e.key!==KEY||storageKind==='sessionStorage')return;
  const saved=readStore('localStorage');
  if(!saved){if(storageKind==='localStorage'){entry=null;storageKind=null;status='guest';++revision;announce()}return}
  try{
   const profile=normalizeProfile(saved.profile);
   if(accountToken()!==saved.token){++revision;status='offline'}
   entry={token:saved.token,profile};storageKind='localStorage';++profileRevision;announce();
  }catch{/* ignore corrupt storage */}
 });
 globalThis.addEventListener('online',()=>{if(accountToken()){void refreshAccount();void flushOfflineLaunches()}});
 globalThis.addEventListener('hancock-account-changed',()=>{if(accountToken()&&launchQueue.length&&!launchFlushing)void flushOfflineLaunches()});
}
