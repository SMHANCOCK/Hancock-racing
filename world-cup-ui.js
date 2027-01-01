import {WORLD_CUP_NATIONS,WORLD_CUP_COLOURS,WORLD_CUP_ROUNDS,nationName} from './online-relay/world-cup.js';
export const WORLD_CUP_BADGE='menu-assets/world-cup-logo.webp?v=1';
export const WORLD_CUP_FLAGS=Object.freeze({england:'🏴󠁧󠁢󠁥󠁮󠁧󠁿',argentina:'🇦🇷',brazil:'🇧🇷',spain:'🇪🇸',italy:'🇮🇹',france:'🇫🇷',japan:'🇯🇵',germany:'🇩🇪',portugal:'🇵🇹'});
export const nationLabel=n=>WORLD_CUP_FLAGS[n]?WORLD_CUP_FLAGS[n]+' '+nationName(n):nationName(n)||'TBD';
export function fillWorldCupNations(select){if(!select||select.options.length)return;for(const nation of WORLD_CUP_NATIONS){const o=document.createElement('option');o.value=nation;o.textContent=nationLabel(nation);select.append(o)}}
export function worldCupLabel(s){return s?.complete?s.phase==='champion'?'WORLD CHAMPIONS':s.phase==='abandoned'?'TOURNAMENT ENDED':'WORLD CUP COMPLETE':s?.round?'WORLD CUP · '+s.round.toUpperCase():''}
const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
const svg=s=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60" aria-hidden="true">'+s+'</svg>';
const flags={
 england:svg(rect(0,0,90,60,'white')+rect(38,0,14,60,'#c60a23')+rect(0,23,90,14,'#c60a23')),
 argentina:svg(rect(0,0,90,60,'#72b9e3')+rect(0,20,90,20,'white')+'<circle cx="45" cy="30" r="5" fill="#f6c743"/><g stroke="#d79723" stroke-width="1.2">'+Array.from({length:12},(_,i)=>'<path d="M45 23V20" transform="rotate('+i*30+' 45 30)"/>').join('')+'</g>'),
 brazil:svg(rect(0,0,90,60,'#159447')+'<path d="M45 6L83 30 45 54 7 30Z" fill="#ffda43"/><circle cx="45" cy="30" r="14" fill="#234a95"/><path d="M32 26Q45 23 57 35" fill="none" stroke="white" stroke-width="3"/>'),
 france:svg(rect(0,0,30,60,'#123c8c')+rect(30,0,30,60,'white')+rect(60,0,30,60,'#e33a46')),
 italy:svg(rect(0,0,30,60,'#159447')+rect(30,0,30,60,'white')+rect(60,0,30,60,'#e33a46')),
 japan:svg(rect(0,0,90,60,'white')+'<circle cx="45" cy="30" r="17" fill="#c41230"/>'),
 germany:svg(rect(0,0,90,20,'#171717')+rect(0,20,90,20,'#da252b')+rect(0,40,90,20,'#ffcd46')),
 spain:svg(rect(0,0,90,60,'#b61826')+rect(0,15,90,30,'#ffc945')+'<g transform="translate(28 29)"><path d="M-5-7H5V4L0 8-5 4Z" fill="#b51b32" stroke="#fff2b6"/><path d="M-5-8L-4-12 0-9 4-12 5-8Z" fill="#c99b36"/></g>'),
 portugal:svg(rect(0,0,36,60,'#177c46')+rect(36,0,54,60,'#ce2937')+'<circle cx="36" cy="30" r="11" fill="#eabe4c"/><path d="M30 23H42V34L36 39 30 34Z" fill="#c5203d" stroke="white" stroke-width="2"/>')
};
const el=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node};
export function worldCupFlag(n){const node=el('span','wcFlag'+(flags[n]?'':' wcFlagEmpty'));if(flags[n])node.innerHTML=flags[n];return node}
const button=(txt,cb,cls,disabled=false)=>{const node=el('button','wcButton '+cls,txt);node.type='button';node.disabled=disabled;if(cb)node.onclick=cb;return node};
function badge(){const img=el('img','wcBadge');img.src=WORLD_CUP_BADGE;img.alt='World Cup';return img}
function header(title,kicker,side,sub){const node=el('header','wcStageHeader');const main=el('div','wcStageTitle');main.append(el('small','wcGold',kicker),el('h2','',title));const end=el('div','wcStageEnd');end.append(el('strong','',side),el('small','',sub));node.append(badge(),main,end);return node}
function matchup(n,opponent,desc){const wrap=el('div','wcNextMatch');if(desc)wrap.append(el('small','wcGold',desc));const row=el('div','wcNextMatchRow');row.append(worldCupFlag(n),el('strong','',nationName(n)||'TBD'),el('b','wcGold','VS'),worldCupFlag(opponent),el('strong','',nationName(opponent)||'TBD'));wrap.append(row);return wrap}
function fixture(s,r,i,cls){const f=s.rounds[r]?.[i],card=el('div','worldCupFixture '+cls);if(f?.home===s.nation||f?.away===s.nation)card.classList.add('yourNation');if(r===s.index&&!s.complete&&f?.home===s.nation&&!f.winner)card.classList.add('currentWorldCupFixture');
 for(const [j,side] of ['home','away'].entries()){const n=f?.[side],row=el('div','worldCupFixtureRow'+(!n?' pending':'')+(f?.winner===n&&n?' fixtureWinner':f?.winner&&n?' fixtureLoser':''));row.append(worldCupFlag(n),el('span','',nationName(n)||'TBD'),el('strong','',f?.score?.[j]??'–'));card.append(row)}return card}
export function renderWorldCupBracket(root,s,options={}){
 if(!root)return;root.replaceChildren();if(!s?.rounds)return;
 const stage=el('div','wcStage wcBracketStage'),full=!!(options.onBack||options.onNext);
 const last=s.lastResult,won=last?.winner==='red',advanced=won&&!s.complete;
 if(full)stage.append(header(s.complete?(s.phase==='champion'?nationName(s.nation)+' World Champions!':'World Cup complete'):advanced?nationName(s.nation)+' advance!':'World Cup knockout','HANCOCK RACING CO. · CAR FOOTBALL',s.complete?'Tournament complete':advanced?WORLD_CUP_ROUNDS[last.index]+' complete':'Round '+(s.index+1)+' of 3',s.complete?'':advanced?WORLD_CUP_ROUNDS[s.index]+' next':s.round||''));
 const grid=el('div','worldCupBracketGrid');
 const captions=[['wcCaption wcCapQLeft','Quarter-finals'],['wcCaption wcCapSLeft','Semi-final'],['wcCaption wcCapFinal','The final'],['wcCaption wcCapSRight','Semi-final'],['wcCaption wcCapQRight','Quarter-finals']];
 for(const [c,t] of captions)grid.append(el('div',c,t));
 const lines=document.createElementNS('http://www.w3.org/2000/svg','svg');lines.setAttribute('viewBox','0 0 1000 300');lines.setAttribute('preserveAspectRatio','none');lines.setAttribute('class','wcBracketLines');lines.setAttribute('aria-hidden','true');
 const qWin=s.rounds[0]?.[0]?.winner===s.nation,sWin=s.rounds[1]?.[0]?.winner===s.nation;
 for(const [d,active] of [['M178 90H205V150H225',qWin],['M178 210H205V150',false],['M390 150H425V185H435',sWin],['M822 90H795V150H775 M822 210H795V150',false],['M610 150H575V185H565',false]]){const p=document.createElementNS(lines.namespaceURI,'path');p.setAttribute('d',d);if(active)p.setAttribute('class','wcActivePath');lines.append(p)}
 grid.append(lines,fixture(s,0,0,'wcQ1'),fixture(s,0,1,'wcQ2'),fixture(s,0,2,'wcQ3'),fixture(s,0,3,'wcQ4'),fixture(s,1,0,'wcS1'),fixture(s,1,1,'wcS2'),fixture(s,2,0,'wcFinal'));
 const trophy=el('div','wcFinalBadge');trophy.append(badge());grid.append(trophy,el('small','wcPrize','WIN THE CUP · UNLOCK GOLD PAINT'));
 if(s.complete&&s.champion){const champion=el('div','wcChampion');champion.append(worldCupFlag(s.champion),el('strong','',nationName(s.champion)+' · Champion'));grid.append(champion)}
 stage.append(grid);
 if(full){const footer=el('footer','wcStageFooter');footer.append(options.onBack?button(options.backLabel||'← Lobby',options.onBack,'wcSecondary'):el('span',''));
 if(s.complete&&s.champion){const champion=el('div','wcNextMatch');champion.append(el('small','wcGold','World Cup champion'));const row=el('div','wcNextMatchRow');row.append(worldCupFlag(s.champion),el('strong','',nationName(s.champion)));champion.append(row);footer.append(champion)}else footer.append(matchup(s.nation,s.opponent,advanced?'Next match · '+s.round:s.replay?'Replay match':'Your '+(s.index===0?'first':'next')+' match'));
 footer.append(options.onNext?button(options.nextLabel||'Match preview →',options.onNext,'wcPrimary',options.nextDisabled):el('span',''));stage.append(footer)}root.append(stage);
}
const cache=new Map();
function carCanvas(p,n,team,index,drawCar,deferCars=false){
 const canvas=el('canvas','wcLineupCar');canvas.width=500;canvas.height=255;canvas.setAttribute('aria-label',(p.name||'Driver')+' car');
 const car=p.car||'fiesta',paint=WORLD_CUP_COLOURS[n],number=p.number||index+1,key=[car,n,team,number].join(':');
 if(drawCar&&paint){
  const saved=cache.get(key);
  if(saved)canvas.getContext('2d').drawImage(saved,0,0);
  else{const paintPreview=()=>{if(deferCars&&!canvas.isConnected)return;const cached=cache.get(key);if(cached){canvas.getContext('2d').drawImage(cached,0,0);return}drawCar(canvas,car,team,paint,team==='red'?-.99:.99,1,{teamLivery:true,teamKitId:n,number,color:paint,relativeScale:true});const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);cache.set(key,copy);if(cache.size>48)cache.delete(cache.keys().next().value)};
   // The bracket covers the lineup. Give it a painted frame before pre-rendering
   // the unseen cars; cached previews are still immediate on readiness changes.
   if(deferCars){requestAnimationFrame(()=>requestAnimationFrame(()=>{if(typeof requestIdleCallback==='function')requestIdleCallback(paintPreview,{timeout:800});else setTimeout(paintPreview,0)}))}else paintPreview()}
 }return canvas;
}
export function renderWorldCupLineup(root,s,{players=[],teamColours={},you,drawCar,vehicleName=id=>id,onReady,onBack,onKickoff,canKickoff=false,online=false,duration=180,deferCars=false}={}){
 if(!root)return;root.replaceChildren();if(!s)return;
 const left=teamColours.red||s.nation,right=teamColours.blue||s.opponent;
 const stage=el('div','wcStage wcLineupStage');stage.append(header(s.round||'Quarter-final','CAR FOOTBALL WORLD CUP · MATCH '+(s.index+1)+' OF 3','ICE ARENA · '+Math.round(duration/60)+' MIN',online?'ONLINE CO-OP · PRIVATE ROOM':'OFFLINE · SINGLE PLAYER'));
 const pitch=el('div','wcLineupPitch'),teams=el('div','wcLineupTeams');
 for(const [team,n] of [['red',left],['blue',right]]){
  const section=el('div','wcNation wcNation-'+team);section.append(el('h3','',nationName(n)||'TBD'),worldCupFlag(n),el('small',team==='red'?'wcGold':'',team==='red'?'YOUR TEAM · '+(online?'HUMAN PLAYERS':'PLAYER AND AI'):'ELITE AI · PRESS & SKILL'));teams.append(section)
 }
 const centre=el('div','wcVersus');centre.append(el('small','','KNOCKOUT'),el('strong','wcGold','VS'),el('div','wcMatchNumber','MATCH '+(s.index+1)+'/3'),el('div','wcGoldenGoal','GOLDEN GOAL ON DRAW'));teams.append(centre);pitch.append(teams);
 const row=el('div','wcLineupDrivers');
 for(const team of ['red','blue']){
  const roster=players.filter(p=>p.team===team&&!p.disconnected).slice(0,2);
  while(roster.length<2)roster.push({id:'bot-'+team+'-'+roster.length,name:'AI DRIVER '+(roster.length+1),car:roster.length?'clio':'fiesta',bot:true,ready:true,number:roster.length+1});
  for(const [i,p] of roster.entries()){
   const item=el('div','wcDriver'),local=p.id===you&&!p.bot,ready=p.bot||p.ready;
   item.append(carCanvas(p,team==='red'?left:right,team,i,drawCar,deferCars),el('b','wcDriverNumber','#'+(p.number||i+1)),el('strong','wcDriverName',p.name||'Driver'),el('small','wcVehicleName',vehicleName(p.car)||p.car));
   const readyControl=button(ready?'✓ Ready':local?'Ready up':'Waiting',local&&onReady?()=>onReady(!ready):null,ready?'wcReady':'wcWait',!local||!onReady);item.append(readyControl);row.append(item)
  }
 }
 pitch.append(row);const readyCount=players.filter(p=>p.team==='red'&&!p.bot&&!p.disconnected&&p.ready).length,humanCount=players.filter(p=>p.team==='red'&&!p.bot&&!p.disconnected).length;
 const bars=el('div','wcReadyBars');bars.append(el('div','',readyCount+' OF '+humanCount+' PLAYERS READY'),el('div','','OPPOSITION READY'));pitch.append(bars);stage.append(pitch);
 if(onBack||onKickoff){const footer=el('footer','wcStageFooter');footer.append(onBack?button('← Bracket',onBack,'wcSecondary'):el('span',''),el('strong','wcGold',canKickoff?'READY FOR KICK-OFF':'WAITING FOR PLAYERS'),onKickoff?button('Kick-off →',onKickoff,'wcPrimary',!canKickoff):el('span',''));stage.append(footer)}root.append(stage)
}

export function nextWorldCupNation(nation,direction){
 const at=WORLD_CUP_NATIONS.indexOf(nation),i=at<0?0:at;
 return WORLD_CUP_NATIONS[(i+(direction<0?-1:1)+WORLD_CUP_NATIONS.length)%WORLD_CUP_NATIONS.length];
}
export function renderWorldCupNationPicker(root,nation,{host=true,online=false,traits={},onStep,onConfirm,onBack,busy=false}={}){
 if(!root)return;const selected=WORLD_CUP_NATIONS.includes(nation)?nation:WORLD_CUP_NATIONS[0];
 const stage=el('div','wcStage wcNationPickerStage');
 stage.append(header('Choose your nation','HANCOCK RACING CO. · CAR FOOTBALL WORLD CUP',online?'ONLINE CO-OP':'SINGLE PLAYER','TEAM SELECTION · 9 NATIONS'));
 const carousel=el('div','wcNationCarousel'),main=el('div','wcNationSelected');
 const left=nextWorldCupNation(selected,-1),right=nextWorldCupNation(selected,1);
 function side(n,dir){
  const pick=button(dir<0?'‹':'›',()=>onStep?.(dir),'wcNationArrow',!host||busy);
  pick.setAttribute('aria-label',dir<0?'Previous nation':'Next nation');
  const wrap=el('div','wcNationNeighbour');wrap.append(pick,worldCupFlag(n),el('small','',nationName(n)));return wrap;
 }
 carousel.append(side(left,-1));
 main.append(el('small','wcGold','REPRESENT YOUR COUNTRY'),el('h3','',nationName(selected)),worldCupFlag(selected));
 const trait=traits[selected];if(trait)main.append(el('strong','wcNationTrait',trait.label));
 main.append(el('span','wcNationIndex',(WORLD_CUP_NATIONS.indexOf(selected)+1)+' / '+WORLD_CUP_NATIONS.length));
 carousel.append(main,side(right,1));stage.append(carousel);
 const dots=el('div','wcNationDots');for(const n of WORLD_CUP_NATIONS){const dot=el('i',n===selected?'active':'');dots.append(dot)}stage.append(dots);
 const footer=el('footer','wcStageFooter wcNationFooter');
 footer.append(onBack?button(host?'‹ Back':'‹ Leave room',onBack,'wcSecondary',busy):el('span',''));
 footer.append(el('strong','wcGold',host?'WIN THREE ROUNDS TO BECOME WORLD CHAMPIONS':'WAITING FOR THE HOST TO SELECT YOUR NATION'));
 footer.append(host?button(busy?'Confirming…':'Select '+nationName(selected)+' ›',()=>onConfirm?.(selected),'wcPrimary',busy):el('span',''));
 stage.append(footer);const status=el('p','wcPickerStatus');status.id='worldCupPickerStatus';status.setAttribute('role','status');stage.append(status);root.replaceChildren(stage);
}
