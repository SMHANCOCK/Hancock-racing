import {EVENT_CUP_TRACKS,EVENT_CUP_BADGE,isEventCup} from './event-cup.js?v=2';

// One authoritative draw for the Cup, revealed one round at a time. The
// animation never chooses gameplay state and never sends a network message.
export function eventCupRoulettePlan(room){
 const t=room?.tournament;
 if(room?.phase!=='lobby'||!isEventCup(t)||t.finished||!['setup','ready'].includes(t.phase)||!Array.isArray(t.events))return null;
 const i=Number(t.index),selected=t.events[i]?.track;
 if(!Number.isInteger(i)||i<0||i>=t.events.length||!EVENT_CUP_TRACKS.includes(selected))return null;
 const previous=new Set(t.events.slice(0,i).map(e=>e.track)),remaining=EVENT_CUP_TRACKS.filter(id=>!previous.has(id));
 if(!remaining.includes(selected))return null;
 const key=JSON.stringify([room.code,t.cupId||t.events.map(e=>e.track),i,selected]);
 // Repeat remaining cards so the winning tile can arrive from either edge.
 // The stop index is calculated, never randomized separately by each client.
 const start=remaining.length+1,stop=start+2*remaining.length+((remaining.indexOf(selected)-start%remaining.length+remaining.length)%remaining.length);
 const tiles=Array.from({length:stop+remaining.length+2},(_,n)=>remaining[n%remaining.length]);
 return {key,index:i,total:t.events.length,selected,remaining,tiles,start,stop};
}
const STYLES=`
#eventCupRoulette{position:absolute;inset:0;z-index:2147483000;display:grid;align-content:center;gap:clamp(7px,2vh,16px);padding:max(12px,env(safe-area-inset-top)) 0 max(12px,env(safe-area-inset-bottom));box-sizing:border-box;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,#26334a36,#070910d9),url('hancock-track-art/event-cup-bg.webp?v=2') center/cover;color:#f5f6ff;text-align:center;font-family:system-ui,sans-serif;isolation:isolate;user-select:none;-webkit-user-select:none;touch-action:none}
#eventCupRoulette header{display:grid;justify-items:center;gap:2px}
#eventCupRoulette header img{height:clamp(48px,15vh,116px);width:auto;object-fit:contain;filter:drop-shadow(0 4px 14px #68b3fb55)}
#eventCupRoulette header b{font:800 clamp(10px,2.4vh,16px) system-ui;letter-spacing:.22em;color:#c9d9ff}
#eventCupRoulette h2{font:italic 800 clamp(25px,6vh,46px)/1 'Hancock Heritage',Impact,sans-serif!important;color:white!important;letter-spacing:.04em;text-shadow:0 2px 8px #000}
#eventCupRoulette .ecRouletteViewport{height:auto;width:100%;position:relative;overflow:hidden;padding:8px 0 11px;--ec-w:clamp(158px,43vw,360px);--ec-gap:clamp(8px,1.8vw,20px)}
#eventCupRoulette .ecRouletteRail{display:flex;gap:var(--ec-gap);width:max-content;will-change:transform;transform:translate3d(0,0,0)}
#eventCupRoulette .ecRouletteTile{flex:0 0 var(--ec-w);width:var(--ec-w);overflow:hidden;border:1px solid #7f8da66b;border-radius:8px;box-sizing:border-box;display:flex;flex-direction:column;background:#191f2c;opacity:.75}
#eventCupRoulette .ecRouletteTile img{display:block;width:100%;height:clamp(76px,29vh,210px);object-fit:cover}
#eventCupRoulette .ecRouletteTile strong{color:#fff;font:italic 800 clamp(16px,3.6vh,28px)/1.1 'Hancock Heritage',Impact,sans-serif;text-align:center;padding:8px 5px;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#eventCupRoulette .ecRouletteFrame{pointer-events:none;position:absolute;inset:5px auto 7px 50%;transform:translateX(-50%);width:calc(var(--ec-w) + 8px);border:2px solid #bcd4ff;border-radius:11px;box-shadow:0 0 0 1px #9fbcf7,0 0 18px #7899e68c;box-sizing:border-box;z-index:2}
#eventCupRoulette .ecRouletteFrame:before,#eventCupRoulette .ecRouletteFrame:after{content:'';position:absolute;left:50%;transform:translateX(-50%);border:8px solid transparent;border-top-color:#e1edff;top:-5px}
#eventCupRoulette .ecRouletteFrame:after{border-top-color:transparent;border-bottom-color:#e1edff;top:auto;bottom:-5px}
#eventCupRoulette .ecRouletteVignette{pointer-events:none;position:absolute;inset:0;background:linear-gradient(90deg,#080b12dd,transparent 27%,transparent 73%,#080b12dd);z-index:1}
#eventCupRoulette[data-revealed=true] .ecRouletteFrame{border-color:#a8f6ff;box-shadow:0 0 0 1px #d4ffff,0 0 26px #7bcdebcc}
#eventCupRoulette[data-revealed=true] .ecRouletteTile[data-winning=true]{opacity:1;box-shadow:0 0 18px #b5d9ff55}
#eventCupRoulette footer{display:grid;justify-items:center;gap:2px}
#eventCupRoulette footer strong{font:italic 800 clamp(17px,4.1vh,34px)/1.1 'Hancock Heritage',Impact,sans-serif;color:#dbedff}
#eventCupRoulette footer small{font:650 clamp(10px,2.3vh,14px) system-ui;color:#b5bdd2;letter-spacing:.04em}
@media(max-height:380px){#eventCupRoulette header img{height:38px}#eventCupRoulette .ecRouletteTile img{height:clamp(62px,27vh,100px)}#eventCupRoulette{gap:4px}}
`;
export function createEventCupRoulette(root,tracks){
 let overlay=null,activeKey=null,timers=[],prior=[],memory=new Set();
 const storageKey='hancock-event-roulette-seen-v1';
 function seen(key){if(memory.has(key))return true;try{return JSON.parse(sessionStorage.getItem(storageKey)||'[]').includes(key)}catch{return false}}
 function remember(key){memory.add(key);try{const entries=JSON.parse(sessionStorage.getItem(storageKey)||'[]');sessionStorage.setItem(storageKey,JSON.stringify([...entries.filter(e=>e!==key),key].slice(-60)))}catch{}}
 function cancel(){for(const timer of timers)clearTimeout(timer);timers=[];if(overlay){overlay.remove();for(const [node,was] of prior)node.inert=was;prior=[];overlay=null}activeKey=null}
 function show(room){
  const plan=eventCupRoulettePlan(room);
  if(!plan){cancel();return false}
  if(activeKey===plan.key)return true;
  cancel();if(seen(plan.key))return false;
  if(!document.getElementById('eventCupRouletteStyle')){const style=document.createElement('style');style.id='eventCupRouletteStyle';style.textContent=STYLES;document.head.append(style)}
  activeKey=plan.key;
  const box=document.createElement('section');box.id='eventCupRoulette';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Event Cup random event reveal');box.tabIndex=-1;
  box.innerHTML='<header><img alt="Event Cup"><b></b><h2>MYSTERY EVENT</h2></header><div class="ecRouletteViewport"><div class="ecRouletteRail" aria-hidden="true"></div><div class="ecRouletteVignette"></div><div class="ecRouletteFrame"></div></div><footer><strong role="status" aria-live="polite">DRAWING NEXT EVENT…</strong><small></small></footer>';
  box.querySelector('header img').src=EVENT_CUP_BADGE;box.querySelector('header b').textContent='EVENT '+(plan.index+1)+' / '+plan.total;
  box.querySelector('footer small').textContent=plan.remaining.length+' possible events · No repeats';
  const rail=box.querySelector('.ecRouletteRail'),viewport=box.querySelector('.ecRouletteViewport');
  for(const [n,id] of plan.tiles.entries()){const tile=document.createElement('div');tile.className='ecRouletteTile';tile.dataset.event=id;if(n===plan.stop)tile.dataset.winning='true';const image=document.createElement('img');image.alt='';image.src=tracks[id].art;image.decoding='async';const title=document.createElement('strong');title.textContent=tracks[id].name;tile.append(image,title);rail.append(tile)}
  prior=[...root.children].map(node=>[node,node.inert]);for(const [node] of prior)node.inert=true;
  root.append(box);overlay=box;box.focus({preventScroll:true});
  const moveTo=n=>{const tile=rail.children[n],x=viewport.clientWidth/2-tile.offsetLeft-tile.offsetWidth/2;rail.style.transform='translate3d('+Math.round(x)+'px,0,0)'};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,spin=reduced?120:3000;
  moveTo(reduced?plan.stop:plan.start);
  // Force layout before setting transition, so the first and final positions
  // are distinct even on phones receiving the room during an iframe handoff.
  void rail.offsetWidth;
  if(!reduced){rail.style.transition='transform '+spin+'ms cubic-bezier(.12,.65,.16,1)';moveTo(plan.stop)}
  timers.push(setTimeout(()=>{if(overlay!==box)return;rail.style.transition='none';moveTo(plan.stop);box.dataset.revealed='true';box.querySelector('h2').textContent='NEXT EVENT';box.querySelector('footer strong').textContent=tracks[plan.selected].name;box.querySelector('footer small').textContent='GET READY';remember(plan.key)},spin+80));
  timers.push(setTimeout(()=>{if(overlay===box)cancel()},spin+1850));
  return true;
 }
 return {show,cancel,active:()=>!!overlay};
}
