import {cupBadge,cupName} from './event-cup.js?v=1';

// Share the relay's actual round number. No extra poll, clock, canvas render
// or layout work is required as the round remains constant during gameplay.
export function cupHudRound(room){
 const t=room?.tournament;
 if(!t||t.phase!=='event'||!['race','match'].includes(room.phase)||!Array.isArray(t.events)||!Number.isInteger(t.index)||t.index<0||t.index>=t.events.length)return null;
 return {event:t.index+1,total:t.events.length};
}

const css=`
#hud .cupHudBadge[hidden]{display:none!important}
#hud .cupHudBadge{position:absolute;z-index:19;display:flex;align-items:center;gap:5px;min-width:0;padding:3px 6px 3px 4px;border:1px solid #c8b17c;border-radius:5px;background:rgba(25,31,38,.93);box-shadow:0 2px 5px #0005;color:#fff8e9;pointer-events:none;user-select:none;white-space:nowrap;line-height:1;box-sizing:border-box;text-align:left;font-family:system-ui,Arial,sans-serif}
#hud .cupHudBadge img{display:block;width:clamp(24px,6.7vh,34px);height:clamp(24px,6.7vh,34px);object-fit:contain;flex-shrink:0;border:0;background:none}
#hud .cupHudBadge div{display:grid;gap:2px;align-content:center}
#hud .cupHudBadge small{display:block;color:#e4d6b8;font:800 8px/1.05 system-ui,sans-serif;letter-spacing:.07em}
#hud .cupHudBadge b{display:block;color:#fff8e9;font:900 clamp(12px,3.1vh,16px)/1.05 system-ui,sans-serif;letter-spacing:.01em;font-variant-numeric:tabular-nums}
html[data-hrc-page="circuit"] #hud .cupHudBadge{top:calc(var(--hrc-safe-t,env(safe-area-inset-top,0px)) + clamp(8px,2vh,21px));left:calc(var(--hrc-safe-l,env(safe-area-inset-left,0px)) + clamp(75px,9.8vw,136px))}
html[data-hrc-page="football"] #hud .cupHudBadge{top:calc(var(--hud-top,7px) + var(--football-corner-height,32px) + 6px);left:var(--hud-side,12px)}
html[data-hrc-page="motorway"] #hud .cupHudBadge{top:calc(100% + 6px);right:calc(var(--hm-safe-r,env(safe-area-inset-right,0px)) + var(--hm-edge,7px))}
@media(max-height:420px){#hud .cupHudBadge img{width:25px;height:25px}#hud .cupHudBadge{gap:4px;padding:2px 5px 2px 3px}}
@media(orientation:portrait) and (pointer:coarse){html[data-hrc-page="circuit"] #hud .cupHudBadge{display:none!important}}
`;

export function createCupHud(container){
 let badge=null,label=null;
 function hide(){if(badge&&!badge.hidden)badge.hidden=true}
 function update(room,active=true){
  const round=active?cupHudRound(room):null;
  if(!round){hide();return false}
  const next=round.event+'/'+round.total;
  if(!badge){
   const parent=typeof container==='function'?container():container;
   if(!parent)return false;
   if(!document.getElementById('cupHudStyles')){
    const style=document.createElement('style');style.id='cupHudStyles';style.textContent=css;document.head.append(style);
   }
   badge=document.createElement('aside');badge.className='cupHudBadge';badge.hidden=true;
   badge.innerHTML='<img alt=""><div><small>EVENT</small><b></b></div>';
   parent.append(badge);
  }
  if(cupName(room.tournament)+'|'+next!==label){label=cupName(room.tournament)+'|'+next;badge.querySelector('img').src=cupBadge(room.tournament);badge.querySelector('b').textContent=next;badge.setAttribute('aria-label',cupName(room.tournament)+', event '+round.event+' of '+round.total)}
  if(badge.hidden)badge.hidden=false;
  return true;
 }
 return {update,hide};
}
