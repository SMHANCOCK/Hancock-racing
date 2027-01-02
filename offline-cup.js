// Offline tournament state is deliberately local to this tab; it never uses
// the multiplayer transport or grants the online-only Sunset Cup livery.
import {tournamentEvents} from './online-relay/tournament.js';
import {drawEventCupEvents,EVENT_CUP_TRACKS,EVENT_CUP_ART,EVENT_CUP_BADGE} from './event-cup.js?v=2';
export const OFFLINE_CUPS=Object.freeze([{id:'sunset',name:'Sunset Cup',art:'hancock-track-art/sunset-cup.webp',badge:'menu-assets/sunset-cup-logo.svg?v=2',pickerArt:'hancock-track-art/sunset-cup-menu.webp?v=1',pickerBadge:'menu-assets/sunset-cup-menu-badge.webp?v=1',events:['sunset','london','cliff','motorway','football']},{id:'event',name:'Event Cup',art:EVENT_CUP_ART,badge:EVENT_CUP_BADGE,pickerArt:'hancock-track-art/event-cup-bg.webp?v=2',pickerBadge:'menu-assets/event-cup-menu-badge.webp?v=2',events:EVENT_CUP_TRACKS}]);
export const OFFLINE_CUP_BUILD='19256';
export const OFFLINE_CUP_KEY='hancock-offline-cup-v1';
export const OFFLINE_CUP_BOTS=Object.freeze([
 {id:'bot-0',name:'Riley · AI',car:'clio',color:'#1e3e63',slot:1,bot:true},
 {id:'bot-1',name:'Morgan · AI',car:'mini',color:'#e5d9b9',slot:2,bot:true},
 {id:'bot-2',name:'Casey · AI',car:'mr2',color:'#cc2929',slot:3,bot:true}
]);
const POINTS=[10,6,3,1],validPhase=['setup','ready','event','results','complete'];
const safeName=x=>String(x||'Racer').slice(0,24);
const cosmetics=p=>({car:p.car||p.id||'fiesta',color:p.color||'#c9ad16',...(p.roofColor?{roofColor:p.roofColor}:{}),...(p.stripeColor?{stripeColor:p.stripeColor}:{}),skin:p.skin||'',paintFinish:p.paintFinish||'standard'});
export const cupDefinition=id=>OFFLINE_CUPS.find(c=>c.id===id);
export function createOfflineCup(profile={},definition='sunset',id=globalThis.crypto?.randomUUID?.()||String(Date.now())){
 const def=cupDefinition(definition);if(!def)throw Error('Unknown cup');
 const player={...cosmetics(profile),id:'player',slot:0,name:safeName(profile.name),host:true,ready:false};
 if(player.car==='original'){player.car='fiesta';player.color='#c9ad16';player.skin='';player.paintFinish='standard'}
 return {version:1,id,definition,phase:'setup',index:0,events:definition==='event'?drawEventCupEvents():tournamentEvents(def.events),players:[player,...OFFLINE_CUP_BOTS.map(p=>({...p,ready:true}))],results:[]};
}
export function readOfflineCup(storage=globalThis.sessionStorage){
 try{const c=JSON.parse(storage?.getItem(OFFLINE_CUP_KEY)||'null');return c?.version===1&&typeof c.id==='string'&&cupDefinition(c.definition)&&validPhase.includes(c.phase)&&Array.isArray(c.events)&&c.events.length>=2&&Number.isInteger(c.index)&&c.index>=0&&c.index<c.events.length&&Array.isArray(c.players)&&c.players.length===4&&c.players.map(p=>p.id).join(',')==='player,bot-0,bot-1,bot-2'&&Array.isArray(c.results)?c:null}catch{return null}
}
export function saveOfflineCup(c,storage=globalThis.sessionStorage){try{storage?.setItem(OFFLINE_CUP_KEY,JSON.stringify(c));return !!storage}catch{return false}}
export function clearOfflineCup(storage=globalThis.sessionStorage){try{storage?.removeItem(OFFLINE_CUP_KEY)}catch{}}
export function configureOfflineCup(c,events){if(c.phase!=='setup'||c.definition==='event')return false;c.events=tournamentEvents(events);c.index=0;c.players[0].ready=false;return true}
export function updateOfflineCupCar(c,profile){
 if(!['setup','ready'].includes(c.phase))return false;const player=c.players[0],next=cosmetics(profile);if(next.car==='original')return false;
 Object.assign(player,next,{ready:false});return true;
}
export function readyOfflineCup(c,ready){if(!['setup','ready'].includes(c.phase))return false;c.players[0].ready=ready===true;return true}
export function beginOfflineCup(c){if(!['setup','ready'].includes(c.phase)||!c.players[0].ready)return false;c.phase='event';return true}
export function retryOfflineCup(c){if(c.phase!=='event')return false;c.phase=c.results.length?'ready':'setup';c.players[0].ready=false;return true}
export function advanceOfflineCup(c){if(c.phase!=='results'||c.index>=c.events.length-1)return false;c.index++;c.phase='ready';c.players[0].ready=false;return true}
export function offlineCupEvent(c){return c?.events?.[c.index]||null}
export function offlineCupStandings(c){
 const rows=c.players.map(p=>({id:p.id,name:p.name,points:0,lastPoints:0,lastRank:null,vehicle:cosmetics(p),withdrawn:false}));
 for(const result of c.results)for(const r of rows){const x=result.placements.find(p=>p.id===r.id);if(!x)continue;r.points+=x.points;r.lastPoints=x.points;r.lastRank=x.rank;if(x.vehicle)r.vehicle=x.vehicle}
 rows.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));let rank=0,last=null;
 for(let i=0;i<rows.length;i++){if(rows[i].points!==last){rank=i+1;last=rows[i].points}rows[i].rank=rank}
 return rows;
}
export function offlineCupTournament(c){
 const standings=offlineCupStandings(c),finished=c.phase==='complete';return {protocol:1,...(c.definition==='event'?{cupType:'event'}:{}),phase:c.phase,events:c.events,index:c.index,completed:c.results.length,finished,standings,results:c.results,lastResult:c.results.at(-1)||null,winners:finished?standings.filter(p=>p.rank===1).map(p=>p.id):[],standingsAt:0,nextAt:0,reason:null,offline:true,cupId:c.id};
}
export function offlineCupRoom(c,phase='lobby'){
 const event=offlineCupEvent(c);return {offline:true,mode:'offline',phase,round:c.index+1,code:c.id,host:true,you:'player',maxPlayers:4,track:event.track,laps:event.laps,players:c.players.map(p=>({...p})),tournament:offlineCupTournament(c),serverTime:Date.now(),manualCircuitResults:true};
}
// Inputs are actual event rankings from the offline engine, not guessed
// finishes or network scores. Idempotent across page reloads/double taps.
export function recordOfflineCup(c,track,rows,{winner=null,score=null}={}){
 if(c.phase!=='event'||offlineCupEvent(c)?.track!==track||c.results.some(r=>r.index===c.index)||!Array.isArray(rows)||rows.length!==4)return false;
 const ids=new Set(rows.map(r=>r.id));if(ids.size!==4||c.players.some(p=>!ids.has(p.id)))return false;
 const football=track==='football',teamMatch=football||track==='shuffleboard';
 if(teamMatch){if(![null,'red','blue'].includes(winner)||!rows.every(r=>['red','blue'].includes(r.team))||rows.filter(r=>r.team==='red').length!==2||!score||!Number.isInteger(score.red)||!Number.isInteger(score.blue)||score.red<0||score.blue<0)return false}
 else if((track!=='bowling'&&new Set(rows.map(r=>r.rank)).size!==4)||rows.some(r=>!Number.isInteger(r.rank)||r.rank<1||r.rank>4))return false;
 const placements=rows.map(r=>{
  const member=c.players.find(p=>p.id===r.id),rank=teamMatch?winner===null||r.team===winner?1:2:r.rank;
  const vehicle={...cosmetics(member),...r.vehicle};return {id:r.id,rank,points:teamMatch?(winner===null?8:r.team===winner?10:6):POINTS[rank-1],...r.team?{team:r.team}:{},finish:Number.isFinite(r.finish)?Math.max(0,r.finish):null,bestLap:Number.isFinite(r.bestLap)?r.bestLap:null,...Number.isFinite(r.score)?{score:r.score}:{},vehicle};
 });
 placements.sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id));c.results.push({index:c.index,track,placements,...teamMatch?{winnerTeam:winner,score:{red:score.red,blue:score.blue}}:{}});
 c.phase=c.index===c.events.length-1?'complete':'results';return true;
}
export function activeOfflineCup(track,params=new URLSearchParams(globalThis.location?.search||''),storage=globalThis.sessionStorage){
 const c=readOfflineCup(storage);return c&&params.get('offlineCup')===c.id&&params.get('cupView')==='event'&&c.phase==='event'&&offlineCupEvent(c).track===track?c:null;
}
export function staleOfflineCupEntry(track,params=new URLSearchParams(globalThis.location?.search||''),storage=globalThis.sessionStorage){
 const c=readOfflineCup(storage);if(!c||params.get('offlineCup')!==c.id||params.get('cupView')!=='event'||c.phase==='event'&&offlineCupEvent(c).track===track)return null;
 return {cup:c,view:['results','complete'].includes(c.phase)?'standings':'lobby'};
}
export function cupHubURL(c,view='lobby',base=globalThis.location?.href){const url=new URL('play.html',base);url.searchParams.set('v',OFFLINE_CUP_BUILD);url.searchParams.set('offlineCup',c.id);url.searchParams.set('cupView',view);return url.href}
export function cupEventURL(c,base=globalThis.location?.href){
 const track=offlineCupEvent(c).track,file=({motorway:'motorway-mayhem.html',football:'car-football.html',shuffleboard:'car-shuffleboard.html',bowling:'car-bowling.html',bombtag:'bomb-tag.html'})[track]||'index.html';
 const url=new URL(file,base);url.searchParams.set('v',OFFLINE_CUP_BUILD);url.searchParams.set('offlineCup',c.id);url.searchParams.set('cupView','event');
 if(track==='football')url.searchParams.set('offline','1');else if(file==='index.html'){url.searchParams.set('embedded','1');url.searchParams.set('track',track);url.searchParams.set('autostart','race')}
 return url.href;
}
export function cupMatchRoster(c,local,teams){
 if(!c)return teams;let i=0;return teams.map(p=>{if(!p.bot)return p;const bot=c.players[++i];return {...p,id:bot.id,name:bot.name,car:bot.car}});
}
export function cupFootballRows(c,match,you='local'){
 return match.cars.map(p=>({id:p.id===you?'player':p.id,team:p.team,vehicle:{car:p.car,color:p.color,teamLivery:true,number:p.number,team:p.team,teamKitId:match.teamColours?.[p.team]}}));
}
