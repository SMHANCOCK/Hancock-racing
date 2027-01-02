// Server-owned mixed-event standings. This state lives with the relay room
// and survives racing/football view changes; clients never submit points.
import {teamColour} from './football-engine.js';
import {EVENT_CUP_TRACKS} from '../event-cup.js';
import {bowlingScore} from '../bowling-engine.js';
import {BOWLING_DRIVE_VERSION} from '../bowling-drive.js';
import {SHUFFLE_DRIVE_VERSION} from '../shuffleboard-drive.js';
import {BOMB_TAG_VERSION} from '../bomb-tag-engine.js';
const TRACKS=new Set(['sunset','london','cliff','motorway','football']);
const PLACES=[10,6,3,1];
export const TOURNAMENT_PROTOCOL=1,TOURNAMENT_EVENT_RESULTS_MS=7000,TOURNAMENT_STANDINGS_HOLD_MS=5000,TOURNAMENT_RESULT_HOLD_MS=TOURNAMENT_EVENT_RESULTS_MS+TOURNAMENT_STANDINGS_HOLD_MS;
export function tournamentEvents(value,cupType='sunset'){
 const event=cupType==='event';
 if(event&&(!Array.isArray(value)||value.length!==3))throw Error('Event Cup requires exactly three events.');
 if(!Array.isArray(value)||value.length<2||value.length>5)throw Error('Choose 2–5 different tournament events.');
 const list=value.map(entry=>{
  const track=typeof entry==='string'?entry:entry?.track;
  if(!(event?EVENT_CUP_TRACKS.includes(track):TRACKS.has(track)))throw Error('Choose a valid tournament event.');
  const laps=event||track==='motorway'||track==='football'?1:typeof entry==='string'?3:entry.laps??3;
  if(!Number.isInteger(laps)||laps<1||laps>10)throw Error('Choose 1–10 laps for circuit events.');
  return {track,laps};
 });
 if(new Set(list.map(e=>e.track)).size!==list.length)throw Error('Tournament events must be different.');
 return list;
}
export function requireTournamentPlayers(players,events,cupType='sunset'){
 if(cupType==='event'&&players.some(p=>p.eventCupVersion!==1))throw Error('Everyone must refresh for Event Cup.');
 if(cupType==='event'){const versions={bombtag:['bombTagVersion',BOMB_TAG_VERSION],bowling:['bowlingVersion',BOWLING_DRIVE_VERSION],shuffleboard:['shuffleboardVersion',SHUFFLE_DRIVE_VERSION]};for(const e of events){const v=versions[e.track];if(v&&players.some(p=>p[v[0]]!==v[1]))throw Error('Everyone must refresh for '+e.track+'.')}}
 if(players.some(p=>p.tournamentProtocol!==TOURNAMENT_PROTOCOL))throw Error('Everyone must open the latest game link for tournaments.');
 if(events.some(e=>e.track==='football')&&players.some(p=>p.footballHandoff!==1))throw Error('Everyone must update for Car Football.');
 if(events.some(e=>e.track==='motorway')&&players.some(p=>p.motorwayProtocol!==2))throw Error('Everyone must update for Motorway Survival.');
}
const active=room=>[...room.players.values()].filter(p=>!p.disconnected);
const placementPoints=rank=>PLACES[rank-1]??0;
// Only the event's public cosmetic loadout belongs on the standings.
// In particular do not spread room players (account credentials, socket
// metadata, and simulation poses are not part of a standings row).
function tournamentVehicle(room,p){
 if(room?.kind==='football'){
  const actual=room.match?.cars?.find(c=>c.id===p.id),car=actual?.car||p.car;
  if(typeof car!=='string')return null;
  return {car,color:actual?.color||teamColour(p.team,room.teamColours),teamLivery:true,team:p.team,number:actual?.number??1,teamKitId:room.match?.teamColours?.[p.team]||room.teamColours?.[p.team]||p.team};
 }
 if(typeof p.car!=='string')return null;
 return {car:p.car,color:p.color,...(p.car==='mini'?{roofColor:p.roofColor,stripeColor:p.stripeColor}:{}),skin:p.skin||'',paintFinish:p.paintFinish||'standard'};
}
export class TournamentSeries{
 constructor(events,cupType='sunset'){this.cupType=cupType;this.cupId=cupType==='event'?globalThis.crypto.randomUUID():null;this.events=tournamentEvents(events,cupType);this.index=0;this.phase='setup';this.members=new Map();this.results=[];this.standingsAt=0;this.nextAt=0;this.reason=null}
 get locked(){return this.phase!=='setup'}
 get result(){return this.phase==='results'||this.phase==='complete'}
 get current(){return this.events[this.index]}
 begin(room){
  if(this.phase==='setup'){
   const players=active(room);requireTournamentPlayers(players,this.events,this.cupType);
   for(const p of players)this.members.set(p.id,{id:p.id,name:p.name,points:0,withdrawn:false,lastPoints:0,lastRank:null,vehicle:tournamentVehicle(room,p)});
  }
  if(this.phase==='setup'||this.phase==='ready')this.phase='event';
 }
 withdraw(id){if(this.phase==='complete')return;const p=this.members.get(id);if(p)p.withdrawn=true}
 ensureEnough(room){
  if(this.locked&&active(room).length<2&&(this.phase==='ready'||this.phase==='results'||this.phase==='event'&&room.phase==='lobby')){
   this.phase='complete';this.reason='not-enough-racers';
  }
 }
 record(room){
  if(this.phase!=='event'||this.results.some(r=>r.index===this.index))return false;
  const football=room.kind==='football';
  if(football?room.phase!=='results'||!room.match:room.phase!=='race'||!room.returnAt)return false;
  const participants=[...room.players.values()],placements=[];
  let winnerTeam=null;
  if(football){
   winnerTeam=room.match.winner??null;
   for(const p of participants){
    const rank=p.disconnected?null:!winnerTeam||p.team===winnerTeam?1:2;
    placements.push({id:p.id,rank,points:rank===null?0:!winnerTeam?8:rank===1?10:6,team:p.team});
   }
  }else if(room.track==='shuffleboard'&&room.shuffleMatch?.finished){
   const m=room.shuffleMatch;winnerTeam=m.winner;
   for(const p of participants){
    const team=['red','blue'].find(side=>m.teams[side].includes(p.id));
    const rank=p.disconnected||!team?null:team===winnerTeam?1:2;
    placements.push({id:p.id,rank,points:rank===null?0:rank===1?10:6,team});
   }
  }else if(room.track==='bowling'&&room.bowlingMatch?.finished){
   const m=room.bowlingMatch,ordered=m.order.filter(id=>!m.disconnected.includes(id)).map(id=>({id,score:bowlingScore(m.frames[id]).total})).sort((a,b)=>b.score-a.score);
   for(const p of participants){const row=ordered.find(v=>v.id===p.id),rank=p.disconnected||!row?null:1+ordered.filter(v=>v.score>row.score).length;
    placements.push({id:p.id,rank,points:rank===null?0:placementPoints(rank),score:row?.score??0});}
  }else if(room.track==='bombtag'&&room.bombMatch?.finished){
   for(const p of participants){const car=room.bombMatch.cars.find(c=>c.id===p.id),rank=p.disconnected?null:car?.place||null;
    placements.push({id:p.id,rank,points:rank===null?0:placementPoints(rank),score:car?.passes??0});}
  }else{
   for(const p of participants){
    const rank=p.finish!==null&&Number.isInteger(p.finishPlace)?p.finishPlace:null;
    placements.push({id:p.id,rank,points:rank===null?0:placementPoints(rank),finish:p.finish,...(room.track==='motorway'?{score:p.state?.score??0}:{})});
   }
  }
  for(const p of this.members.values()){
   const place=placements.find(x=>x.id===p.id)||{id:p.id,rank:null,points:0};
   if(!placements.some(x=>x.id===p.id))placements.push(place);
   p.lastPoints=place.points;p.lastRank=place.rank;p.points+=place.points;
   const actual=participants.find(r=>r.id===p.id);if(actual){const vehicle=tournamentVehicle(room,actual);if(vehicle)p.vehicle=vehicle}
  }
  placements.sort((a,b)=>(a.rank??999)-(b.rank??999)||a.id.localeCompare(b.id));
  this.results.push({index:this.index,track:this.current.track,placements,...(football?{winnerTeam,score:{...room.match.score}}:room.track==='shuffleboard'?{winnerTeam,score:{...room.shuffleMatch.scores}}:{})});
  this.phase=this.index===this.events.length-1?'complete':'results';const scoredAt=room.clock();this.standingsAt=scoredAt+TOURNAMENT_EVENT_RESULTS_MS;this.nextAt=scoredAt+TOURNAMENT_RESULT_HOLD_MS;
  this.ensureEnough(room);return true;
 }
 standings(room){
  const rows=this.locked?[...this.members.values()]:active(room).map(p=>({id:p.id,name:p.name,points:0,withdrawn:false,lastPoints:0,lastRank:null,vehicle:tournamentVehicle(room,p)}));
  const sorted=rows.map(p=>({...p})).sort((a,b)=>Number(a.withdrawn)-Number(b.withdrawn)||b.points-a.points||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
  let place=0,prev=null,rank=0;
  for(const p of sorted){if(p.withdrawn){p.rank=null;continue}place++;if(p.points!==prev){rank=place;prev=p.points}p.rank=rank}
  return sorted;
 }
 snapshot(room,{compact=false}={}){
  // During a live event the HUD needs the event index and schedule, not
  // the already-scored placements and previous-round cars on every poll.
  // Full authoritative standings/history are still sent in lobbies/results.
  if(compact&&this.phase==='event')return {protocol:TOURNAMENT_PROTOCOL,...(this.cupType==='event'?{cupType:'event',cupId:this.cupId}:{}),phase:this.phase,events:this.events,index:this.index,completed:this.results.length,finished:false,standingsAt:this.standingsAt,nextAt:this.nextAt,reason:this.reason};
  const standings=this.standings(room),finished=this.phase==='complete';
  return {protocol:TOURNAMENT_PROTOCOL,...(this.cupType==='event'?{cupType:'event',cupId:this.cupId}:{}),phase:this.phase,events:this.events,index:this.index,completed:this.results.length,finished,standings,results:this.results,lastResult:this.results.at(-1)??null,winners:finished&&this.results.length>0?standings.filter(p=>p.rank===1).map(p=>p.id):[],standingsAt:this.standingsAt,nextAt:this.nextAt,reason:this.reason,scoring:{places:PLACES,footballWin:10,footballDraw:8,footballLoss:6}};
 }
 next(room){
  if(!this.result)throw Error('Wait for this tournament event to finish.');
  if(room.clock()<this.nextAt)throw Error('Give everyone a moment to see the tournament standings.');
  if(this.phase==='complete')return null;
  this.index++;this.phase='ready';this.standingsAt=0;this.nextAt=0;return this.current;
 }
}
