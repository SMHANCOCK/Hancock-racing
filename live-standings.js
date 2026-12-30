// A compact race position tower. Identity-keyed rows preserve their car art
// and animate only actual rank changes; score updates never rebuild the DOM.
export function driverInitials(name){
 const words=String(name||'Racer').replace(/\s*[·•]\s*AI\s*$/i,'').trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
 if(!words.length)return 'RAC';
 if(words.length===1)return Array.from(words[0]).slice(0,3).join('').toUpperCase();
 return words.slice(0,3).map(w=>Array.from(w)[0]).join('').toUpperCase();
}
export function standingsCarKey(racer){
 return racer.carKey??JSON.stringify([racer.car,racer.color,racer.skin,racer.paintFinish,racer.roofColor,racer.stripeColor,racer.livery]);
}
export function createLiveStandings(container,{renderCar=()=>false}={}){
 const nodes=new Map(),pendingArt=new Map();let previousOrder='',artFrame=0;
 const nextFrame=globalThis.requestAnimationFrame?.bind(globalThis)??(fn=>setTimeout(fn,16));
 const cancelFrame=globalThis.cancelAnimationFrame?.bind(globalThis)??clearTimeout;
 function pumpArt(){
  if(artFrame||!pendingArt.size)return;
  artFrame=nextFrame(()=>{artFrame=0;const [id,job]=pendingArt.entries().next().value||[];if(job){
   pendingArt.delete(id);
   if(nodes.get(id)===job.row&&job.canvas.dataset.standingsCar!==job.key){
    delete job.canvas.dataset.rendered;
    try{renderCar(job.canvas,job.racer);job.canvas.dataset.standingsCar=job.key}catch(e){console.warn('Race standings car unavailable',e)}
   }
  }pumpArt()});
 }
 container.classList.add('liveStandings');container.setAttribute('role','list');
 function hide(){if(container.hidden&&!nodes.size)return;container.hidden=true;container.replaceChildren();nodes.clear();pendingArt.clear();if(artFrame){cancelFrame(artFrame);artFrame=0}previousOrder=''}
 function update(racers,{you,label='Live race standings'}={}){
  const rows=racers.filter(r=>r?.id!=null);if(rows.length<2){hide();return}
  const order=JSON.stringify(rows.map(r=>String(r.id))),changed=order!==previousOrder;
  const motion=changed&&!container.hidden&&!(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const before=motion?new Map([...nodes].map(([id,row])=>[id,row.getBoundingClientRect().top])):null;
  if(before)for(const row of nodes.values())row.getAnimations?.().forEach(a=>a.cancel());
  if(container.getAttribute('aria-label')!==label)container.setAttribute('aria-label',label);
  container.hidden=false;
  const present=new Set();
  for(const [index,racer] of rows.entries()){
   const id=String(racer.id);present.add(id);
   let row=nodes.get(id);
   if(!row){
    row=document.createElement('div');row.className='liveStandingRow';row.dataset.player=id;row.setAttribute('role','listitem');
    row.innerHTML='<b class="liveStandingRank"></b><span class="liveStandingInitials"></span><canvas class="liveStandingCar" width="108" height="64" aria-hidden="true"></canvas><strong class="liveStandingPoints"></strong>';
    nodes.set(id,row);container.append(row);
   }
   const local=id===String(you),rank=index+1,points=racer.points==null?'':String(racer.points),out=!!racer.out;
   row.classList.toggle('isYou',local);row.classList.toggle('isOut',out);row.classList.toggle('isLeader',!!racer.leader);
   const [rankEl,nameEl,canvas,scoreEl]=row.children;
   const initials=driverInitials(racer.name);
   if(rankEl.textContent!==String(rank))rankEl.textContent=String(rank);
   if(nameEl.textContent!==initials)nameEl.textContent=initials;
   if(scoreEl.textContent!==points)scoreEl.textContent=points;
   scoreEl.hidden=points==='';row.classList.toggle('hasPoints',!!points);
   const title=racer.name||'Racer',description=rank+'. '+title+(local?' (you)':'')+(points?' · '+points+' points':'')+(out?' · out':'')+(racer.leader?' · leader':'');
   if(row.title!==description){row.title=description;row.setAttribute('aria-label',description)}
   const key=standingsCarKey(racer);
   if(canvas.dataset.standingsCar!==key&&pendingArt.get(id)?.key!==key){
    // Draw at most one new garage render per animation frame. Stable scores
    // never regenerate thumbnails, and old jobs disappear on race reset.
    pendingArt.set(id,{row,canvas,racer:{...racer},key});pumpArt();
   }
   if(container.children[index]!==row)container.insertBefore(row,container.children[index]||null);
  }
  for(const [id,row] of nodes)if(!present.has(id)){row.remove();nodes.delete(id);pendingArt.delete(id)}
  if(before)for(const [id,row] of nodes){const old=before.get(id);if(old==null)continue;const delta=old-row.getBoundingClientRect().top;if(Math.abs(delta)>1){row.getAnimations?.().forEach(a=>a.cancel());row.animate?.([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],{duration:260,easing:'cubic-bezier(.2,.75,.25,1)',fill:'none'})}}
  previousOrder=order;
 }
 return {update,hide,dispose:hide};
}
