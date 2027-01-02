import {WORLD_CUP_NATION_PAINTS,worldCupNationName,worldCupNationUnlock} from './world-cup-rewards.js?v=2';
import {hasCosmeticUnlock} from './world-cup-local.js?v=8';
import {accountToken,currentAccount} from './account-client.js?v=9';
import {ONLINE_SOCKET_ENDPOINT} from './online-socket.js';
export const CAREER_LAPS=Object.freeze([
 {key:'sunset',name:'Sunset Raceway'},
 {key:'london',name:'Metro Grand Prix'},
 {key:'cliff',name:'Cliffhanger'},
 {key:'topgear',name:'Top Gear Test Track'},
 {key:'heathfield',name:'Heathfield Street Circuit'}
]);
export const CAREER_COUNTERS=Object.freeze([
 {key:'football_online_goals',name:'Online football goals',format:'count'},
 {key:'football_online_wins',name:'Online football wins',format:'count'},
 {key:'motorway_solo',name:'Most motorway overtakes',detail:'Solo',format:'count'},
 {key:'motorway_online',name:'Best motorway points',detail:'Online',format:'count'},
 {key:'shuffleboard_online_wins',name:'Shuffleboard wins',detail:'Online',format:'count'},
 {key:'bowling_online_high_score',name:'Bowling high score',detail:'Online',format:'count'},
 {key:'bombtag_online_wins',name:'Bomb Tag wins',detail:'Online',format:'count'}
]);
export const CUP_CABINET=Object.freeze([{id:'sunset-cup',name:'Sunset Cup',icon:'menu-assets/sunset-cup-logo.svg?v=2',wins:p=>Number(p?.cupWins)||0},{id:'event-cup',name:'Event Cup',icon:'menu-assets/event-cup-logo.webp?v=2',wins:p=>Number(p?.eventCupWins)||0},{id:'world-cup',name:'World Cup',icon:'menu-assets/world-cup-logo.webp?v=1',wins:p=>hasCosmeticUnlock('world-cup-gold',true,p)?1:0}]);
export const CAREER_ACHIEVEMENTS=Object.freeze([
 {id:'sunset-cup',name:'Sunset Cup Champion',description:'Won the Sunset Cup',preview:'sunset',icon:'menu-assets/sunset-cup-logo.svg?v=2'},
 {id:'football-10',name:'Number 10',description:'Scored 10 online football goals',preview:'number'},
 {id:'football-25',name:'Football Team Kits',description:'Scored 25 online football goals',preview:'teamkits'},
 {id:'football-wins-5',name:'Toyota Aygo',description:'Won five online football matches',preview:'aygo',icon:'menu-assets/aygo-unlock.webp'},
 {id:'circuit-launch-boosts-20',name:'Launch Control',description:'Tesla Model Y · 20 successful timed circuit start boosts',preview:'modely',icon:'menu-assets/modely-unlock.webp'},
 {id:'motorway-overtakes-100',name:'Street Legend',description:'Nissan Skyline R34 GT-R · 100 overtakes in one Motorway Survival run',preview:'skyline',icon:'menu-assets/skyline-unlock.webp'},
 {id:'circuit-gp-wins-10',name:'Prancing Horse',description:'Ferrari F40 · Win ten circuit races online or offline Grand Prix',preview:'f40',icon:'menu-assets/f40-unlock.webp?v=2'},
 {id:'circuit-wins-10',name:'Legend',description:'Subaru Impreza WRC · Won ten online circuit races',preview:'impreza',icon:'menu-assets/impreza-unlock.webp'},
 {id:'mr-bean-mini',name:'You Slow!',description:'Mr Bean Mini · Finished last in five online circuit races',preview:'bean',icon:'menu-assets/mr-bean-mini-unlock.webp'},
 {id:'metallic-paint',name:'Metallic Paint',description:'Completed five online races',preview:'metallic'},
 {id:'world-cup-finish',name:'World Cup',description:'Completed the World Cup',preview:'worldcup',icon:'menu-assets/world-cup-logo.webp?v=1'},
 {id:'world-cup-online-champion',name:'World Cup Elite',description:'Won the World Cup online · Exclusive livery',preview:'worldcup-elite',icon:'menu-assets/world-cup-online-champion.svg'},
 {id:'world-cup-gold',name:'WC Champ',description:'Won the World Cup',preview:'gold'},
 ...Object.entries(WORLD_CUP_NATION_PAINTS).map(([nation,colour])=>({id:worldCupNationUnlock(nation),name:worldCupNationName(nation),description:'Won the World Cup with '+worldCupNationName(nation),preview:'nation',colour}))
]);
export function careerRecord(records,category,track=null){
 const entry=records?.find(r=>r?.category===category&&(r.track||null)===track);
 return Number.isFinite(entry?.value)?entry.value:null;
}
export function formatCareerLap(ms){
 if(!Number.isFinite(ms)||ms<=0)return '—';
 const c=Math.floor(ms/10);
 return String(Math.floor(c/6000)).padStart(2,'0')+':'+String(Math.floor(c/100)%60).padStart(2,'0')+'.'+String(c%100).padStart(2,'0');
}
export async function fetchCareerRecords(){
 const a=currentAccount(),token=accountToken();if(!a?.id||!token)throw Error('Sign in to view your profile.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 try{
  const r=await fetch(ONLINE_SOCKET_ENDPOINT+'/v1/leaderboards?career=1',{cache:'no-store',headers:{Authorization:'Bearer '+token},signal:controller.signal});
  if(!r.ok)throw Error('Career statistics unavailable.');
  const data=await r.json();if(data.season!=='account-1'||!Array.isArray(data.records)||currentAccount()?.id!==a.id||accountToken()!==token)throw Error('Career statistics unavailable.');
  return data.records;
 }finally{clearTimeout(timer)}
}
