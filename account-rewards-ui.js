import {WORLD_CUP_NATION_PAINTS,worldCupNationName,worldCupNationUnlock} from './world-cup-rewards.js?v=2';
import {currentAccount,refreshAccount,syncMotorwayProgress,syncCircuitLaunchProgress} from './account-client.js?v=7';

export const REWARD_DETAILS=Object.freeze({
 'sunset-cup':{name:'Sunset',description:'Won the Sunset Cup',preview:'sunset'},
 'football-10':{name:'Number 10',description:'Scored 10 online football goals',preview:'number'},
 'football-25':{name:'Football Team Kits',description:'Scored 25 online football goals',preview:'teamkits',heading:'LIVERIES UNLOCKED'},
 'football-wins-5':{name:'Toyota Aygo',description:'Won five online football matches',preview:'aygo',heading:'SECRET CAR UNLOCKED'},
 'circuit-launch-boosts-20':{name:'Launch Control',description:'Tesla Model Y · 20 successful timed circuit start boosts',preview:'modely',heading:'SECRET CAR UNLOCKED'},
 'motorway-overtakes-100':{name:'Street Legend',description:'Nissan Skyline R34 GT-R · 100 overtakes in one Motorway run',preview:'skyline',heading:'SECRET CAR UNLOCKED'},
 'circuit-gp-wins-10':{name:'Prancing Horse',description:'Ferrari F40 · Won ten circuit races (online / Grand Prix)',preview:'f40',heading:'SECRET CAR UNLOCKED'},
 'circuit-wins-10':{name:'Legend',description:'Subaru Impreza WRC · Won ten online circuit races',preview:'impreza',heading:'SECRET CAR UNLOCKED'},
 'mr-bean-mini':{name:'You Slow!',description:'Mr Bean Mini · Finished last in five online circuit races',preview:'bean',heading:'LIVERY UNLOCKED'},
 'metallic-paint':{name:'Metallic Paint',description:'Completed five online races',preview:'metallic',heading:'PAINT UNLOCKED'},
 'world-cup-finish':{name:'World Cup',description:'Completed the World Cup',preview:'worldcup',heading:'ACHIEVEMENT UNLOCKED',garage:false},
 'world-cup-online-champion':{name:'World Cup Elite',description:'Won the World Cup online',preview:'worldcup-elite',heading:'EXCLUSIVE LIVERY UNLOCKED'},
 'world-cup-gold':{name:'WC Champ',description:'Won the World Cup',preview:'gold',heading:'PAINT UNLOCKED'},
 ...Object.fromEntries(Object.entries(WORLD_CUP_NATION_PAINTS).map(([nation,colour])=>[worldCupNationUnlock(nation),{name:worldCupNationName(nation),description:'Won the World Cup with '+worldCupNationName(nation),preview:'nation',colour}]))
});
const seen=new Set(),pending=new Map(),queue=[];
let showing=false,sequence=0;
function install(){
 if(document.getElementById('accountRewardToastStyle'))return;
 const style=document.createElement('style');style.id='accountRewardToastStyle';style.textContent=`
 .accountRewardToast{position:fixed;z-index:2147483646;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));width:min(350px,calc(100vw - 24px));box-sizing:border-box;display:grid;grid-template-columns:76px minmax(0,1fr) 25px;align-items:center;gap:10px;padding:10px;background:linear-gradient(145deg,#fff7e5,#e9dfc9);border:1px solid #b28b37;border-top:4px solid #b6252a;border-radius:8px;box-shadow:0 7px 22px #0007;color:#26221c;font:700 12px/1.15 system-ui,sans-serif;text-align:left;animation:rewardToastIn .36s cubic-bezier(.22,.9,.28,1) both;pointer-events:auto}
 .accountRewardToast small{display:block;color:#a92029;font:900 10px/1.1 system-ui,sans-serif;letter-spacing:.1em}
 .accountRewardToast strong{display:block;font:900 italic 22px/1.05 system-ui,sans-serif;text-transform:uppercase;margin:3px 0}
 .accountRewardToast .rewardToastDescription{color:#62564a;font:650 11px/1.2 system-ui,sans-serif}
 .rewardToastPreview{height:58px;border:1px solid #aa915f;border-radius:6px;box-shadow:inset 0 1px 3px #fff5;display:grid;place-items:center}
 .rewardToastPreview.sunset{background:linear-gradient(90deg,#d69d32 0 28%,#25262a 28% 40%,#e5b54a 40% 60%,#25262a 60% 72%,#d69d32 72%)}
 .rewardToastPreview.teamkits{background:linear-gradient(90deg,#e82032 0 20%,#196de3 20% 40%,#f1c42b 40% 60%,#f1c42b 60% 100%);position:relative;overflow:hidden}
 .rewardToastPreview.teamkits:after{content:"";position:absolute;background:#fff;width:130%;height:14px;transform:rotate(-24deg);box-shadow:0 0 3px #0003}
 .rewardToastPreview.aygo{background: url("menu-assets/aygo-unlock.webp") center/contain no-repeat,linear-gradient(145deg,#e7eff2,#738ea0);border-color:#56778b}
 .rewardToastPreview.modely{background:url('menu-assets/modely-unlock.webp') center/contain no-repeat,linear-gradient(145deg,#f7f1ed,#aeb7bf);border-color:#8c9da9}
 .rewardToastPreview.skyline{background:url('menu-assets/skyline-unlock.webp') center/contain no-repeat,linear-gradient(145deg,#e5edf3,#8ea6bd);border-color:#537c9d}
 .rewardToastPreview.f40{background:url('menu-assets/f40-unlock.webp?v=2') center/contain no-repeat,linear-gradient(145deg,#f8edda,#d5ab83);border-color:#ab513b}
 .rewardToastPreview.impreza{background:url('menu-assets/impreza-unlock.webp') center/contain no-repeat,linear-gradient(145deg,#e7eff2,#7390a6);border-color:#56778b}
 .rewardToastPreview.bean{background:url('menu-assets/mr-bean-mini-unlock.webp') center/contain no-repeat,linear-gradient(145deg,#f9f7eb,#b5bd9f);border-color:#959b72}
 .rewardToastPreview.metallic{background:linear-gradient(155deg,#384e61 3%,#879daf 30%,#e5edf3 47%,#7e94a4 56%,#263a4a 93%);box-shadow:inset 0 1px 3px #fff9}
 .rewardToastPreview.gold{background:linear-gradient(155deg,#643c07,#b77b12 20%,#ffe49c 39%,#fff9de 44%,#e9b844 54%,#ae6b09 75%,#5b3507)}
 .rewardToastPreview.worldcup-elite{background:url(menu-assets/world-cup-online-champion.svg) center/contain no-repeat,#171a20;border-color:#d7ab44}
 .rewardToastPreview.worldcup{background:url(menu-assets/world-cup-logo.webp?v=1) center/contain no-repeat,#e7e1d1}
 .rewardToastPreview.number{background:linear-gradient(135deg,#243f52,#44677e)}
 .rewardToastPreview.number span{display:grid;place-items:center;background:white;color:#1f2428;font:900 italic 21px/1 system-ui,sans-serif;width:41px;height:41px;border-radius:50%;border:2px solid #e6e1d7}
 .accountRewardToast button{align-self:start;border:0!important;background:transparent!important;color:#6b5c4b!important;padding:2px!important;min-width:24px;min-height:24px;box-shadow:none!important;font:900 18px/1 system-ui}
 @keyframes rewardToastIn{from{opacity:0;transform:translateX(30px)}to{opacity:1;transform:translateX(0)}}
 @media(max-height:380px){.accountRewardToast{grid-template-columns:60px minmax(0,1fr) 24px;gap:7px;padding:7px;width:min(303px,calc(100vw - 24px))}.rewardToastPreview{height:44px}.accountRewardToast strong{font-size:17px}}
 @media(prefers-reduced-motion:reduce){.accountRewardToast{animation:none}}
 `;document.head.append(style);
}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function next(){
 if(showing||!queue.length||typeof document==='undefined')return;
 showing=true;install();const {skin,local}=queue.shift(),data=REWARD_DETAILS[skin],id=++sequence;
 const toast=el('aside','accountRewardToast');toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');
 const preview=el('div','rewardToastPreview '+data.preview);preview.setAttribute('aria-label',data.name+' livery preview');
 if(data.colour)preview.style.background='linear-gradient(145deg,#fff5,transparent 50%),'+data.colour;
 if(data.preview==='number')preview.append(el('span','','10'));
 const text=el('div','');text.append(el('small','',data.heading||'LIVERY UNLOCKED'),el('strong','',data.name),el('div','rewardToastDescription',data.description+(local?' · Saved on this device':data.garage===false?'':' · Added to your garage')));
 const close=el('button','','×');close.type='button';close.setAttribute('aria-label','Dismiss reward notification');
 toast.append(preview,text,close);document.body.append(toast);
 const dismiss=()=>{if(id!==sequence||!showing)return;toast.remove();showing=false;setTimeout(next,170)};
 close.addEventListener('click',dismiss,{once:true});setTimeout(dismiss,6500);
}
// The authoritative relay sends a private notification for the signed-in
// player's fresh achievement. Refresh the account before showing the toast.
export function syncRoomAccountRewards(snapshot){
 syncMotorwayProgress(snapshot);syncCircuitLaunchProgress(snapshot);
 const notices=snapshot?.accountUnlocks;if(!Array.isArray(notices)||!notices.length)return;
 const before=currentAccount();if(!before?.id)return;
 const fresh=notices.filter(skin=>REWARD_DETAILS[skin]&&!before.unlocks?.includes(skin)&&!seen.has(before.id+':'+skin)&&(!pending.has(before.id+':'+skin)||Date.now()-pending.get(before.id+':'+skin)>6000));
 if(!fresh.length)return;
 for(const skin of fresh)pending.set(before.id+':'+skin,Date.now());
 void refreshAccount().then(after=>{
  if(after?.id!==before.id)return;
  for(const skin of fresh){
   const key=before.id+':'+skin;if(!after.unlocks?.includes(skin)||seen.has(key))continue;
   seen.add(key);pending.delete(key);queue.push({skin});
  }
  next();
 }).catch(()=>{});
}

export function showLocalWorldCupRewards(result){for(const skin of result?.earned||[])if(skin!=='world-cup-online-champion'&&REWARD_DETAILS[skin])queue.push({skin,local:true});next()}
