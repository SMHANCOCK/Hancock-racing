// Account-season leaderboards. No access to legacy Google Sheets/local scores.
import {accountToken,currentAccount,refreshAccount} from './account-client.js?v=9';
import {ONLINE_SOCKET_ENDPOINT} from './online-socket.js';
const BASE=ONLINE_SOCKET_ENDPOINT+'/v1/leaderboards',QUEUE='hancock-ranked-queue-account-1';
export const RANKINGS=Object.freeze([
 ['circuit_best_lap','CIRCUIT · LAP TIME','TIME',true],
 ['circuit_total','CIRCUIT · FASTEST 3 LAPS','TIME',true],
 ['motorway_solo','MOTORWAY · SOLO SURVIVAL','OVERTAKES',false],
 ['motorway_bots','MOTORWAY · AI RIVALS','POINTS',false],
 ['motorway_online','MOTORWAY · ONLINE','POINTS',false],
 ['football_online_goals','CAR FOOTBALL · ONLINE GOALS','GOALS',false],
 ['football_online_wins','CAR FOOTBALL · ONLINE WINS','WINS',false],
 ['football_solo_goals','CAR FOOTBALL · AI MATCH GOALS','GOALS',false],
 ['football_solo_wins','CAR FOOTBALL · AI MATCH WINS','WINS',false],
 ['shuffleboard_online_wins','CAR SHUFFLEBOARD · ONLINE WINS','WINS',false],
 ['bowling_online_high_score','CAR BOWLING · ONLINE HIGH SCORE','SCORE',false],
 ['bombtag_online_wins','BOMB TAG · ONLINE WINS','WINS',false]
]);
export const rankingMeta=category=>RANKINGS.find(r=>r[0]===category)||RANKINGS[0];
const profile=()=>{try{return currentAccount()||null}catch{return null}};
const token=()=>{try{return accountToken()||null}catch{return null}};
const readQueue=()=>{try{const q=JSON.parse(localStorage.getItem(QUEUE)||'[]');return Array.isArray(q)?q:[]}catch{return[]}};
const writeQueue=q=>{try{localStorage.setItem(QUEUE,JSON.stringify(q.slice(-100)))}catch{}};
export const rankingLocalKey=key=>'hancock-account-season-1:'+encodeURIComponent(profile()?.id||'guest')+':'+key;
export function rankedStatus(){return profile()?.id&&token()?'New account season · Signed-in runs count towards rankings.':'New account season · Sign in to submit scores. Guest play is unranked.'}
export function newRankedRun(){
 const a=profile();if(!a?.id||!token())return null;
 const id=globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
 return {id,accountId:a.id};
}
const same=(a,b)=>a.accountId===b.accountId&&a.runId===b.runId&&a.category===b.category&&a.track===b.track;
const recordKey=q=>[q.accountId,q.runId,q.category,q.track||''].join('|');
const outcomes=new Map();
function outcome(record,accepted){if(outcomes.size>=200)outcomes.delete(outcomes.keys().next().value);outcomes.set(recordKey(record),accepted)}
async function send(record){
 if(record.accountId!==profile()?.id||!token())return null;
 const {accountId,...data}=record,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const r=await fetch(BASE+'/score',{method:'POST',headers:{Authorization:'Bearer '+token(),'Content-Type':'application/json'},body:JSON.stringify(data),signal:controller.signal});
  if(r.status===400){const p=await r.json().catch(()=>({}));console.warn('Ranked submission rejected:',p.error||r.status);return false}
  if(!r.ok)throw Error('Score service unavailable.');
  if(record.category==='motorway_overtakes'&&record.accountId===profile()?.id){
   const result=await r.json().catch(()=>null);
   if(result?.unlocked&&!profile()?.unlocks?.includes('motorway-overtakes-100'))void import('./account-rewards-ui.js?v=13').then(m=>m.syncRoomAccountRewards({accountUnlocks:['motorway-overtakes-100']})).catch(()=>refreshAccount());else void refreshAccount().catch(()=>{});
  }
  if(record.category==='circuit_gp_win'&&record.accountId===profile()?.id){
   const result=await r.json().catch(()=>null);
   if(result?.unlocked&&!profile()?.unlocks?.includes('circuit-gp-wins-10'))void import('./account-rewards-ui.js?v=13').then(m=>m.syncRoomAccountRewards({accountUnlocks:['circuit-gp-wins-10']})).catch(()=>refreshAccount());else void refreshAccount().catch(()=>{})
  }
  return true;
 }finally{clearTimeout(timer)}
}
let flushing=null;
export function flushRankedScores(){
 if(flushing)return flushing;
 if(!profile()?.id||!token())return Promise.resolve();
 flushing=(async()=>{
  const accountId=profile()?.id;
  for(let count=0;count<100;count++){
   const item=readQueue().find(q=>q.accountId===accountId);if(!item)break;
   try{const accepted=await send(item);if(accepted===null)break;outcome(item,accepted);writeQueue(readQueue().filter(q=>!same(q,item)))}
   catch{break}
  }
 })().finally(()=>{flushing=null});
 return flushing;
}
export async function submitRankedScore(run,category,value,track,car){
 if(!run||run.accountId!==profile()?.id||!token()||!Number.isFinite(value))return false;
 const record={accountId:run.accountId,runId:run.id,category,value,...(track?{track}:{}),...(car?{car}:{})};
 const q=readQueue();if(!q.some(x=>same(x,record)))writeQueue([...q,record]);
 // Storage can be disabled in a private browser. Direct submission remains
 // possible, but never report success unless the server accepted it.
 if(!readQueue().some(x=>same(x,record))){try{return await send(record)===true}catch{return false}}
 await flushRankedScores();
 if(readQueue().some(x=>same(x,record)))await flushRankedScores();
 return outcomes.get(recordKey(record))===true;
}
export async function fetchLeaderboard(category,track){
 const q=new URLSearchParams({category});if(rankingMeta(category)[3])q.set('track',track||'sunset');
 const response=await fetch(BASE+'?'+q,{cache:'no-store'});
 if(!response.ok)throw Error('Rankings unavailable. Try again.');
 const data=await response.json();if(!Array.isArray(data.entries)||data.season!=='account-1')throw Error('Rankings unavailable.');
 return data.entries;
}
export function displayRankValue(category,value){
 if(!rankingMeta(category)[3])return String(value);
 const c=Math.floor(value/10);return String(Math.floor(c/6000)).padStart(2,'0')+':'+String(Math.floor(c/100)%60).padStart(2,'0')+'.'+String(c%100).padStart(2,'0');
}
export async function loadRankedPersonalBest(category,track){
 const a=profile();if(!a?.id||!token())return null;
 try{
  const q=new URLSearchParams({category,mine:'1'});if(rankingMeta(category)[3])q.set('track',track||'sunset');
  const r=await fetch(BASE+'?'+q,{cache:'no-store',headers:{Authorization:'Bearer '+token()}});if(!r.ok||profile()?.id!==a.id)return null;
  const data=await r.json();return data.season==='account-1'?data.mine?.value??null:null;
 }catch{return null}
}
