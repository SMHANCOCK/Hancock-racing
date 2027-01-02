// Shared tournament standings view. The room owns all scores and ordering.
import {cupName,cupBadge,isEventCup} from './event-cup.js?v=2';
export const TOURNAMENT_MAPS={
 sunset:{name:'Sunset Raceway',art:'hancock-track-art/sunset-circuit.jpg'},
 london:{name:'Metro Grand Prix',art:'hancock-track-art/metro-grand-prix.jpg'},
 cliff:{name:'Cliffhanger',art:'hancock-track-art/cliffhanger.jpg'},
 motorway:{name:'Motorway Survival',art:'hancock-track-art/motorway-sunset.webp'},
 football:{name:'Car Football',art:'hancock-track-art/car-football.webp'},
 shuffleboard:{name:'Car Shuffleboard',art:'hancock-track-art/shuffleboard-menu.webp'},
 bowling:{name:'Car Bowling',art:'hancock-track-art/car-bowling-menu.webp'},
 bombtag:{name:'Bomb Tag',art:'hancock-track-art/bomb-tag-menu.webp'}
};
export function tournamentMapName(id){return TOURNAMENT_MAPS[id]?.name||String(id||'Event')}
export const SUNSET_CUP_BADGE='menu-assets/sunset-cup-logo.svg?v=2';
export function cupEventLabel(t){
 if(!t||!Array.isArray(t.events)||!t.events.length)return null;
 return cupName(t).toUpperCase()+' · EVENT '+(Math.max(0,Math.min(t.events.length-1,Number(t.index)||0))+1)+' / '+t.events.length;
}
// The snapshot, rather than remembered local state, controls which emblem is shown.
export function setCupBadge(img,t,defaultSource){
 if(!img)return;
 const active=!!cupEventLabel(t),src=active?cupBadge(t):defaultSource,alt=active?cupName(t):'Hancock Racing Co.';
 if(src&&img.getAttribute('src')!==src)img.setAttribute('src',src);
 if(img.getAttribute('alt')!==alt)img.setAttribute('alt',alt);
}

// A scored event first displays its own results, then the cumulative table.
export function createCupResultsView(){
 let revealed=null;
 function key(r){const t=r?.tournament;return t?JSON.stringify([r.code,r.round,t.index,t.completed,t.nextAt]):null}
 function stage(r){
  const t=r?.tournament;if(!t)return 'normal';
  if(!['results','complete'].includes(t.phase))return 'waiting';
  if(t.reason||!t.standingsAt&&!(t.nextAt>0))return 'cup';
  const at=Number(t.standingsAt)||Number(t.nextAt)||0;
  return revealed===key(r)||Number(r.serverTime)>=at?'cup':'event';
 }
 return {stage,reveal(r){if(stage(r)==='event')revealed=key(r);return stage(r)},seconds(r){const at=Number(r?.tournament?.standingsAt)||Number(r?.tournament?.nextAt)||0;return Math.max(0,Math.ceil((at-Number(r?.serverTime||0))/1000))}};
}
export function installTournamentStyles(){
 if(document.getElementById('hrcTournamentStyle'))return;
 const style=document.createElement('style');style.id='hrcTournamentStyle';style.textContent=`
 .hrc-tournament{width:100%;min-width:0;box-sizing:border-box;display:grid;gap:clamp(4px,1.2vh,10px);padding:clamp(8px,2vh,16px);background:#f4eee3;color:#28231e;border:1px solid #b6aa96;border-top:4px solid #b6252a;border-radius:8px;text-align:left;font-family:system-ui,sans-serif;box-shadow:0 3px 12px #0002}
 .hrc-tournament[hidden]{display:none!important}
 .hrc-tour-podium-button{font:800 clamp(11px,2vh,16px)/1.1 system-ui,sans-serif;background:#ac252b;color:#fff5de;border:1px solid #842129;border-radius:5px;min-height:40px;padding:8px;cursor:pointer;width:100%}
 .hrc-tour-kicker{font-size:clamp(10px,2vh,13px);font-weight:850;letter-spacing:.12em;color:#a52729;text-transform:uppercase}
 .hrc-tour-heading{font-size:clamp(19px,4.8vh,36px);line-height:1.02;font-weight:950;font-style:italic;letter-spacing:-.035em;text-transform:uppercase;overflow-wrap:anywhere}
 .hrc-tour-eventline{display:flex;gap:8px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;color:#564c42;font-size:clamp(10px,2.25vh,14px);font-weight:650}
 .hrc-tour-progress{display:flex;gap:4px;align-items:center;flex-wrap:wrap}
 .hrc-tour-progress span{width:clamp(20px,4vw,70px);height:5px;border-radius:4px;background:#d8cfc0}
 .hrc-tour-progress span.done{background:#b6252a}
 .hrc-tour-grid{display:grid;gap:4px;min-width:0}
 .hrc-tour-row{display:grid;grid-template-columns:clamp(48px,6vw,55px) minmax(0,1fr) minmax(64px,.42fr) minmax(55px,.34fr);gap:clamp(4px,1vw,10px);align-items:center;min-height:clamp(32px,8vh,58px);background:#fffaf1;border:1px solid #d8cfc0;border-radius:5px;padding:4px clamp(4px,1vw,10px);font-size:clamp(11px,2.8vh,20px);font-weight:700;color:#29231f}
 .hrc-tour-row.head{min-height:20px;background:transparent;border:0;padding-block:0;font-size:clamp(9px,1.8vh,12px);text-transform:uppercase;color:#67594b}
 .hrc-tour-row span:first-child,.hrc-tour-row b{text-align:center;font-variant-numeric:tabular-nums}
 .hrc-tour-row span:nth-child(2){overflow-wrap:anywhere}
 .hrc-tour-driver{display:flex;align-items:center;gap:clamp(3px,1vw,9px);min-width:0;text-align:left;}
 .hrc-tour-car{display:block;flex:0 0 auto;width:clamp(60px,10vw,118px);height:clamp(32px,6.2vh,62px);object-fit:contain;min-width:0;background:transparent!important;border:0!important;box-shadow:none!important}
 .hrc-tour-car[hidden]{display:none!important}
 .hrc-tour-driver-info{display:grid;gap:2px;min-width:0;text-align:left;}
 .hrc-tour-driver-info strong{font:inherit;color:inherit;overflow-wrap:anywhere;line-height:1.12;text-align:left}
 .hrc-tour-driver-info small{font-size:.65em;font-weight:650;line-height:1.12;color:#706356;overflow-wrap:anywhere;text-align:left}
 @media(orientation:portrait) and (max-width:650px){.hrc-tour-car{width:clamp(48px,14vw,78px);height:clamp(27px,7vw,41px)}}
 @media(orientation:portrait) and (max-width:430px){.hrc-tour-driver{display:grid;grid-template-columns:minmax(0,1fr);gap:1px;justify-items:start}.hrc-tour-driver-info small{display:none}.hrc-tour-car{width:clamp(54px,19vw,84px);height:clamp(30px,9vw,45px)}}
 @media(orientation:landscape) and (max-height:450px){.hrc-tour-car{width:clamp(60px,10vw,96px);height:clamp(28px,8vh,44px)}}
 .hrc-tour-row .hrc-tour-rank{display:flex;align-items:center;justify-content:center;position:relative;gap:0;white-space:nowrap}
 .hrc-tour-place{display:inline-grid;place-items:center;box-sizing:border-box;width:clamp(19px,5vh,32px);height:clamp(19px,5vh,32px);flex:none;border-radius:50%;font-weight:900;font-variant-numeric:tabular-nums;line-height:1;border:1px solid transparent}
 .hrc-tour-place[data-rank="1"]{background:linear-gradient(155deg,#fff1ad 4%,#e4b23e 56%,#b87a1b);color:#513300;border-color:#a86b13;box-shadow:inset 0 1px 1px #fff9,0 1px 2px #36250724}
 .hrc-tour-place[data-rank="2"]{background:linear-gradient(155deg,#fff 4%,#c5cdd3 56%,#8c9ba6);color:#263740;border-color:#85949f;box-shadow:inset 0 1px 1px #fff9,0 1px 2px #26374024}
 .hrc-tour-place[data-rank="3"]{background:linear-gradient(155deg,#f5c39d 4%,#cb8350 56%,#94502c);color:#3c1c0e;border-color:#955126;box-shadow:inset 0 1px 1px #fff7,0 1px 2px #3c1c0e24}
 @media(orientation:portrait) and (max-width:650px){.hrc-tour-row{grid-template-columns:56px minmax(0,1fr) minmax(64px,.42fr) minmax(55px,.34fr)}.hrc-tour-place{width:23px;height:23px}.hrc-tour-rank .hrc-tour-move{left:calc(50% + 12px);font-size:.49em}}
 .hrc-tour-move{position:absolute;top:50%;left:calc(50% + clamp(9.5px,2.5vh,16px) + 2px);transform:translateY(-50%);font-size:.57em;font-style:normal;font-weight:900;line-height:1}
 .hrc-tour-move.up{color:#18834d}.hrc-tour-move.down{color:#b6252a}
 .hrc-tour-row.counting b:last-child{color:#a66b13}
 .hrc-tour-row.champ{background:#fff1c7;border-color:#c58b33}
 .hrc-tour-row.you{box-shadow:inset 3px 0 #b6252a}
 .hrc-tour-row b:nth-child(3){font-size:.85em;white-space:nowrap} .hrc-tour-row b:last-child{color:#aa2329;font-size:1.15em}
 /* A real gold/silver/bronze trophy for every eligible podium finish. */
 .hrc-tour-awards{display:grid;grid-template-columns:repeat(var(--award-count),minmax(0,1fr));gap:clamp(4px,1.1vw,12px);align-items:stretch;margin:0;min-width:0}
 .hrc-tour-award{margin:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px;min-width:0;padding:clamp(3px,.7vh,7px) 5px;border:1px solid #d9cdb9;border-radius:6px;background:linear-gradient(155deg,#fffaf0,#e7dfd1);text-align:center}
 .hrc-tour-award[data-rank="1"]{background:linear-gradient(155deg,#fff2cf,#f4e4bb);border-color:#c99b46}
 .hrc-tour-award[data-rank="2"]{background:linear-gradient(155deg,#fffdf7,#e1e5e4);border-color:#aab3b7}
 .hrc-tour-award[data-rank="3"]{background:linear-gradient(155deg,#fff4e5,#ead5c5);border-color:#c3977a}
 .hrc-tour-award img{display:block;width:min(100%,148px);height:clamp(85px,19vh,152px);object-fit:contain;filter:drop-shadow(0 2px 3px #46311c23)}
 .hrc-tour-award figcaption{display:grid;gap:1px;min-width:0;width:100%;color:#28231e}
 .hrc-tour-award figcaption small{font-size:clamp(8px,1.5vh,11px);font-weight:850;letter-spacing:.11em;color:#6f4a28}
 .hrc-tour-award figcaption strong{font-size:clamp(12px,2.6vh,19px);line-height:1.1;overflow-wrap:anywhere;font-weight:850;color:#29231f}
 .hrc-tournament:has(.hrc-tour-awards) .hrc-tour-row b:last-child{white-space:nowrap;font-size:clamp(11px,3.2vw,18px)}
 @media(orientation:landscape) and (max-height:450px){.hrc-tour-award{padding:2px 4px}.hrc-tour-award img{height:clamp(58px,20vh,90px)}.hrc-tour-award figcaption strong{font-size:12px}}
 @media(orientation:portrait) and (max-width:430px){.hrc-tour-awards{gap:4px}.hrc-tour-award img{height:clamp(76px,12vh,110px)}.hrc-tour-award figcaption strong{font-size:12px}}
 .hrc-tour-reward{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid #c89a47;border-radius:5px;background:linear-gradient(100deg,#fff3c4,#f7e2a0);font:800 clamp(10px,2.2vh,15px)/1.2 system-ui;color:#563717}
 .hrc-tour-reward img{width:clamp(24px,6vh,42px);height:clamp(24px,6vh,42px);object-fit:contain}
 .hrc-tour-note{font-size:clamp(10px,2vh,13px);font-weight:650;color:#67594b}
 .hrc-tour-select{display:grid;gap:8px;color:#27221c}
 .hrc-tour-select p{margin:0;color:#50463b!important;text-shadow:none!important;font-size:clamp(11px,2.4vh,15px);font-weight:640}
 .hrc-tour-select-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
 .hrc-tour-select-grid button{min-width:0;position:relative;border:2px solid #a99b88!important;background:#f6f0e4!important;color:#322a20!important;border-radius:6px!important;padding:0!important;overflow:hidden;display:grid;grid-template-rows:minmax(65px,1fr) auto;box-shadow:none!important;text-transform:none!important;touch-action:manipulation}
 .hrc-tour-select-grid button[aria-pressed=true]{border-color:#b6252a!important;box-shadow:0 0 0 1px #b6252a!important}
 .hrc-tour-select-grid img{width:100%;height:clamp(64px,20vh,150px);object-fit:cover;display:block}
 .hrc-tour-select-grid strong{font-size:clamp(10px,2.6vh,15px);min-height:35px;line-height:1.1;padding:5px;display:grid;place-items:center}
 .hrc-tour-select-grid i{position:absolute;left:5px;top:5px;display:grid;place-items:center;background:#2e2b27d9;color:white;border-radius:50%;width:26px;height:26px;font:bold 15px system-ui}
 .hrc-tour-select-grid [aria-pressed=true] i{background:#b6252a}
 .hrc-tour-select-footer{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
 .hrc-tour-select-footer button{padding:9px 14px!important;border-radius:5px!important;min-height:42px;background:#b6252a!important;color:#fff!important;border:0!important;font:850 13px system-ui!important}
 .hrc-tour-select-footer button:disabled{opacity:.4}
 .hrc-tour-select-list{display:flex;gap:5px;flex-wrap:wrap;font-size:clamp(10px,2vh,13px);font-weight:700}
 .hrc-tour-select-list span{padding:4px 6px;background:#e3dace;border-radius:4px}
 .hrc-map-group-title{grid-column:1/-1;margin:0!important;padding:0!important;font:800 clamp(10px,2.2vh,14px)/1.2 system-ui,sans-serif!important;letter-spacing:.1em;color:#766c5c!important;text-transform:uppercase!important;text-shadow:none!important}
 .hrc-tour-brand{display:flex;gap:8px;justify-content:flex-start;align-items:center;min-width:0;flex-wrap:wrap}
 .hrc-tour-brand img{width:clamp(35px,9vh,60px);height:clamp(35px,9vh,60px);object-fit:contain;flex:none}
 #lanDialog #lanTrackPicker #lanTrackChoices .hrc-tour-option{grid-column:1/-1!important;display:grid!important;grid-template-columns:clamp(60px,15vh,100px) minmax(0,1fr);grid-template-rows:auto auto;align-items:center;gap:2px 14px!important;padding:8px 12px!important;border:2px solid #b6252a!important;background:linear-gradient(90deg,rgba(20,15,22,.88),rgba(20,15,22,.68) 27%,rgba(20,15,22,.12) 75%),url('hancock-track-art/sunset-cup.webp') center 58%/cover no-repeat!important;color:#fffaf0!important;min-height:68px;text-align:left!important}
 #lanDialog #lanTrackPicker #lanTrackChoices .hrc-tour-option img{grid-row:1/3;width:100%!important;height:clamp(62px,15vh,92px)!important;max-height:92px!important;object-fit:contain!important;object-position:center;filter:drop-shadow(0 2px 6px #0009)}
 #lanDialog #lanTrackPicker #lanTrackChoices .hrc-tour-option strong{color:#fffaf0!important;padding:0!important;align-self:end;text-shadow:0 2px 4px #0009!important}
 #lanDialog #lanTrackPicker #lanTrackChoices .hrc-tour-option small{color:#fff3db!important;font:650 clamp(10px,2vh,14px) system-ui!important;align-self:start;text-align:left;text-shadow:0 1px 3px #0009}
 #lanDialog #lanHostPickTrack.eventCupHost,#lanDialog .eventCupOption{color:#fff!important}
 #lanDialog #lanHostPickTrack.eventCupHost #lanHostTrackArt{object-fit:contain!important;padding:clamp(12px,4vw,30px)!important;background:transparent!important}
 #lanDialog #lanHostPickTrack.sunsetCupHost{background:radial-gradient(ellipse at center,rgba(18,12,20,.24),transparent 68%),url('hancock-track-art/sunset-cup.webp') center/cover no-repeat!important}
 #lanDialog #lanHostPickTrack.sunsetCupHost #lanHostTrackArt{object-fit:contain!important;padding:clamp(12px,4vw,30px)!important;box-sizing:border-box;background:transparent!important;filter:drop-shadow(0 3px 9px #0008)}
 #lanDialog #lanTrackPicker #lanTrackChoices .hrc-tour-option strong::after{color:#fff3db!important}
 @media(orientation:portrait) and (max-width:600px){#lanDialog #lanTrackPicker #lanTrackChoices .hrc-tour-option{background:linear-gradient(0deg,rgba(20,15,22,.9),rgba(20,15,22,.35) 75%),url('hancock-track-art/sunset-cup.webp') center/cover no-repeat!important}}
 @media(orientation:landscape) and (max-height:450px){#lanDialog #lanTrackPicker #lanTrackChoices:has(.hrc-tour-option) .lanTrackChoice:not(.hrc-tour-option) img{height:clamp(48px,16vh,80px)!important}}
 @media (orientation:portrait) and (max-width:600px){#lanDialog #lanTrackPicker #lanTrackChoices .hrc-tour-option{grid-template-columns:1fr;grid-template-rows:auto auto auto;gap:4px!important}#lanDialog #lanTrackPicker #lanTrackChoices .hrc-tour-option img{grid-row:auto;max-height:86px!important}}
 
 @media(max-width:650px) and (orientation:portrait){.hrc-tour-select-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.hrc-tour-select-grid img{height:99px}.hrc-tour-heading{font-size:21px}}
 @media(orientation:landscape) and (max-height:450px){.hrc-tournament{padding:6px;gap:4px}.hrc-tour-row{min-height:26px;padding-block:2px}.hrc-tour-heading{font-size:20px}.hrc-tour-select-grid{gap:5px}.hrc-tour-select-grid img{height:clamp(46px,16vh,80px)}.hrc-tour-select-grid strong{min-height:26px}}

 /* Standings share one scroll owner, so neither rows nor progression controls
    can disappear beneath a flex container. Keep the final trophy strip compact. */
 html:has(#lanDialog.lanResultsScreen:not([hidden])) ,body:has(#lanDialog.lanResultsScreen:not([hidden])){touch-action:pan-y!important}
 #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanPanel{height:auto!important;max-height:calc(100dvh - 12px)!important;min-height:0!important;overflow-y:auto!important;display:flex!important;flex-direction:column!important;gap:6px!important;padding:7px clamp(9px,2vw,30px)!important;touch-action:pan-y!important}
 #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) #lanBody{display:block!important;flex:0 0 auto!important;min-height:0!important;overflow:visible!important;touch-action:pan-y!important}
 #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) #lanResults{height:auto!important;min-height:0!important;overflow:visible!important;gap:5px!important}
 #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanResultMeta{display:none!important}
 #lanDialog.lanResultsScreen #lanTournamentResults:not([hidden]){flex:none!important;overflow:visible!important;min-height:0!important;touch-action:pan-y!important}
 #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanResultFooter{flex:none!important;margin:0!important;padding:3px 0 0;gap:6px!important}
 #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanResultFooter>div{display:flex;flex-wrap:wrap;min-width:0;gap:5px}
 #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanResultFooter #lanContinue{white-space:normal;min-height:40px;font-size:clamp(11px,2.5vh,17px);padding:6px 12px}
 #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-brand{display:none}
 #lanTournamentResults[data-podium-footer=true] .hrc-tour-podium-button,#footballTournamentStandings[data-podium-footer=true] .hrc-tour-podium-button,#motorwayTournamentStandings[data-podium-footer=true] .hrc-tour-podium-button{display:none!important}
 #lanDialog.lanResultsScreen #lanTournamentResults canvas{touch-action:pan-y!important}
 #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tournament{padding:clamp(5px,1vh,10px);gap:clamp(3px,.8vh,7px)}
 #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-heading{font-size:clamp(20px,4vh,32px)}
 .hrc-tour-row.head span:nth-child(n+3){text-align:center}
 .hrc-tour-row.head span:nth-child(2){padding-left:0}
 .hrc-tour-award{flex-direction:row;justify-content:center;align-items:center;gap:5px;text-align:left}
 .hrc-tour-award img{flex:none;width:clamp(32px,7vw,70px);height:clamp(38px,9vh,74px)}
 .hrc-tour-award figcaption{width:auto;text-align:left}
 .hrc-tour-award figcaption strong{font-size:clamp(11px,2.5vh,17px)}
 .hrc-tour-award figcaption small{letter-spacing:.05em}
 @media(orientation:landscape) and (max-height:500px){
  #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanTop{min-height:0!important;padding-bottom:4px!important}
  #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanHeading{grid-template-columns:32px minmax(0,1fr)!important;gap:0 8px!important}
  #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) #lanSelectionLogo{width:32px!important;height:32px!important}
  #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) #lanTitle{font-size:clamp(19px,5.5vh,28px)!important}
  #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanKicker{font-size:9px!important}
  .hrc-tournament{padding:5px;gap:4px;border-top-width:3px}
  .hrc-tour-heading{font-size:clamp(18px,4.8vh,25px)}
  .hrc-tour-eventline{font-size:10px;gap:3px}
  .hrc-tour-grid{gap:3px}
  .hrc-tour-row:not(.head){min-height:0;padding:2px 5px;font-size:clamp(11px,2.8vh,14px);line-height:1.08}
  .hrc-tour-row.head{min-height:14px;font-size:9px}
  .hrc-tour-car{height:clamp(22px,6.5vh,32px);width:clamp(43px,9vw,82px)}
  .hrc-tour-driver-info{gap:1px}
  .hrc-tour-award{padding:2px 3px;gap:3px}
  .hrc-tour-award img{height:clamp(29px,8vh,42px);width:clamp(28px,6vw,48px)}
  .hrc-tour-award figcaption small{font-size:8px}
  .hrc-tour-award figcaption strong{font-size:10px;line-height:1.05}
  .hrc-tour-note{font-size:10px}
  .hrc-tour-podium-button{min-height:34px;padding:5px;font-size:11px}
  #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanResultFooter #lanContinue{min-height:34px;padding:5px 10px;font-size:11px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-row:not(.head){min-height:26px;padding:2px 5px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-car{height:clamp(19px,5.7vh,27px)}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-driver-info strong{font-size:11px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-driver-info small{font-size:9px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-row b:last-child{font-size:clamp(12px,3.4vh,16px)}
 }
 @media(orientation:landscape) and (max-height:350px){
  #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanPanel{gap:3px!important;padding-block:4px!important}
  #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) .lanTop{padding-bottom:2px!important;margin:0!important}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tournament{gap:3px;padding:4px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-driver-info small{display:none}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-row:not(.head),#lanDialog.offlineCupMode.lanResultsScreen #lanTournamentResults .hrc-tour-row:not(.head){min-height:22px;padding:1px 4px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-car{height:19px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-heading{font-size:18px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tournament:has(.hrc-tour-awards){grid-template-columns:minmax(0,.9fr) minmax(0,2.2fr);align-items:center}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tournament:has(.hrc-tour-awards)>*{grid-column:1/-1}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tournament:has(.hrc-tour-awards)>.hrc-tour-heading{grid-column:1;grid-row:1}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tournament:has(.hrc-tour-awards)>.hrc-tour-awards{grid-column:2;grid-row:1}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-award img{height:23px;width:29px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-award figcaption strong{font-size:9px}
  #lanDialog.lanResultsScreen #lanTournamentResults .hrc-tour-note{font-size:9px}
  #lanDialog.lanResultsScreen:has(#lanTournamentResults:not([hidden])) #lanResultStatus{display:none}
 }
 @media(orientation:portrait) and (max-width:430px){
  .hrc-tour-award{flex-direction:column;text-align:center}
  .hrc-tour-award figcaption{text-align:center}
  .hrc-tour-award img{height:46px;width:42px}
  .hrc-tour-award figcaption strong{font-size:10px}
 }
 `;document.head.append(style);
}
function el(tag,cls,html){const n=document.createElement(tag);if(cls)n.className=cls;if(html!==undefined)n.textContent=html;return n}
const SUNSET_CUP_TROPHIES={1:{metal:'gold',label:'1ST PLACE'},2:{metal:'silver',label:'2ND PLACE'},3:{metal:'bronze',label:'3RD PLACE'}};
// Only a genuinely completed championship awards trophies, never an early
// stop, a withdrawn driver or an intermediate result. Competition ranks
// already handle ties, so joint places receive identical trophies.
export function tournamentAwards(t){
 if(!t?.finished||t.reason||!t.events?.length||Number(t.completed)!==t.events.length||!t.winners?.length)return [];
 return (t.standings||[]).filter(p=>!p.withdrawn&&SUNSET_CUP_TROPHIES[p.rank]).map(p=>({...p,...SUNSET_CUP_TROPHIES[p.rank]}));
}
function renderTournamentAwards(t,you){
 const awards=tournamentAwards(t);if(!awards.length)return null;
 const podium=el('div','hrc-tour-awards');podium.setAttribute('aria-label',cupName(t)+' podium trophies');podium.style.setProperty('--award-count',String(awards.length));
 for(const p of awards){
  const card=el('figure','hrc-tour-award');card.dataset.rank=String(p.rank);
  const img=el('img','');img.src=isEventCup(t)?cupBadge(t):'menu-assets/sunset-cup-'+p.metal+'.svg?v=2';img.alt=p.metal[0].toUpperCase()+p.metal.slice(1)+' '+cupName(t)+' trophy · '+p.label;if(isEventCup(t))img.style.filter=p.rank===1?'none':p.rank===2?'grayscale(1) brightness(1.15)':'sepia(.8) saturate(1.5) brightness(.82)';
  const cap=el('figcaption','');cap.append(el('small','',p.label),el('strong','',p.name+(p.id===you?' (YOU)':'')));
  card.append(img,cap);podium.append(card);
 }
 return podium;
}
// The relay supplies the final order and each event's points. Rewind only the
// display to the previous totals, using the same competition-rank/tie rules.
export function previousTournamentStandings(t){
 const rows=(t.standings||[]).map(p=>({...p,points:(p.points??0)-(p.lastPoints??0)}))
  .sort((a,b)=>Number(!!a.withdrawn)-Number(!!b.withdrawn)||b.points-a.points||a.name.localeCompare(b.name)||String(a.id).localeCompare(String(b.id)));
 let place=0,prev=null,rank=0;
 for(const p of rows){if(p.withdrawn){p.rank=null;continue}place++;if(p.points!==prev){rank=place;prev=p.points}p.rank=rank}
 return rows;
}
function setTournamentPlace(rankCell,rank){
 const badge=el('span','hrc-tour-place',rank??'—');
 badge.dataset.rank=String(rank??'');
 rankCell.replaceChildren(badge);
}
const animatedStandings=new WeakMap();
function animateTournamentTable(container,table,standings,previous,rows,heading,finalHeading,trophies){
 const oldById=new Map(previous.map(p=>[p.id,p]));
 const visible=()=>container.contains(table)&&!container.hidden;
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced||typeof requestAnimationFrame!=='function'||!table.animate)return;
 heading.textContent=heading.dataset.countHeading;
 if(trophies)trophies.style.visibility='hidden';
 for(const p of previous){
  const r=rows.get(p.id);setTournamentPlace(r.firstChild,p.rank);r.lastChild.textContent=p.points+' PTS';
  r.classList.add('counting');r.classList.remove('champ');table.append(r);
 }
 const start=performance.now();
 function count(now){
  if(!visible())return;
  const fraction=Math.max(0,Math.min(1,(now-start-350)/1000));
  for(const p of standings){
   const r=rows.get(p.id),old=oldById.get(p.id);
   r.lastChild.textContent=(old.points+Math.round((p.points-old.points)*fraction))+' PTS';
  }
  if(fraction<1){requestAnimationFrame(count);return}
  // First/last/invert/play: move whole rows from their old positions to
  // their authoritative new positions, retaining each driver's identity.
  const oldRects=new Map(standings.map(p=>[p.id,rows.get(p.id).getBoundingClientRect()]));
  for(const p of standings)table.append(rows.get(p.id));
  const offsets=new Map(standings.map(p=>[p.id,oldRects.get(p.id).top-rows.get(p.id).getBoundingClientRect().top]));
  for(const p of standings){
   const r=rows.get(p.id),old=oldById.get(p.id),offset=offsets.get(p.id);
   r.classList.remove('counting');r.lastChild.textContent=(p.points??0)+' PTS';
   if(offset)r.animate([{transform:'translateY('+offset+'px)',zIndex:2},{transform:'translateY(0)',zIndex:1}],{duration:650,easing:'cubic-bezier(.22,.8,.26,1)'});
   setTournamentPlace(r.firstChild,p.rank);
   if(Number.isInteger(old.rank)&&Number.isInteger(p.rank)&&old.rank!==p.rank){
    const delta=old.rank-p.rank,move=el('i','hrc-tour-move '+(delta>0?'up':'down'),(delta>0?'▲':'▼')+Math.abs(delta));
    move.setAttribute('aria-label',(delta>0?'Up ':'Down ')+Math.abs(delta)+' places');r.firstChild.append(move);
   }
  }
  setTimeout(()=>{if(!visible())return;heading.textContent=finalHeading;if(trophies)trophies.style.visibility='';for(const p of standings){const r=rows.get(p.id);if(r.dataset.champion==='true')r.classList.add('champ')}},660);
 }
 requestAnimationFrame(count);
}
// Render once from the same actual-model renderer as the event results.
// Cache only small transparent canvases (not WebGL contexts/3D meshes).
const cupCarCache=new Map();
function fitCupCar(canvas,ctx){
 // Event thumbnails include generous transparent garage padding. Normalise
 // occupied bounds so the actual cars remain recognisable in the compact
 // standings row, without stretching or clipping their proportions.
 const w=canvas.width,h=canvas.height,d=ctx.getImageData(0,0,w,h).data;
 let left=w,top=h,right=-1,bottom=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>24){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)}
 if(right<left||bottom<top)return false;
 const sw=right-left+1,sh=bottom-top+1,scale=Math.min(w*.96/sw,h*.94/sh);
 const source=el('canvas');source.width=sw;source.height=sh;source.getContext('2d').drawImage(canvas,left,top,sw,sh,0,0,sw,sh);
 ctx.clearRect(0,0,w,h);ctx.drawImage(source,(w-sw*scale)/2,(h-sh*scale)/2,sw*scale,sh*scale);
 return true;
}
function tournamentDriver(p,you,preview){
 const driver=el('div','hrc-tour-driver'),info=el('div','hrc-tour-driver-info');
 const v=p.vehicle||preview?.fallback?.(p.id);
 info.append(el('strong','',p.name+(p.id===you?' (YOU)':'')+(p.withdrawn?' · LEFT':'')));
 if(v?.car&&typeof preview?.draw==='function'){
  const label=preview.name?.(v.car)||v.car,canvas=el('canvas','hrc-tour-car');canvas.width=240;canvas.height=136;
  canvas.setAttribute('aria-label',label);canvas.title=label;canvas.dataset.car=v.car;
  const key=JSON.stringify([preview.key||'cup',v.car,v.color,v.roofColor,v.stripeColor,v.skin,v.paintFinish,v.teamLivery,v.teamKitId,v.team,v.number]);
  let ok=false;
  try{
   const cached=cupCarCache.get(key),ctx=canvas.getContext('2d');
   if(cached&&ctx){ctx.drawImage(cached,0,0);ok=true}
   else if(preview.draw(canvas,v)&&ctx&&fitCupCar(canvas,ctx)){
    const copy=el('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);if(cupCarCache.size>=32)cupCarCache.delete(cupCarCache.keys().next().value);cupCarCache.set(key,copy);ok=true;
   }
  }catch(e){/* A failed optional thumbnail must never break points/results. */}
  canvas.hidden=!ok;if(ok)driver.append(canvas);
  info.append(el('small','',label));
 }
 driver.append(info);return driver;
}
const podiumSessions=new WeakMap();
function clearPodiumSession(container){
 const session=podiumSessions.get(container);if(!session)return;
 clearTimeout(session.timer);session.cancelled=true;session.dispose?.();podiumSessions.delete(container);
}
function installPodiumButton(container,box,t,you,preview){
 const awards=tournamentAwards(t);if(!awards.length){clearPodiumSession(container);return}
 const key=JSON.stringify([t.events,t.completed,awards.map(p=>[p.id,p.rank,p.points])]);
 let session=podiumSessions.get(container);
 if(session?.key!==key){clearPodiumSession(container);session={key,seen:false,opening:false,dispose:null,cancelled:false};podiumSessions.set(container,session)}
 const button=el('button','hrc-tour-podium-button','🏆 VIEW PODIUM CEREMONY');button.type='button';
 const eligible=()=>!session.cancelled&&container.isConnected&&!container.hidden&&container.getClientRects().length>0&&!container.closest('[hidden]');
 async function show(){
  if(session.opening||session.dispose||!eligible())return;session.opening=true;clearTimeout(session.timer);button.disabled=true;button.textContent='LOADING PODIUM…';
  try{const {openCupPodium}=await import('./cup-podium.js?v=16');if(!eligible())return;
   let ended=false;
   const stop=await openCupPodium({awards,you,preview,anchor:container,tournament:t,onClose:()=>{ended=true;session.dispose=null;if(button.isConnected){const focus=container.dataset.podiumFooter==='true'?document.getElementById(({lanTournamentResults:'lanContinue',footballTournamentStandings:'resultBack',motorwayTournamentStandings:'retry'})[container.id]):button;focus?.focus({preventScroll:true})}}});
   session.seen=true;container.dispatchEvent(new Event('podium-viewed',{bubbles:true}));
   if(!eligible()||ended)stop();else session.dispose=stop;
  }catch(e){/* Optional ceremony must never block final standings. */}
  finally{session.opening=false;button.disabled=false;button.textContent='🏆 VIEW PODIUM CEREMONY'}
 }
 button.onclick=show;box.append(button);
 // Keep the final standings on screen until the player chooses the ceremony.
}
export function pendingCupPodium(container){const session=podiumSessions.get(container);return !!session&&!session.seen}
export function openPendingCupPodium(container){if(!pendingCupPodium(container))return false;container.querySelector('.hrc-tour-podium-button')?.click();return true}
export function renderTournamentStandings(container,t,you,preview){
 if(!container)return false;
 const valid=!!(t&&Array.isArray(t.standings)&&Array.isArray(t.events));
 container.hidden=!valid;if(!valid){clearPodiumSession(container);container.replaceChildren();delete container.dataset.tournamentKey;delete container.dataset.rewardSynced;animatedStandings.delete(container);return false}
 installTournamentStyles();
 // Repainting only on a changed standings snapshot avoids flicker and extra DOM work.
 const key=JSON.stringify([t,you]);if(container.dataset.tournamentKey===key)return true;container.dataset.tournamentKey=key;
 const completed=Number(t.completed)||0,total=t.events.length,finished=!!t.finished,standings=t.standings;
 const box=el('section','hrc-tournament');box.setAttribute('aria-label','Tournament standings');
 const brand=el('div','hrc-tour-brand'),cupLogo=el('img');cupLogo.src=cupBadge(t);cupLogo.alt=cupName(t);brand.append(cupLogo,el('div','hrc-tour-kicker',cupName(t).toUpperCase()+(finished?' · COMPLETE':' · TOURNAMENT STANDINGS')));box.append(brand);
 const champIds=new Set(t.winners||[]);const top=finished?standings.filter(p=>champIds.has(p.id)):standings.filter(p=>p.rank===1&&!p.withdrawn);
 const heading=finished?(t.reason?cupName(t).toUpperCase()+' ENDED':top.length===1?top[0].name+' WINS!':top.length>1?'JOINT WINNERS!':cupName(t).toUpperCase()+' COMPLETE'):'OVERALL STANDINGS';
 const headingEl=el('strong','hrc-tour-heading',heading);headingEl.dataset.countHeading=finished?'FINAL STANDINGS':'OVERALL STANDINGS';box.append(headingEl);
 const row=el('div','hrc-tour-eventline');const latest=completed>0?t.events[completed-1]:null;
 row.append(el('span','',completed+' / '+total+' EVENTS COMPLETE'+(latest?' · '+tournamentMapName(latest.track||latest):'')));
 const progress=el('div','hrc-tour-progress');for(let i=0;i<total;i++)progress.append(el('span',i<completed?'done':''));progress.setAttribute('aria-label',completed+' of '+total+' events completed');row.append(progress);box.append(row);
 const trophies=renderTournamentAwards(t,you);if(trophies)box.append(trophies);
 if(finished&&t.reward?.skin==='sunset-cup'&&t.reward.unlocked){
  const reward=el('div','hrc-tour-reward'),badge=el('img');badge.src=SUNSET_CUP_BADGE;badge.alt='';
  reward.append(badge,el('span','','SUNSET CUP CHAMPION LIVERY UNLOCKED · Available in your garage'));box.append(reward);
  // A confirmed server award refreshes the locally displayed profile. Not
  // a client-created unlock; the account authority is the source of truth.
  if(container.dataset.rewardSynced!==String(t.completed)+':'+you){container.dataset.rewardSynced=String(t.completed)+':'+you;import('./account-client.js?v=9').then(m=>m.refreshAccount()).catch(()=>{})}
 }
 if(finished&&t.reward?.eventCupWin===true){
  if(container.dataset.eventWinSynced!==String(t.cupId)+':'+you){container.dataset.eventWinSynced=String(t.cupId)+':'+you;import('./account-client.js?v=9').then(m=>m.refreshAccount()).catch(()=>{})}
 }
 const table=el('div','hrc-tour-grid'),header=el('div','hrc-tour-row head');for(const title of ['POS','RACER','EVENT','TOTAL'])header.append(el('span','',title));table.append(header);
 const rows=new Map();for(const p of standings){const r=el('div','hrc-tour-row'+(finished&&top.includes(p)?' champ':'')+(p.id===you?' you':''));r.dataset.player=p.id;r.dataset.champion=String(finished&&top.includes(p));rows.set(p.id,r);r.append(el('span','hrc-tour-rank'),tournamentDriver(p,you,preview),el('b','',completed?(p.lastRank?['','1ST','2ND','3RD','4TH'][p.lastRank]||p.lastRank:'—')+' · +'+(p.lastPoints??0):'—'),el('b','',(p.points??0)+' PTS'));setTournamentPlace(r.firstChild,p.rank);table.append(r)}
 box.append(table);const next=t.events[completed];
 box.append(el('div','hrc-tour-note',finished?(t.reason?'Tournament ended early because fewer than two racers remained.':top.length>1?top.map(p=>p.name).join(' & ')+' share the cup.':'Tournament has ended.'):next?(isEventCup(t)?'NEXT: MYSTERY EVENT':'NEXT: '+tournamentMapName(next.track||next)):'The next event will appear in the lobby.'));
 installPodiumButton(container,box,t,you,preview);
 container.replaceChildren(box);
 // One reveal per scored event, not per network poll or unrelated room update.
 // Early-aborted cups and non-result snapshots remain static.
 if(completed>0&&!t.reason&&['results','complete'].includes(t.phase)){
  const animationKey=JSON.stringify([t.events,completed,t.results||t.lastResult||standings.map(p=>[p.id,p.points,p.lastPoints])]);
  if(animatedStandings.get(container)!==animationKey){
   animatedStandings.set(container,animationKey);
   animateTournamentTable(container,table,standings,previousTournamentStandings(t),rows,headingEl,heading,trophies);
  }
 }
 return true;
}
export function openTournamentPicker(container,{selected,onApply,onBack}){
 installTournamentStyles();
 const sunsetTracks=['sunset','london','cliff','motorway','football'];
 const chosen=Array.isArray(selected)&&selected.length?selected.map(e=>e.track||e).filter(id=>sunsetTracks.includes(id)):[...sunsetTracks];
 const wrapper=el('div','hrc-tour-select');
 const subtitle=el('p','', 'Choose your Sunset Cup events in the order you want to play. All five are included by default.');
 const grid=el('div','hrc-tour-select-grid'),list=el('div','hrc-tour-select-list'),footer=el('div','hrc-tour-select-footer');
 const summary=el('p',''),apply=el('button','','CONFIRM TOURNAMENT →'),all=el('button','','SELECT ALL');apply.type=all.type='button';footer.append(summary,all,apply);
 const rules=el('p','','Circuit & motorway: 10 / 6 / 3 / 1 points. Football: winners 10, losing team 6, draw 8 each.');
 function render(){grid.replaceChildren();list.replaceChildren();for(const [id,map] of Object.entries(TOURNAMENT_MAPS).filter(([id])=>sunsetTracks.includes(id))){const i=chosen.indexOf(id),btn=el('button','','');btn.type='button';btn.dataset.event=id;btn.setAttribute('aria-pressed',String(i!==-1));const image=el('img');image.src=map.art;image.alt='';btn.append(image,el('strong','',map.name),el('i','',i===-1?'+':i+1));btn.onclick=()=>{if(i===-1)chosen.push(id);else chosen.splice(i,1);render();grid.querySelector('[data-event="'+id+'"]').focus()};grid.append(btn)}chosen.forEach((id,i)=>list.append(el('span','',(i+1)+'. '+tournamentMapName(id))));summary.textContent=chosen.length+' EVENTS SELECTED · MINIMUM 2';apply.disabled=chosen.length<2}
 all.onclick=()=>{chosen.splice(0,chosen.length,...sunsetTracks);render()};apply.onclick=()=>{if(chosen.length>=2)onApply([...chosen])};
 wrapper.append(subtitle,grid,list,rules,footer);container.replaceChildren(wrapper);render();return wrapper;
}

// Read-only Cup itinerary shared by the race and football lobbies. Only the
// room snapshot supplies event order; this viewer never sends a room command.
export function cupEventSchedule(t){
 if(!Array.isArray(t?.events)||!t.events.length)return [];
 const completed=Math.max(0,Math.min(t.events.length,Number(t.completed)||0));
 const current=Math.max(0,Math.min(t.events.length-1,Number(t.index)||0));
 return t.events.map((event,i)=>{
  const id=typeof event==='string'?event:event?.track,map=TOURNAMENT_MAPS[id];
  if(isEventCup(t)&&i>current&&!t.finished)return {number:i+1,id:'mystery',name:'Mystery event',art:'hancock-track-art/event-cup.webp?v=2',detail:'Revealed before the next lobby',status:'upcoming'};
  return {number:i+1,id,name:map?.name||tournamentMapName(id),art:map?.art||'',detail:id==='motorway'?'Survival':id==='football'?'Team match':id==='bowling'?'10 frames':id==='shuffleboard'?'First to 14':id==='bombtag'?'Last car standing':(Number(event?.laps)||3)+' '+((Number(event?.laps)||3)===1?'lap':'laps'),status:i<completed?'complete':!t.finished&&i===current?'current':t.finished?'not-played':'upcoming'};
 });
}
export function createCupEventsViewer(){
 let button=null,tournament=null,panel=null,list=null,count=null,signature='';
 function close(){if(panel?.open)panel.close();tournament=null;signature='';if(button)button.hidden=true}
 function render(){
  if(!panel?.open||!tournament)return;
  const events=cupEventSchedule(tournament),key=JSON.stringify(events);if(key===signature)return;signature=key;
  panel.querySelector('h2').textContent=cupName(tournament)+' events';panel.querySelector('.hrc-cup-event-title img').src=cupBadge(tournament);panel.querySelector('.hrc-cup-event-title img').alt=cupName(tournament);panel.querySelector('.hrc-cup-event-footer').textContent=isEventCup(tournament)?'Mystery events are revealed one round at a time.':'Event order is set by the host.';
  count.textContent=events.filter(e=>e.status==='complete').length+' / '+events.length+' EVENTS COMPLETE';
  const scroll=list.scrollTop;list.replaceChildren();
  for(const event of events){
   const row=el('li','hrc-cup-event '+event.status),position=el('span','hrc-cup-event-number',String(event.number).padStart(2,'0')),image=el('img'),info=el('div','hrc-cup-event-info'),tag=el('span','hrc-cup-event-status',event.status==='complete'?'✓ DONE':event.status==='current'?'CURRENT':event.status==='not-played'?'NOT PLAYED':'UPCOMING');
   if(event.art)image.src=event.art;image.alt='';image.loading='lazy';
   info.append(el('strong','',event.name),el('small','',event.detail));row.append(position,image,info,tag);if(event.status==='current')row.setAttribute('aria-current','step');list.append(row);
  }
  list.scrollTop=scroll;
 }
 function ensure(){
  if(panel)return;
  const style=el('style');style.textContent=`
 #hrcCupEventsDialog{box-sizing:border-box;color:#20262b;background:#f5efe3;border:1px solid #b8ae9b;border-top:5px solid #b6252a;border-radius:10px;width:min(92vw,690px);max-width:100%;max-height:min(91dvh,650px);padding:0;box-shadow:0 12px 70px #0008;font-family:system-ui,sans-serif;overflow:hidden}
 #hrcCupEventsDialog[open]{display:flex;flex-direction:column}
 #hrcCupEventsDialog::backdrop{background:#101923ac}
 #hrcCupEventsDialog .hrc-cup-event-header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:clamp(8px,2vh,16px);background:#f5efe3;border-bottom:1px solid #ccc2b0;flex:none}
 #hrcCupEventsDialog .hrc-cup-event-title{display:flex;align-items:center;min-width:0;gap:9px}
 #hrcCupEventsDialog .hrc-cup-event-title img{width:clamp(35px,10vh,55px);height:auto;flex:none}
 #hrcCupEventsDialog h2{font:950 italic clamp(20px,5.2vh,34px)/1.05 'Hancock Heritage',Arial,sans-serif;text-transform:uppercase;margin:0;color:#252930}
 #hrcCupEventsDialog .hrc-cup-event-count{display:block;color:#877055;font:800 clamp(9px,2.1vh,12px)/1.15 system-ui,sans-serif;letter-spacing:.08em}
 #hrcCupEventsDialog .hrc-cup-events-close{width:44px;height:44px;min-width:44px;min-height:44px;box-sizing:border-box;padding:0;flex:none;cursor:pointer;border:1px solid #ada38f;background:#fffaf0;color:#272928;border-radius:6px;font:900 22px/1 system-ui,sans-serif}
 #hrcCupEventsDialog .hrc-cup-event-list{list-style:none;display:grid;gap:5px;margin:0;padding:8px 12px;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;touch-action:pan-y;flex:1;min-height:0;scrollbar-width:thin}
 #hrcCupEventsDialog .hrc-cup-event{min-width:0;display:grid;grid-template-columns:29px clamp(64px,11vw,112px) minmax(0,1fr) auto;align-items:center;gap:8px;background:#fffbf3;border:1px solid #d0c7b6;border-radius:5px;padding:4px 7px}
 #hrcCupEventsDialog .hrc-cup-event.current{border:2px solid #bf2334;padding:3px 6px;background:#fff8e5}
 #hrcCupEventsDialog .hrc-cup-event.complete{background:#e9eee6}
 #hrcCupEventsDialog .hrc-cup-event-number{font:900 italic 17px/1 system-ui;color:#62594d;text-align:center}
 #hrcCupEventsDialog .hrc-cup-event img{display:block;width:100%;height:clamp(34px,10vh,56px);object-fit:cover;border-radius:3px}
 #hrcCupEventsDialog .hrc-cup-event-info{min-width:0}
 #hrcCupEventsDialog .hrc-cup-event-info strong{display:block;font:850 clamp(13px,3.2vh,19px)/1.12 system-ui;color:#22272d;overflow-wrap:anywhere}
 #hrcCupEventsDialog .hrc-cup-event-info small{display:block;font:600 clamp(10px,2vh,12px)/1.15 system-ui;color:#635b50;margin-top:2px}
 #hrcCupEventsDialog .hrc-cup-event-status{font:800 clamp(9px,2vh,12px)/1 system-ui;color:#7c7062;white-space:nowrap;text-align:right}
 #hrcCupEventsDialog .hrc-cup-event.current .hrc-cup-event-status{color:#b7192e}
 #hrcCupEventsDialog .hrc-cup-event.complete .hrc-cup-event-status{color:#16835a}
 #hrcCupEventsDialog .hrc-cup-event-footer{padding:6px 12px 9px;color:#645c50;font:650 11px/1.15 system-ui;flex:none;margin:0}
 @media(orientation:landscape) and (max-height:450px){#hrcCupEventsDialog .hrc-cup-event-header{padding:6px 10px}#hrcCupEventsDialog .hrc-cup-event-list{padding:5px 10px;gap:4px}#hrcCupEventsDialog .hrc-cup-event img{height:clamp(24px,7.8vh,35px)}#hrcCupEventsDialog .hrc-cup-event{padding:3px 6px}#hrcCupEventsDialog .hrc-cup-event.current{padding:2px 5px}#hrcCupEventsDialog .hrc-cup-event-footer{padding:5px 10px 7px}}
 @media(max-width:380px){#hrcCupEventsDialog .hrc-cup-event{grid-template-columns:22px 48px minmax(0,1fr) auto;gap:5px}}
 `;document.head.append(style);
  panel=el('dialog');panel.id='hrcCupEventsDialog';panel.setAttribute('aria-labelledby','hrcCupEventsTitle');
  const header=el('header','hrc-cup-event-header'),title=el('div','hrc-cup-event-title'),badge=el('img'),copy=el('div'),heading=el('h2','','Sunset Cup events'),dismiss=el('button','hrc-cup-events-close','×');heading.id='hrcCupEventsTitle';badge.src=SUNSET_CUP_BADGE;badge.alt='Sunset Cup';count=el('small','hrc-cup-event-count');copy.append(count,heading);title.append(badge,copy);dismiss.type='button';dismiss.setAttribute('aria-label','Close event list');dismiss.onclick=()=>panel.close();header.append(title,dismiss);
  list=el('ol','hrc-cup-event-list');panel.append(header,list,el('p','hrc-cup-event-footer','Event order is set by the host.'));document.body.append(panel);
  panel.addEventListener('close',()=>{signature='';if(button&&!button.hidden&&button.isConnected)button.focus({preventScroll:true})});
  panel.addEventListener('click',e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()}});
 }
 return {bind(next){button=next;if(!button)return;button.hidden=true;button.setAttribute('aria-haspopup','dialog');button.onclick=()=>{if(!tournament)return;ensure();if(!panel.open)panel.showModal();render()}},sync(t){if(!cupEventSchedule(t).length){close();return}tournament=t;if(button)button.hidden=false;render()},close};
}
