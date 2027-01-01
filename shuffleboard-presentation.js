// Presentation only. Provisional points are zone totals, not awarded points.
// A completed end is still scored by the shared authoritative rule.
import {BOARD,END_MS,boardZoneTotals} from './shuffleboard-engine.js?v=5';
export function provisionalScore(match,settledBoard){
 const zones=match.endResult?{red:0,blue:0}:boardZoneTotals(settledBoard||[]);
 return {red:match.scores.red+zones.red,blue:match.scores.blue+zones.blue,zones};
}
export function roundScene(match,now){
 const result=match?.endResult;if(!result)return null;
 const t=now-result.at;
 if(match.finished)return {phase:'winner',progress:1};
 if(now>=match.readyAt)return null;
 if(t<1400)return {phase:'winner',progress:Math.max(0,t/1400)};
 if(t<END_MS-700)return {phase:'sweep',progress:Math.max(0,Math.min(1,(t-1400)/(END_MS-2100)))};
 return {phase:'next',progress:1};
}
export function sweepPucks(pucks,progress){
 const live=pucks.filter(p=>!p.out),t=1-Math.pow(1-Math.min(1,Math.max(0,progress)),2);
 return live.map((p,i)=>({...p,x:p.x+( ((i%4)-1.5)*1.06-p.x)*t,z:p.z+((BOARD.launch-1.2-Math.floor(i/4)*1.04)-p.z)*t}));
}
