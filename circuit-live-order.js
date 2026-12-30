// Circuit positions: completed racers retain their finish order; active racers
// are sorted by track progress and disconnected racers fall to the bottom.
export function sortCircuitStandings(rows){
 const finish=r=>Number.isFinite(r.finishPlace)?r.finishPlace:Infinity;
 const finished=r=>Number.isFinite(r.finishPlace);
 return [...rows].sort((a,b)=>{
  if(finished(a)!==finished(b))return finished(a)?-1:1;
  if(finished(a)&&finished(b)&&finish(a)!==finish(b))return finish(a)-finish(b);
  if(!!a.out!==!!b.out)return a.out?1:-1;
  const progress=(b.progress??0)-(a.progress??0);if(progress)return progress;
  return (a.slot??0)-(b.slot??0)||String(a.id).localeCompare(String(b.id));
 });
}
