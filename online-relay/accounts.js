import {isFreeVehicleSkin,freeVehicleSkinAllowed} from '../vehicle-exclusive-livery.js';
import {validLaunchOffset} from './circuit-launch-evidence.js';
import {scrypt,pbkdf2} from 'node:crypto';
import {WORLD_CUP_FINISH_UNLOCK,WORLD_CUP_GOLD_UNLOCK,WORLD_CUP_ONLINE_CHAMPION,WORLD_CUP_NATIONAL_SKINS,WORLD_CUP_NATION_UNLOCKS,worldCupSkinUnlock,GOLD_PAINT_FINISH} from '../world-cup-rewards.js';
// Persistent account authority for Hancock Racing. No email, no external
// identity provider, and no plaintext passwords, tokens or recovery codes.
const GAME_ORIGIN='https://smhancock.github.io';
const ACCOUNT_OBJECT='hancock-accounts-v1';
const API_PREFIX='/v1/accounts/';
const PUBLIC_ACTIONS=new Set(['register','login','recover','profile','save','logout','launch-boost']);
const ACHIEVEMENTS=new Set(['football-10','football-25','football-wins-5',WORLD_CUP_FINISH_UNLOCK,WORLD_CUP_GOLD_UNLOCK,WORLD_CUP_ONLINE_CHAMPION,...WORLD_CUP_NATION_UNLOCKS]);
const SKIN_ENTITLEMENTS=new Map([
 ['sunset-cup','sunset-cup'],['football-10','football-10'],
 ['football-red-kit','football-25'],['football-blue-kit','football-25'],['football-yellow-kit','football-25'],['mr-bean-mini','mr-bean-mini'],[WORLD_CUP_ONLINE_CHAMPION,WORLD_CUP_ONLINE_CHAMPION],...WORLD_CUP_NATIONAL_SKINS.map(skin=>[skin,worldCupSkinUnlock(skin)])
]);
const skinUnlocked=(skin,unlocks,car)=>freeVehicleSkinAllowed(skin,car)|| (skin!=='mr-bean-mini'||car==='mini')&&SKIN_ENTITLEMENTS.has(skin)&&unlocks.includes(SKIN_ENTITLEMENTS.get(skin));
const METALLIC_UNLOCK_RACES=5,CIRCUIT_UNLOCK_WINS=10,F40_UNLOCK_WINS=10,BEAN_UNLOCK_LASTS=5,SKYLINE_UNLOCK_OVERTAKES=100,MODEL_Y_UNLOCK_LAUNCHES=20;
const CARS=new Set(['original','mx5','mini','clio','zx','sport','mr2','estate','fiesta','focus','p406','synergy','galaxy','tiguan','midget','aygo','impreza','a1','f40','skyline','modely','mclarenf1','veyron','porsche911','countach','etype','db9','gt40','shelbygt500','enzo','chiron']);
const CAR_ENTITLEMENTS=new Map([['aygo','football-wins-5'],['impreza','circuit-wins-10'],['f40','circuit-gp-wins-10'],['skyline','motorway-overtakes-100'],['modely','circuit-launch-boosts-20']]);
const carUnlocked=(car,unlocks)=>CARS.has(car)&&(!CAR_ENTITLEMENTS.has(car)||unlocks.includes(CAR_ENTITLEMENTS.get(car)));
const DAY=86400000,SESSION_SHORT=DAY,SESSION_REMEMBER=45*DAY,MAX_SESSIONS=8;
const WINDOW=15*60*1000,MAX_BODY=4096,MAX_ACCOUNTS=5000;
export const PASSWORD_ITERATIONS=600000; // legacy PBKDF2 only
export const PASSWORD_KDF='scrypt-n32768-r8-p3-v1';
export const LEGACY_PASSWORD_KDF='pbkdf2-sha256-600000-v1';
const SCRYPT_OPTIONS=Object.freeze({N:32768,r:8,p:3,maxmem:64*1024*1024});
const MAX_KDF_PENDING=4;
const DEFAULT_GARAGE=Object.freeze({car:'mx5',color:'#c42128',roofColor:'#ffffff',stripeColor:'#ffffff',skin:'default',paintFinish:'standard'});
const utf8=new TextEncoder();
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const randomBytes=n=>crypto.getRandomValues(new Uint8Array(n));
const randomHex=n=>hex(randomBytes(n));
const b64url=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const sha256=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(s))));
const opaqueToken=()=>b64url(randomBytes(32));
const recoveryToken=()=>b64url(randomBytes(24));
const validToken=t=>typeof t==='string'&&/^[A-Za-z0-9_-]{43}$/.test(t);
const validRecovery=t=>typeof t==='string'&&/^[A-Za-z0-9_-]{32}$/.test(t);
const validAccountId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
const validMotorwayOvertakes=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
const validLaunchMode=mode=>mode==='online'||mode==='offline-gp';
const validLaunchTrack=track=>['sunset','london','cliff','topgear','heathfield'].includes(track);
const validResultId=id=>typeof id==='string'&&id.length>=8&&id.length<=180&&/^[A-Za-z0-9:_-]+$/.test(id);
const color=c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c);
class AccountError extends Error{constructor(message,status=400){super(message);this.status=status}}
const fail=(message,status=400)=>{throw new AccountError(message,status)};
function username(value){
 if(typeof value!=='string')fail('Choose a username with 3–24 letters, numbers, underscores or hyphens.');
 const display=value.trim();
 if(!/^[A-Za-z0-9_-]{3,24}$/.test(display))fail('Choose a username with 3–24 letters, numbers, underscores or hyphens.');
 return {display,key:display.toLowerCase()};
}
function password(value,strict=true){
 if(typeof value!=='string'||value.length<10||value.length>128){
  if(strict)fail('Choose a password of 10–128 characters.');
  fail('Incorrect username or password.',401);
 }
 return value;
}
// OWASP's standard 32 MiB scrypt profile (N=2^15, r=8, p=3).
// Node's audited native implementations avoid the production Web Crypto
// PBKDF2 iteration cap. The explicit version supports safe future upgrades.
function passwordHash(value,salt,kdf=PASSWORD_KDF){
 return new Promise((resolve,reject)=>{
  const done=(error,bits)=>error?reject(error):resolve(hex(new Uint8Array(bits)));
  if(kdf===PASSWORD_KDF)scrypt(value,salt,32,SCRYPT_OPTIONS,done);
  else if(kdf===LEGACY_PASSWORD_KDF)pbkdf2(value,salt,PASSWORD_ITERATIONS,32,'sha256',done);
  else reject(Error('Unsupported password hash version'));
 });
}
// Hashes are fixed-size, and comparison never stops on a mismatching byte.
// Workerd's native timing-safe primitive is preferred when available.
function equalHash(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==64||b.length!==64)return false;
 const x=utf8.encode(a),y=utf8.encode(b);
 if(typeof crypto.subtle.timingSafeEqual==='function')return crypto.subtle.timingSafeEqual(x,y);
 let diff=0;for(let i=0;i<64;i++)diff|=x[i]^y[i];return diff===0;
}
const response=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const cors=Object.freeze({'access-control-allow-origin':GAME_ORIGIN,'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'Content-Type','access-control-max-age':'600','vary':'Origin'});
function accountFailure(e){
 return e instanceof AccountError?response({ok:false,error:e.message},e.status,e.status===429?{'retry-after':'900'}:{}):response({ok:false,error:'Account service is temporarily unavailable. Please try again.'},503);
}
async function readBody(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))fail('Send a JSON request.',415);
 const declared=Number(req.headers.get('content-length'));if(declared>MAX_BODY)fail('Account request is too large.',413);
 const reader=req.body?.getReader();if(!reader)fail('Send a JSON request.');
 let size=0;const chunks=[];
 try{
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BODY){await reader.cancel();fail('Account request is too large.',413)}chunks.push(value)}
 }finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}
 try{const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(!value||typeof value!=='object'||Array.isArray(value))fail('Send a JSON object.');return value}
 catch(e){if(e instanceof AccountError)throw e;fail('Invalid JSON request.')}
}
function stub(env){
 if(!env?.ACCOUNTS)throw Error('Accounts binding missing');
 return env.ACCOUNTS.get(env.ACCOUNTS.idFromName(ACCOUNT_OBJECT));
}
async function internal(env,action,data,ip='internal'){
 return stub(env).fetch(new Request('https://accounts.internal/'+action,{method:'POST',headers:{'content-type':'application/json','x-account-ip':ip},body:JSON.stringify(data)}));
}
function corsResponse(r){
 const headers=new Headers(r.headers);for(const [k,v] of Object.entries(cors))headers.set(k,v);
 return new Response(r.body,{status:r.status,headers});
}
// Explicit route whitelist: internal verification and reward operations are
// not admitted through the public Worker router.
export async function accountRoute(request,env){
 const url=new URL(request.url);if(!url.pathname.startsWith(API_PREFIX))return null;
 if(request.headers.get('Origin')!==GAME_ORIGIN)return response({ok:false,error:'Use the Hancock Racing game to access accounts.'},403);
 const action=url.pathname.slice(API_PREFIX.length);
 if(!PUBLIC_ACTIONS.has(action)||url.search)return corsResponse(response({ok:false,error:'Account action not found.'},404));
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'cache-control':'no-store'}});
 if(request.method!=='POST')return corsResponse(response({ok:false,error:'Use POST for account requests.'},405,{'allow':'POST, OPTIONS'}));
 try{
  const data=await readBody(request),ip=(request.headers.get('CF-Connecting-IP')||'unknown').slice(0,96);
  return corsResponse(await internal(env,action,data,ip));
 }catch(e){return corsResponse(accountFailure(e))}
}
export async function verifyAccount(env,token){
 if(!validToken(token))return null;
 try{const r=await internal(env,'verify',{token});const data=await r.json();return r.ok&&data.ok?data.profile:null}catch{return null}
}
// Server-only, idempotent reward grant. A transient authority failure is
// thrown to the caller, which can retry the same result ID safely.
export async function grantCupReward(env,accountId,cupResultId,cupType='sunset'){
 if(!validAccountId(accountId)||!validResultId(cupResultId)||!['sunset','event'].includes(cupType))throw Error('Invalid cup reward identity');
 const r=await internal(env,'grant',{accountId,cupResultId,cupType});const data=await r.json();
 if(r.status===404)return null;
 if(!r.ok||!data.ok)throw Error(data.error||'Cup reward unavailable');
 return data.profile;
}

// Server-only achievement grant. The trusted game authority decides when an
// achievement was earned; clients cannot invoke this internal action.
export async function grantAchievement(env,accountId,achievementId){
 if(!validAccountId(accountId)||!ACHIEVEMENTS.has(achievementId))throw Error('Invalid achievement identity');
 const r=await internal(env,'grant-achievement',{accountId,achievementId}),data=await r.json();
 if(r.status===404)return null;
 if(!r.ok||!data.ok)throw Error(data.error||'Achievement unavailable');
 return data.profile;
}

// Only authoritative completed online race events may call this service.
export async function recordRaceCompletion(env,accountId,eventId,wonCircuit=false,lastCircuit=false,motorwayOvertakes){
 if(!validAccountId(accountId)||!validResultId(eventId)||wonCircuit===true&&lastCircuit===true||motorwayOvertakes!==undefined&&(!validMotorwayOvertakes(motorwayOvertakes)||wonCircuit||lastCircuit))throw Error('Invalid race completion identity');
 const r=await internal(env,'record-race-completion',{accountId,eventId,wonCircuit:wonCircuit===true,lastCircuit:lastCircuit===true,...(motorwayOvertakes!==undefined?{motorwayOvertakes}:{})}),data=await r.json();
 if(r.status===404)return null;
 if(!r.ok||!data.ok)throw Error(data.error||'Race completion unavailable');
 return data.profile;
}

// Signed-in solo GP results use the client-calculated trust model as solo
// lap times. One immutable run ID counts once per account. They never
// count as authoritative online participation or an Impreza win.
export async function recordOfflineGPWin(env,accountId,runId){
 if(!validAccountId(accountId)||!validResultId(runId))throw Error('Invalid GP run identity');
 const r=await internal(env,'record-offline-gp-win',{accountId,runId}),data=await r.json();
 if(r.status===404)return null;
 if(!r.ok||!data.ok)throw Error(data.error||'GP result unavailable');
 return data.profile;
}
// Solo and AI motorway runs use the authenticated client score trust model.
export async function recordOfflineMotorwayRun(env,accountId,runId,overtakes){
 if(!validAccountId(accountId)||!validResultId(runId)||runId.length>100||!validMotorwayOvertakes(overtakes))throw Error('Invalid motorway run');
 const r=await internal(env,'record-offline-motorway-run',{accountId,runId,overtakes}),data=await r.json();
 if(r.status===404)return null;
 if(!r.ok||!data.ok)throw Error(data.error||'Motorway result unavailable');
 return data.profile;
}
// Server-only persistence contract for the approved launch mechanic. The
// caller must attest a successful timed launch only AFTER its mode-specific
// verification. Do not expose this route or accept a client boolean. Offline
// GP uses a separate authenticated bounded client timing report. No time trials.
export async function recordCircuitLaunchBoost(env,accountId,eventId,{mode,track}={}){
 if(!validAccountId(accountId)||!validResultId(eventId)||!validLaunchMode(mode)||!validLaunchTrack(track))throw Error('Invalid circuit launch event');
 const r=await internal(env,'record-circuit-launch-boost',{accountId,eventId,mode,track}),data=await r.json();
 if(r.status===404)return null;
 if(!r.ok||!data.ok)throw Error(data.error||'Circuit launch reward unavailable');
 return data.profile;
}
export class AccountStore{
 constructor(ctx,env){
  this.ctx=ctx;this.sql=ctx.storage.sql;this.kdfTail=Promise.resolve();this.kdfPending=0;
  this.sql.exec('CREATE TABLE IF NOT EXISTS account_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  this.sql.exec(`CREATE TABLE IF NOT EXISTS accounts (
   id TEXT PRIMARY KEY, username_key TEXT NOT NULL UNIQUE, username TEXT NOT NULL,
   salt TEXT NOT NULL, password_hash TEXT NOT NULL, recovery_hash TEXT NOT NULL,
   credential_version INTEGER NOT NULL DEFAULT 1, password_kdf TEXT NOT NULL DEFAULT 'pbkdf2-sha256-600000-v1', created_at INTEGER NOT NULL,
   car TEXT NOT NULL DEFAULT 'mx5', color TEXT NOT NULL DEFAULT '#c42128',
   roof_color TEXT NOT NULL DEFAULT '#ffffff', stripe_color TEXT NOT NULL DEFAULT '#ffffff',
   skin TEXT NOT NULL DEFAULT 'default', cup_wins INTEGER NOT NULL DEFAULT 0, event_cup_wins INTEGER NOT NULL DEFAULT 0,
   online_races_completed INTEGER NOT NULL DEFAULT 0, online_circuit_wins INTEGER NOT NULL DEFAULT 0, online_circuit_last_places INTEGER NOT NULL DEFAULT 0, offline_gp_wins INTEGER NOT NULL DEFAULT 0, motorway_best_overtakes INTEGER NOT NULL DEFAULT 0, circuit_launch_boosts INTEGER NOT NULL DEFAULT 0, paint_finish TEXT NOT NULL DEFAULT 'standard'
  )`);
  // Existing rows were 600k PBKDF2. Keep their exact algorithm identified
  // and update it only after successful proof of the existing password.
  const columns=new Set(this.sql.exec('PRAGMA table_info(accounts)').toArray().map(c=>c.name));
  if(!columns.has('password_kdf')){
   this.sql.exec("ALTER TABLE accounts ADD COLUMN password_kdf TEXT NOT NULL DEFAULT 'pbkdf2-sha256-600000-v1'");
  }
  if(!columns.has('event_cup_wins'))this.sql.exec('ALTER TABLE accounts ADD COLUMN event_cup_wins INTEGER NOT NULL DEFAULT 0');
  if(!columns.has('online_races_completed'))this.sql.exec('ALTER TABLE accounts ADD COLUMN online_races_completed INTEGER NOT NULL DEFAULT 0');
  if(!columns.has('online_circuit_wins'))this.sql.exec('ALTER TABLE accounts ADD COLUMN online_circuit_wins INTEGER NOT NULL DEFAULT 0');
  if(!columns.has('online_circuit_last_places'))this.sql.exec('ALTER TABLE accounts ADD COLUMN online_circuit_last_places INTEGER NOT NULL DEFAULT 0');
  if(!columns.has('offline_gp_wins'))this.sql.exec('ALTER TABLE accounts ADD COLUMN offline_gp_wins INTEGER NOT NULL DEFAULT 0');
  if(!columns.has('motorway_best_overtakes'))this.sql.exec('ALTER TABLE accounts ADD COLUMN motorway_best_overtakes INTEGER NOT NULL DEFAULT 0');
  if(!columns.has('circuit_launch_boosts'))this.sql.exec('ALTER TABLE accounts ADD COLUMN circuit_launch_boosts INTEGER NOT NULL DEFAULT 0');
  if(!columns.has('paint_finish'))this.sql.exec("ALTER TABLE accounts ADD COLUMN paint_finish TEXT NOT NULL DEFAULT 'standard'");
  this.sql.exec(`CREATE TABLE IF NOT EXISTS account_race_completions (
   account_id TEXT NOT NULL, event_id TEXT NOT NULL, completed_at INTEGER NOT NULL,
   PRIMARY KEY(account_id,event_id)
  )`);
  this.sql.exec(`CREATE TABLE IF NOT EXISTS account_circuit_launch_boosts (
   account_id TEXT NOT NULL, event_id TEXT NOT NULL, mode TEXT NOT NULL, track TEXT NOT NULL, earned_at INTEGER NOT NULL,
   PRIMARY KEY(account_id,event_id)
  )`);
  this.sql.exec(`CREATE TABLE IF NOT EXISTS account_sessions (
   token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
  )`);
  this.sql.exec('CREATE INDEX IF NOT EXISTS account_sessions_owner ON account_sessions(account_id,created_at)');
  this.sql.exec('CREATE INDEX IF NOT EXISTS account_sessions_expiry ON account_sessions(expires_at)');
  this.sql.exec(`CREATE TABLE IF NOT EXISTS account_rewards (
   account_id TEXT NOT NULL, result_id TEXT NOT NULL, awarded_at INTEGER NOT NULL,
   PRIMARY KEY(account_id,result_id)
  )`);
  this.sql.exec(`CREATE TABLE IF NOT EXISTS account_achievements (
   account_id TEXT NOT NULL, achievement_id TEXT NOT NULL, awarded_at INTEGER NOT NULL,
   PRIMARY KEY(account_id,achievement_id)
  )`);
  this.sql.exec('CREATE TABLE IF NOT EXISTS account_rates (k TEXT PRIMARY KEY, bucket INTEGER NOT NULL, attempts INTEGER NOT NULL)');
  this.sql.exec('CREATE INDEX IF NOT EXISTS account_rates_bucket ON account_rates(bucket)');
  this.sql.exec('INSERT OR IGNORE INTO account_meta(k,v) VALUES(?,?)','rate-secret',randomHex(32));
  this.rateSecret=this.one('SELECT v FROM account_meta WHERE k=?','rate-secret').v;
 }
 one(q,...a){return this.sql.exec(q,...a).toArray()[0]??null}
 transaction(f){return this.ctx.storage.transactionSync(f)}
 // The account singleton runs only one memory-hard hash at a time. Limit
 // queued requests as well so bursts cannot exhaust its 128 MiB isolate.
 async derivePassword(value,salt,kdf=PASSWORD_KDF){
  if(this.kdfPending>=MAX_KDF_PENDING)fail('Account service is busy. Please try again shortly.',429);
  this.kdfPending++;
  const result=this.kdfTail.then(()=>passwordHash(value,salt,kdf));
  this.kdfTail=result.then(()=>{},()=>{});
  try{return await result}finally{this.kdfPending--}
 }
 async rateKey(kind,value){
  const key=await crypto.subtle.importKey('raw',utf8.encode(this.rateSecret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,utf8.encode(kind+'\0'+value))));
 }
 async rate(ip,name=null){
  const credential=name!==null,bucket=Math.floor(Date.now()/WINDOW);
  // A keyed hash makes persisted CF IP rate-limit identifiers non-reversible
  // without the per-store random secret. A global ceiling bounds even a
  // distributed stream of invented usernames and IP addresses.
  const keys=credential?[
   ['global-credential',300],[await this.rateKey('credential-ip',ip),30],[await this.rateKey('credential-name',name),6]
  ]:[['global-session',3000],[await this.rateKey('session-ip',ip),300]];
  const ok=this.transaction(()=>{
   this.sql.exec('DELETE FROM account_rates WHERE k IN (SELECT k FROM account_rates WHERE bucket<? LIMIT 200)',bucket-1);
   for(const [k,limit] of keys){const row=this.one('SELECT bucket,attempts FROM account_rates WHERE k=?',k);if(row?.bucket===bucket&&row.attempts>=limit)return false}
   for(const [k] of keys)this.sql.exec(`INSERT INTO account_rates(k,bucket,attempts) VALUES(?,?,1)
    ON CONFLICT(k) DO UPDATE SET attempts=CASE WHEN account_rates.bucket=excluded.bucket THEN account_rates.attempts+1 ELSE 1 END,bucket=excluded.bucket`,k,bucket);
   return true;
  });
  if(!ok)fail('Too many account attempts. Please wait 15 minutes and try again.',429);
 }
 profile(row){
  if(!row)return null;
  const cupWins=Number(row.cup_wins)||0,eventCupWins=Number(row.event_cup_wins)||0;
  const unlocks=cupWins>0?['sunset-cup']:[];
  for(const earned of this.sql.exec('SELECT achievement_id FROM account_achievements WHERE account_id=? ORDER BY achievement_id',row.id).toArray()){
   if(ACHIEVEMENTS.has(earned.achievement_id))unlocks.push(earned.achievement_id);
  }
  const onlineRacesCompleted=Number(row.online_races_completed)||0;
  if(onlineRacesCompleted>=METALLIC_UNLOCK_RACES)unlocks.push('metallic-paint');
  const onlineCircuitWins=Number(row.online_circuit_wins)||0;
  if(onlineCircuitWins>=CIRCUIT_UNLOCK_WINS)unlocks.push('circuit-wins-10');
  const circuitGpWins=onlineCircuitWins+(Number(row.offline_gp_wins)||0);
  if(circuitGpWins>=F40_UNLOCK_WINS)unlocks.push('circuit-gp-wins-10');
  const motorwayBestOvertakes=Number(row.motorway_best_overtakes)||0;
  if(motorwayBestOvertakes>=SKYLINE_UNLOCK_OVERTAKES)unlocks.push('motorway-overtakes-100');
  const circuitLaunchBoosts=Number(row.circuit_launch_boosts)||0;
  if(circuitLaunchBoosts>=MODEL_Y_UNLOCK_LAUNCHES)unlocks.push('circuit-launch-boosts-20');
  const onlineCircuitLastPlaces=Number(row.online_circuit_last_places)||0;
  if(onlineCircuitLastPlaces>=BEAN_UNLOCK_LASTS)unlocks.push('mr-bean-mini');
  return {id:row.id,username:row.username,unlocks,cupWins,eventCupWins,onlineRacesCompleted,onlineCircuitWins,circuitGpWins,motorwayBestOvertakes,circuitLaunchBoosts,onlineCircuitLastPlaces,garage:{
   car:carUnlocked(row.car,unlocks)?row.car:DEFAULT_GARAGE.car,color:row.car==='modely'&&!carUnlocked(row.car,unlocks)?DEFAULT_GARAGE.color:color(row.color)?row.color:DEFAULT_GARAGE.color,
   roofColor:color(row.roof_color)?row.roof_color:DEFAULT_GARAGE.roofColor,stripeColor:color(row.stripe_color)?row.stripe_color:DEFAULT_GARAGE.stripeColor,
   skin:skinUnlocked(row.skin,unlocks,row.car)?row.skin:'default',
   paintFinish:row.paint_finish===GOLD_PAINT_FINISH&&unlocks.includes(WORLD_CUP_GOLD_UNLOCK)?GOLD_PAINT_FINISH:row.paint_finish==='metallic'&&unlocks.includes('metallic-paint')?'metallic':'standard'
  }};
 }
 byId(id){return this.one('SELECT * FROM accounts WHERE id=?',id)}
 byName(key){return this.one('SELECT * FROM accounts WHERE username_key=?',key)}
 bySession(hash,now=Date.now()){
  return this.one('SELECT a.* FROM account_sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>?',hash,now);
 }
 async sessionToken(remember){const token=opaqueToken();return {token,hash:await sha256(token),ttl:remember===true?SESSION_REMEMBER:SESSION_SHORT}}
 addSession(id,session,now){
  this.sql.exec('DELETE FROM account_sessions WHERE token_hash IN (SELECT token_hash FROM account_sessions WHERE expires_at<=? LIMIT 200)',now);
  this.sql.exec('DELETE FROM account_sessions WHERE token_hash IN (SELECT token_hash FROM account_sessions WHERE account_id=? ORDER BY created_at DESC,token_hash DESC LIMIT -1 OFFSET ?)',id,MAX_SESSIONS-1);
  this.sql.exec('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at) VALUES(?,?,?,?)',session.hash,id,now,now+session.ttl);
 }
 async register(d,ip){
  const u=username(d.username),pw=password(d.password);
  await this.rate(ip,u.key);
  if(this.byName(u.key))fail('That username is already in use.',409);
  const id=crypto.randomUUID(),salt=randomHex(16),recoveryCode=recoveryToken();
  const [hash,recoveryHash,session]=await Promise.all([this.derivePassword(pw,salt),sha256(recoveryCode),this.sessionToken(d.remember)]);
  const profile=this.transaction(()=>{
   if(this.byName(u.key))fail('That username is already in use.',409);
   if(this.one('SELECT count(*) AS n FROM accounts').n>=MAX_ACCOUNTS)fail('Account registration is temporarily full.',503);
   const now=Date.now();
   this.sql.exec('INSERT INTO accounts(id,username_key,username,salt,password_hash,recovery_hash,password_kdf,created_at) VALUES(?,?,?,?,?,?,?,?)',id,u.key,u.display,salt,hash,recoveryHash,PASSWORD_KDF,now);
   this.addSession(id,session,now);return this.profile(this.byId(id));
  });
  return {ok:true,token:session.token,profile,recoveryCode};
 }
 async login(d,ip){
  // Invalid identifiers take the same generic path as a missing account.
  let u;try{u=username(d.username)}catch{u={key:'invalid:username'}}
  await this.rate(ip,u.key);
  const pw=password(d.password,false);
  const row=this.byName(u.key);
  const previousKdf=row?.password_kdf||PASSWORD_KDF;
  const hash=await this.derivePassword(pw,row?.salt||this.rateSecret.slice(0,32),previousKdf);
  if(!row||!equalHash(row.password_hash,hash))fail('Incorrect username or password.',401);
  const session=await this.sessionToken(d.remember);
  const upgradeSalt=previousKdf!==PASSWORD_KDF?randomHex(16):null;
  const upgradeHash=upgradeSalt?await this.derivePassword(pw,upgradeSalt):null;
  const profile=this.transaction(()=>{
   const current=this.byId(row.id);
   if(!current||current.credential_version!==row.credential_version||current.password_kdf!==previousKdf||!equalHash(current.password_hash,hash))fail('Incorrect username or password.',401);
   if(upgradeHash)this.sql.exec('UPDATE accounts SET salt=?,password_hash=?,password_kdf=?,credential_version=credential_version+1 WHERE id=?',upgradeSalt,upgradeHash,PASSWORD_KDF,row.id);
   this.addSession(row.id,session,Date.now());return this.profile(this.byId(row.id));
  });
  return {ok:true,token:session.token,profile};
 }
 async recover(d,ip){
  let u;try{u=username(d.username)}catch{u={key:'invalid:username'}}
  await this.rate(ip,u.key);
  const pw=password(d.password);
  const supplied=typeof d.recoveryCode==='string'?d.recoveryCode.trim():'';
  if(!validRecovery(supplied))fail('Incorrect username or recovery code.',401);
  const row=this.byName(u.key),recoveryHash=await sha256(supplied);
  if(!row||!equalHash(row.recovery_hash,recoveryHash))fail('Incorrect username or recovery code.',401);
  const salt=randomHex(16),recoveryCode=recoveryToken();
  const [hash,nextRecoveryHash,session]=await Promise.all([this.derivePassword(pw,salt),sha256(recoveryCode),this.sessionToken(d.remember)]);
  const profile=this.transaction(()=>{
   const current=this.byId(row.id);
   if(!current||current.credential_version!==row.credential_version||!equalHash(current.recovery_hash,recoveryHash))fail('Incorrect username or recovery code.',401);
   this.sql.exec('UPDATE accounts SET salt=?,password_hash=?,recovery_hash=?,password_kdf=?,credential_version=credential_version+1 WHERE id=?',salt,hash,nextRecoveryHash,PASSWORD_KDF,row.id);
   this.sql.exec('DELETE FROM account_sessions WHERE account_id=?',row.id);
   this.addSession(row.id,session,Date.now());return this.profile(this.byId(row.id));
  });
  return {ok:true,token:session.token,profile,recoveryCode};
 }
 async authenticated(d,action){
  if(!validToken(d.token))fail('Sign in to continue.',401);
  const hash=await sha256(d.token);
  if(action==='profile'||action==='verify'){const row=this.bySession(hash);if(!row)fail('Sign in to continue.',401);return {ok:true,profile:this.profile(row)}}
  // Offline races are client simulated. Authenticate, bound and dedupe the
  // timing report; it is not independent proof of physical input.
  if(action==='launch-boost'){
   const row=this.bySession(hash);if(!row)fail('Sign in to continue.',401);
   if(d.mode!=='offline-gp'||!validResultId(d.eventId)||!validLaunchTrack(d.track)||!validLaunchOffset(d.pressOffsetMs)||d.heldAtGreen!==true)fail('Invalid offline GP launch.');
   // Avoid accidental double runs and unbounded mutation bursts. The same run
   // ID can be retried immediately; distinct run IDs need a countdown interval.
   const existing=this.one('SELECT 1 AS found FROM account_circuit_launch_boosts WHERE account_id=? AND event_id=?',row.id,'offline-gp:'+d.eventId);
   if(!existing){
    const last=this.one('SELECT MAX(earned_at) AS at FROM account_circuit_launch_boosts WHERE account_id=? AND mode=?',row.id,'offline-gp');
    if(last?.at&&Date.now()-last.at<2500)fail('Wait for the next race start.',429);
   }
   return this.recordCircuitLaunchBoost({accountId:row.id,eventId:d.eventId,mode:'offline-gp',track:d.track});
  }
  if(action==='logout'){this.sql.exec('DELETE FROM account_sessions WHERE token_hash=?',hash);return {ok:true}}
  const data=d.profile;if(!data||typeof data!=='object'||Array.isArray(data))fail('Choose valid garage settings.');
  const fields=new Set(['car','color','roofColor','stripeColor','skin','paintFinish']);
  if(Object.keys(data).some(k=>!fields.has(k)))fail('Only garage settings can be saved.');
  return this.transaction(()=>{
   const row=this.bySession(hash);if(!row)fail('Sign in to continue.',401);
   const profile=this.profile(row),current=profile.garage,g={...current,...data};
   if(((g.car!=='mini'&&g.skin==='mr-bean-mini')||(isFreeVehicleSkin(g.skin)&&!freeVehicleSkinAllowed(g.skin,g.car)))&&!Object.hasOwn(data,'skin'))g.skin='default';
   if(!CARS.has(g.car)||!color(g.color)||!color(g.roofColor)||!color(g.stripeColor)||(!['','default','standard'].includes(g.skin)&&!SKIN_ENTITLEMENTS.has(g.skin)&&!isFreeVehicleSkin(g.skin)))fail('Choose valid garage settings.');
   if(!carUnlocked(g.car,profile.unlocks))fail(g.car==='modely'?'Complete 20 successful circuit start boosts to unlock the Tesla Model Y.':g.car==='skyline'?'Overtake 100 vehicles in a single Motorway Survival run to unlock the Nissan Skyline.':g.car==='f40'?'Win ten circuit Grand Prix races (online or offline) to unlock the Ferrari F40.':g.car==='impreza'?'Win ten online circuit races to unlock the Subaru Impreza.':'Win five online football matches to unlock the Toyota Aygo.',403);
   if(!['standard','metallic',GOLD_PAINT_FINISH].includes(g.paintFinish))fail('Choose a valid paint finish.');
   if(g.paintFinish===GOLD_PAINT_FINISH&&!profile.unlocks.includes(WORLD_CUP_GOLD_UNLOCK))fail('Win the World Cup to unlock gold paint.',403);
   if(g.paintFinish==='metallic'&&!profile.unlocks.includes('metallic-paint'))fail('Complete five online races to unlock metallic paint.',403);
   if(isFreeVehicleSkin(g.skin)&&!freeVehicleSkinAllowed(g.skin,g.car))fail('This livery is only available for its original car.',403);
   if(g.skin==='sunset-cup'&&!profile.unlocks.includes(g.skin))fail('Win the Sunset Cup to unlock that skin.',403);
   if(g.skin==='mr-bean-mini'&&g.car!=='mini')fail('The Mr Bean livery can only be used on the Mini.',403);
   if(g.skin==='mr-bean-mini'&&!profile.unlocks.includes('mr-bean-mini'))fail('Finish last in five online circuit races to unlock the Mr Bean livery.',403);
   if(SKIN_ENTITLEMENTS.has(g.skin)&&!skinUnlocked(g.skin,profile.unlocks,g.car))fail(WORLD_CUP_NATION_UNLOCKS.includes(SKIN_ENTITLEMENTS.get(g.skin))?'Win the World Cup with that nation to unlock its livery.':g.skin===WORLD_CUP_ONLINE_CHAMPION?'Win the World Cup online to unlock this exclusive livery.':SKIN_ENTITLEMENTS.get(g.skin)==='football-25'?'Score 25 online football goals to unlock team kits.':'Earn the football achievement to unlock that skin.',403);
   this.sql.exec('UPDATE accounts SET car=?,color=?,roof_color=?,stripe_color=?,skin=?,paint_finish=? WHERE id=?',g.car,g.color.toLowerCase(),g.roofColor.toLowerCase(),g.stripeColor.toLowerCase(),skinUnlocked(g.skin,profile.unlocks,g.car)?g.skin:'default',g.paintFinish,row.id);
   return {ok:true,profile:this.profile(this.byId(row.id))};
  });
 }
 grant(d){
  const cupType=d.cupType??'sunset';
  if(!validAccountId(d.accountId)||!validResultId(d.cupResultId)||!['sunset','event'].includes(cupType))fail('Invalid cup reward identity.');
  // Legacy Sunset reward IDs remain untouched. An Event Cup has a separate
  // idempotent record and counter, with no Sunset livery entitlement.
  const resultId=cupType==='event'?'event:'+d.cupResultId:d.cupResultId;
  return this.transaction(()=>{
   const row=this.byId(d.accountId);if(!row)fail('Account unavailable.',404);
   if(!this.one('SELECT 1 AS found FROM account_rewards WHERE account_id=? AND result_id=?',d.accountId,resultId)){
    this.sql.exec('INSERT INTO account_rewards(account_id,result_id,awarded_at) VALUES(?,?,?)',d.accountId,resultId,Date.now());
    if(cupType==='event')this.sql.exec('UPDATE accounts SET event_cup_wins=event_cup_wins+1 WHERE id=?',d.accountId);
    else this.sql.exec('UPDATE accounts SET cup_wins=cup_wins+1 WHERE id=?',d.accountId);
   }
   return {ok:true,profile:this.profile(this.byId(d.accountId))};
  });
 }
 grantAchievement(d){
  if(!validAccountId(d.accountId)||!ACHIEVEMENTS.has(d.achievementId))fail('Invalid achievement identity.');
  return this.transaction(()=>{
   const row=this.byId(d.accountId);if(!row)fail('Account unavailable.',404);
   const now=Date.now();
   this.sql.exec('INSERT OR IGNORE INTO account_achievements(account_id,achievement_id,awarded_at) VALUES(?,?,?)',d.accountId,d.achievementId,now);
   // A champion always completed the Cup. Grant both atomically so a retry
   // can never leave the winner without their national liveries.
   if(d.achievementId===WORLD_CUP_GOLD_UNLOCK||WORLD_CUP_NATION_UNLOCKS.includes(d.achievementId))this.sql.exec('INSERT OR IGNORE INTO account_achievements(account_id,achievement_id,awarded_at) VALUES(?,?,?)',d.accountId,WORLD_CUP_FINISH_UNLOCK,now);
   if(WORLD_CUP_NATION_UNLOCKS.includes(d.achievementId))this.sql.exec('INSERT OR IGNORE INTO account_achievements(account_id,achievement_id,awarded_at) VALUES(?,?,?)',d.accountId,WORLD_CUP_GOLD_UNLOCK,now);
   return {ok:true,profile:this.profile(row)};
  });
 }
 recordRaceCompletion(d){
  if(!validAccountId(d.accountId)||!validResultId(d.eventId)||d.wonCircuit===true&&d.lastCircuit===true||d.motorwayOvertakes!==undefined&&(!validMotorwayOvertakes(d.motorwayOvertakes)||d.wonCircuit||d.lastCircuit))fail('Invalid race completion identity.');
  return this.transaction(()=>{
   const row=this.byId(d.accountId);if(!row)fail('Account unavailable.',404);
   if(!this.one('SELECT 1 AS found FROM account_race_completions WHERE account_id=? AND event_id=?',d.accountId,d.eventId)){
    this.sql.exec('INSERT INTO account_race_completions(account_id,event_id,completed_at) VALUES(?,?,?)',d.accountId,d.eventId,Date.now());
    this.sql.exec('UPDATE accounts SET online_races_completed=online_races_completed+1,online_circuit_wins=online_circuit_wins+?,online_circuit_last_places=online_circuit_last_places+?,motorway_best_overtakes=MAX(motorway_best_overtakes,?) WHERE id=?',d.wonCircuit===true?1:0,d.lastCircuit===true?1:0,d.motorwayOvertakes??0,d.accountId);
   }
   return {ok:true,profile:this.profile(this.byId(d.accountId))};
  });
 }
 recordOfflineGPWin(d){
  if(!validAccountId(d.accountId)||!validResultId(d.runId)||d.runId.length>100)fail('Invalid GP run identity.');
  const eventId='offline-gp:'+d.runId;
  return this.transaction(()=>{
   const row=this.byId(d.accountId);if(!row)fail('Account unavailable.',404);
   if(!this.one('SELECT 1 AS found FROM account_race_completions WHERE account_id=? AND event_id=?',d.accountId,eventId)){
    this.sql.exec('INSERT INTO account_race_completions(account_id,event_id,completed_at) VALUES(?,?,?)',d.accountId,eventId,Date.now());
    this.sql.exec('UPDATE accounts SET offline_gp_wins=offline_gp_wins+1 WHERE id=?',d.accountId);
   }
   return {ok:true,profile:this.profile(this.byId(d.accountId))};
  });
 }
 recordOfflineMotorwayRun(d){
  if(!validAccountId(d.accountId)||!validResultId(d.runId)||d.runId.length>100||!validMotorwayOvertakes(d.overtakes))fail('Invalid motorway run.');
  const eventId='offline-motorway:'+d.runId;
  return this.transaction(()=>{
   const row=this.byId(d.accountId);if(!row)fail('Account unavailable.',404);
   if(!this.one('SELECT 1 AS found FROM account_race_completions WHERE account_id=? AND event_id=?',d.accountId,eventId)){
    this.sql.exec('INSERT INTO account_race_completions(account_id,event_id,completed_at) VALUES(?,?,?)',d.accountId,eventId,Date.now());
    this.sql.exec('UPDATE accounts SET motorway_best_overtakes=MAX(motorway_best_overtakes,?) WHERE id=?',d.overtakes,d.accountId);
   }
   return {ok:true,profile:this.profile(this.byId(d.accountId))};
  });
 }
 recordCircuitLaunchBoost(d){
  if(!validAccountId(d.accountId)||!validResultId(d.eventId)||!validLaunchMode(d.mode)||!validLaunchTrack(d.track))fail('Invalid circuit launch event.');
  // Mode and stable race ID define identity. Track is metadata, not part of
  // the dedupe key; retrying an event with a different track cannot count.
  const eventId=d.mode+':'+d.eventId;
  return this.transaction(()=>{
   const row=this.byId(d.accountId);if(!row)fail('Account unavailable.',404);
   if(!this.one('SELECT 1 AS found FROM account_circuit_launch_boosts WHERE account_id=? AND event_id=?',d.accountId,eventId)){
    this.sql.exec('INSERT INTO account_circuit_launch_boosts(account_id,event_id,mode,track,earned_at) VALUES(?,?,?,?,?)',d.accountId,eventId,d.mode,d.track,Date.now());
    this.sql.exec('UPDATE accounts SET circuit_launch_boosts=circuit_launch_boosts+1 WHERE id=?',d.accountId);
   }
   return {ok:true,profile:this.profile(this.byId(d.accountId))};
  });
 }
 async fetch(req){
  try{
   if(req.method!=='POST')fail('Account request must use POST.',405);
   const action=new URL(req.url).pathname.slice(1),d=await readBody(req),ip=(req.headers.get('x-account-ip')||'unknown').slice(0,96);
   if(action==='register')return response(await this.register(d,ip),201);
   if(action==='login')return response(await this.login(d,ip));
   if(action==='recover')return response(await this.recover(d,ip));
   if(action==='grant')return response(this.grant(d));
   if(action==='record-race-completion')return response(this.recordRaceCompletion(d));
   if(action==='record-offline-gp-win')return response(this.recordOfflineGPWin(d));
   if(action==='record-offline-motorway-run')return response(this.recordOfflineMotorwayRun(d));
   if(action==='record-circuit-launch-boost')return response(this.recordCircuitLaunchBoost(d));
   if(action==='grant-achievement')return response(this.grantAchievement(d));
   if(action==='verify')return response(await this.authenticated(d,action));
   if(['profile','save','logout','launch-boost'].includes(action)){await this.rate(ip);return response(await this.authenticated(d,action))}
   fail('Account action not found.',404);
  }catch(e){return accountFailure(e)}
 }
}
