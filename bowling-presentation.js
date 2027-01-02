// Client-only presentation. Never change the relay's winners, frame scores or clocks.
import {bowlingScore,BOWLING_ROLL_MS} from './bowling-engine.js?v=13';
export function bowlingResultRows(match,players,you){
 const active=match.order.map((id,i)=>{
  const p=players.find(candidate=>candidate.id===id),disconnected=match.disconnected.includes(id)||!!p?.disconnected;
  return {id,order:i,player:p,score:bowlingScore(match.frames[id]||[]).total,disconnected,own:id===you,bot:!!p?.bot,winner:!disconnected&&match.winners.includes(id)};
 }).sort((a,b)=>Number(a.disconnected)-Number(b.disconnected)||b.score-a.score||a.order-b.order);
 let previous=null,rank=0;
 return active.map((row,i)=>{
  if(row.disconnected)return {...row,rank:null};
  if(row.score!==previous){rank=i+1;previous=row.score}
  return {...row,rank};
 });
}
export function bowlingSpectatorCandidates(match,you){
 if(!match||match.finished||!match.lanes[you]?.finished)return [];
 return match.order.filter(id=>id!==you&&!match.disconnected.includes(id)&&match.lanes[id]&&!match.lanes[id].finished);
}
// Prefer a lane with a live roll when automatic following starts. A valid
// manual selection remains stable until its bowler completes or disconnects.
export function bowlingSpectatorTarget(match,you,preferred,now){
 const candidates=bowlingSpectatorCandidates(match,you);
 if(candidates.includes(preferred))return preferred;
 return candidates.find(id=>{const lane=match.lanes[id],shot=lane.lastRoll;return lane.next&&shot&&now>=shot.at&&now-shot.at<BOWLING_ROLL_MS})||candidates[0]||null;
}
export function nextBowlingSpectator(match,you,preferred){
 const candidates=bowlingSpectatorCandidates(match,you);
 return candidates.length?candidates[(candidates.indexOf(preferred)+1)%candidates.length]:null;
}
