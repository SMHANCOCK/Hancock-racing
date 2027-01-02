// AI rivals occupy only the simulated slots; they are not registered
// users, connections, account records, hosts or ready/continue voters.
const profiles={
 bombtag:[['FOCUS AI','focus','#3276a3'],['MINI AI','mini','#d83442'],['MONDEO AI','sport','#1f2734'],['CLIO AI','clio','#f2cd32']],
 bowling:[['SPARE AI','fiesta','#6aab7d'],['CLUB AI','mini','#226bc4'],['ACE AI','focus','#b82a3c'],['PIN AI','mx5','#e6b948']]
};
export function partyBotRoster(track,players){
 const choices=profiles[track];if(!choices)return [];
 const used=new Set(players.map(p=>p.slot));
 return choices.flatMap(([name,car,color],slot)=>used.has(slot)?[]:[{id:'ai-'+track+'-'+slot,slot,name,car,color,bot:true,ready:true,host:false,registered:false,disconnected:false,skin:'',paintFinish:'standard'}]);
}
