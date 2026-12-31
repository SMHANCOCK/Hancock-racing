import {factorySilverFinish} from './vehicle-roster.js?v=39';
import {currentAccount} from './account-client.js?v=6';
import {METALLIC_PAINT_UNLOCK,validPaintFinish,GOLD_PAINT_FINISH,GOLD_PAINT_COLOUR,WORLD_CUP_GOLD_UNLOCK} from './metallic-paint.js?v=4';
import {hasCosmeticUnlock} from './world-cup-local.js?v=5';
export function ownsMetallicPaint(){return currentAccount()?.unlocks?.includes(METALLIC_PAINT_UNLOCK)===true}
export function ownedPaintFinish(value,allowLocal=true){const finish=validPaintFinish(value);return finish===GOLD_PAINT_FINISH&&hasCosmeticUnlock(WORLD_CUP_GOLD_UNLOCK,allowLocal)?GOLD_PAINT_FINISH:finish==='metallic'&&ownsMetallicPaint()?'metallic':'standard'}
const FINISHES=Object.freeze([
 Object.freeze({id:'standard',title:'Standard',description:'Original paint finish'}),
 Object.freeze({id:'metallic',title:'Metallic',description:'Complete 5 online races to unlock',unlock:METALLIC_PAINT_UNLOCK}),
 Object.freeze({id:GOLD_PAINT_FINISH,title:'WC Champ',description:'Win the World Cup to unlock',unlock:WORLD_CUP_GOLD_UNLOCK}),
]);
let installedCss=false;
export function installPaintFinishControl(parent,getDraft,onChange,allowLocal=()=>true){
 if(!installedCss){installedCss=true;const s=document.createElement('style');s.textContent=`
 #vehiclePicker .cupSkinChoice{gap:7px}
 #vehiclePicker .cupSkinChoice .paintFinishOpen{display:flex;align-items:center;gap:7px;padding:5px 10px;min-height:44px;min-width:115px;box-sizing:border-box;border:1px solid #948b7c;border-radius:6px;background:#24292e;color:#fff8e8;font:800 clamp(10px,1.7vh,14px)/1.1 system-ui,sans-serif;white-space:nowrap;box-shadow:none}
 #vehiclePicker .paintFinishOpen>span{display:flex;flex-direction:column;gap:2px;align-items:flex-start}
 #vehiclePicker .paintFinishOpen small{font:600 clamp(9px,1.4vh,12px)/1.1 system-ui,sans-serif;color:#e8d7ad;text-transform:none}
 #vehiclePicker .paintFinishOpen .cupLiveryChevron{font-size:22px;line-height:1;color:#e6c46f;margin-inline-start:auto}
 #vehiclePicker .paintFinishSwatch{display:block;flex:none;width:30px;height:25px;border:1px solid #a99d83;border-radius:4px;background:var(--finish-paint,#80868e);box-shadow:inset 0 1px 3px #ffffff30}
 #vehiclePicker .paintFinishSwatch[data-finish="metallic"]{background:linear-gradient(155deg,#0004 0%,transparent 23%,#ffffffc9 42%,#fff3 48%,transparent 61%,#07132158 84%),var(--finish-paint,#80868e);box-shadow:inset 0 0 6px #fff7}
 #vehiclePicker .paintFinishSwatch[data-finish="gold"]{background:linear-gradient(155deg,#643c07 0%,#b77b12 20%,#ffe49c 39%,#fff9de 44%,#e9b844 54%,#ae6b09 75%,#5b3507 100%);box-shadow:inset 0 0 6px #fff7;border-color:#b48a33}
 #vehiclePicker .cupLiveryItem .paintFinishSwatch{width:68px;height:44px}
 #vehiclePicker .cupLiveryItem:disabled{opacity:.62;cursor:not-allowed}
 #vehiclePicker .paintFinishOpen:focus-visible{outline:3px solid #be102b;outline-offset:2px}
 @media(orientation:portrait){#vehiclePicker .cupSkinChoice{gap:6px;justify-content:flex-end;flex-wrap:wrap}#vehiclePicker .cupSkinChoice .paintFinishOpen,#vehiclePicker .cupSkinChoice .cupLiveryOpen{min-width:125px;padding:5px 8px}}
 @media(max-height:430px){#vehiclePicker .cupLiveryItem .paintFinishSwatch{height:36px}}
 `;document.head.append(s)}
 const picker=parent.closest('#vehiclePicker'),garagePanel=parent.closest('.garagePanel');
 const box=parent.querySelector('.cupSkinChoice')||parent,button=document.createElement('button');button.type='button';button.id='garagePaintFinish';button.className='paintFinishOpen';button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','garagePaintFinishDialog');button.setAttribute('aria-expanded','false');
 button.innerHTML='<i class="paintFinishSwatch" aria-hidden="true"></i><span><b>PAINT FINISH</b><small data-finish-current>Standard</small></span><i class="cupLiveryChevron" aria-hidden="true">›</i>';
 box.insertBefore(button,box.firstChild);
 const layer=document.createElement('div');layer.className='cupLiveryLayer';layer.id='garagePaintFinishDialog';layer.hidden=true;
 layer.innerHTML='<section class="cupLiveryPanel" role="dialog" aria-modal="true" aria-labelledby="garageFinishTitle"><header class="cupLiveryHeader"><div><small>HANCOCK RACING CO. / GARAGE</small><h2 id="garageFinishTitle">Paint finish</h2></div><button type="button" class="cupLiveryClose" aria-label="Close paint finishes">×</button></header><div class="cupLiveryList" role="group" aria-label="Available paint finishes"></div><p class="cupLiveryHint">Metallic changes the sheen; WC Champ gives your body paint a shimmering gold finish. Saved when you confirm your car.</p></section>';
 picker.append(layer);const list=layer.querySelector('.cupLiveryList'),closeButton=layer.querySelector('.cupLiveryClose');let wasInert=false;
 function stockSilver(){const d=getDraft();return !!d&&factorySilverFinish(d.id,d.color,d)}
 function paintSwatch(el,id){el.dataset.finish=id==='standard'&&stockSilver()?'metallic':id;const c=id===GOLD_PAINT_FINISH?GOLD_PAINT_COLOUR:getDraft()?.color;el.style.setProperty('--finish-paint',typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c:'#80868e')}
 function selected(){return ownedPaintFinish(getDraft()?.paintFinish,allowLocal())}
 function renderList(){
  const active=selected();list.replaceChildren();
  layer.querySelector('.cupLiveryHint').textContent=currentAccount()?'Metallic changes the sheen; WC Champ gives your body paint a shimmering gold finish. Saved when you confirm your car.':'Win the World Cup offline for device rewards, or sign in and win online for account rewards.';
  for(const f of FINISHES){
   const row=document.createElement('button');row.type='button';row.className='cupLiveryItem';row.dataset.paintFinish=f.id;row.disabled=!!f.unlock&&!hasCosmeticUnlock(f.unlock,allowLocal());row.setAttribute('aria-pressed',String(f.id===active));
   const swatch=document.createElement('i');swatch.className='paintFinishSwatch';swatch.setAttribute('aria-hidden','true');paintSwatch(swatch,f.id);
   const label=document.createElement('span'),title=document.createElement('strong'),desc=document.createElement('small');title.textContent=f.id==='standard'&&stockSilver()?'Factory silver':f.title;const account=currentAccount(),progress=account&&f.id==='metallic'&&row.disabled?' · '+Math.min(5,Math.max(0,Math.floor(account.onlineRacesCompleted||0)))+'/5 completed':'';
   desc.textContent=row.disabled?'🔒 '+f.description+progress:f.id===GOLD_PAINT_FINISH?(hasCosmeticUnlock(f.unlock,false)?'Unlocked · glistening gold':'Unlocked on this device · offline only'):f.id==='metallic'?'Unlocked · metallic sheen':stockSilver()?'Original factory metallic silver · included':f.description;label.append(title,desc);
   const check=document.createElement('span');check.className='cupLiveryCheck';check.textContent=f.id===active?'✓':'';check.setAttribute('aria-hidden','true');row.append(swatch,label,check);
   row.onclick=()=>{if(row.disabled||!getDraft()||ownedPaintFinish(f.id,allowLocal())!==f.id)return;close();onChange(f.id);sync()};list.append(row);
  }
 }
 function close(restoreFocus=true){if(layer.hidden)return;layer.hidden=true;garagePanel.inert=wasInert;button.setAttribute('aria-expanded','false');if(restoreFocus&&!picker.hidden)button.focus({preventScroll:true})}
 function open(){if(picker.hidden||!getDraft())return;renderList();wasInert=garagePanel.inert;garagePanel.inert=true;layer.hidden=false;button.setAttribute('aria-expanded','true');(list.querySelector('[aria-pressed="true"]')||closeButton).focus({preventScroll:true})}
 function sync(){const active=selected();paintSwatch(button.querySelector('.paintFinishSwatch'),active);button.querySelector('[data-finish-current]').textContent=active===GOLD_PAINT_FINISH?'WC Champ':active==='metallic'?'Metallic':stockSilver()?'Factory silver':'Standard';
  if(!layer.hidden){if(picker.hidden||!getDraft())close(false);else renderList()}
 }
 button.onclick=open;closeButton.onclick=()=>close();layer.addEventListener('pointerdown',e=>{if(e.target===layer)close()});
 window.addEventListener('keydown',e=>{if(layer.hidden)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}else if(e.key==='Tab'){
  const controls=[closeButton,...list.querySelectorAll('button:not(:disabled)')],index=controls.indexOf(document.activeElement);
  if((!e.shiftKey&&index===controls.length-1)||(e.shiftKey&&index<=0)){e.preventDefault();controls[e.shiftKey?controls.length-1:0].focus()}
 }},true);
 const observer=new MutationObserver(()=>{if(picker.hidden)close(false)});observer.observe(picker,{attributes:true,attributeFilter:['hidden']});
 window.addEventListener('hancock-account-changed',sync);sync();return {sync};
}
