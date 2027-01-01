import {isFreeVehicleSkin,freeVehicleSkinAllowed} from './vehicle-exclusive-livery.js?v=2';
import {WORLD_CUP_NATION_PAINTS,WORLD_CUP_ONLINE_CHAMPION,worldCupNationName,worldCupNationUnlock} from './world-cup-rewards.js?v=2';
import {hasCosmeticUnlock,localWorldCupUnlocks,localWorldCupGarage,rememberLocalWorldCupGarage} from './world-cup-local.js?v=7';
import {CHAMPION_SKIN,FOOTBALL_TEN_SKIN,FOOTBALL_KIT_UNLOCK,validSkin,skinUnlockFor} from './champion-livery.js?v=6';
import {currentAccount,saveAccountProfile} from './account-client.js?v=8';
import {ownedPaintFinish} from './paint-finish-ui.js?v=22';
import {canSelectVehicle,selectableVehicleId,revealVehicleTile} from './secret-vehicle.js?v=16';
import {VEHICLE_ROSTER,vehicleInfo,validPaint,miniLivery} from './vehicle-roster.js?v=43';
export function ownsCupSkin(){return currentAccount()?.unlocks?.includes(CHAMPION_SKIN)===true}
const BEAN_SKIN='mr-bean-mini';
export function ownedSkin(value,id,allowLocal=true){const skin=validSkin(value);if(isFreeVehicleSkin(skin))return freeVehicleSkinAllowed(skin,id)?skin:'';return skin&&(skin!==BEAN_SKIN||id==='mini')&&hasCosmeticUnlock(skinUnlockFor(skin),allowLocal)?skin:''}
export function ownedLivery(id,source={},allowLocal=true){const result=miniLivery(id,source);delete result.skin;delete result.paintFinish;const skin=ownedSkin(source?.skin,id,allowLocal),finish=ownedPaintFinish(source?.paintFinish,allowLocal);if(skin)result.skin=skin;if(finish!=='standard')result.paintFinish=finish;return result}
export function accountGarage(allowLocal=true){
 const a=currentAccount();if(!a)return null;
 const p={...(a.garage??a.profile??a),...(allowLocal?localWorldCupGarage(a):{})},car=p.car??a.car;
 if(!VEHICLE_ROSTER.some(v=>v.id===car)||!canSelectVehicle(car,a))return null;
 return {id:car,color:validPaint(p.color??a.color,vehicleInfo(car).color),...ownedLivery(car,{...a,...p},allowLocal),skin:ownedSkin(p.skin??a.skin,car,allowLocal),paintFinish:ownedPaintFinish(p.paintFinish??a.paintFinish,allowLocal)};
}
const GUEST='hancock-guest-garage-v1';
function guestSelection(allowLocal=true){try{const p=JSON.parse(localStorage.getItem(GUEST)||'null');return p&&VEHICLE_ROSTER.some(v=>v.id===p.id)&&canSelectVehicle(p.id,null)?{...p,skin:ownedSkin(p.skin,p.id,allowLocal),paintFinish:ownedPaintFinish(p.paintFinish,allowLocal)}:null}catch{return null}}
export function rememberGuestGarage(p){if(currentAccount()||!p?.id||!canSelectVehicle(p.id,null))return;try{localStorage.setItem(GUEST,JSON.stringify({...p,skin:ownedSkin(p.skin,p.id),paintFinish:ownedPaintFinish(p.paintFinish)}))}catch{}}
export function garagePreference(allowLocal=true){return accountGarage(allowLocal)||guestSelection(allowLocal)}
export function saveCupGarage(p,{allowLocal=true}={}){
 if(!p?.id||!canSelectVehicle(p.id))return;
 const a=currentAccount();if(!a){if(allowLocal)rememberGuestGarage(p);return}
 const skin=ownedSkin(p.skin,p.id,allowLocal),paintFinish=ownedPaintFinish(p.paintFinish??accountGarage(allowLocal)?.paintFinish,allowLocal);
 if(allowLocal)rememberLocalWorldCupGarage(a,{skin,paintFinish});
 const serverSkin=ownedSkin(skin,p.id,false),serverFinish=ownedPaintFinish(paintFinish,false),l=ownedLivery(p.id,p,false);
 try{Promise.resolve(saveAccountProfile({car:p.id,color:p.color,...l,skin:serverSkin,paintFinish:serverFinish})).catch(e=>console.warn('Garage profile save failed',e))}catch(e){console.warn('Garage profile save failed',e)}
}
// Apply only when not racing. A logout restores the guest selection; an
// account refresh with an identical profile does not reset a deliberate draft.
export function watchCupAccount({get,apply,available,refresh=()=>{}}){
 let accountSeen=false,last='',pending=false;
 if(!guestSelection()){const p=get();if(p?.id&&canSelectVehicle(p.id,null))try{localStorage.setItem(GUEST,JSON.stringify({...p,skin:'',paintFinish:'standard'}))}catch{}}
 function sync(force=false){
  const a=currentAccount(),p=a?accountGarage():guestSelection();
  const signature=JSON.stringify([!!a,a?.id??a?.accountId??a?.username??a?.email??'',p,a?.unlocks??[],localWorldCupUnlocks(a)]);
  if(!force&&signature===last&&!pending)return;
  if(a&&!accountSeen&&!guestSelection())rememberGuestGarage(get());
  if(a)accountSeen=true;
  if(!available()){pending=true;return}
  last=signature;pending=false;if(p)apply(p);else{const cur=get();if(cur?.id&&!canSelectVehicle(cur.id)){const id=selectableVehicleId(cur.id,VEHICLE_ROSTER,'fiesta');apply({id,color:vehicleInfo(id).color,skin:'',paintFinish:'standard'})}else if(cur?.skin||cur?.paintFinish&&cur.paintFinish!=='standard')apply({...cur,skin:'',paintFinish:'standard'})}
  refresh();
 }
 window.addEventListener('hancock-account-changed',()=>sync());return sync;
}
// Add new reward designs here; the garage control and list are data-driven.
export const GARAGE_LIVERIES=Object.freeze([
 Object.freeze({id:'',title:'Standard',description:'Original paint',swatch:'standard'}),
 Object.freeze({id:'porsche-carrera-green',title:'Carrera RS Green',description:'White body, green Carrera stripes and matching Fuchs alloys',swatch:'porsche-carrera-green',vehicle:'porsche911'}),
 Object.freeze({id:'mini-rally-26',title:'Monte Carlo Rally No. 26',description:'Red and cream rally Mini, gold wheels and number 26',swatch:'mini-rally-26',vehicle:'mini'}),
 Object.freeze({id:'gt40-gulf',title:'Gulf No. 6',description:'Classic powder blue and orange racing colours',swatch:'gt40-gulf',vehicle:'gt40'}),
 Object.freeze({id:'veyron-black-orange',title:'Black & Orange',description:'Satin black body, orange accents and alloys',swatch:'veyron-black-orange',vehicle:'veyron'}),
 Object.freeze({id:'veyron-blue-black',title:'Blue & Black',description:'Bugatti blue body, black contrast panels and blue alloys',swatch:'veyron-blue-black',vehicle:'veyron'}),
 Object.freeze({id:CHAMPION_SKIN,title:'Sunset',description:'Won the Sunset Cup',requirement:'Win the Sunset Cup online to unlock',swatch:'sunset',unlock:CHAMPION_SKIN}),
 Object.freeze({id:WORLD_CUP_ONLINE_CHAMPION,title:'World Cup Elite',description:'Won the World Cup online',requirement:'Win the online World Cup to unlock',swatch:'world-cup-elite',unlock:WORLD_CUP_ONLINE_CHAMPION}),
 Object.freeze({id:FOOTBALL_TEN_SKIN,title:'Number 10',description:'Scored 10 online football goals',requirement:'Score 10 online football goals to unlock',swatch:'number10',unlock:FOOTBALL_TEN_SKIN}),
 Object.freeze({id:BEAN_SKIN,title:'Mr Bean',description:'Finished last in 5 online circuit races',requirement:'Finish last in 5 online circuit races to unlock',swatch:'mr-bean',unlock:BEAN_SKIN,vehicle:'mini'}),
 ...['red','blue','yellow'].map(color=>Object.freeze({id:'football-'+color+'-kit',title:'Football '+color[0].toUpperCase()+color.slice(1),description:'Scored 25 online football goals',requirement:'Score 25 online football goals to unlock',swatch:'football-'+color,unlock:FOOTBALL_KIT_UNLOCK})),
 ...Object.keys(WORLD_CUP_NATION_PAINTS).map(nation=>Object.freeze({id:'football-'+nation+'-kit',title:worldCupNationName(nation),description:'Won the World Cup with '+worldCupNationName(nation),requirement:'Win the World Cup with '+worldCupNationName(nation)+' to unlock',swatch:'football-'+nation,unlock:worldCupNationUnlock(nation)})),
]);
const liveryUnlocked=(l,allowLocal=true)=>!l.unlock||hasCosmeticUnlock(l.unlock,allowLocal);
const applicableLiveries=id=>GARAGE_LIVERIES.filter(l=>!l.vehicle||l.vehicle===id);
let cssAdded=false;
export function installCupSkinControl(parent,getDraft,onChange,allowLocal=()=>true){
 if(!cssAdded){cssAdded=true;const css=document.createElement('style');css.textContent=`
 #vehiclePicker .cupSkinChoice{display:flex;justify-content:flex-end;align-items:center;min-width:0;max-width:100%;box-sizing:border-box;margin-inline-start:auto;flex:0 1 auto}
 #vehiclePicker .cupSkinChoice .cupLiveryOpen{display:flex;align-items:center;gap:8px;padding:5px 12px;min-height:44px;min-width:118px;box-sizing:border-box;border:1px solid #948b7c;border-radius:6px;background:#24292e;color:#fff8e8;font:800 clamp(10px,1.7vh,14px)/1.1 system-ui,sans-serif;white-space:nowrap;box-shadow:none}
 #vehiclePicker .cupLiveryOpen>span{display:flex;flex-direction:column;gap:2px;align-items:flex-start}
 #vehiclePicker .cupLiveryOpen small{font:600 clamp(9px,1.4vh,12px)/1.1 system-ui,sans-serif;color:#e8d7ad;text-transform:none}
 #vehiclePicker .cupLiveryOpen .cupLiveryChevron{font-size:22px;line-height:1;flex:0 0 auto;margin-inline-start:auto;color:#e6c46f}
 #vehiclePicker .cupLiveryOpen:focus-visible,#vehiclePicker .cupLiveryLayer button:focus-visible{outline:3px solid #be102b;outline-offset:2px}
 #vehiclePicker .cupLiverySwatch{display:block;flex:none;width:30px;height:25px;border:1px solid #a99d83;border-radius:4px;box-shadow:inset 0 1px 3px #ffffff38;background:linear-gradient(145deg,#e5dfd3,#827b73)}
 #vehiclePicker .cupLiverySwatch[data-design="standard"]{background:linear-gradient(145deg,#fff5 0%,transparent 48%),var(--base-paint,#9a9da1)}
 #vehiclePicker .cupLiverySwatch[data-design="number10"]{display:grid;place-items:center;background:linear-gradient(145deg,#fff4,transparent),var(--base-paint,#2f4052)}
 #vehiclePicker .cupLiverySwatch[data-design="number10"]::after{content:'10';display:grid;place-items:center;width:75%;max-width:32px;aspect-ratio:1;border-radius:50%;background:#fffdf2;color:#15191e;font:900 clamp(10px,2vh,16px)/1 Arial,sans-serif}
 #vehiclePicker .cupLiverySwatch[data-design^="football-"]{display:grid;place-items:center;background:linear-gradient(90deg,var(--kit-color) 0 29%,#fffdf1 29% 71%,var(--kit-color) 71%)}
 #vehiclePicker .cupLiverySwatch[data-design="football-red"]{--kit-color:#e82032}
 #vehiclePicker .cupLiverySwatch[data-design="football-blue"]{--kit-color:#196de3}
 #vehiclePicker .cupLiverySwatch[data-design="football-yellow"]{--kit-color:#f1c42b}
 #vehiclePicker .cupLiverySwatch[data-design="football-england"]{background:linear-gradient(90deg,transparent 41%,#d01832 41% 59%,transparent 59%),linear-gradient(0deg,#fffdf1 39%,#d01832 39% 61%,#fffdf1 61%)}
 #vehiclePicker .cupLiverySwatch[data-design="football-argentina"]{background:linear-gradient(0deg,#69b9e9 0 33%,#fffdf1 33% 67%,#69b9e9 67%)}
 #vehiclePicker .cupLiverySwatch[data-design="football-brazil"]{background:linear-gradient(35deg,#009d45 33%,#f8d117 33% 67%,#009d45 67%)}
 #vehiclePicker .cupLiverySwatch[data-design="football-spain"]{background:linear-gradient(0deg,#c60b1e 27%,#ffc400 27% 73%,#c60b1e 73%)}
 #vehiclePicker .cupLiverySwatch[data-design="football-italy"]{background:linear-gradient(90deg,#009246 33%,#fffdf1 33% 67%,#ce2b37 67%)}
 #vehiclePicker .cupLiverySwatch[data-design="football-france"]{background:linear-gradient(90deg,#123d80 33%,#fffdf1 33% 67%,#ed2939 67%)}
 #vehiclePicker .cupLiverySwatch[data-design="football-japan"]{background:radial-gradient(circle,#bc002d 36%,#fffdf1 37%)}
 #vehiclePicker .cupLiverySwatch[data-design="football-germany"]{background:linear-gradient(0deg,#ffce00 33%,#dd0000 33% 67%,#17191c 67%)}
 #vehiclePicker .cupLiverySwatch[data-design="football-portugal"]{background:linear-gradient(90deg,#046a38 40%,#a81925 40%)}
 #vehiclePicker .cupLiverySwatch[data-design^="football-"]::after{content:'1';display:grid;place-items:center;width:40%;max-width:25px;aspect-ratio:1;border-radius:50%;background:#fffdf1;color:#171c22;font:900 clamp(9px,1.8vh,14px)/1 Arial,sans-serif}
 #vehiclePicker .cupLiverySwatch[data-design="porsche-carrera-green"]{background:linear-gradient(0deg,#fffdf4 0 23%,#187d33 23% 44%,#fffdf4 44%)}
 #vehiclePicker .cupLiverySwatch[data-design="mini-rally-26"]{display:grid;place-items:center;background:linear-gradient(0deg,#cc2029 0 72%,#fff8e8 72%)}
 #vehiclePicker .cupLiverySwatch[data-design="mini-rally-26"]::after{content:"26";display:grid;place-items:center;width:50%;aspect-ratio:1;background:#fff8e8;color:#262626;font:900 12px/1 Arial,sans-serif}
 #vehiclePicker .cupLiverySwatch[data-design="gt40-gulf"]{display:grid;place-items:center;background:linear-gradient(90deg,#88c8e7 0 39%,#ef7622 39% 61%,#88c8e7 61%)}
 #vehiclePicker .cupLiverySwatch[data-design="gt40-gulf"]::after{content:'6';display:grid;place-items:center;width:52%;max-width:26px;aspect-ratio:1;background:#fff;border-radius:50%;color:#101316;font:900 12px/1 Arial,sans-serif}
 #vehiclePicker .cupLiverySwatch[data-design="veyron-black-orange"]{background:linear-gradient(0deg,#f46a11 0 35%,#151c20 35%)}
 #vehiclePicker .cupLiverySwatch[data-design="veyron-blue-black"]{background:linear-gradient(110deg,#1596dd 0 65%,#15191f 65%)}
 #vehiclePicker .cupLiverySwatch[data-design="mr-bean"]{background:linear-gradient(0deg,#e7f000 0 64%,#171a1c 64% 100%)}
 #vehiclePicker .cupLiverySwatch[data-design="world-cup-elite"]{background:url(menu-assets/world-cup-online-champion.svg) center/contain no-repeat,#171a20;border-color:#cc9f37}
 #vehiclePicker .cupLiverySwatch[data-design="sunset"]{background:linear-gradient(90deg,#c69731 0 23%,#ffe6a0 23% 25%,#202329 25% 40%,#ffe6a0 40% 42%,#c69731 42% 58%,#ffe6a0 58% 60%,#202329 60% 75%,#ffe6a0 75% 77%,#c69731 77%)}
 #vehiclePicker .cupLiveryLayer[hidden]{display:none!important}
 #vehiclePicker .cupLiveryLayer{position:absolute;inset:0;z-index:99;display:grid;place-items:center;padding:max(10px,env(safe-area-inset-top,0px)) max(10px,env(safe-area-inset-right,0px)) max(10px,env(safe-area-inset-bottom,0px)) max(10px,env(safe-area-inset-left,0px));box-sizing:border-box;background:#10151bc9;overscroll-behavior:contain}
 #vehiclePicker .cupLiveryPanel{display:flex;flex-direction:column;box-sizing:border-box;width:min(100%,520px);max-height:min(90dvh,620px);overflow:auto;background:#f5f0e4;color:#252525;border:1px solid #b8b0a1;border-top:5px solid #b8102c;border-radius:9px;padding:clamp(12px,2.5vh,22px);box-shadow:0 16px 42px #0008;gap:clamp(8px,1.5vh,14px);text-align:left}
 #vehiclePicker .cupLiveryHeader{display:flex;justify-content:space-between;align-items:center;gap:10px}
 #vehiclePicker .cupLiveryHeader small{display:block;color:#6f6456;font:800 10px/1.15 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}
 #vehiclePicker .cupLiveryHeader h2{margin:3px 0 0;font:italic 700 clamp(26px,5vh,36px)/1 'Hancock Heritage','Arial Narrow',Arial,sans-serif;color:#24292e;text-transform:uppercase;letter-spacing:0}
 #vehiclePicker .cupLiveryClose{display:grid;place-items:center;min-width:44px;min-height:44px;padding:0;border:1px solid #b6ad9d;border-radius:5px;background:#fffaf0;color:#26282c;font:bold 23px/1 system-ui,sans-serif;box-shadow:none}
 #vehiclePicker .cupLiveryList{display:grid;gap:8px;margin:0;padding:0}
 #vehiclePicker .cupLiveryItem{width:100%;min-height:65px;display:grid;grid-template-columns:68px minmax(0,1fr) auto;gap:12px;align-items:center;text-align:left;border:1px solid #c0b8a8;border-radius:6px;background:#fffaf0;color:#252525;padding:8px 10px;box-sizing:border-box;box-shadow:none;white-space:normal;font:700 14px/1.2 system-ui,sans-serif}
 #vehiclePicker .cupLiveryItem[aria-pressed=true]{border:2px solid #b8102c;background:#fffbf2;padding:7px 9px}
 #vehiclePicker .cupLiveryItem .cupLiverySwatch{width:68px;height:44px}
 #vehiclePicker .cupLiveryItem>span:nth-child(2){display:flex;flex-direction:column;gap:3px;min-width:0}
 #vehiclePicker .cupLiveryItem strong{font:800 clamp(15px,2.2vh,18px)/1.1 system-ui,sans-serif;color:#202329;text-transform:none}
 #vehiclePicker .cupLiveryItem small{font:600 clamp(10px,1.6vh,13px)/1.3 system-ui,sans-serif;color:#6a6258;text-transform:none}
 #vehiclePicker .cupLiveryItem .cupLiveryCheck{display:grid;place-items:center;min-width:30px;min-height:30px;color:#b8102c;font:800 20px/1 system-ui,sans-serif}
 #vehiclePicker #garageLiveryDialog .cupLiveryPanel{max-height:min(100%,90dvh,620px);overflow:hidden;min-height:0}
 #vehiclePicker #garageLiveryDialog .cupLiveryHeader,#vehiclePicker #garageLiveryDialog .cupLiveryHint{flex:none}
 #vehiclePicker #garageLiveryDialog .cupLiveryList{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;align-content:start;grid-auto-rows:max-content;padding:3px 5px 3px 3px;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:#857d70 #e8e2d5;touch-action:pan-y;-webkit-overflow-scrolling:touch}
 #vehiclePicker #garageLiveryDialog .cupLiveryItem:disabled{opacity:.77;cursor:not-allowed;background:#eae5da;color:#665e53}
 #vehiclePicker #garageLiveryDialog .cupLiveryItem:disabled .cupLiverySwatch{opacity:.76}
 #vehiclePicker #garageLiveryDialog .cupLiveryItem:disabled .cupLiveryCheck{color:#71695c;font-size:15px}
 #vehiclePicker .cupLiveryHint{margin:0;color:#685f51;font:600 11px/1.3 system-ui,sans-serif}
 @media(orientation:portrait){#vehiclePicker .cupSkinChoice{flex:1 0 100%;grid-column:1/-1;width:100%;justify-content:flex-end}#vehiclePicker .cupLiveryOpen{min-width:140px}}
 @media(max-height:430px){#vehiclePicker .cupLiveryPanel{max-height:94dvh;gap:7px;padding:9px 12px}#vehiclePicker .cupLiveryItem{min-height:54px;padding:5px 8px}#vehiclePicker .cupLiveryItem[aria-pressed=true]{padding:4px 7px}#vehiclePicker .cupLiveryItem .cupLiverySwatch{height:36px}#vehiclePicker .cupLiveryHint{font-size:10px}#vehiclePicker #garageLiveryDialog .cupLiveryPanel{max-height:min(100%,94dvh);gap:5px}#vehiclePicker #garageLiveryDialog .cupLiveryList{gap:5px}}
 `;document.head.append(css)}
 const picker=parent.closest('#vehiclePicker'),garagePanel=parent.closest('.garagePanel');
 const box=document.createElement('div');box.className='cupSkinChoice';
 const button=document.createElement('button');button.type='button';button.id='garageCupSkin';button.className='cupLiveryOpen';
 button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','garageLiveryDialog');button.setAttribute('aria-expanded','false');
 button.innerHTML='<i class="cupLiverySwatch" aria-hidden="true"></i><span><b>LIVERY</b><small data-livery-current>Standard</small></span><i class="cupLiveryChevron" aria-hidden="true">›</i>';
 box.append(button);parent.append(box);
 const layer=document.createElement('div');layer.className='cupLiveryLayer';layer.id='garageLiveryDialog';layer.hidden=true;
 layer.innerHTML='<section class="cupLiveryPanel" role="dialog" aria-modal="true" aria-labelledby="garageLiveryTitle"><header class="cupLiveryHeader"><div><small>HANCOCK RACING CO. / GARAGE</small><h2 id="garageLiveryTitle">Choose livery</h2></div><button type="button" class="cupLiveryClose" aria-label="Close liveries">×</button></header><div class="cupLiveryList" role="group" aria-label="All liveries and unlock requirements"></div><p class="cupLiveryHint">Your selection will be saved when you confirm your car.</p></section>';
 picker.append(layer);const list=layer.querySelector('.cupLiveryList'),closeButton=layer.querySelector('.cupLiveryClose');let wasInert=false;
 function activeDesign(){const draft=getDraft(),skin=ownedSkin(draft?.skin,draft?.id,allowLocal());return applicableLiveries(draft?.id).find(l=>l.id===skin&&liveryUnlocked(l,allowLocal()))||GARAGE_LIVERIES[0]}
 function paintSwatch(el,l){el.dataset.design=l.swatch;const color=getDraft()?.color;el.style.setProperty('--base-paint',typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color)?color:'#858b91')}
 function renderList(){
  const active=activeDesign(),scroll=list.scrollTop,focused=document.activeElement?.dataset?.livery;list.replaceChildren();
  for(const l of applicableLiveries(getDraft()?.id)){
   const row=document.createElement('button');row.type='button';row.className='cupLiveryItem';row.dataset.livery=l.id;row.disabled=!liveryUnlocked(l,allowLocal());
   row.setAttribute('aria-pressed',String(l.id===active.id));
   const swatch=document.createElement('i');swatch.className='cupLiverySwatch';swatch.setAttribute('aria-hidden','true');paintSwatch(swatch,l);
   const label=document.createElement('span'),name=document.createElement('strong'),description=document.createElement('small');name.textContent=l.title;description.textContent=row.disabled?l.requirement:l.description+(l.unlock&&!hasCosmeticUnlock(l.unlock,false)?' · Offline only':'');label.append(name,description);
   const check=document.createElement('span');check.className='cupLiveryCheck';check.textContent=row.disabled?'🔒':l.id===active.id?'✓':'';check.setAttribute('aria-hidden','true');row.append(swatch,label,check);
   row.onclick=()=>{if(row.disabled||!getDraft()||!liveryUnlocked(l,allowLocal())||(l.vehicle&&getDraft()?.id!==l.vehicle))return;close();onChange(l.id);sync()};list.append(row);
  }
  layer.querySelector('.cupLiveryHint').textContent=currentAccount()?'Your selection will be saved when you confirm your car.':'Sign in before playing online to earn and save rewards.';
  list.scrollTop=scroll;
  if(focused!==undefined){const next=[...list.querySelectorAll('button:not(:disabled)')].find(row=>row.dataset.livery===focused);(next||closeButton).focus({preventScroll:true})}
 }
 function close(restoreFocus=true){if(layer.hidden)return;layer.hidden=true;garagePanel.inert=wasInert;button.setAttribute('aria-expanded','false');if(restoreFocus&&!picker.hidden)button.focus({preventScroll:true})}
 function open(){if(picker.hidden||!getDraft())return;renderList();wasInert=garagePanel.inert;garagePanel.inert=true;layer.hidden=false;button.setAttribute('aria-expanded','true');const selected=list.querySelector('[aria-pressed="true"]');list.scrollTop=0;if(selected){list.scrollTop=Math.max(0,selected.offsetTop-list.offsetTop-list.clientHeight+selected.offsetHeight+4);selected.focus({preventScroll:true})}else closeButton.focus({preventScroll:true})}
 function sync(){const active=activeDesign();paintSwatch(button.querySelector('.cupLiverySwatch'),active);button.querySelector('[data-livery-current]').textContent=active.title;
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
