// Secret models remain in the shared mesh roster for authorised remote
// competitors. Only a local chooser / favourite is gated by account awards.
import {currentAccount} from './account-client.js?v=3';
export const SECRET_VEHICLES=Object.freeze({aygo:'football-wins-5',impreza:'circuit-wins-10'});
export function canSelectVehicle(id,account=currentAccount()){
 return !Object.hasOwn(SECRET_VEHICLES,id)||account?.unlocks?.includes(SECRET_VEHICLES[id])===true;
}
export function selectableVehicleId(id,roster,fallback='fiesta',account=currentAccount()){
 const list=roster.map(v=>typeof v==='string'?v:v.id);
 if(list.includes(id)&&canSelectVehicle(id,account))return id;
 if(list.includes(fallback)&&canSelectVehicle(fallback,account))return fallback;
 return list.find(v=>canSelectVehicle(v,account))||fallback;
}
// These are display-only mystery cards; the real roster and eligibility do not change.
const MYSTERY_CARDS=Object.freeze({
 impreza:{art:'mystery-car-01.webp',goal:'10 online circuit wins',target:10,progress:'onlineCircuitWins'},
 aygo:{art:'mystery-car-02.webp',goal:'5 online football wins',target:5}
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
export function mysteryCondition(id,account=currentAccount()){
 const c=MYSTERY_CARDS[id];if(!c)return '';
 const count=Number(account?.[c.progress]);
 return account&&c.progress&&Number.isFinite(count)?`${Math.max(0,Math.min(c.target,Math.floor(count)))}/${c.target} online circuit wins`:c.goal;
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
 const goal=mysteryCondition(id,account),description='LOCKED · '+goal+(account?'':' · Sign in to unlock');
 label.textContent='LOCKED';
 const condition=doc.createElement('small');condition.className='mysteryCondition';condition.textContent=goal+(account?'':' · Sign in');label.append(condition);
 tile.title=description;tile.setAttribute('aria-label','Secret car. '+description);
}
export function revealVehicleTile(tile,blocked=false,account=currentAccount()){
 const id=tile.dataset.vehicle,allowed=!blocked&&canSelectVehicle(id,account);
 const mystery=!blocked&&!allowed&&Object.hasOwn(MYSTERY_CARDS,id);
 tile.hidden=!allowed&&!mystery;tile.disabled=!allowed;
 if(tile.hidden)tile.style.display='none';else tile.style.removeProperty('display');
 renderMystery(tile,id,mystery,account);
 return allowed;
}
