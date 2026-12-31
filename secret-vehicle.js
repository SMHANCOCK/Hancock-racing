// Secret models remain in the shared mesh roster for authorised remote
// competitors. Only a local chooser / favourite is gated by account awards.
import {currentAccount} from './account-client.js?v=7';
export const SECRET_VEHICLES=Object.freeze({aygo:'football-wins-5',impreza:'circuit-wins-10',f40:'circuit-gp-wins-10',skyline:'motorway-overtakes-100',modely:'circuit-launch-boosts-20'});
export function canSelectVehicle(id,account=currentAccount()){
 return !Object.hasOwn(SECRET_VEHICLES,id)||account?.unlocks?.includes(SECRET_VEHICLES[id])===true;
}
export function selectableVehicleId(id,roster,fallback='fiesta',account=currentAccount()){
 const list=roster.map(v=>typeof v==='string'?v:v.id);
 if(list.includes(id)&&canSelectVehicle(id,account))return id;
 if(list.includes(fallback)&&canSelectVehicle(fallback,account))return fallback;
 return list.find(v=>canSelectVehicle(v,account))||fallback;
}
// Garage presentation order only: never mutate the shared physics/AI roster.
// Locked cards are kept last, with their underlying vehicle name as the
// secondary order so mystery labels ('LOCKED') do not shuffle the display.
const garageNameCollator=new Intl.Collator('en',{sensitivity:'base',numeric:true});
const garageDisplayName=v=>v.id==='countach'?'Lamborghini Countach QV':v.name;
export function orderedGarageVehicles(roster,account=currentAccount()){
 return Array.from(roster).sort((a,b)=>Number(!canSelectVehicle(a.id,account))-Number(!canSelectVehicle(b.id,account))||garageNameCollator.compare(garageDisplayName(a),garageDisplayName(b))||garageNameCollator.compare(a.id,b.id));
}
export function sortGarageTiles(grid,roster,account=currentAccount()){
 const tileById=new Map(Array.from(grid.children).map(tile=>[tile.dataset.vehicle,tile]));
 const ordered=orderedGarageVehicles(roster,account).map(v=>tileById.get(v.id)).filter(Boolean);
 const active=grid.ownerDocument?.activeElement,scrollTop=grid.scrollTop,scrollLeft=grid.scrollLeft;
 let changed=false;
 for(let i=0;i<ordered.length;i++)if(grid.children[i]!==ordered[i]){
  grid.insertBefore(ordered[i],grid.children[i]||null);changed=true;
 }
 // Real nodes, canvases, previews, working button listeners and selection
 // stay intact. Reordering happens only when entitlement/order changes.
 if(changed){grid.scrollTop=scrollTop;grid.scrollLeft=scrollLeft;
  if(active&&grid.contains?.(active)&&!active.disabled&&grid.ownerDocument?.activeElement!==active)active.focus?.({preventScroll:true});
 }
 return changed;
}
// These are display-only mystery cards; the real roster and eligibility do not change.
const MYSTERY_CARDS=Object.freeze({
 modely:{art:'mystery-car-05.webp',goal:'20 successful circuit start boosts',target:20,progress:'circuitLaunchBoosts',unit:'successful start boosts'},
 skyline:{art:'mystery-car-04.webp',goal:'100 overtakes in one Motorway run',target:100,progress:'motorwayBestOvertakes',unit:'overtakes in one run'},
 f40:{art:'mystery-car-03.webp',goal:'10 circuit race wins',target:10,progress:'circuitGpWins',unit:'circuit wins (online / GP)'},
 impreza:{art:'mystery-car-01.webp',goal:'10 online circuit wins',target:10,progress:'onlineCircuitWins',unit:'online circuit wins'},
 aygo:{art:'mystery-car-02.webp',goal:'5 online football wins',target:5,progress:'onlineFootballWins',unit:'online football wins'}
});
const originalLabels=new WeakMap();
function installMysteryStyle(doc){
 if(doc.getElementById('mysteryGarageStyles'))return;
 const css=doc.createElement('style');css.id='mysteryGarageStyles';
 css.textContent=`
 #vehiclePicker .carTile[data-mystery=true]{opacity:1!important;cursor:not-allowed;background:#f3eee3!important;border:1px dashed #8f8471!important;display:grid!important;grid-template-rows:minmax(24px,1fr) auto;align-items:center;justify-items:stretch;gap:2px;isolation:isolate}
 #vehiclePicker .carTile[data-mystery=true] .garageThumb{display:none!important}
 #vehiclePicker .carTile:not([data-mystery=true]) .mysteryCarArt{display:none!important}
 #vehiclePicker .carTile[data-mystery=true] .mysteryCarArt{display:block!important;position:static!important;width:100%!important;height:100%!important;min-height:0;grid-row:1;align-self:stretch;max-height:100%;object-fit:contain;background:transparent!important;border-radius:0;mix-blend-mode:multiply;filter:brightness(1.015)!important;pointer-events:none;opacity:1!important;visibility:visible!important;mask-image:none!important}
 #vehiclePicker .carTile[data-mystery=true] span{color:#302c29!important;font-size:clamp(8px,1.75vh,12px)!important;line-height:1.1!important;white-space:normal;text-transform:none!important;font-style:normal;text-shadow:none!important}
 #vehiclePicker .carTile[data-mystery=true] small{display:block;color:#62564a!important;font-weight:600;font-size:clamp(7px,1.35vh,10px)!important;line-height:1.1!important;white-space:normal;text-transform:none!important;text-align:center}
 #vehiclePicker .carTile:not([data-mystery=true]) small.mysteryCondition{display:none}
 @media(orientation:portrait){#vehiclePicker .carTile[data-mystery=true] .mysteryCarArt{height:100%;width:100%;grid-row:1;min-height:0;object-fit:contain}#vehiclePicker .carTile[data-mystery=true] span{font-size:clamp(8px,2.4vw,11px)!important}#vehiclePicker .carTile[data-mystery=true] small{font-size:clamp(7px,2.1vw,9px)!important}}
 `;doc.head.append(css);
}
// The account's football wins live in the trusted career leaderboard, not
// its garage profile. Fetch that private record when the locked tile is
// actually shown, once per account/window (never during racing).
export function createFootballWinProgress({load,identity,now=Date.now,ttl=15000}){
 const cache=new Map();
 function value(account){return account?.id?cache.get(account.id)?.wins:undefined}
 function refresh(account){
  const id=account?.id;if(!id||identity()?.id!==id)return null;
  let entry=cache.get(id);
  if(entry?.pending)return entry.pending;
  if(entry&&now()-entry.at<ttl)return null;
  if(!entry){entry={wins:undefined,at:-Infinity,pending:null};cache.set(id,entry)}
  const target=entry;
  target.pending=Promise.resolve().then(load).then(records=>{
   if(identity()?.id!==id)return undefined;
   const wins=records.find(r=>r?.category==='football_online_wins'&&!r.track)?.value;
   target.wins=Number.isFinite(wins)?Math.max(0,Math.floor(wins)):0;return target.wins;
  }).catch(()=>undefined).finally(()=>{target.pending=null;target.at=now()});
  return target.pending;
 }
 return {value,refresh};
}
const footballWinProgress=createFootballWinProgress({
 load:()=>import('./account-career.js?v=11').then(m=>m.fetchCareerRecords()),
 identity:currentAccount
});
const tileProgressRequests=new WeakMap();
export function mysteryCondition(id,account=currentAccount(),footballWins=footballWinProgress.value(account)){
 const c=MYSTERY_CARDS[id];if(!c)return '';
 if(!account)return c.goal;
 const count=id==='aygo'&&Number.isFinite(footballWins)?footballWins:account[c.progress];
 return Number.isFinite(count)?`${Math.max(0,Math.min(c.target,Math.floor(count)))}/${c.target} ${c.unit}`:`—/${c.target} ${c.unit}`;
}
function paintMysteryCondition(tile,id,label,account){
 const goal=mysteryCondition(id,account),description='LOCKED · '+goal+(account?'':' · Sign in to unlock');
 label.textContent='LOCKED';
 const condition=tile.ownerDocument.createElement('small');condition.className='mysteryCondition';condition.textContent=goal+(account?'':' · Sign in');label.append(condition);
 tile.title=description;tile.setAttribute('aria-label','Secret car. '+description);
}
function refreshAygoProgress(tile,label,account){
 if(!account?.id||tile.closest?.('#vehiclePicker')?.hidden!==false)return;
 const request=footballWinProgress.refresh(account);if(!request||tileProgressRequests.get(tile)===request)return;
 tileProgressRequests.set(tile,request);
 request.then(()=>{
  const active=currentAccount();
  if(tileProgressRequests.get(tile)!==request||active?.id!==account.id||tile.dataset.mystery!=='true'||canSelectVehicle('aygo',active))return;
  paintMysteryCondition(tile,'aygo',label,active);
 });
}
function renderMystery(tile,id,locked,account){
 const c=MYSTERY_CARDS[id],doc=tile.ownerDocument,label=tile.querySelector?.('span');
 if(!c||!label||!doc)return;
 if(!originalLabels.has(tile))originalLabels.set(tile,{text:label.textContent,title:tile.getAttribute('title'),aria:tile.getAttribute('aria-label')});
 const prior=originalLabels.get(tile);
 if(!locked){
  delete tile.dataset.mystery;label.textContent=prior.text;
  for(const [key,v] of [['title',prior.title],['aria-label',prior.aria]]){if(v===null)tile.removeAttribute(key);else tile.setAttribute(key,v)}
  return;
 }
 installMysteryStyle(doc);
 let img=tile.querySelector('.mysteryCarArt');
 if(!img){img=doc.createElement('img');img.className='mysteryCarArt';img.src='./menu-assets/'+c.art;img.alt='';img.draggable=false;img.setAttribute('aria-hidden','true');tile.insertBefore(img,label)}
 tile.dataset.mystery='true';
 paintMysteryCondition(tile,id,label,account);
 if(id==='aygo')refreshAygoProgress(tile,label,account);
}
export function revealVehicleTile(tile,blocked=false,account=currentAccount()){
 const id=tile.dataset.vehicle,allowed=!blocked&&canSelectVehicle(id,account);
 const mystery=!blocked&&!allowed&&Object.hasOwn(MYSTERY_CARDS,id);
 tile.hidden=!allowed&&!mystery;tile.disabled=!allowed;
 if(tile.hidden)tile.style.display='none';else tile.style.removeProperty('display');
 renderMystery(tile,id,mystery,account);
 return allowed;
}
