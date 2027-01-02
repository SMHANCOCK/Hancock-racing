import {TOURNAMENT_MAPS,SUNSET_CUP_BADGE} from './tournament-ui.js?v=34';
import {cupName,cupBadge} from './event-cup.js?v=2';

// The existing authoritative start clocks own visibility; never delay local
// physics or start a client-side timer that could desynchronise a room.
export function cupEventIntroModel(room,seconds){
 const t=room?.tournament;
 if(!t||t.phase!=='event'||!['race','match'].includes(room.phase)||!Number.isFinite(seconds)||seconds<=3||!Array.isArray(t.events))return null;
 const index=t.index,event=t.events[index],track=typeof event==='string'?event:event?.track,map=TOURNAMENT_MAPS[track];
 if(!Number.isInteger(index)||index<0||!map)return null;
 const type=track==='motorway'?'MOTORWAY SURVIVAL':track==='football'?'CAR FOOTBALL':track==='bowling'?'CAR BOWLING':track==='shuffleboard'?'CAR SHUFFLEBOARD':track==='bombtag'?'BOMB TAG':'CIRCUIT RACE';
 const laps=Number(event?.laps??room.laps)||3;
 const detail=track==='motorway'?'SURVIVAL · OVERTAKE TRAFFIC':track==='football'?'TEAM MATCH'+(room.duration?' · '+Math.round(room.duration/60)+' MIN':''):track==='bowling'?'TEN FRAMES':track==='shuffleboard'?'FIRST TO 14':track==='bombtag'?'LAST CAR STANDING':laps+' '+(laps===1?'LAP':'LAPS');
 return {key:JSON.stringify([room.code,room.round,index,track,t.events.length,laps,room.duration]),index,total:t.events.length,track,name:map.name,art:map.art,type,detail,cup:cupName(t),badge:cupBadge(t)};
}

const icons={
 circuit:'<path d="M5 22V3m0 2c5-4 8 4 14 0v12c-6 4-9-4-14 0"/><path d="m5 5 4-1v4L5 9zm4 3 5 2v4l-5-2zm5-2 5-1v4l-5 1z" fill="currentColor" stroke="none"/>',
 motorway:'<path d="m3 22 6-20m12 20L15 2M12 22v-5m0-4V9m0-4V2"/><path d="M6 17h12" opacity=".45"/>',
 football:'<circle cx="12" cy="12" r="10"/><path d="m12 7 5 4-2 6H9l-2-6 5-4Zm0 0V2m5 9 5-2m-7 8 3 4m-9-4-3 4m1-10L2 9"/>'
};
const styleText=`
@font-face{font-family:'Cup Intro Heritage';src:url('menu-assets/BarlowCondensed-BoldItalic.woff') format('woff');font-weight:700;font-style:italic;font-display:swap}
#hrcCupIntro[hidden]{display:none!important}
#hrcCupIntro{position:fixed;inset:0;z-index:85;display:grid;place-items:center;padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));background:radial-gradient(ellipse at 50% 45%,#27292ad9,#0c1015f7);color:#242526;font-family:system-ui,Arial,sans-serif;pointer-events:none;isolation:isolate;box-sizing:border-box}
#hrcCupIntro *{box-sizing:border-box}
#hrcCupIntro .cupIntroCard{width:min(100%,825px);max-height:100%;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:clamp(9px,2.5dvh,17px);padding:clamp(10px,2.5dvh,20px);border:1px solid #c5b8a0;border-top:5px solid #b31827;border-radius:10px;background:linear-gradient(125deg,#e9e2d4,#fff9ed 58%,#e1d6c3);box-shadow:0 16px 50px #0009;overflow:hidden;animation:cupIntroAppear .2s ease-out both}
@keyframes cupIntroAppear{from{opacity:0;transform:scale(.98)}to{opacity:1;transform:none}}
#hrcCupIntro .cupIntroHeader{display:flex;align-items:center;gap:12px;min-width:0}
#hrcCupIntro .cupIntroBadge{width:clamp(53px,17dvh,80px);height:clamp(53px,17dvh,80px);object-fit:contain;flex:none}
#hrcCupIntro .cupIntroBrand{min-width:0;flex:1;color:#7b6c55;font-size:clamp(10px,2.7dvh,13px);font-weight:850;letter-spacing:.15em;line-height:1.2}
#hrcCupIntro .cupIntroBrand strong{display:block;font:italic 700 clamp(23px,7.5dvh,40px)/1 'Cup Intro Heritage','Arial Narrow',Arial,sans-serif;color:#252526;letter-spacing:0;margin-top:3px}
#hrcCupIntro .cupIntroRound{display:flex;align-items:center;gap:5px;background:#23292e;color:white;border-radius:5px;padding:7px 12px;flex:none;font:800 clamp(10px,3dvh,14px)/1.2 system-ui,sans-serif;letter-spacing:.08em}
#hrcCupIntro .cupIntroRound b{color:#ffdb8d;font:italic 700 clamp(28px,8.4dvh,44px)/1 'Cup Intro Heritage','Arial Narrow',Arial,sans-serif;letter-spacing:0}
#hrcCupIntro .cupIntroBody{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:clamp(10px,2vw,23px);align-items:center;min-height:0}
#hrcCupIntro .cupIntroArt{width:100%;height:clamp(95px,43dvh,278px);object-fit:cover;display:block;border:1px solid #444039;border-left:5px solid #b31827;border-radius:5px}
#hrcCupIntro .cupIntroInfo{display:flex;flex-direction:column;justify-content:center;gap:clamp(5px,1.8dvh,12px);min-width:0}
#hrcCupIntro .cupIntroType{display:flex;align-items:center;gap:7px;font-size:clamp(10px,2.7dvh,15px);font-weight:900;color:#a3222b;letter-spacing:.1em;line-height:1.12}
#hrcCupIntro .cupIntroType svg{width:clamp(26px,10dvh,40px);height:clamp(26px,10dvh,40px);padding:5px;flex:none;background:#b31827;color:#fff;border-radius:5px}
#hrcCupIntro .cupIntroName{margin:0;font:italic 700 clamp(31px,9.5dvh,66px)/.96 'Cup Intro Heritage','Arial Narrow',Arial,sans-serif;text-transform:uppercase;overflow-wrap:normal;color:#242526;text-shadow:none}
#hrcCupIntro .cupIntroDetail{margin:0;font-size:clamp(11px,2.8dvh,16px);font-weight:800;letter-spacing:.03em;color:#605548}
#hrcCupIntro .cupIntroBottom{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#6d6254;border-top:1px solid #c8bca8;padding-top:8px;font-size:clamp(10px,2.7dvh,13px);font-weight:850;letter-spacing:.09em;line-height:1.25}
#hrcCupIntro .cupIntroProgress{display:flex;gap:4px;flex:1;max-width:210px}
#hrcCupIntro .cupIntroProgress i{height:5px;flex:1;border-radius:3px;background:#c9bfac}
#hrcCupIntro .cupIntroProgress i.done{background:#b31827}#hrcCupIntro .cupIntroProgress i.current{background:#b31827;outline:1px solid #b31827;outline-offset:2px}
@media(orientation:portrait){
 #hrcCupIntro .cupIntroCard{width:min(100%,490px);gap:14px;padding:14px}
 #hrcCupIntro .cupIntroBody{grid-template-columns:1fr;gap:12px}
 #hrcCupIntro .cupIntroArt{height:clamp(140px,32dvh,255px)}
 #hrcCupIntro .cupIntroName{font-size:clamp(37px,12vw,57px)}
 #hrcCupIntro .cupIntroType{font-size:clamp(11px,3.3vw,14px)}
 #hrcCupIntro .cupIntroDetail{font-size:clamp(11px,3.5vw,14px)}
 #hrcCupIntro .cupIntroBrand{font-size:10px;letter-spacing:.08em}
 #hrcCupIntro .cupIntroBrand strong{font-size:clamp(25px,8vw,35px)}
 #hrcCupIntro .cupIntroBadge{width:clamp(46px,15vw,65px);height:clamp(46px,15vw,65px)}
 #hrcCupIntro .cupIntroRound{padding:7px;font-size:10px;gap:4px}
 #hrcCupIntro .cupIntroRound b{font-size:32px}
 #hrcCupIntro .cupIntroHeader{gap:7px}
}
@media(orientation:landscape) and (max-height:360px){
 #hrcCupIntro .cupIntroCard{gap:7px;padding:10px}
 #hrcCupIntro .cupIntroArt{height:clamp(88px,42dvh,154px)}
 #hrcCupIntro .cupIntroBadge{width:46px;height:46px}
 #hrcCupIntro .cupIntroName{font-size:clamp(25px,9.5dvh,36px)}
 #hrcCupIntro .cupIntroBottom{padding-top:5px}
}
@media(max-height:310px){#hrcCupIntro .cupIntroCard{gap:5px}#hrcCupIntro .cupIntroHeader{gap:6px}#hrcCupIntro .cupIntroRound{padding:4px 8px}}
@media(prefers-reduced-motion:reduce){#hrcCupIntro .cupIntroCard{animation:none}}
`;

export function createCupEventIntro(){
 let shell=null,key=null,completedKey=null;
 function hide(){if(shell&&!shell.hidden)shell.hidden=true;key=null}
 function update(room,seconds,active=true){
  const identity=active?cupEventIntroModel(room,4):null;
  if(identity&&Number.isFinite(seconds)&&seconds<=3)completedKey=identity.key;
  const model=identity&&seconds>3&&identity.key!==completedKey?identity:null;
  if(!model){hide();return false}
  if(!shell){
   const style=document.createElement('style');style.textContent=styleText;document.head.append(style);
   shell=document.createElement('section');shell.id='hrcCupIntro';shell.hidden=true;shell.setAttribute('role','status');shell.setAttribute('aria-live','polite');
   shell.innerHTML='<div class="cupIntroCard"><header class="cupIntroHeader"><img class="cupIntroBadge" alt="Sunset Cup"><div class="cupIntroBrand">HANCOCK RACING CO.<strong>SUNSET CUP</strong></div><div class="cupIntroRound"><span>EVENT</span><b></b><span class="cupIntroTotal"></span></div></header><div class="cupIntroBody"><img class="cupIntroArt" alt=""><div class="cupIntroInfo"><div class="cupIntroType"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg><span></span></div><h2 class="cupIntroName"></h2><p class="cupIntroDetail"></p></div></div><footer class="cupIntroBottom"><div class="cupIntroProgress" aria-hidden="true"></div><span>GET READY</span></footer></div>';
   shell.querySelector('.cupIntroBadge').src=SUNSET_CUP_BADGE;document.body.append(shell);
  }
  if(key!==model.key){
   key=model.key;const q=s=>shell.querySelector(s);
   q('.cupIntroBadge').src=model.badge;q('.cupIntroBadge').alt=model.cup;q('.cupIntroBrand strong').textContent=model.cup.toUpperCase();q('.cupIntroRound b').textContent=model.index+1;q('.cupIntroTotal').textContent='OF '+model.total;q('.cupIntroArt').src=model.art;
   q('.cupIntroArt').alt=model.name+' artwork';q('.cupIntroName').textContent=model.name;q('.cupIntroDetail').textContent=model.detail;
   q('.cupIntroType span').textContent=model.type;q('.cupIntroType svg').innerHTML=icons[model.track==='motorway'?'motorway':model.track==='football'?'football':'circuit'];
   q('.cupIntroProgress').replaceChildren(...Array.from({length:model.total},(_,i)=>{const mark=document.createElement('i');mark.className=i<model.index?'done':i===model.index?'current':'';return mark}));
  }
  shell.hidden=false;return true;
 }
 return {update,hide};
}
