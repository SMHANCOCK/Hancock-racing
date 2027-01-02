// Shared Event Cup lifecycle for the three party games. The relay is the
// authority online; offline uses exactly the saved cup's four-player roster.
import {activeOfflineCup,staleOfflineCupEntry,offlineCupRoom,recordOfflineCup,saveOfflineCup,retryOfflineCup,cupHubURL} from './offline-cup.js?v=67';
import {bowlingScore} from './bowling-engine.js?v=13';
import {cupBadge,cupName,isEventCup} from './event-cup.js?v=2';
import {createCupEventIntro} from './cup-event-intro.js?v=20';
import {renderTournamentStandings,createCupResultsView,pendingCupPodium,openPendingCupPodium} from './tournament-ui.js?v=33';
export function partyCupRows(track,match,players){
 if(!match?.finished)return null;
 const vehicle=id=>{const p=players.find(v=>v.id===id);return p?{car:p.car,color:p.color,skin:p.skin,roofColor:p.roofColor,stripeColor:p.stripeColor,paintFinish:p.paintFinish}:undefined};
 if(track==='bombtag')return {rows:match.cars.map(c=>({id:c.id,rank:c.place,score:c.passes,vehicle:vehicle(c.id)})),extra:{}};
 if(track==='bowling'){const scores=match.order.map(id=>({id,score:bowlingScore(match.frames[id]).total}));return {rows:scores.map(p=>({...p,rank:1+scores.filter(v=>v.score>p.score).length,vehicle:vehicle(p.id)})),extra:{}}}
 if(track==='shuffleboard')return {rows:['red','blue'].flatMap(team=>match.teams[team].map(id=>({id,team,rank:team===match.winner?1:2,vehicle:vehicle(id)}))),extra:{winner:match.winner,score:match.scores}};
 return null;
}
export function createPartyCupFlow(track,online){
 const offline=online?null:activeOfflineCup(track),stale=online?null:staleOfflineCupEntry(track);
 if(stale)setTimeout(()=>location.assign(cupHubURL(stale.cup,stale.view)),0);
 const intro=createCupEventIntro(),view=createCupResultsView();let localRoom=null,badge=null,standings=null,original=[],current=null,preview=null,advancing=false,renderedKey=null;
 const $=id=>document.getElementById(id);
 function go(view){if(!offline)return false;if(offline.phase==='event'&&view==='lobby')retryOfflineCup(offline);saveOfflineCup(offline);location.assign(cupHubURL(offline,view));return true}
 function start(at){if(offline)localRoom={...offlineCupRoom(offline,'race'),startAt:at};}
 function tick(room,finished,t){
  const r=room||localRoom;if(!r||!isEventCup(r.tournament))return;
  intro.update(r,finished?0:(r.startAt-t)/1000+(track==='bombtag'?0:1.5),!finished);
  if(!badge){const style=document.createElement('style');style.textContent='.partyCupBadge{position:fixed;top:calc(var(--party-cup-top,55px) + 4px);left:50%;transform:translateX(-50%);background:#20252de6;color:#fff4de;display:flex;align-items:center;gap:5px;padding:3px 6px;border:1px solid #b7a374;border-radius:5px;z-index:12;pointer-events:none;font:900 11px system-ui;line-height:1}.partyCupBadge img{height:26px;width:26px;object-fit:contain}.partyCupBadge[hidden]{display:none!important}#partyCupStandings{width:100%;min-width:0;max-width:100%;overflow:visible}#partyCupStandings[hidden]{display:none!important}#results.partyCupStandingsShown{max-width:min(94vw,760px);width:min(94vw,760px);max-height:94dvh;overflow:auto}#results.partyCupStandingsShown>.card,#results.partyCupStandingsShown>.dialogBody{width:100%;max-width:none;box-sizing:border-box}#results.partyCupStandingsShown .hrc-tournament{box-sizing:border-box}';document.head.append(style);
   badge=document.createElement('aside');badge.className='partyCupBadge';badge.innerHTML='<img alt=""><b></b>';document.body.append(badge);const measure=()=>{const h=document.querySelector('#game header')?.getBoundingClientRect();if(h)document.documentElement.style.setProperty('--party-cup-top',h.bottom+'px')};measure();if(typeof ResizeObserver==='function'&&document.querySelector('#game header'))new ResizeObserver(measure).observe(document.querySelector('#game header'));addEventListener('resize',measure);}
  const key=badge.dataset.key||'',next=r.tournament.index+1+'/'+r.tournament.events.length;
  if(key!==next){badge.dataset.key=next;badge.querySelector('img').src=cupBadge(r.tournament);badge.querySelector('b').textContent='EVENT '+next;badge.setAttribute('aria-label',cupName(r.tournament)+' event '+next)}
  badge.hidden=!!finished||r.tournament.phase!=='event';
 }
 function record(match,players){if(!offline)return false;const data=partyCupRows(track,match,players);if(!data)return false;if(recordOfflineCup(offline,track,data.rows,data.extra))saveOfflineCup(offline);return ['results','complete'].includes(offline.phase);}
 function ensure(room){
  if(standings)return;
  const dialog=$('results'),button=$('continue'),host=button.parentElement;
  standings=document.createElement('div');standings.id='partyCupStandings';standings.hidden=true;
  original=[...host.children].filter(el=>el!==button&&el.id!=='home');
  host.insertBefore(standings,button);
  const logo=host.querySelector('img');if(logo){logo.src=cupBadge(room.tournament);logo.alt=cupName(room.tournament)}
 }
 function paint(room){
  if(!room||!isEventCup(room.tournament)||!$('results')?.open)return;
  current=room;ensure(room);
  const t=room.tournament,stage=view.stage(room),show=stage==='cup';
  const btn=$('continue'),dialog=$('results');
  dialog.classList.toggle('partyCupStandingsShown',show);
  for(const el of original)el.style.display=show?'none':'';
  standings.hidden=!show;
  if(show){renderTournamentStandings(standings,t,room.you,preview);btn.hidden=!room.host;btn.disabled=advancing||room.serverTime<t.nextAt;btn.textContent=advancing?'RETURNING…':t.finished?(pendingCupPodium(standings)?'VIEW PODIUM →':'RETURN TO LOBBY →'):'NEXT EVENT →'}
  else {btn.hidden=false;btn.disabled=stage==='waiting';btn.textContent=stage==='waiting'?'WAITING FOR RESULTS':'VIEW CUP STANDINGS →'}
 }
 function results(room,match,players,carPreview){
  if(offline){if(record(match,players))$('continue').textContent='VIEW CUP STANDINGS →';return}
  if(isEventCup(room?.tournament)){preview=carPreview;paint(room)}
 }
 async function click(room,transport,consume,onError){
  if(offline){go('standings');return true}
  if(!isEventCup(room?.tournament))return false;
  if(view.stage(room)==='event'){view.reveal(room);paint(room);return true}
  if(!room.host||advancing||room.serverTime<room.tournament.nextAt)return true;
  if(openPendingCupPodium(standings))return true;
  advancing=true;paint(room);try{consume(await transport.request('tournament-next'))}catch(e){onError?.(e);advancing=false;paint(room)}return true;
 }
 return {offline,start,tick,go,results,paint,click};
}
