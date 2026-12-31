// Solo World Cup is a local simulation, not a relay-authoritative match.
// Never submit its rewards to the account server. Device-local achievements
// and cosmetics are scoped to the current account ID (or the guest slot).
import {currentAccount} from './account-client.js?v=7';
import {WORLD_CUP_UNLOCKS,WORLD_CUP_FINISH_UNLOCK,WORLD_CUP_GOLD_UNLOCK,worldCupNationUnlock,worldCupSkinUnlock} from './world-cup-rewards.js?v=2';
const PREFIX='hancock-world-cup-local-v1:';
const key=(account,kind)=>PREFIX+encodeURIComponent(account?.id||'guest')+':'+kind;
const read=(account,kind,fallback)=>{try{return JSON.parse(localStorage.getItem(key(account,kind))||'null')??fallback}catch{return fallback}};
const write=(account,kind,value)=>{try{localStorage.setItem(key(account,kind),JSON.stringify(value));return true}catch{return false}};
export function localWorldCupUnlocks(account=currentAccount()){
 const rows=read(account,'unlocks',[]);return Array.isArray(rows)?[...new Set(rows.filter(v=>WORLD_CUP_UNLOCKS.includes(v)))]:[];
}
export function hasCosmeticUnlock(unlock,allowLocal=true,account=currentAccount()){
 return !!unlock&&(account?.unlocks?.includes(unlock)===true||allowLocal&&WORLD_CUP_UNLOCKS.includes(unlock)&&localWorldCupUnlocks(account).includes(unlock));
}
export function effectiveCosmeticUnlocks(account=currentAccount(),allowLocal=true){
 return [...new Set([...(account?.unlocks||[]),...(allowLocal?localWorldCupUnlocks(account):[])])];
}
// The caller must call this after the completed solo tournament, not after a
// regular match or an online result. It is intentionally not an account API.
export function grantLocalWorldCupReward({nation,complete,won}={},account=currentAccount()){
 if(complete!==true||!worldCupNationUnlock(nation))return {earned:[],unlocks:localWorldCupUnlocks(account),persisted:false};
 const before=localWorldCupUnlocks(account),awards=[WORLD_CUP_FINISH_UNLOCK];
 if(won===true)awards.push(WORLD_CUP_GOLD_UNLOCK,worldCupNationUnlock(nation));
 const earned=awards.filter(v=>!before.includes(v)&&!account?.unlocks?.includes(v)),unlocks=[...new Set([...before,...awards])];
 const persisted=write(account,'unlocks',unlocks);
 if(persisted&&earned.length)try{globalThis.dispatchEvent?.(new CustomEvent('hancock-account-changed',{detail:{localWorldCup:true,account}}))}catch{}
 return {earned:persisted?earned:[],unlocks:persisted?unlocks:before,persisted};
}
export function localWorldCupGarage(account=currentAccount()){
 const p=read(account,'garage',{}),result={};
 if(p?.skin&&worldCupSkinUnlock(p.skin)&&hasCosmeticUnlock(worldCupSkinUnlock(p.skin),true,account)&&!hasCosmeticUnlock(worldCupSkinUnlock(p.skin),false,account))result.skin=p.skin;
 if(p?.paintFinish==='gold'&&hasCosmeticUnlock(WORLD_CUP_GOLD_UNLOCK,true,account)&&!hasCosmeticUnlock(WORLD_CUP_GOLD_UNLOCK,false,account))result.paintFinish='gold';
 return result;
}
export function rememberLocalWorldCupGarage(account,patch){
 if(!account?.id)return false;
 const allowed={};
 if(patch?.skin&&worldCupSkinUnlock(patch.skin)&&hasCosmeticUnlock(worldCupSkinUnlock(patch.skin),true,account)&&!hasCosmeticUnlock(worldCupSkinUnlock(patch.skin),false,account))allowed.skin=patch.skin;
 if(patch?.paintFinish==='gold'&&hasCosmeticUnlock(WORLD_CUP_GOLD_UNLOCK,true,account)&&!hasCosmeticUnlock(WORLD_CUP_GOLD_UNLOCK,false,account))allowed.paintFinish='gold';
 return write(account,'garage',allowed);
}
