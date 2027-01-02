import {isFreeVehicleSkin,freeVehicleSkinAllowed} from '../vehicle-exclusive-livery.js';
import {bowlingScore} from '../bowling-engine.js';
import {WORLD_CUP_FINISH_UNLOCK,WORLD_CUP_GOLD_UNLOCK,WORLD_CUP_ONLINE_CHAMPION,WORLD_CUP_NATIONAL_SKINS,worldCupSkinUnlock,GOLD_PAINT_FINISH} from '../world-cup-rewards.js';
// Account identity is issued by the account authority, never by a game packet.
export const CHAMPION_SKIN='sunset-cup';
export const FOOTBALL_TEN_SKIN='football-10';
export const TEAM_KIT_SKINS=new Set(["football-red-kit","football-blue-kit","football-yellow-kit"]);
export const NATIONAL_KIT_SKINS=new Set(WORLD_CUP_NATIONAL_SKINS);
export const REWARD_SKINS=new Set([CHAMPION_SKIN,FOOTBALL_TEN_SKIN,...TEAM_KIT_SKINS,...NATIONAL_KIT_SKINS,WORLD_CUP_ONLINE_CHAMPION,"mr-bean-mini"]);
export function permittedSkin(requested,account,car){
 if(isFreeVehicleSkin(requested))return freeVehicleSkinAllowed(requested,car)?requested:'';
 if(requested==="mr-bean-mini"&&car!=="mini")return "";
 return REWARD_SKINS.has(requested)&&account?.unlocks?.includes(NATIONAL_KIT_SKINS.has(requested)?worldCupSkinUnlock(requested):TEAM_KIT_SKINS.has(requested)?"football-25":requested)?requested:'';
}
export const AYGO_UNLOCK='football-wins-5';
export const IMPREZA_UNLOCK='circuit-wins-10';
export const F40_UNLOCK='circuit-gp-wins-10';
export const SKYLINE_UNLOCK='motorway-overtakes-100';
export const MODEL_Y_UNLOCK='circuit-launch-boosts-20';
export const permittedCar=(requested,account)=>((requested==='aygo'&&!account?.unlocks?.includes(AYGO_UNLOCK))||(requested==='impreza'&&!account?.unlocks?.includes(IMPREZA_UNLOCK))||(requested==='f40'&&!account?.unlocks?.includes(F40_UNLOCK))||(requested==='skyline'&&!account?.unlocks?.includes(SKYLINE_UNLOCK))||(requested==='modely'&&!account?.unlocks?.includes(MODEL_Y_UNLOCK)))?'mx5':requested;
export function permittedPaintFinish(requested,account){return requested===GOLD_PAINT_FINISH&&account?.unlocks?.includes(WORLD_CUP_GOLD_UNLOCK)?GOLD_PAINT_FINISH:requested==='metallic'&&account?.unlocks?.includes('metallic-paint')?'metallic':'standard'}
export function completedRaceAccounts(room){
 if(!room||room.mode==='lan'||room.kind==='football'||room.phase!=='race'||!['sunset','london','cliff','topgear','heathfield','motorway','motorway-race'].includes(room.track))return [];
 return [...room.players.values()].filter(p=>p.accountId&&!p.disconnected&&p.finish!==null&&Number.isFinite(p.finish)).map(p=>p.accountId);
}
// Circuit positions come from the relay, never a browser reward flag.
export function completedRaceParticipations(room){
 if(['shuffleboard','bowling','bombtag'].includes(room?.track))return [];
 const completed=new Set(completedRaceAccounts(room));if(!completed.size)return [];
 const racers=[...room.players.values()],circuit=['sunset','london','cliff','topgear','heathfield'].includes(room.track);
 const allFinished=racers.length>=2&&racers.every(p=>!p.disconnected&&p.finish!==null&&Number.isFinite(p.finish));
 return racers.filter(p=>completed.has(p.accountId)&&!p.disconnected&&p.finish!==null&&Number.isFinite(p.finish)).map(p=>({accountId:p.accountId,wonCircuit:circuit&&p.finishPlace===1,lastCircuit:circuit&&allFinished&&p.finishPlace===racers.length,...(room.track==='motorway'&&Number.isSafeInteger(p.state?.passedCars)&&p.state.passedCars>=0&&p.state.passedCars<=100000?{motorwayOvertakes:p.state.passedCars}:{})}));
}
export function authenticatedRegistration(data,account){
 const clean={...data};
 for(const k of ['accountToken','accountId','accountUsername','unlocks','cupWins','eventCupWins','registered','profile','skin','paintFinish','onlineRacesCompleted','onlineCircuitWins','circuitGpWins','offlineGpWins','motorwayBestOvertakes','motorwayOvertakes','circuitLaunchBoosts','launchBoost','launchBoosts','launchSuccess','onlineCircuitLastPlaces','wonCircuit','lastCircuit'])delete clean[k];
 if(account){clean.name=account.username;clean.accountId=account.id;clean.accountUsername=account.username;}
 clean.car=permittedCar(data.car,account);clean.skin=permittedSkin(data.skin,account,clean.car);clean.paintFinish=permittedPaintFinish(data.paintFinish,account);
 return clean;
}
export function completedOnlineEntries(room){
 if(!room)return [];
 if(['shuffleboard','bowling','bombtag'].includes(room.track)){
  if(room.mode!=='online'||room.phase!=='race'||!room.returnAt)return [];
  const m=room.track==='shuffleboard'?room.shuffleMatch:room.track==='bowling'?room.bowlingMatch:room.bombMatch;
  if(!m?.finished)return [];
  const entries=[];
  for(const p of room.players.values()){
   if(!p.accountId||!p.accountUsername||p.disconnected||p.bot)continue;
   const who={accountId:p.accountId,username:p.accountUsername,car:p.car};
   if(room.track==='shuffleboard'&&['red','blue'].includes(m.winner)&&m.teams?.[m.winner]?.includes(p.id))entries.push({...who,category:'shuffleboard_online_wins',value:1});
   if(room.track==='bombtag'&&m.winner===p.id&&m.cars?.some(c=>c.id===p.id&&c.alive&&c.place===1&&!c.bot))entries.push({...who,category:'bombtag_online_wins',value:1});
   if(room.track==='bowling'&&m.order?.includes(p.id)&&!m.disconnected?.includes(p.id)&&m.lanes?.[p.id]?.finished&&m.lanes[p.id].frame===10&&Array.isArray(m.frames?.[p.id])){
    const score=bowlingScore(m.frames[p.id]);
    if(Number.isSafeInteger(score.totals[9])&&Number.isSafeInteger(score.total)&&score.total>=0&&score.total<=300)entries.push({...who,category:'bowling_online_high_score',value:score.total});
   }
  }
  return entries;
 }
 const football=room.kind==='football';
 if(football?(room.phase!=='results'||!room.match):(room.phase!=='race'||!room.returnAt))return [];
 const entries=[];
 for(const p of room.players.values()){
  if(!p.accountId||!p.accountUsername||p.disconnected)continue;
  const who={accountId:p.accountId,username:p.accountUsername,car:p.car};
  if(football){
   const car=room.match.cars.find(c=>c.id===p.id);
   if(!car||car.bot)continue;
   if(car.goals>0)entries.push({...who,category:'football_online_goals',value:car.goals});
   if(room.match.winner===p.team)entries.push({...who,category:'football_online_wins',value:1});
  }else if(p.finish!==null&&Number.isFinite(p.finish)){
   if(room.track==='motorway')entries.push({...who,category:'motorway_online',value:p.state?.score??0});
   else if(room.track!=='motorway-race'){
    if(Number.isFinite(p.bestLap))entries.push({...who,category:'circuit_best_lap',track:room.track,value:p.bestLap});
    if(room.laps===3)entries.push({...who,category:'circuit_total',track:room.track,value:p.finish});
   }
  }
 }
 return entries;
}
