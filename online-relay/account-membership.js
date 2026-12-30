// Account identity is issued by the account authority, never by a game packet.
export const CHAMPION_SKIN='sunset-cup';
export const FOOTBALL_TEN_SKIN='football-10';
export const REWARD_SKINS=new Set([CHAMPION_SKIN,FOOTBALL_TEN_SKIN]);
export function permittedSkin(requested,account){
 return REWARD_SKINS.has(requested)&&account?.unlocks?.includes(requested)?requested:'';
}
export function authenticatedRegistration(data,account){
 const clean={...data};
 for(const k of ['accountToken','accountId','accountUsername','unlocks','cupWins','registered','profile','skin'])delete clean[k];
 if(account){clean.name=account.username;clean.accountId=account.id;clean.accountUsername=account.username;}
 clean.skin=permittedSkin(data.skin,account);
 return clean;
}
export function completedOnlineEntries(room){
 if(!room)return [];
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
   else{
    if(Number.isFinite(p.bestLap))entries.push({...who,category:'circuit_best_lap',track:room.track,value:p.bestLap});
    if(room.laps===3)entries.push({...who,category:'circuit_total',track:room.track,value:p.finish});
   }
  }
 }
 return entries;
}
