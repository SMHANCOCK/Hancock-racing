// New account season; deliberately no access to the earlier Sheets/local records.
import {verifyAccount,recordOfflineGPWin,recordOfflineMotorwayRun} from './accounts.js';
const ORIGIN='https://smhancock.github.io',SEASON='account-1',KEY='account-season-1';
const TRACKS=new Set(['sunset','london','cliff','topgear','heathfield']);
const CIRCUIT_CARS=new Set(['original','mx5','mini','clio','zx','sport','mr2','estate','fiesta','focus','p406','synergy','galaxy','tiguan','midget','aygo','impreza','a1','f40','skyline','modely','mclarenf1','veyron','porsche911','countach','etype','db9','gt40','shelbygt500','enzo','chiron']);
export const LEADERBOARD_CATEGORIES=Object.freeze({
 circuit_best_lap:{track:true,lower:true,alsoServer:true,min:1000,max:3600000},
 circuit_total:{track:true,lower:true,alsoServer:true,min:3000,max:10800000},
 motorway_solo:{min:0,max:100000},motorway_bots:{half:true,min:0,max:100000},
 football_solo_goals:{sum:true,min:0,max:200},football_solo_wins:{sum:true,min:1,max:1},
 motorway_online:{server:true,half:true,min:0,max:100000},
 football_online_goals:{server:true,sum:true,min:0,max:200},
 football_online_wins:{server:true,sum:true,min:1,max:1},
 shuffleboard_online_wins:{server:true,sum:true,min:1,max:1},
 bowling_online_high_score:{server:true,min:0,max:300},
 bombtag_online_wins:{server:true,sum:true,min:1,max:1}
});
const headers={'cache-control':'no-store','access-control-allow-origin':ORIGIN,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'Authorization, Content-Type','x-content-type-options':'nosniff'};
const response=(body,status=200)=>Response.json(body,{status,headers});
const validKey=(value,max=128)=>typeof value==='string'&&value.length>=1&&value.length<=max&&/^[A-Za-z0-9_.:-]+$/.test(value);
function selection(category,track){
 const spec=Object.hasOwn(LEADERBOARD_CATEGORIES,category)?LEADERBOARD_CATEGORIES[category]:null;
 if(!spec||spec.track&&!TRACKS.has(track)||!spec.track&&track!==undefined&&track!==null&&track!=='')throw Error('Choose a valid leaderboard.');
 return {spec,category,track:spec.track?track:''};
}
function normalized(entry,server){
 const {spec,category,track}=selection(entry?.category,entry?.track);
 if(spec.server&&!server||server&&!spec.server&&!spec.alsoServer)throw Error('This category is reserved for '+(spec.server?'authoritative online results.':'solo submissions.'));
 if(!validKey(entry.accountId)||typeof entry.username!=='string'||!entry.username.trim()||entry.username.length>40)throw Error('Invalid account identity.');
 if(!(spec.half?Number.isSafeInteger(entry.value*2)&&typeof entry.value==='number':Number.isSafeInteger(entry.value))||entry.value<spec.min||entry.value>spec.max)throw Error('Invalid score.');
 if(entry.car!==undefined&&entry.car!==null&&!validKey(entry.car,40))throw Error('Invalid car.');
 return {accountId:entry.accountId,username:entry.username.trim(),category,track,value:entry.value,car:entry.car??null};
}
const stub=env=>env.LEADERBOARDS.get(env.LEADERBOARDS.idFromName(KEY));
async function invoke(env,path,body){
 if(!env?.LEADERBOARDS)throw Error('Leaderboards temporarily unavailable.');
 return stub(env).fetch('https://leaderboards.internal/'+path,body===undefined?{method:'GET'}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
}
export async function leaderboardRoute(request,env){
 const url=new URL(request.url),path=url.pathname;
 if(path!=='/v1/leaderboards'&&path!=='/v1/leaderboards/score')return null;
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(path==='/v1/leaderboards'&&request.method==='GET'){
  try{
   // Fetch one private career summary instead of loading each public board.
   if(url.searchParams.get('career')==='1'){
    const token=request.headers.get('Authorization')?.match(/^Bearer\s+([^\s]+)$/i)?.[1],account=token?await verifyAccount(env,token):null;
    if(!account?.id)return response({error:'Sign in to view your career statistics.'},401);
    const r=await invoke(env,'career?'+new URLSearchParams({accountId:account.id}));return response(await r.json(),r.status);
   }
   const {category,track}=selection(url.searchParams.get('category'),url.searchParams.get('track')),q=new URLSearchParams({category,track});
   if(url.searchParams.get('mine')==='1'){
    const token=request.headers.get('Authorization')?.match(/^Bearer\s+([^\s]+)$/i)?.[1],account=token?await verifyAccount(env,token):null;
    if(!account?.id)return response({error:'Sign in to see your own ranked record.'},401);
    q.set('accountId',account.id);
   }
   const r=await invoke(env,'list?'+q);return response(await r.json(),r.status)
  }
  catch(e){return response({error:e.message},e.message==='Choose a valid leaderboard.'?400:503)}
 }
 if(path==='/v1/leaderboards/score'&&request.method==='POST'){
  if(request.headers.get('Origin')!==ORIGIN)return response({error:'Use the Hancock Racing game to submit scores.'},403);
  const token=request.headers.get('Authorization')?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
  if(!token)return response({error:'Sign in to submit ranked scores.'},401);
  let account;try{account=await verifyAccount(env,token)}catch{return response({error:'Your session could not be verified.'},401)}
  if(!account?.id||!account.username)return response({error:'Sign in to submit ranked scores.'},401);
  let entry,eventId;try{
   if(Number(request.headers.get('content-length'))>2048)throw Error('Score submission too large.');
   const reader=request.body?.getReader();if(!reader)throw Error('Invalid score.');
   const decoder=new TextDecoder();let raw='',size=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();throw Error('Score submission too large.')}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode()}finally{reader.releaseLock()}
   const d=JSON.parse(raw);if(!validKey(d.runId,100))throw Error('Invalid run ID.');
   if(d.car==='modely'&&!account.unlocks?.includes('circuit-launch-boosts-20'))return response({error:'Complete 20 successful circuit start boosts to unlock the Tesla Model Y.'},403);
   if(d.car==='skyline'&&!account.unlocks?.includes('motorway-overtakes-100'))return response({error:'Overtake 100 vehicles in a single Motorway Survival run to unlock the Nissan Skyline.'},403);
   if(d.car==='f40'&&!account.unlocks?.includes('circuit-gp-wins-10'))return response({error:'Win ten circuit Grand Prix races to unlock the Ferrari F40.'},403);
   if(d.car==='impreza'&&!account.unlocks?.includes('circuit-wins-10'))return response({error:'Win ten online circuit races to unlock the Subaru Impreza.'},403);
   if(d.car==='aygo'&&!account.unlocks?.includes('football-wins-5'))return response({error:'Win five online football matches to unlock the Toyota Aygo.'},403);
   // A private account progress event, not a public leaderboard category.
   // GP position is client-computed; elapsed time is sanity-bounded.
   if(d.category==='circuit_gp_win'){
    if(!/^[A-Za-z0-9:_-]{8,100}$/.test(d.runId)||!TRACKS.has(d.track)||!CIRCUIT_CARS.has(d.car)||!Number.isSafeInteger(d.value)||d.value<3000||d.value>10800000)throw Error('Invalid circuit GP result.');
    try{const profile=await recordOfflineGPWin(env,account.id,d.runId);if(!profile)return response({error:'Account unavailable.'},401);return response({ok:true,circuitGpWins:profile.circuitGpWins,unlocked:profile.unlocks.includes('circuit-gp-wins-10')})}catch{return response({error:'GP result service unavailable. Try again.'},503)}
   }
   // Separate from weighted points: private raw completed-run account progress.
   if(d.category==='motorway_overtakes'){
    if(!/^[A-Za-z0-9:_-]{8,100}$/.test(d.runId)||d.track!=null&&d.track!==''||!CIRCUIT_CARS.has(d.car)||d.car==='original'||!Number.isSafeInteger(d.value)||d.value<0||d.value>100000)throw Error('Invalid motorway run.');
    try{const profile=await recordOfflineMotorwayRun(env,account.id,d.runId,d.value);if(!profile)return response({error:'Account unavailable.'},401);return response({ok:true,motorwayBestOvertakes:profile.motorwayBestOvertakes,unlocked:profile.unlocks.includes('motorway-overtakes-100')})}catch{return response({error:'Motorway result service unavailable. Try again.'},503)}
   }
   eventId='client:'+d.runId;
   entry=normalized({accountId:account.id,username:account.username,category:d.category,track:d.track,value:d.value,car:d.car},false);
  }catch(e){return response({error:e.message||'Invalid score.'},400)}
  try{const r=await invoke(env,'record',{eventId,entries:[entry],server:false});const {achievementCandidates,teamKitCandidates,aygoCandidates,...publicResult}=await r.json();return response(publicResult,r.status)}
  catch{return response({error:'Score service unavailable. Try again.'},503)}
 }
 return response({error:'Method not allowed.'},405);
}
// Call this ONLY with validated account identity and authoritative room scores.
// Same event ID, account, category and circuit is safe to retry after timeout.
// Reconcile achievements against authoritative persisted totals on login/profile.
export async function storedFootballAchievements(env,accountId){
 const r=await invoke(env,'career?'+new URLSearchParams({accountId}));if(!r.ok)throw Error('Career statistics unavailable');
 const {records}=await r.json(),total=key=>records?.find(x=>x.category===key)?.value||0;
 const result=[],goals=total('football_online_goals');if(goals>=10)result.push('football-10');if(goals>=25)result.push('football-25');if(total('football_online_wins')>=5)result.push('football-wins-5');return result;
}
export async function recordOnlineResults(env,eventId,entries){
 if(!validKey(eventId,150)||!Array.isArray(entries)||entries.length>24)throw Error('Invalid result event.');
 if(!entries.length)return {ok:true,recorded:0,achievementCandidates:[],teamKitCandidates:[],aygoCandidates:[]};
 const valid=entries.map(e=>normalized(e,true));
 const r=await invoke(env,'record',{eventId:'server:'+eventId,entries:valid,server:true});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Could not record results.');return data;
}
export class LeaderboardStore{
 constructor(ctx,env){
  this.ctx=ctx;this.sql=ctx.storage.sql;
  this.sql.exec('CREATE TABLE IF NOT EXISTS scores (account_id TEXT NOT NULL, category TEXT NOT NULL, track TEXT NOT NULL, username TEXT NOT NULL, value INTEGER NOT NULL, car TEXT, updated INTEGER NOT NULL, PRIMARY KEY(account_id,category,track))');
  this.sql.exec('CREATE TABLE IF NOT EXISTS events (event_id TEXT NOT NULL, account_id TEXT NOT NULL, category TEXT NOT NULL, track TEXT NOT NULL, PRIMARY KEY(event_id,account_id,category,track))');
  this.sql.exec('CREATE INDEX IF NOT EXISTS leaderboard_rank ON scores(category, track, value, updated)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS client_rate (account_id TEXT PRIMARY KEY, bucket INTEGER NOT NULL, count INTEGER NOT NULL)');
 }
 async fetch(request){
  const url=new URL(request.url);
  try{
   if(request.method==='GET'&&url.pathname==='/career'){
    const id=url.searchParams.get('accountId');if(!validKey(id))throw Error('Invalid account identity.');
    const rows=[...this.sql.exec('SELECT category,track,value FROM scores WHERE account_id=? ORDER BY category,track',id)];
    return response({season:SEASON,records:rows.map(r=>({category:r.category,track:r.track||null,value:r.value}))});
   }
   if(request.method==='GET'&&url.pathname==='/list'){
    const {spec,category,track}=selection(url.searchParams.get('category'),url.searchParams.get('track'));
    const rows=[...this.sql.exec('SELECT username,value,car,updated FROM scores WHERE category=? AND track=? ORDER BY value '+(spec.lower?'ASC':'DESC')+', updated ASC, account_id ASC LIMIT 100',category,track)];
    const accountId=url.searchParams.get('accountId'),result={season:SEASON,category,track:track||null,entries:rows.map((r,i)=>({rank:i+1,username:r.username,value:r.value,car:r.car,date:new Date(r.updated).toISOString().slice(0,10)}))};
    if(accountId){
     const mine=[...this.sql.exec('SELECT username,value,car,updated FROM scores WHERE account_id=? AND category=? AND track=?',accountId,category,track)][0];
     result.mine=null;
     if(mine){const rank=[...this.sql.exec('SELECT count(*) AS n FROM scores WHERE category=? AND track=? AND (value '+(spec.lower?'<':'>')+' ? OR (value=? AND (updated<? OR (updated=? AND account_id<?))))',category,track,mine.value,mine.value,mine.updated,mine.updated,accountId)][0].n+1;result.mine={rank,username:mine.username,value:mine.value,car:mine.car,date:new Date(mine.updated).toISOString().slice(0,10)}}
    }
    return response(result);
   }
   if(request.method==='POST'&&url.pathname==='/record'){
    const {eventId,entries,server}=await request.json();
    if(!validKey(eventId,170)||!Array.isArray(entries)||entries.length>24||typeof server!=='boolean')throw Error('Invalid result event.');
    const valid=entries.map(e=>normalized(e,server));let recorded=0;
    const achievementCandidates=[],teamKitCandidates=[],aygoCandidates=[];
    this.ctx.storage.transactionSync(()=>{
     for(const e of valid){
      if([...this.sql.exec('SELECT 1 FROM events WHERE event_id=? AND account_id=? AND category=? AND track=?',eventId,e.accountId,e.category,e.track)].length)continue;
      if(!server){
       const bucket=Math.floor(Date.now()/60000),rate=[...this.sql.exec('SELECT bucket,count FROM client_rate WHERE account_id=?',e.accountId)][0];
       if(rate?.bucket===bucket&&rate.count>=30){const error=Error('Too many score submissions. Try again shortly.');error.status=429;throw error}
       this.sql.exec('INSERT INTO client_rate VALUES (?,?,1) ON CONFLICT(account_id) DO UPDATE SET count=CASE WHEN bucket=excluded.bucket THEN count+1 ELSE 1 END,bucket=excluded.bucket',e.accountId,bucket);
      }
      const spec=LEADERBOARD_CATEGORIES[e.category];
      const prev=[...this.sql.exec('SELECT value,updated,car FROM scores WHERE account_id=? AND category=? AND track=?',e.accountId,e.category,e.track)][0];
      const improve=!prev||spec.sum||(spec.lower?e.value<prev.value:e.value>prev.value);
      // Non-improving best scores are already idempotent and need no event
      // ledger row. Cumulative runs and improving records must be deduped.
      if(!improve){this.sql.exec('UPDATE scores SET username=? WHERE account_id=? AND category=? AND track=?',e.username,e.accountId,e.category,e.track);continue}
      this.sql.exec('INSERT INTO events VALUES (?,?,?,?)',eventId,e.accountId,e.category,e.track);
      const value=spec.sum?Math.min(Number.MAX_SAFE_INTEGER,(prev?.value||0)+e.value):improve?e.value:prev.value;
      this.sql.exec('INSERT INTO scores VALUES (?,?,?,?,?,?,?) ON CONFLICT(account_id,category,track) DO UPDATE SET username=excluded.username,value=excluded.value,car=excluded.car,updated=excluded.updated',
       e.accountId,e.category,e.track,e.username,value,improve?e.car:prev.car,improve?Date.now():prev.updated);
      recorded++;
     }
     // Read the persisted cumulative total even for a duplicate event:
     // the score write may have succeeded while the downstream reward grant
     // failed. Only trusted online-football-goal records can qualify.
     if(server){
      for(const id of new Set(valid.filter(e=>e.category==='football_online_goals').map(e=>e.accountId))){
       const total=[...this.sql.exec("SELECT value FROM scores WHERE account_id=? AND category='football_online_goals' AND track=''",id)][0]?.value||0;
       if(total>=10)achievementCandidates.push(id);
       if(total>=25)teamKitCandidates.push(id);
      }
      // Five real online match wins unlock the Aygo. Neither individual
      // goals nor offline wins can grant this reward. Re-read on retry.
      for(const id of new Set(valid.filter(e=>e.category==='football_online_wins').map(e=>e.accountId))){
       const total=[...this.sql.exec("SELECT value FROM scores WHERE account_id=? AND category='football_online_wins' AND track=''",id)][0]?.value||0;
       if(total>=5)aygoCandidates.push(id);
      }
     }
    });
    return response({ok:true,recorded,season:SEASON,...(server?{achievementCandidates,teamKitCandidates,aygoCandidates}:{})});
   }
   return response({error:'Not found.'},404);
  }catch(e){return response({error:e.message||'Leaderboard unavailable.'},e.status||400)}
 }
}
