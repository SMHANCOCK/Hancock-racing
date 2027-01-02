import {createEventCupRoulette} from './event-cup-roulette.js?v=1';
import {EVENT_CUP_BADGE,EVENT_CUP_ART,EVENT_CUP_TRACKS,isEventCup,cupName,cupBadge,cupArt} from './event-cup.js?v=2';
import {createOfflineCup,readOfflineCup,saveOfflineCup,clearOfflineCup,configureOfflineCup,updateOfflineCupCar,readyOfflineCup,beginOfflineCup,retryOfflineCup,advanceOfflineCup,offlineCupRoom,cupEventURL,cupHubURL} from './offline-cup.js?v=70';
import {createCupHud} from './cup-hud.js?v=21';
import {createCupEventIntro} from './cup-event-intro.js?v=22';
import {consumeCircuitContacts} from './circuit-contact.js?v=8';
import {syncRoomAccountRewards} from './account-rewards-ui.js?v=13';
import {accountToken,currentAccount,syncCircuitLaunchProgress} from './account-client.js?v=9';
import {installTournamentStyles,openTournamentPicker,renderTournamentStandings,tournamentMapName,setCupBadge,cupEventLabel,createCupResultsView,createCupEventsViewer,pendingCupPodium,openPendingCupPodium,SUNSET_CUP_BADGE} from './tournament-ui.js?v=35';
import {createTransport,normalizeOnlineCode} from './garage-transport-relay.js?v=13';
import {pushPose,samplePose} from './lan-motion.js?v=2';
import {createRaceStream,createOnlineMotion,pushOnlinePose,sampleOnlinePose,multiplayerCadence} from './online-motion.js?v=5';
export function installLAN(game){
 const $=id=>document.getElementById(id);
 const state={coneAck:0,conePending:new Map(),localCup:null,session:null,room:null,round:0,clockOffset:0,clockBestRtt:Infinity,latency:0,lastPollAt:0,connected:false,active:false,finished:false,resultsViewed:false,resultsOpenedAt:0,cupEventSeen:false,pending:false,timer:0,failures:0,epoch:0,editing:false,switching:false,finalPose:null,readyIntent:null,mode:null,view:null};
 const cupIntro=createCupEventIntro(),cupHud=createCupHud(()=>$('hud'));
 const remote=new Map(),cupResultsView=createCupResultsView(),cupEventsViewer=createCupEventsViewer();
 const tracks={sunset:{name:'SUNSET RACEWAY',art:'hancock-track-art/sunset-circuit-menu.webp?v=1'},london:{name:'METRO GRAND PRIX',art:'hancock-track-art/metro-grand-prix-menu.webp?v=1'},cliff:{name:'CLIFFHANGER',art:'hancock-track-art/cliffhanger-menu.webp?v=1'},topgear:{name:'TOP GEAR TEST TRACK',art:'hancock-track-art/topgear-test-track-menu.webp?v=1'},heathfield:{name:'HEATHFIELD STREET CIRCUIT',art:'hancock-track-art/heathfield-street-menu.webp?v=1'},motorway:{name:'MOTORWAY SURVIVAL',art:'hancock-track-art/motorway-sunset.webp'},'motorway-race':{name:'MOTORWAY RACE',art:'hancock-track-art/motorway-sunset.webp'},football:{name:'CAR FOOTBALL',art:'hancock-track-art/car-football.webp'},shuffleboard:{name:'CAR SHUFFLEBOARD',art:'hancock-track-art/shuffleboard-menu.webp?v=2'},bowling:{name:'CAR BOWLING',art:'hancock-track-art/car-bowling-menu.webp?v=1'},bombtag:{name:'BOMB TAG',art:'hancock-track-art/bomb-tag-menu.webp?v=1'}};
 const WORLD_CUP_ART='hancock-track-art/world-cup-menu.webp?v=1',WORLD_CUP_BADGE='menu-assets/world-cup-logo.webp?v=1';
 const motorwayOutline='M68 95L79 55Q81 42 93 22L104 5 M100 95L111 55Q113 42 125 22L136 5';
 const footballOutline='M28 19H152V81H28Z M90 19V81 M90 36A14 14 0 1 1 89.99 36 M28 31H46V69H28 M152 31H134V69H152';
 const roadTrack=id=>id==='motorway'||id==='motorway-race';
 const specialTrack=id=>roadTrack(id)||id==='football'||id==='shuffleboard'||id==='bowling'||id==='bombtag';
 const outlineFor=id=>id==='bombtag'?'M25 15H155V85H25Z M65 35H115V65H65Z':id==='bowling'?'M65 5H135V95H65Z M80 25L100 10L120 25Z':id==='shuffleboard'?'M65 5H135V95H65Z M65 25H135M65 40H135M65 55H135':roadTrack(id)?motorwayOutline:id==='football'?footballOutline:game.trackOutline?.(id)||'';
 const availableTracks=()=>Object.keys(tracks).filter(id=>!specialTrack(id)||state.mode==='online'&&shared);
 const raceLength=(track,laps)=>track==='bombtag'?'LAST CAR STANDING':track==='bowling'?'10 FRAMES':track==='shuffleboard'?'FIRST TO 14':track==='motorway-race'?laps+' '+(laps===1?'MILE':'MILES'):track==='motorway'?'SURVIVAL':track==='football'?'TEAM MATCH':lapName(laps);
 const circuitReady=r=>specialTrack(r.track)&&r.mode==='online'&&shared||game.track()===r.track&&game.sceneryReady();
 const trackName=id=>tracks[id]?.name||'SUNSET RACEWAY';
 // Keep the Top Gear badge inside its own artwork box, never a
 // viewport-relative pseudo-element on the entire event selector.
 function mapChoiceArt(track,id){
  const art=document.createElement('img');art.src=track.art;art.alt='';
  if(id!=='topgear')return art;
  const frame=document.createElement('span');frame.className='onlineMapArt';
  const badge=document.createElement('span');badge.className='topgearCardBadge';badge.setAttribute('aria-hidden','true');
  frame.append(art,badge);return frame;
 }

 const lapName=n=>n+' '+(n===1?'LAP':'LAPS');
 let hostSettings={track:tracks[game.track()]?game.track():'sunset',laps:3};
 const isTournament=()=>Array.isArray(hostSettings.tournamentEvents)&&hostSettings.tournamentEvents.length>=2;
 const eventCupHost=()=>hostSettings.tournamentType==='event';
 const isWorldCup=()=>hostSettings.worldCupEntry===true&&!isTournament();
 function clearWorldCupHost(){if(hostSettings.worldCupEntry){delete hostSettings.worldCupEntry;delete hostSettings.maxPlayers}}
 const eventList=(ids,laps)=>ids.map(track=>({track,laps:specialTrack(track)?1:laps}));
 const shared=window.parent!==window?window.parent.hancockLANTransport:null;const transport=shared||createTransport();let wakeLock=null;let wakePending=false;
 async function keepAwake(){if(!state.connected||document.hidden||wakePending||wakeLock&&!wakeLock.released)return;wakePending=true;try{const lock=await navigator.wakeLock?.request('screen');if(!state.connected){await lock?.release();return}wakeLock=lock}catch{}finally{wakePending=false}}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)keepAwake()});
 const dialog=document.createElement('section');dialog.id='lanDialog';dialog.hidden=true;dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.innerHTML='<div class="lanPanel"><div class="lanTop"><button id="lanBack" class="lanSecondary">← BACK</button><div class="lanHeading"><img id="lanSelectionLogo" class="lanSelectionLogo" alt="Hancock Racing Co."><small class="lanKicker">ONLINE FAMILY</small><strong id="lanTitle">MULTIPLAYER</strong></div><span id="lanBadge"><span class="lanBadgeText">PRIVATE ROOM</span><svg class="lanNetworkIcon" viewBox="0 0 72 64" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="26" y="5" width="20" height="16" rx="1"/><path d="M36 21v10M30 25h12M36 31H13v9M36 31h23v9"/><rect x="3" y="40" width="20" height="16" rx="1"/><rect x="49" y="40" width="20" height="16" rx="1"/><path d="M13 56v5M7 61h12M59 56v5M53 61h12"/></svg><svg class="lanHostNetworkIcon" viewBox="0 0 72 64" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><circle cx="36" cy="10" r="8"/><circle cx="12" cy="48" r="8"/><circle cx="60" cy="48" r="8"/><path d="M32 17 17 41M40 17l15 24M20 48h32M23 23l-4 10 9-4M49 23l4 10-9-4"/></svg></span></div><div id="lanBody"></div><p id="lanMessage" role="status"></p></div>';document.body.append(dialog);installTournamentStyles();
 const body=$('lanBody'),message=$('lanMessage'),cupRoulette=createEventCupRoulette(dialog,tracks);
 const logoSrc=document.querySelector('#menu .hancockLogo')?.getAttribute('src');if(logoSrc)$('lanSelectionLogo').src=logoSrc;
 function say(s=''){message.textContent=s}
 function page(title,html){
  cupRoulette.cancel();cupEventsViewer.close();
  const selecting=title==='MULTIPLAYER',online=true;state.view=title;setCupBadge($('lanSelectionLogo'),null,logoSrc);
  $('onlineInvite')?.remove();dialog.classList.toggle('onlineMode',online);dialog.classList.toggle('offlineCupMode',!!state.localCup);
  dialog.classList.toggle('lanSelection',selecting);dialog.classList.toggle('lanJoinScreen',title==='JOIN GAME');dialog.classList.toggle('lanHostScreen',title==='HOST GAME');dialog.classList.toggle('lanLobbyScreen',title==='RACE LOBBY');dialog.classList.toggle('lanResultsScreen',title==='RACE RESULTS');dialog.classList.toggle('shuffleTeamScreen',title==='SHUFFLEBOARD LOBBY');
  $('lanBack').hidden=title==='RACE RESULTS';$('lanBack').textContent=title==='SHUFFLEBOARD LOBBY'?'‹ LEAVE':'← BACK';dialog.querySelector('.lanKicker').textContent=title==='RACE RESULTS'?'RACE COMPLETE':'ONLINE FAMILY';
  dialog.querySelector('.lanBadgeText').textContent='PRIVATE ROOM';
  dialog.hidden=false;$('lanTitle').textContent=selecting?'SELECT HOST OR JOIN':online&&title==='HOST GAME'?'HOST ONLINE ROOM':online&&title==='JOIN GAME'?'JOIN ONLINE ROOM':title;body.innerHTML=html;decorateOnlineHeritage(title);say()
 }
 // Heritage-only layout wrappers and headings. Existing nodes/IDs, event
 // bindings, form submission, room copy, readiness and transport are unchanged.
 function decorateOnlineHeritage(title){
  const active=['MULTIPLAYER','HOST GAME','JOIN GAME','RACE LOBBY'].includes(title);
  dialog.classList.toggle('heritageOnline',active);
  if(!active)return;
  dialog.querySelector('.lanKicker').textContent='HANCOCK RACING CO. / ONLINE';
  if(title==='MULTIPLAYER'){
   body.insertAdjacentHTML('afterbegin','<div class="heritageOnlineSection"><span>PRIVATE FAMILY ROOMS</span><span class="heritageOnlinePositive">PLAY TOGETHER ONLINE</span></div>');
   body.insertAdjacentHTML('beforeend','<div class="heritageOnlineFooter"><strong>ONLINE MULTIPLAYER</strong><span>Host and guests can be on different internet connections.</span></div>');
  }else if(title==='HOST GAME'){
   const content=body.querySelector('.lanHostContent');
   content?.insertAdjacentHTML('afterbegin','<span class="heritageOnlineLabel heritageHostCircuitLabel">RACE CIRCUIT</span><span class="heritageOnlineLabel heritageHostProfileLabel">YOUR RACE PROFILE</span>');
  }else if(title==='JOIN GAME'){
   const form=$('onlineJoinForm');
   if(!form)return;
   const art=document.createElement('div');art.className='heritageJoinArt';
   const h=form.querySelector('h2'),p=form.querySelector('p:not(.onlineJoinHint)');
   if(h)art.append(h);if(p)art.append(p);
   const fields=document.createElement('div');fields.className='heritageJoinFormBody';
   for(const child of Array.from(form.children))fields.append(child);
   form.append(art,fields);
   body.insertAdjacentHTML('beforeend','<div class="heritageOnlineFooter"><strong>ONLINE MULTIPLAYER</strong><span>Enter the code shared by your host.</span></div>');
  }else if(title==='RACE LOBBY'){
   const content=body.querySelector('.lanLobbyContent');
   content?.insertAdjacentHTML('afterbegin','<span class="heritageOnlineLabel heritageLobbyCircuitLabel">CURRENT CIRCUIT</span><div class="heritageOnlineSection heritageLobbyGridLabel"><span>RACE GRID</span><span id="heritageLobbyCount"></span></div>');
   content?.insertAdjacentHTML('beforeend','<div class="heritageOnlineSection heritageLobbyFooter"><strong id="heritageLobbyReadyStatus"></strong><span>Share the private room code to invite more players.</span></div>');
  }
 }
 function button(id,fn){$(id).onclick=fn}
 async function request(action,extra={},streaming=false){
   const epoch=state.epoch,start=Date.now(),data=await (streaming&&transport.racePoll?transport.racePoll(extra):transport.request(action,extra));
   if(epoch!==state.epoch)return data;
   if(data.serverTime){const end=Date.now(),rtt=end-start,offset=data.serverTime-(start+end)/2;if(rtt+10<state.clockBestRtt||!Number.isFinite(state.clockBestRtt)){state.clockBestRtt=rtt;state.clockOffset=offset}else if(rtt<=state.clockBestRtt+65){state.clockOffset+=Math.max(-4,Math.min(4,(offset-state.clockOffset)*.12));state.clockBestRtt=Math.min(state.clockBestRtt,rtt)}if(action==='poll')state.latency=state.latency?state.latency*.8+rtt*.2:rtt}
   return data;
 }
 function profile(){return game.profile()}
 const carRow='<div class="lanCarRow"><div><i class="carPaintDot" id="lanCarPaint"></i><strong id="lanCarName"></strong></div><button id="lanChangeCar" class="lanSecondary" type="button">CHANGE CAR / COLOUR →</button></div>';
 function refreshCarRow(){const p=profile(),name=$('lanCarName'),paint=$('lanCarPaint');if(name)name.textContent=p.carName;if(paint)paint.style.background=p.color;
  const badge=$('lanJoinCarBadge'),preview=$('lanJoinCarPreview');if(!badge||!preview)return;
  const card=game.carCard?.(p.car,p.color,preview,p);if(!card)return;
  if(badge.getAttribute('src')!==card.logo)badge.src=card.logo;badge.alt=card.manufacturer;badge.dataset.brand=card.brand;
  $('lanJoinManufacturer').textContent=card.manufacturer;$('lanJoinModel').textContent=dialog.classList.contains('lanHostScreen')?p.carName.toUpperCase():card.model;
 }
 function wireCarRow(){refreshCarRow();button('lanChangeCar',editCar)}
 async function editCar(){
  if(state.localCup){if(state.editing)return;state.editing=true;updateLobby(state.room);try{const pick=await game.chooseCar(true);if(pick){updateOfflineCupCar(state.localCup,{...pick,car:pick.id});saveOfflineCup(state.localCup);state.room=offlineCupRoom(state.localCup);game.setCar(pick.id,pick.color,pick)}}finally{state.editing=false;updateLobby(state.room)}return}
  if(state.editing||state.active||state.readyIntent)return;const lobby=state.connected,epoch=state.epoch;
  state.editing=true;if(lobby)updateLobby(state.room);
  try{
   if(lobby&&state.room?.players.find(p=>p.id===state.room.you)?.ready){if(!await command('ready',{ready:false}))return;if(epoch!==state.epoch||state.active)return;}
   const roadOnly=specialTrack(lobby?state.room?.track:state.view==='HOST GAME'?hostSettings.track:null)||(lobby?state.room?.tournament?.events:isTournament()?hostSettings.tournamentEvents:[])?.some(e=>specialTrack(e.track));const pick=await game.chooseCar(roadOnly);if(!pick)return;
   if(lobby){if(epoch!==state.epoch||!state.connected||state.room.phase!=='lobby')return;await command('loadout',{car:pick.id,color:pick.color,roofColor:pick.roofColor,stripeColor:pick.stripeColor,skin:pick.skin||'',paintFinish:pick.paintFinish||'standard'})}
   else if(!state.connected)game.setCar(pick.id,pick.color,pick);
  }finally{state.editing=false;if(state.connected&&state.room?.phase==='lobby')updateLobby(state.room);else refreshCarRow()}
 }

 async function showModeChoices(){
   state.mode='online';
   page('MULTIPLAYER','<div class="lanChoices"><button id="lanHost" class="lanChoice" type="button"><svg class="lanCheckMotif" viewBox="0 0 480 300" aria-hidden="true"><g fill="currentColor"><path d="M0 152Q80 38 180 46Q218 48 245 65Q156 52 95 116Z"/><path d="M0 199Q48 143 95 116Q135 132 157 151Q65 191 0 285Z"/><path d="M95 116Q139 85 187 82L217 106Q183 122 157 151Z"/><path d="M157 151Q183 122 217 106L251 131Q218 156 193 185Z"/><path d="M187 82Q216 74 245 65L280 87Q242 94 217 106Z"/><path d="M0 299Q34 235 83 206L110 236Q78 263 57 299Z"/><path d="M83 206Q122 173 157 151L193 185Q154 208 110 236Z"/></g></svg><div class="lanChoiceContent"><svg class="lanChoiceIcon" viewBox="0 0 92 84" aria-hidden="true"><path d="M15 76 32 8" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M31 10C48 3 61 27 84 15L75 60C54 70 42 45 20 52Z" fill="currentColor"/><g fill="#bd050a"><path d="M32 12C38 10 44 12 50 15L46 27C40 24 35 22 29 24Z"/><path d="M64 20C71 22 77 20 83 17L80 30C73 33 67 33 61 30Z"/><path d="M46 27C51 30 56 32 61 32L58 45C53 44 47 41 42 38Z"/><path d="M26 37C32 35 37 36 42 38L38 49C32 47 27 47 22 50Z"/><path d="M58 45C63 48 70 48 76 45L74 58C67 61 61 61 55 57Z"/></g></svg><strong>HOST ROOM</strong><small>CREATE A PRIVATE FAMILY ROOM</small><b>SELECT →</b></div></button><button id="lanJoin" class="lanChoice" type="button"><svg class="lanCheckMotif" viewBox="0 0 480 300" aria-hidden="true"><g fill="currentColor"><path d="M0 152Q80 38 180 46Q218 48 245 65Q156 52 95 116Z"/><path d="M0 199Q48 143 95 116Q135 132 157 151Q65 191 0 285Z"/><path d="M95 116Q139 85 187 82L217 106Q183 122 157 151Z"/><path d="M157 151Q183 122 217 106L251 131Q218 156 193 185Z"/><path d="M187 82Q216 74 245 65L280 87Q242 94 217 106Z"/><path d="M0 299Q34 235 83 206L110 236Q78 263 57 299Z"/><path d="M83 206Q122 173 157 151L193 185Q154 208 110 236Z"/></g></svg><div class="lanChoiceContent"><svg class="lanChoiceIcon" viewBox="0 0 96 84" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="48" cy="23" r="17"/><path d="M21 72v-5c2-18 14-26 27-26s25 8 27 26v5M25 15a12 12 0 1 0-8 22M71 15a12 12 0 1 1 8 22M20 43C8 45 3 55 3 66M76 43c12 2 17 12 17 23"/></svg><strong>JOIN ROOM</strong><small>ENTER A FAMILY ROOM CODE</small><b>SELECT →</b></div></button></div>');
   button('lanHost',()=>path('host'));button('lanJoin',()=>path('join'));
 }
 async function open(){state.localCup=null;state.room=null;showModeChoices()}
 async function path(kind){
   state.mode='online';
   if(typeof WebSocket==='undefined'){say('This browser does not support online racing. Try Chrome or Safari.');return}
   if(kind==='host')showHost();else showOnlineJoin();
 }
 function showHost(){
   if(!availableTracks().includes(hostSettings.track))hostSettings={track:game.track(),laps:3};
   page('HOST GAME',"<div class=\"lanHostContent\"><section class=\"lanHostCircuit\"><button id=\"lanHostPickTrack\" class=\"lanHostCircuitArt\" type=\"button\" aria-label=\"Choose race circuit\"><img id=\"lanHostTrackArt\" src=\"hancock-track-art/sunset-circuit-menu.webp?v=1\" alt=\"\"><span>CHANGE CIRCUIT →</span></button><div class=\"lanHostCircuitInfo\"><h2 id=\"lanHostTrackName\">SUNSET RACEWAY</h2><div class=\"lanHostStats\"><label class=\"lanHostLaps\" for=\"lanHostLaps\"><svg viewBox=\"0 0 36 36\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m4 33 8-29c8-4 14 7 22 2l-6 19c-7 4-14-6-22-2\"/><g fill=\"currentColor\" stroke=\"none\"><path d=\"m12 4 6 2-2 6-6-2zm12 4 6 1-2 6-6-1zm-14 2 6 2-2 6-6-2zm12 4 6 1-2 6-6-1zm-8 4 6 2-2 6-6-2z\"/></g></svg><select id=\"lanHostLaps\" aria-label=\"Number of laps\"><option value=\"1\">1 LAP</option><option value=\"2\">2 LAPS</option><option value=\"3\">3 LAPS</option><option value=\"4\">4 LAPS</option><option value=\"5\">5 LAPS</option><option value=\"6\">6 LAPS</option><option value=\"7\">7 LAPS</option><option value=\"8\">8 LAPS</option><option value=\"9\">9 LAPS</option><option value=\"10\">10 LAPS</option></select></label><span><svg viewBox=\"0 0 36 36\" fill=\"currentColor\" aria-hidden=\"true\"><circle cx=\"18\" cy=\"9\" r=\"5.5\"/><circle cx=\"6\" cy=\"12\" r=\"4\"/><circle cx=\"30\" cy=\"12\" r=\"4\"/><path d=\"M10 27v-5a8 8 0 0 1 16 0v5zM0 26v-5a6 6 0 0 1 9-5c-2 3-2 7-2 10zm29 0c0-3 0-7-2-10a6 6 0 0 1 9 5v5z\"/></svg>UP TO 4 RACERS</span><span><svg viewBox=\"0 0 36 36\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.3\" stroke-linecap=\"round\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"20\" height=\"20\" rx=\"2\"/><rect x=\"13\" y=\"13\" width=\"10\" height=\"10\" rx=\"1\"/><path d=\"M12 3v5m6-5v5m6-5v5M12 28v5m6-5v5m6-5v5M3 12h5m-5 6h5m-5 6h5m20-12h5m-5 6h5m-5 6h5\"/></svg>NO AI</span></div></div></section><p class=\"lanHostHint\">Keep this screen and game open while hosting.</p><div class=\"lanJoinRacer\"><label for=\"lanName\">RACER NAME</label><input id=\"lanName\" maxlength=\"24\" autocomplete=\"nickname\" placeholder=\"Enter your racing name\"></div><div class=\"lanJoinCar\"><div class=\"lanJoinCarLabel\">SELECTED CAR</div><img id=\"lanJoinCarBadge\" class=\"lanJoinCarBadge\" alt=\"\"><div class=\"lanJoinCarIdentity\"><small id=\"lanJoinManufacturer\"></small><strong id=\"lanJoinModel\"></strong></div><canvas id=\"lanJoinCarPreview\" width=\"360\" height=\"170\" aria-label=\"Selected vehicle in your chosen colour\"></canvas><div class=\"lanJoinChange\"><button id=\"lanChangeCar\" class=\"lanSecondary\" type=\"button\">✎ CHANGE CAR / COLOUR →</button></div></div><button id=\"lanCreate\" type=\"button\"><svg viewBox=\"0 0 36 36\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m4 33 8-29c8-4 14 7 22 2l-6 19c-7 4-14-6-22-2\"/><g fill=\"currentColor\" stroke=\"none\"><path d=\"m12 4 6 2-2 6-6-2zm12 4 6 1-2 6-6-1zm-14 2 6 2-2 6-6-2zm12 4 6 1-2 6-6-1zm-8 4 6 2-2 6-6-2z\"/></g></svg><span>CREATE MATCH →</span></button></div>");
   $('lanName').value=profile().name;$('lanName').readOnly=!!currentAccount();wireCarRow();refreshHostSettings();
   if(state.mode==='online'&&!isTournament()&&!isWorldCup())$('lanCreate').querySelector('span').textContent='CREATE ROOM →';
   button('lanHostPickTrack',openTrackPicker);$('lanHostLaps').onchange=()=>{hostSettings.laps=Number($('lanHostLaps').value);if(isTournament()){hostSettings.tournamentEvents=eventList(hostSettings.tournamentEvents.map(e=>e.track),hostSettings.laps);refreshHostSettings()}};
   button('lanCreate',()=>enter('host',{...profile(),...hostSettings,name:$('lanName').value.trim(),mode:'online'}));
 }
 function refreshHostSettings(){
   $('lanHostTrackName').textContent=isTournament()?cupName(hostSettings).toUpperCase()+' · '+hostSettings.tournamentEvents.length+' EVENTS':isWorldCup()?'CAR FOOTBALL WORLD CUP':trackName(hostSettings.track);$('lanHostPickTrack').classList.toggle('sunsetCupHost',isTournament()&&!eventCupHost());$('lanHostPickTrack').classList.toggle('eventCupHost',eventCupHost());$('lanHostPickTrack').classList.toggle('worldCupHost',isWorldCup());$('lanHostPickTrack').classList.toggle('topgearSelected',!isTournament()&&!isWorldCup()&&hostSettings.track==='topgear');$('lanHostTrackArt').src=isTournament()?cupBadge(hostSettings):isWorldCup()?WORLD_CUP_BADGE:tracks[hostSettings.track].art;$('lanHostTrackArt').alt=isTournament()?cupName(hostSettings)+' tournament logo':isWorldCup()?'World Cup tournament logo':trackName(hostSettings.track);
   const motorway=roadTrack(hostSettings.track),distanceRace=hostSettings.track==='motorway-race',football=hostSettings.track==='football',shuffleboard=hostSettings.track==='shuffleboard',bowling=hostSettings.track==='bowling',special=specialTrack(hostSettings.track),laps=$('lanHostLaps');
   if(special&&!isTournament()&&!distanceRace)hostSettings.laps=1;if(distanceRace&&![1,3,5].includes(hostSettings.laps))hostSettings.laps=3;if((special||isTournament()&&hostSettings.tournamentEvents.some(e=>specialTrack(e.track)))&&profile().car==='original'){game.setCar('fiesta','#c9ad16');refreshCarRow()}
   for(const option of laps.options){const n=Number(option.value);option.hidden=distanceRace&&![1,3,5].includes(n);option.disabled=option.hidden;option.textContent=distanceRace?n+' '+(n===1?'MILE':'MILES'):lapName(n)}laps.value=String(hostSettings.laps);laps.options[0].textContent=hostSettings.track==='bombtag'?'LAST CAR STANDING':bowling?'10 FRAMES':shuffleboard?'FIRST TO 14':distanceRace?'1 MILE':!isTournament()&&motorway?'ENDLESS SURVIVAL':!isTournament()&&football?'TEAM MATCH':'1 LAP';laps.disabled=special&&!isTournament()&&!distanceRace;laps.setAttribute('aria-label',distanceRace?'Race distance':'Number of laps');
   const players=body.querySelector('.lanHostStats>span:nth-of-type(1)');if(players?.lastChild?.nodeType===3)players.lastChild.textContent=isWorldCup()?'UP TO 2 TEAMMATES':'UP TO 4 RACERS';
   const ai=body.querySelector('.lanHostStats>span:last-child');if(ai?.lastChild?.nodeType===3)ai.lastChild.textContent=motorway?'LIVE TRAFFIC':football?'TEAM PLAY + AI':bowling||hostSettings.track==='bombtag'?'AI FILL':'NO AI';
   if(eventCupHost()){laps.disabled=true;laps.options[0].textContent='3 RANDOM EVENTS';laps.value='1';body.querySelector('.lanHostHint').textContent='Three different party events drawn randomly when the lobby is created.';body.querySelector('#lanHostPickTrack span').textContent='CHANGE CUP →';body.querySelector('.heritageHostCircuitLabel').textContent='EVENT CUP TOURNAMENT';$('lanCreate').querySelector('span').textContent='CREATE EVENT CUP →';return}
   if(isTournament()){body.querySelector('.lanHostHint').textContent='Sunset Cup: '+hostSettings.tournamentEvents.map(e=>tournamentMapName(e.track)).join(' → ')+' · '+hostSettings.laps+' laps per circuit.';body.querySelector('#lanHostPickTrack span').textContent='EDIT CUP EVENTS →';body.querySelector('.heritageHostCircuitLabel').textContent='SUNSET CUP TOURNAMENT';$('lanCreate').querySelector('span').textContent='CREATE SUNSET CUP →';return}
   if(isWorldCup()){body.querySelector('.lanHostHint').textContent='World Cup: two human teammates, elite AI opponents, three knockout rounds. Choose your nation in the team lobby.';body.querySelector('#lanHostPickTrack span').textContent='CHANGE EVENT →';body.querySelector('.heritageHostCircuitLabel').textContent='WORLD CUP TOURNAMENT';$('lanCreate').querySelector('span').textContent='CREATE WORLD CUP →';laps.options[0].textContent='3 KNOCKOUT ROUNDS';return}
   body.querySelector('#lanHostPickTrack span').textContent='CHANGE CIRCUIT →';body.querySelector('.heritageHostCircuitLabel').textContent='RACE CIRCUIT';$('lanCreate').querySelector('span').textContent='CREATE ROOM →';
   if(state.mode==='online')body.querySelector('.lanHostHint').textContent=hostSettings.track==='bombtag'?'Pass the ticking bomb by bumping another car. Last car standing wins. Empty slots are filled by AI.':bowling?'Drive into the bowling ball for ten frames in concurrent lanes. Empty slots are filled by AI.':shuffleboard?'Drive into the puck! Impact speed, angle and spin decide each shot. Knock rival pucks off, first to 14 wins. For three or four players, choose your teams in the next lobby.':distanceRace?'First to the selected distance wins. Traffic impacts cause a severe speed loss. Rotate to portrait to race.':motorway?'Race side by side. Avoid shared traffic; one crash eliminates you. Slipstream rivals and earn 1.5× overtake points while leading. Highest points wins. Rotate to portrait to race.':football?'Ready up with your family, then enter the Car Football team lobby. Choose teams and match length there. Your room code stays the same.':'Share your private room code after creating the room. Keep this game open.';

 }
 function openTrackPicker(){
  if(state.pending||$('lanTrackPicker'))return;
  const picker=document.createElement('div');picker.id='lanTrackPicker';picker.setAttribute('role','dialog');picker.setAttribute('aria-modal','true');picker.setAttribute('aria-label','Choose multiplayer map');
  picker.innerHTML='<div class="lanTrackPickerPanel"><div class="lanTrackPickerHeader"><img class="heritageMapLogo" alt="HANCOCK Racing Co."><div><small>HANCOCK RACING CO. / MULTIPLAYER</small><strong>SELECT MAP</strong></div><button id="lanCloseTrackPicker" class="lanSecondary" type="button">← BACK</button></div><div id="lanTrackChoices"></div></div>';
  if(logoSrc)picker.querySelector('.heritageMapLogo').src=logoSrc;
  body.append(picker);
  const close=()=>{picker.remove();$('lanHostPickTrack')?.focus()};
  $('lanCloseTrackPicker').onclick=close;
  const raceTitle=document.createElement('h3');raceTitle.className='hrc-map-group-title';raceTitle.textContent='INDIVIDUAL EVENTS';$('lanTrackChoices').append(raceTitle);
  for(const id of availableTracks()){
   const track=tracks[id];const btn=document.createElement('button');btn.type='button';btn.className='lanTrackChoice';btn.dataset.track=id;btn.setAttribute('aria-pressed',String(!isTournament()&&!isWorldCup()&&id===hostSettings.track));
   const art=mapChoiceArt(track,id);
   const label=document.createElement('strong');label.textContent=track.name;btn.append(art,label);$('lanTrackChoices').append(btn);
   btn.onclick=()=>{clearWorldCupHost();delete hostSettings.tournamentEvents;delete hostSettings.tournamentType;if(id==='motorway-race'&&hostSettings.track!==id)hostSettings.laps=3;hostSettings.track=id;refreshHostSettings();close()};
  }
  if(shared){
   const choices=$('lanTrackChoices'),cup=document.createElement('button');const cupTitle=document.createElement('h3');cupTitle.className='hrc-map-group-title';cupTitle.textContent='CUPS & TOURNAMENTS';choices.append(cupTitle);cup.type='button';cup.className='lanTrackChoice hrc-tour-option';cup.dataset.track='tournament';cup.setAttribute('aria-pressed',String(isTournament()&&!eventCupHost()));cup.setAttribute('aria-label','Sunset Cup tournament');cup.innerHTML='<img src="menu-assets/sunset-cup-logo.svg?v=2" alt="Sunset Cup"><strong>SUNSET CUP</strong><small>Multiplayer tournament · choose your events and compete for the cup</small>';choices.append(cup);
   cup.onclick=()=>{picker.querySelector('.lanTrackPickerHeader strong').textContent='SUNSET CUP EVENTS';openTournamentPicker(choices,{selected:hostSettings.tournamentEvents,onApply:ids=>{clearWorldCupHost();delete hostSettings.tournamentType;if(!isTournament()&&specialTrack(hostSettings.track))hostSettings.laps=3;hostSettings.tournamentEvents=eventList(ids,hostSettings.laps);hostSettings.track=ids[0];refreshHostSettings();close()}});choices.style.setProperty('display','block','important')};
   const ec=document.createElement('button');ec.type='button';ec.className='lanTrackChoice hrc-tour-option eventCupOption';ec.dataset.track='event-cup';ec.setAttribute('aria-pressed',String(eventCupHost()));ec.setAttribute('aria-label','Event Cup tournament');ec.innerHTML='<img src="'+EVENT_CUP_BADGE+'" alt="Event Cup"><strong>EVENT CUP</strong><small>Three random party games · overall points</small>';choices.append(ec);
   ec.onclick=()=>{clearWorldCupHost();Object.assign(hostSettings,{tournamentType:'event',tournamentEvents:eventList(EVENT_CUP_TRACKS.slice(0,3),1),track:'football',laps:1});refreshHostSettings();close()};
   const wc=document.createElement('button');wc.type='button';wc.className='lanTrackChoice hrc-tour-option worldCupOption';wc.dataset.track='world-cup';wc.setAttribute('aria-pressed',String(isWorldCup()));wc.setAttribute('aria-label','Car Football World Cup');wc.innerHTML='<img src="'+WORLD_CUP_BADGE+'" alt="World Cup"><strong>WORLD CUP</strong><small>2-player co-op · three knockout rounds against elite AI</small>';choices.append(wc);
   wc.onclick=()=>{delete hostSettings.tournamentEvents;delete hostSettings.tournamentType;Object.assign(hostSettings,{track:'football',laps:1,worldCupEntry:true,maxPlayers:2});refreshHostSettings();close()};
  }
  $('lanCloseTrackPicker').focus();
 }
 function showOnlineJoin(){
  page('JOIN GAME','<form id="onlineJoinForm" class="onlineJoinForm"><h2>PRIVATE FAMILY ROOM</h2><p>Enter the 8-character room code from the host.</p><div class="onlineJoinFields"><label for="onlineRoomCode">ROOM CODE<input id="onlineRoomCode" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD-EFGH" required></label><label for="lanName">RACER NAME<input id="lanName" maxlength="24" autocomplete="nickname" placeholder="Your racing name" required></label></div><button id="onlineJoinSubmit" type="submit">JOIN ROOM →</button><p class="onlineJoinHint">Host and guests can be on different internet connections.</p></form>');
  $('lanName').value=profile().name||'';$('lanName').readOnly=!!currentAccount();
  $('onlineJoinForm').addEventListener('submit',e=>{
   e.preventDefault();if(state.pending||state.editing)return;
   const code=normalizeOnlineCode($('onlineRoomCode').value),name=currentAccount()?.username||$('lanName').value.trim().slice(0,24);
   if(!code){say('Enter the eight letters or numbers from the host’s room code.');$('onlineRoomCode').focus();return}
   if(!name){say('Enter your racer name.');$('lanName').focus();return}
   game.rememberRacerName?.(name);enter('join',{...profile(),name,code,mode:'online'});
  });
 }
 async function enter(action,data){
  const signedIn=currentAccount();if(signedIn?.username)data={...data,name:signedIn.username};
  if(state.pending||state.editing)return;if(!data.name){say('Enter your racer name.');return}
  data={...data,mode:'online'};const online=true,onlineJoin=action==='join';state.mode='online';
  if(!onlineJoin){
   if(!availableTracks().includes(data.track)||!Number.isInteger(data.laps)||data.laps<1||data.laps>10){say('Choose a valid circuit and lap count.');return}
   if(!specialTrack(data.track)&&game.track()!==data.track){say('Loading '+trackName(data.track)+'…');game.reloadForLAN(action,data);return}
  }else if(!normalizeOnlineCode(data.code)){say('Enter the eight-character room code.');return}
  const epoch=++state.epoch;state.pending=true;const submit=$('onlineJoinSubmit')||$('lanCreate');if(submit)submit.disabled=true;
  say(action==='host'?'Creating match…':'Connecting to the host…');
  try{
   const token=accountToken();const r=await request(action,{...data,...(token?{accountToken:token}:{}),eventCupVersion:1,bombTagVersion:8,bowlingVersion:17,shuffleboardVersion:9,motorwayRaceVersion:1,motorwayProtocol:2,motorwayBonusVersion:1,motorwayDraftVersion:2,motorwayContactVersion:2,motorwayCatchupVersion:1,circuitContactVersion:1,circuitAssistVersion:1,circuitFinishView:1,topgearCircuit:1,heathfieldCircuit:4,dunsfoldConeVersion:1,heathfieldConeVersion:1,rosterVersion:13,footballHandoff:shared?1:0,footballTeamColourVersion:3,tournamentProtocol:shared?1:0});if(epoch!==state.epoch)return;
   // A late join to the same private room code may land directly in the
   // football team lobby. Keep the already-open shell connection intact.
   if(r.integrated===true&&r.footballProtocol===1){
    if(!shared){await transport.request('leave');say('Open the main game link to join Car Football.');return}
    state.mode='online';state.session={code:r.code};state.connected=true;state.failures=0;state.room=r;consume(r);return
   }
   // Standalone test pages cannot keep a peer connection across circuit reloads.
   if(onlineJoin&&!shared&&specialTrack(r.track)){await transport.request('leave');say('Open the main game link to join this room.');return}
   if(onlineJoin&&!shared&&game.track()!==r.track){await transport.request('leave');if(epoch===state.epoch)game.reloadForLAN('join',{...data,track:r.track,laps:r.laps});return}
   state.mode=r.mode==='online'?'online':'lan';state.session={code:r.code};state.connected=true;state.failures=0;state.room=r;state.finished=false;if(r.phase!=='shuffle-lobby')showLobby(r);consume(r);keepAwake();schedule()
  }catch(e){if(epoch===state.epoch)say(e.message)}
  finally{if(epoch===state.epoch){state.pending=false;if(submit?.isConnected)submit.disabled=false}}
 }
 function renderPlayers(r,results=false){
   const list=$('lanPlayers');if(!list)return;const me=r.you;const items=results?[...r.players].sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||(b.state?.progress??0)-(a.state?.progress??0)):r.players;
   list.replaceChildren();for(const [i,p] of items.entries()){const row=document.createElement('div');row.className='lanPlayer';const color=document.createElement('i');color.style.background=p.color;const name=document.createElement('strong');name.textContent=(results?(i+1)+'. ':'')+p.name+(p.id===me?' (YOU)':'');const car=document.createElement('small');car.textContent=game.carName(p.car);const status=document.createElement('b');status.className=p.ready?'ready':'';status.textContent=results?(p.finish!==null?game.format(p.finish/1000):'RACING'):(p.host?'HOST · ':'')+(p.ready?'READY':'NOT READY');row.append(color,name,car,status);list.append(row)}
 }
 // Keep the physical button and its children stable between lobby polls. Safari can
 // suppress the synthesized click if the touched element changes mid-gesture.
 function putText(el,value){if(el&&el.textContent!==String(value))el.textContent=String(value)}
 function putAttr(el,name,value){if(el.getAttribute(name)!==String(value))el.setAttribute(name,String(value))}
 function wireReadyButton(button){
  let finger=null,ignoreClickUntil=0;
  button.addEventListener('touchstart',e=>{
   const t=e.changedTouches[0];finger=!button.disabled&&e.touches.length===1&&t?{id:t.identifier,x:t.clientX,y:t.clientY}:null;
  },{passive:true});
  button.addEventListener('touchmove',e=>{
   if(!finger)return;
   const t=Array.from(e.touches).find(t=>t.identifier===finger.id);
   if(!t||e.touches.length!==1||Math.hypot(t.clientX-finger.x,t.clientY-finger.y)>16)finger=null;
  },{passive:true});
  button.addEventListener('touchcancel',()=>{finger=null},{passive:true});
  button.addEventListener('touchend',e=>{
   const f=finger;finger=null;if(!f||button.disabled||e.touches.length)return;
   const t=Array.from(e.changedTouches).find(t=>t.identifier===f.id);
   if(!t||Math.hypot(t.clientX-f.x,t.clientY-f.y)>16)return;
   const r=button.getBoundingClientRect();
   if(t.clientX<r.left||t.clientX>r.right||t.clientY<r.top||t.clientY>r.bottom)return;
   if(e.cancelable)e.preventDefault(); // Suppress the follow-up synthetic click.
   ignoreClickUntil=performance.now()+700;toggleReady();
  },{passive:false});
  button.addEventListener('click',e=>{
   if(e.detail!==0&&performance.now()<ignoreClickUntil){e.preventDefault();return}
   toggleReady();
  });
 }
 function toggleReady(){
  const r=state.room;
  if(state.localCup){if(state.editing)return;const p=state.localCup.players[0];readyOfflineCup(state.localCup,!p.ready);saveOfflineCup(state.localCup);state.room=offlineCupRoom(state.localCup);updateLobby(state.room);return}
  if(state.editing||state.readyIntent||!state.connected||state.switching||!r||r.phase!=='lobby')return;
  const p=r.players.find(p=>p.id===r.you);if(!p)return;
  // A single tap queues readiness while circuit assets finish loading; never
  // mark a player ready on the host before their local circuit is ready.
  state.readyIntent={epoch:state.epoch,ready:!p.ready,track:r.track,laps:r.laps,sending:false};
  if(!p.ready&&!circuitReady(r))say('Loading circuit. You will be marked ready automatically.');
  else say('Updating ready status…');
  updateLobby(r);
 }
 function flushReadyIntent(r){
  const intent=state.readyIntent;
  if(!intent||intent.sending)return;
  if(intent.epoch!==state.epoch||!state.connected||r.phase!=='lobby'||intent.track!==r.track||intent.laps!==r.laps){
   state.readyIntent=null;say('Race settings changed. Please tap Ready again.');updateLobby(r);return;
  }
  if(intent.ready&&!circuitReady(r))return;
  intent.sending=true;say('Updating ready status…');renderLobbyPlayers(r);
  command('ready',{ready:intent.ready,track:r.track,laps:intent.laps}).then(ok=>{
   if(state.readyIntent!==intent||intent.epoch!==state.epoch)return;
   state.readyIntent=null;
   if(ok)say();
   if(state.connected&&state.room?.phase==='lobby')updateLobby(state.room);
  }).catch(e=>{
   if(state.readyIntent!==intent||intent.epoch!==state.epoch)return;
   state.readyIntent=null;say(e?.message||'Could not update Ready. Please try again.');
   if(state.connected&&state.room?.phase==='lobby')updateLobby(state.room);
  });
 }
 function renderLobbyPlayers(r){
  const list=$('lanPlayers'),keep=new Set();if(!list)return;const roster=[...r.players,...(r.partyBots||[])],totalSlots=r.partyBots?4:(r.maxPlayers||4),slotCount=String(totalSlots);if(list.style.getPropertyValue('--lan-slot-count')!==slotCount)list.style.setProperty('--lan-slot-count',slotCount);
  for(let slot=0;slot<totalSlots;slot++){
   const p=roster.find(p=>p.slot===slot),key=p?p.id:'open-'+slot;keep.add(key);
   let row=Array.from(list.children).find(el=>el.dataset.player===key);
   if(!row){
    row=document.createElement('div');row.dataset.player=key;row.className='lanLobbyPlayer';
    if(!p){row.classList.add('isEmpty');row.innerHTML='<span class="lanLobbyPlace">'+(slot+1)+'</span><span class="lanLobbyEmpty">WAITING FOR RACER</span>'}
    else{
     row.innerHTML='<span class="lanLobbyPlace"></span><strong class="lanLobbyRacer"><span class="lanLobbyName"></span><small class="lanLobbyHostTag"></small></strong><img class="lanLobbyBrand" alt=""><span class="lanLobbyModel"></span><canvas class="lanLobbyCarPreview" width="360" height="180" aria-label="Player vehicle"></canvas><div class="lanLobbyReadyWrap"></div>';
     const status=document.createElement(p.id===r.you?'button':'span');status.className='lanLobbyReady';if(p.id===r.you){status.id='lanReady';status.type='button';wireReadyButton(status)}
     status.innerHTML='<i aria-hidden="true"></i><span></span>';row.querySelector('.lanLobbyReadyWrap').append(status);
    }
    list.append(row);
   }
   if(p){
    const own=p.id===r.you;row.classList.toggle('isHost',p.host);row.classList.toggle('isYou',own);
    putText(row.querySelector('.lanLobbyPlace'),slot+1);putText(row.querySelector('.lanLobbyName'),p.name);
    putText(row.querySelector('.lanLobbyHostTag'),state.localCup?(own?' (YOU)':''):p.host?' (HOST)':own?' (YOU)':'');
    const signature=p.car+'|'+p.color+'|'+(p.roofColor||'')+'|'+(p.stripeColor||'')+'|'+(p.skin||'')+'|'+(p.paintFinish||'standard');
    if(row.dataset.loadout!==signature){
     const card=game.carCard?.(p.car,p.color,row.querySelector('canvas'),p),badge=row.querySelector('.lanLobbyBrand');
     if(card){badge.src=card.logo;badge.alt=card.manufacturer;badge.dataset.brand=card.brand;row.querySelector('.lanLobbyModel').textContent=card.model}
     else row.querySelector('.lanLobbyModel').textContent=game.carName(p.car);
     row.dataset.loadout=signature;
    }
    const status=row.querySelector('.lanLobbyReady'),intent=own?state.readyIntent:null;
    status.classList.toggle('ready',p.ready);status.classList.toggle('readyPending',!!intent);
    const label=p.bot?'AI READY':intent?(intent.sending?'SAVING…':'LOADING…'):p.ready?'READY':own?'READY UP':'NOT READY';
    putText(status.querySelector('span'),label);
    if(own){const disabled=state.editing||!!intent;if(status.disabled!==disabled)status.disabled=disabled;
     putAttr(status,'aria-busy',!!intent);putAttr(status,'aria-pressed',p.ready);
     putAttr(status,'aria-label',intent?label:p.ready?'Cancel ready status':'Mark yourself ready');
     const title=intent?label:p.ready?'Tap to cancel ready':'Tap to mark ready';if(status.title!==title)status.title=title;
    }
   }
  }
  for(const row of Array.from(list.children))if(!keep.has(row.dataset.player))row.remove();
  for(let slot=0;slot<totalSlots;slot++){const key=roster.find(p=>p.slot===slot)?.id||'open-'+slot;const row=Array.from(list.children).find(el=>el.dataset.player===key);if(row&&list.children[slot]!==row)list.insertBefore(row,list.children[slot]||null)}
 }
 function openTournamentLobbySettings(room,draft={}){
  if(!room.host||(!shared&&!state.localCup)||$('lanLobbySettings')||state.pending)return;
  const panel=document.createElement('div');panel.id='lanLobbySettings';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.innerHTML='<div class="lanLobbySettingsPanel" style="height:auto;overflow:auto;display:block"><header class="lanLobbySettingsHead"><h2>SUNSET CUP EVENTS</h2><button id="lanCloseLobbySettings" class="lanSecondary" type="button">← BACK</button></header><div id="tournamentLobbyPicker"></div><p id="lanSettingsNotice" role="status"></p></div>';
  body.append(panel);$('lanCloseLobbySettings').onclick=()=>{panel.remove();if(draft.onBack)draft.onBack();else $('lanRaceSettings')?.focus()};
  if(isEventCup(room.tournament)){panel.querySelector('h2').textContent='EVENT CUP';const dest=$('tournamentLobbyPicker');const p=document.createElement('p');p.textContent='Three different mystery events. The next event is revealed before each lobby.';dest.append(p);const cancel=document.createElement('button');cancel.textContent='CANCEL TOURNAMENT';cancel.onclick=async()=>{if(await command('tournament-config',{events:[]}))panel.remove()};dest.append(cancel);return}
  const chosen=room.tournament?.events;const laps=draft.laps??(chosen?.find(e=>!specialTrack(e.track))?.laps||(!specialTrack(room.track)?room.laps:3));
  openTournamentPicker($('tournamentLobbyPicker'),{selected:chosen,onApply:async ids=>{const ok=await command('tournament-config',{events:eventList(ids,laps),maxPlayers:draft.maxPlayers??room.maxPlayers});if(ok)panel.remove();else if($('lanSettingsNotice'))$('lanSettingsNotice').textContent=message.textContent||'Could not configure tournament.'}});if(room.tournament?.phase==='setup'){const cancel=document.createElement('button');cancel.type='button';cancel.textContent='CANCEL TOURNAMENT';cancel.style.cssText='min-height:38px;margin-top:5px;border:1px solid #b6aa96;background:#eee5d8;color:#28231e;font:bold 12px system-ui;border-radius:5px;padding:7px';cancel.onclick=async()=>{if(await command('tournament-config',{events:[]}))panel.remove()};$('tournamentLobbyPicker').append(cancel)}$('lanCloseLobbySettings').focus();
 }
 function openLobbySettings(draft={}){
  if(state.room?.tournament?.phase==='setup'){openTournamentLobbySettings(state.room);return}
  if(state.editing||state.readyIntent||$('lanLobbySettings')||!state.room||state.room.phase!=='lobby')return;
  const room=state.room,panel=document.createElement('div');panel.id='lanLobbySettings';panel.className='lanLobbyMapPicker';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Race settings');
  const flag='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linejoin="round" aria-hidden="true"><path d="M5 37 13 5c8-5 15 8 23 1l-6 22c-8 4-15-8-23-2"/><g fill="currentColor" stroke="none"><path d="m13 5 6 2-2 6-6-2zm12 4 6 1-2 6-6-1zm-9 5 6 2-2 6-6-2zm12 5 5-1-2 6-5 1z"/></g></svg>';
  const people='<svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><circle cx="20" cy="10" r="6"/><circle cx="6" cy="14" r="4.5"/><circle cx="34" cy="14" r="4.5"/><path d="M10 33v-7a10 10 0 0 1 20 0v7zM0 31v-6a7 7 0 0 1 9-6c-2 3-3 7-3 12zm34 0c0-5-1-9-3-12a7 7 0 0 1 9 6v6z"/></svg>';
  const chip='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><rect x="8" y="8" width="24" height="24" rx="4"/><rect x="14" y="14" width="12" height="12" rx="2"/><path d="M12 3v5m8-5v5m8-5v5M12 32v5m8-5v5m8-5v5M3 12h5m-5 8h5m-5 8h5m24-16h5m-5 8h5m-5 8h5"/></svg>';
  panel.innerHTML='<div class="lanLobbySettingsPanel"><div class="lanSettingsLogo"><img alt="Hancock Racing Co."></div><header class="lanLobbySettingsHead"><h2>RACE SETTINGS</h2><button id="lanCloseLobbySettings" class="lanSecondary" type="button">← BACK</button></header><div id="lanLobbyConfig"><section class="lanSettingsCircuit"><h3>INDIVIDUAL EVENTS</h3><div id="lanLobbyMapChoices" class="lanLobbyMapChoices" role="group" aria-label="Select race map"></div></section><section class="lanSettingsOptions"><div class="lanSettingsOption">'+flag+'<strong>NUMBER OF LAPS</strong><div class="lanSettingsStepper"><button id="lanLapsDown" aria-label="Fewer laps" type="button">−</button><b id="lanSettingsLaps"></b><button id="lanLapsUp" aria-label="More laps" type="button">+</button></div></div><div class="lanSettingsOption">'+people+'<strong>MAX PLAYERS</strong><div class="lanSettingsStepper"><button id="lanMaxDown" aria-label="Fewer players" type="button">−</button><b id="lanSettingsMax"></b><button id="lanMaxUp" aria-label="More players" type="button">+</button></div></div><div class="lanSettingsOption">'+chip+'<strong>AI DRIVERS</strong><div class="lanSettingsAI" aria-label="AI racers are off for circuit races"><span>OFF</span><button type="button" disabled title="Circuit races are human-only">ON</button></div></div></section></div><footer class="lanSettingsFooter"><p id="lanSettingsNotice" role="status"></p><button id="lanApplyConfig" type="button">'+flag+' APPLY SETTINGS →</button></footer></div>';
  body.append(panel);panel.querySelector('.lanSettingsLogo img').src=$('lanSelectionLogo').src;
  const close=()=>{panel.remove();$('lanRaceSettings')?.focus()};$('lanCloseLobbySettings').onclick=close;
  const ids=availableTracks();if(tracks[room.track]&&!ids.includes(room.track))ids.push(room.track);
  let index=Math.max(0,ids.indexOf(draft.track||room.track)),laps=draft.laps??room.laps,maxPlayers=draft.maxPlayers??room.maxPlayers??4,worldCupSelected=draft.worldCupEntry??room.worldCupEntry===true;
  const choices=$('lanLobbyMapChoices'),canTrack=room.host&&!!shared;
  const events=document.createElement('div');events.className='lanLobbyEventGrid';choices.append(events);
  for(const [i,id] of ids.entries()){
   const track=tracks[id],card=document.createElement('button');card.type='button';card.className='lanLobbyMapCard';card.dataset.track=id;card.disabled=!canTrack;
   const art=mapChoiceArt(track,id);const label=document.createElement('strong');label.textContent=track.name;card.append(art,label);events.append(card);
   card.addEventListener('click',()=>{if(!canTrack)return;worldCupSelected=false;if(id==='motorway-race'&&ids[index]!==id)laps=3;index=i;render()});
  }
  if(shared){const cupTitle=document.createElement('h3');cupTitle.className='hrc-map-group-title';cupTitle.textContent='CUPS & TOURNAMENTS';choices.append(cupTitle);const cups=document.createElement('div');cups.className='lanLobbyCupGrid';choices.append(cups);const cup=document.createElement('button');cup.type='button';cup.id='lanCreateTournamentInLobby';cup.className='lanLobbyMapCard lanLobbyCupCard';cup.dataset.track='tournament';cup.disabled=!canTrack;cup.setAttribute('aria-label','Sunset Cup tournament');cup.innerHTML='<img src="menu-assets/sunset-cup-logo.svg?v=2" alt="Sunset Cup"><span><strong>SUNSET CUP</strong><small>Multiplayer tournament · choose your events</small></span>';cups.append(cup);
   cup.onclick=()=>{if(!canTrack)return;const settings={track:ids[index],laps,maxPlayers,worldCupEntry:worldCupSelected};panel.remove();openTournamentLobbySettings(room,{laps: specialTrack(room.track)&&specialTrack(ids[index])?3:laps,maxPlayers,onBack:()=>openLobbySettings(settings)})};
   const ec=document.createElement('button');ec.type='button';ec.className='lanLobbyMapCard lanLobbyCupCard eventCupOption';ec.dataset.track='event-cup';ec.disabled=!canTrack;ec.setAttribute('aria-label','Event Cup tournament');ec.innerHTML='<img src="'+EVENT_CUP_BADGE+'" alt="Event Cup"><span><strong>EVENT CUP</strong><small>Three random party games</small></span>';cups.append(ec);ec.onclick=async()=>{if(!ec.disabled&&await command('tournament-config',{tournamentType:'event',maxPlayers}))close()};
   const wc=document.createElement('button');wc.type='button';wc.className='lanLobbyMapCard lanLobbyCupCard worldCupOption';wc.dataset.track='world-cup';wc.disabled=!canTrack||room.players.length>2;wc.setAttribute('aria-label','Car Football World Cup');wc.innerHTML='<img src="'+WORLD_CUP_BADGE+'" alt="World Cup"><span><strong>WORLD CUP</strong><small>'+(room.players.length>2?'Available for up to two human teammates':'2-player co-op · elite AI knockout tournament')+'</small></span>';cups.append(wc);
   wc.onclick=()=>{if(wc.disabled)return;worldCupSelected=true;index=ids.indexOf('football');maxPlayers=2;render()};
  }
  function render(){const id=ids[index];
   const distanceRace=id==='motorway-race';if(distanceRace&&![1,3,5].includes(laps))laps=3;panel.querySelector('.lanSettingsOption strong').textContent=distanceRace?'RACE DISTANCE':'NUMBER OF LAPS';$('lanSettingsLaps').textContent=id==='bombtag'?'LAST CAR STANDING':id==='bowling'?'10 FRAMES':id==='shuffleboard'?'FIRST TO 14':distanceRace?laps+' '+(laps===1?'MILE':'MILES'):worldCupSelected?'3 ROUNDS':id==='football'?'TEAM MATCH':id==='motorway'?'ENDLESS':lapName(laps);$('lanSettingsMax').textContent=maxPlayers;
   for(const card of choices.querySelectorAll('[data-track]:not(.lanLobbyCupCard)'))card.setAttribute('aria-pressed',String(!worldCupSelected&&card.dataset.track===id));
   choices.querySelector('[data-track="world-cup"]')?.setAttribute('aria-pressed',String(worldCupSelected));
   $('lanLapsDown').disabled=!room.host||specialTrack(id)&&!distanceRace||laps<=1;$('lanLapsUp').disabled=!room.host||specialTrack(id)&&!distanceRace||laps>=(distanceRace?5:10);$('lanMaxDown').disabled=!room.host||maxPlayers<=Math.max(2,state.room?.players.length||2);$('lanMaxUp').disabled=!room.host||worldCupSelected||maxPlayers>=4;
  }
  $('lanLapsDown').onclick=()=>{laps=Math.max(1,laps-(ids[index]==='motorway-race'?2:1));render()};$('lanLapsUp').onclick=()=>{laps=Math.min(ids[index]==='motorway-race'?5:10,laps+(ids[index]==='motorway-race'?2:1));render()};
  $('lanMaxDown').onclick=()=>{maxPlayers=Math.max(Math.max(2,state.room.players.length),maxPlayers-1);render()};$('lanMaxUp').onclick=()=>{maxPlayers=Math.min(4,maxPlayers+1);render()};
  $('lanSettingsNotice').textContent=!room.host?'Only the host can change race settings.':!shared?'Use the main game link to change circuits.':'Car Football and three or four-player Shuffleboard open a team lobby after everyone is ready.';
  if(!room.host){$('lanApplyConfig').hidden=true}else $('lanApplyConfig').onclick=async()=>{const b=$('lanApplyConfig');b.disabled=true;const ok=await command('config',{track:ids[index],laps:ids[index]==='motorway-race'?laps:specialTrack(ids[index])?1:laps,maxPlayers,worldCupEntry:worldCupSelected});if(ok)close();else if(b.isConnected){b.disabled=false;$('lanSettingsNotice').textContent=message.textContent||'Unable to apply settings.'}};
  render();$('lanCloseLobbySettings').focus();
 }
 function displayRoomCode(r){return r.code.slice(0,4)+'-'+r.code.slice(4)}
 function showInvite(r){
  if(state.mode!=='online'||!normalizeOnlineCode(r.code))return;
  const invite=document.createElement('button');invite.id='onlineInvite';invite.type='button';invite.className='onlineLobbyInvite';
  invite.innerHTML='<small id="onlineCopyLabel">COPY ROOM CODE</small><strong></strong><span id="onlinePing"></span>';invite.querySelector('strong').textContent=displayRoomCode(r);
  invite.setAttribute('aria-label','Copy online room code '+displayRoomCode(r));$('lanBadge').append(invite);
  invite.addEventListener('click',async()=>{
   try{
    if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
    await navigator.clipboard.writeText(displayRoomCode(r));if(invite.isConnected){putText($('onlineCopyLabel'),'COPIED!');setTimeout(()=>{if(invite.isConnected)putText($('onlineCopyLabel'),'COPY ROOM CODE')},1500)}
   }catch{say('Share this code with family: '+displayRoomCode(r))}
  });
 }
 function showShuffleTeamLobby(r){
  page('SHUFFLEBOARD LOBBY',`<section class="shuffleTeamLobby" aria-label="Shuffleboard team selection">
   <div class="shuffleLobbyIntro"><span>HANCOCK CLUBHOUSE</span><strong>CHOOSE YOUR TEAM</strong><span>FIRST TO 14 · FOUR PUCKS PER SIDE</span></div>
   <div class="shuffleTeamGrid" aria-label="Wooden shuffleboard team lineup">
    <section class="shuffleTeam red" aria-label="Red team"><header><h2>RED TEAM</h2><button id="shuffleJoinRed" type="button">JOIN RED</button></header><div id="shuffleRedMembers" class="shuffleMembers"></div></section>
    <span class="shuffleVersus">VS</span>
    <section class="shuffleTeam blue" aria-label="Blue team"><header><h2>BLUE TEAM</h2><button id="shuffleJoinBlue" type="button">JOIN BLUE</button></header><div id="shuffleBlueMembers" class="shuffleMembers"></div></section>
   </div>
   <div class="shuffleTeamFooter"><button id="shuffleBackMain" type="button">‹ MAIN LOBBY</button><span id="shuffleTeamStatus" aria-live="polite"></span><button id="shuffleStart" type="button">START MATCH →</button></div>
  </section>`);
  showInvite(r);button('shuffleJoinRed',()=>shuffleLobbyAction('team',{team:'red'}));button('shuffleJoinBlue',()=>shuffleLobbyAction('team',{team:'blue'}));
  button('shuffleBackMain',()=>shuffleLobbyAction('shuffle-return-lobby'));button('shuffleStart',()=>shuffleLobbyAction('start'));updateShuffleTeamLobby(r);
 }
 let shuffleLobbyPending=false;
 async function shuffleLobbyAction(action,data={}){
  if(shuffleLobbyPending||state.room?.phase!=='shuffle-lobby')return;shuffleLobbyPending=true;updateShuffleTeamLobby(state.room);
  try{await command(action,data)}finally{shuffleLobbyPending=false;if(state.room?.phase==='shuffle-lobby')updateShuffleTeamLobby(state.room)}
 }
 function updateShuffleTeamLobby(r){
  if(r.tournament){setCupBadge($('lanSelectionLogo'),r.tournament,logoSrc);putText(dialog.querySelector('.lanKicker'),cupEventLabel(r.tournament))}
  const red=$('shuffleRedMembers'),blue=$('shuffleBlueMembers');if(!red||!blue)return;
  const mine=r.players.find(p=>p.id===r.you),ordered=[...r.players].sort((a,b)=>a.slot-b.slot);
  const keep=new Set(ordered.map(p=>p.id));
  for(const row of [...red.children,...blue.children])if(!keep.has(row.dataset.player))row.remove();
  for(const p of ordered){
   const target=p.shuffleTeam==='blue'?blue:red;let row=[...red.children,...blue.children].find(el=>el.dataset.player===p.id);
   if(!row){
    row=document.createElement('article');row.className='shuffleMember';row.dataset.player=p.id;
    row.innerHTML='<canvas class="shuffleMemberCar" width="360" height="180" aria-label="Player vehicle"></canvas><strong class="shuffleMemberName"></strong><small class="shuffleMemberModel"></small><div class="shuffleMemberReady"></div>';
    const status=document.createElement(p.id===r.you?'button':'span');status.className='shuffleReady';if(p.id===r.you){status.type='button';status.id='shuffleReady';status.onclick=()=>{const own=state.room?.players.find(v=>v.id===state.room.you);if(own)shuffleLobbyAction('ready',{ready:!own.ready})}}row.querySelector('.shuffleMemberReady').append(status);
   }
   if(row.parentElement!==target)target.append(row);
   putText(row.querySelector('.shuffleMemberName'),p.name+(p.id===r.you?' (YOU)':'')+(p.host?' · HOST':''));
   const facing=p.shuffleTeam==='blue'?-1:1,key=[p.car,p.color,p.roofColor,p.stripeColor,p.skin,p.paintFinish,facing].join('|');
   if(row.dataset.loadout!==key){const c=game.carCard?.(p.car,p.color,row.querySelector('canvas'),p,facing,1.23);putText(row.querySelector('.shuffleMemberModel'),c?.model||game.carName(p.car));row.dataset.loadout=key}
   const status=row.querySelector('.shuffleReady');status.classList.toggle('ready',p.ready);putText(status,p.ready?'READY':p.id===r.you?'READY UP':'NOT READY');
   if(p.id===r.you){status.disabled=shuffleLobbyPending;putAttr(status,'aria-pressed',p.ready)}
  }
  for(const [id,team] of [['shuffleJoinRed','red'],['shuffleJoinBlue','blue']]){
   const b=$(id),selected=mine?.shuffleTeam===team;putText(b,selected?'✓ JOINED':'JOIN '+team.toUpperCase());b.disabled=selected||shuffleLobbyPending;putAttr(b,'aria-pressed',selected);
  }
  const balanced=red.children.length>=1&&red.children.length<=2&&blue.children.length>=1&&blue.children.length<=2;
  const allReady=r.players.length>=2&&r.players.every(p=>p.ready),start=$('shuffleStart'),back=$('shuffleBackMain');
  start.hidden=!r.host;back.hidden=!r.host;start.disabled=shuffleLobbyPending||!balanced||!allReady;back.disabled=shuffleLobbyPending;
  putText($('shuffleTeamStatus'),!balanced?'ONE OR TWO PLAYERS PER TEAM':allReady?'ALL PLAYERS READY':'WAITING FOR PLAYERS TO READY UP');
  if($('onlinePing'))putText($('onlinePing'),r.host?'HOST • ONLINE':'CONNECTED');
 }
 function showLobby(r){
  page('RACE LOBBY',"<div class=\"lanLobbyContent\"><section class=\"lanLobbyCircuit\"><div class=\"lanLobbyCircuitArt\"><img id=\"lanLobbyTrackArt\" alt=\"\"><img id=\"lanLobbyCupLogo\" class=\"lanLobbyCupLogo\" alt=\"Sunset Cup\" hidden></div><div class=\"lanLobbyCircuitInfo\"><div><h2 id=\"lanLobbyCircuit\"></h2><div class=\"lanLobbyStats\"><span><svg viewBox=\"0 0 36 36\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m5 34 7-29c8-5 15 7 22 1l-5 20c-8 4-15-7-22-2\"/><g fill=\"currentColor\" stroke=\"none\"><path d=\"m12 5 6 2-2 6-6-2zm12 4 6 1-2 6-6-1zm-9 5 6 2-2 6-6-2zm12 5 5-1-2 6-5 1z\"/></g></svg><b id=\"lanLobbyLaps\"></b></span><span><svg viewBox=\"0 0 36 36\" fill=\"currentColor\" aria-hidden=\"true\"><circle cx=\"18\" cy=\"9\" r=\"5.5\"/><circle cx=\"6\" cy=\"12\" r=\"4\"/><circle cx=\"30\" cy=\"12\" r=\"4\"/><path d=\"M10 27v-5a8 8 0 0 1 16 0v5zM0 26v-5a6 6 0 0 1 9-5c-2 3-2 7-2 10zm29 0c0-3 0-7-2-10a6 6 0 0 1 9 5v5z\"/></svg><b id=\"lanCount\"></b></span></div></div><svg id=\"lanLobbyTrackOutline\" viewBox=\"0 0 180 100\" aria-label=\"Circuit outline\"><path id=\"lanLobbyPathGlow\" fill=\"none\" stroke=\"#ff3344\" stroke-width=\"9\" stroke-linejoin=\"round\" opacity=\".25\"/><path id=\"lanLobbyPath\" fill=\"none\" stroke=\"#fff\" stroke-width=\"3.8\" stroke-linejoin=\"round\"/></svg><button id=\"lanViewCupEvents\" class=\"lanViewCupEvents\" type=\"button\" hidden>VIEW EVENTS ›</button></div></section><div id=\"lanPlayers\" class=\"lanLobbyPlayers\"></div><div class=\"lanLobbyActions\"><button id=\"lanRaceSettings\" class=\"lanSecondary\" type=\"button\">⚙ RACE SETTINGS</button><button id=\"lanLobbyCar\" class=\"lanSecondary\" type=\"button\">✎ CHANGE CAR / COLOUR</button><button id=\"lanStart\" type=\"button\"><svg viewBox=\"0 0 36 36\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m5 34 7-29c8-5 15 7 22 1l-5 20c-8 4-15-7-22-2\"/><g fill=\"currentColor\" stroke=\"none\"><path d=\"m12 5 6 2-2 6-6-2zm12 4 6 1-2 6-6-1zm-9 5 6 2-2 6-6-2zm12 5 5-1-2 6-5 1z\"/></g></svg><span id=\"lanStartLabel\">START RACE →</span></button></div></div>");
  cupEventsViewer.bind($('lanViewCupEvents'));if(state.localCup){const view=$('lanViewCupEvents'),open=view.onclick;view.onclick=()=>{open();const footer=document.querySelector('.hrc-cup-event-footer');if(footer)footer.textContent=isEventCup(r.tournament)?'Mystery events are revealed one round at a time.':'Edit the event order before the first race.'}}$('lanLobbyCupLogo').src=SUNSET_CUP_BADGE;showInvite(r);$('lanLobbyTrackArt').src=tracks[r.track]?.art||tracks.sunset.art;$('lanLobbyTrackArt').alt=trackName(r.track);
  const path=outlineFor(r.track);if(path){$('lanLobbyPath').setAttribute('d',path);$('lanLobbyPathGlow').setAttribute('d',path)}
  button('lanRaceSettings',openLobbySettings);button('lanLobbyCar',editCar);button('lanStart',()=>command(state.room?.tournament?.finished?'tournament-next':'start'));updateLobby(r);
 }
 function updateLobby(r){
  if(!$('lanPlayers')||!$('lanStart'))return;
  cupRoulette.show(r);
  const lobbyCount=r.partyBots?.length?r.players.length+' PLAYER'+(r.players.length===1?'':'S')+' · '+r.partyBots.length+' AI':r.players.length+' / '+(r.maxPlayers||4)+' PLAYERS';putText($('lanCount'),lobbyCount);putText($('heritageLobbyCount'),lobbyCount);const lobbyFooter=dialog.querySelector('.heritageLobbyFooter span');if(lobbyFooter&&!state.localCup)putText(lobbyFooter,r.partyBots?.length?'Invite friends: real players take the AI slots.':'Share the private room code to invite more players.');putText($('heritageLobbyReadyStatus'),r.players.length>=2&&r.players.every(p=>p.ready)?'ALL RACERS READY':'WAITING FOR RACERS');putText($('lanLobbyCircuit'),trackName(r.track));putText($('lanLobbyLaps'),raceLength(r.track,r.laps));
  const t=r.tournament,wc=r.worldCupEntry===true&&!t;setCupBadge($('lanSelectionLogo'),t,logoSrc);
  const kicker=dialog.querySelector('.lanKicker');if(t){putText(kicker,cupEventLabel(t));const points=t.standings?.[0];putText($('heritageLobbyReadyStatus'),t.completed&&points?points.name+' LEADS · '+points.points+' PTS':r.players.length>=2&&r.players.every(p=>p.ready)?'ALL RACERS READY':'WAITING FOR RACERS');putText($('lanRaceSettings'),t.phase==='setup'?'⚙ '+(isEventCup(t)?'EVENT CUP':'EDIT SUNSET CUP'):'🏆 CUP IN PROGRESS')}else{putText(kicker,'HANCOCK RACING CO. / ONLINE');putText($('lanRaceSettings'),'⚙ RACE SETTINGS')}
  const cup=!!cupEventLabel(t),art=$('lanLobbyTrackArt'),asset=wc?WORLD_CUP_ART:cup?(isEventCup(t)?'hancock-track-art/event-cup-bg.webp?v=2':cupArt(t)):tracks[r.track]?.art;
  const card=art?.closest('.lanLobbyCircuit');card?.classList.toggle('isCupLobby',cup||wc);card?.classList.toggle('isWorldCupLobby',wc);card?.classList.toggle('isTopgearLobby',!cup&&!wc&&r.track==='topgear');if(asset&&art.getAttribute('src')!==asset)art.src=asset;if(art)art.alt=wc?'Car Football World Cup':cup?cupName(t):trackName(r.track);
  if($('lanLobbyCupLogo')){const badge=$('lanLobbyCupLogo');badge.hidden=!(cup||wc);badge.alt=wc?'World Cup':cupName(t);const src=wc?WORLD_CUP_BADGE:cupBadge(t);if(badge.getAttribute('src')!==src)badge.src=src;}
  const title=dialog.querySelector('.heritageLobbyCircuitLabel');putText(title,wc?'WORLD CUP':cup?cupName(t).toUpperCase():'CURRENT CIRCUIT');if(wc){putText(kicker,'HANCOCK RACING CO. / WORLD CUP');putText($('lanLobbyCircuit'),'CAR FOOTBALL WORLD CUP');putText($('lanLobbyLaps'),'3 KNOCKOUT ROUNDS');}
  $('lanLobbyTrackOutline').style.setProperty('display',cup||wc?'none':'','important');
  cupEventsViewer.sync(t);if(cup){putText($('lanLobbyCircuit'),trackName(r.track));putText($('lanLobbyLaps'),'EVENT '+(Math.max(0,Number(t.index)||0)+1)+' / '+t.events.length+' · '+raceLength(r.track,r.laps));}
  const outline=outlineFor(r.track);putAttr($('lanLobbyPath'),'d',outline);putAttr($('lanLobbyPathGlow'),'d',outline);
  const mine=r.players.find(p=>p.id===r.you);if(!mine)return;game.setCar(mine.car,mine.color,mine);renderLobbyPlayers(r);
  if($('onlinePing'))putText($('onlinePing'),r.host?(state.latency?'HOST • '+Math.round(state.latency)+' ms':'HOST • ONLINE'):state.latency?Math.round(state.latency)+' ms':'CONNECTED');
  if(state.localCup){
   dialog.querySelector('.lanBadgeText').textContent='OFFLINE CUP';dialog.querySelector('.heritageLobbyFooter span').textContent='Play with the same three AI rivals in each event.';
   putText($('heritageLobbyCount'),'1 PLAYER · 3 AI');putText($('lanCount'),'4 RACERS');if(!state.localCup.results.length)putText($('heritageLobbyReadyStatus'),mine.ready?'ALL RACERS READY':'MARK YOURSELF READY');
  }
  $('lanRaceSettings').disabled=state.editing||!!state.readyIntent||!!t&&(!r.host||t.phase!=='setup');$('lanLobbyCar').disabled=state.editing||!!state.readyIntent;putText($('lanStartLabel'),r.host?(r.track==='bombtag'?'START BOMB TAG →':wc?'ENTER WORLD CUP →':r.track==='bowling'?'START BOWLING →':r.track==='shuffleboard'?(r.players.length>2?'ENTER TEAM LOBBY →':'START SHUFFLEBOARD →'):r.track==='football'?'ENTER TEAM LOBBY →':r.track==='motorway-race'?'START RACE →':r.track==='motorway'?'START SURVIVAL →':'START RACE →'):'WAITING FOR HOST');$('lanStart').disabled=!r.host||state.editing||!!state.readyIntent||r.players.length<2||!r.players.every(p=>p.ready);if(t?.finished){putText($('lanStartLabel'),r.host?'END TOURNAMENT →':'WAITING FOR HOST');$('lanStart').disabled=!r.host;putText($('heritageLobbyReadyStatus'),'TOURNAMENT ENDED · NOT ENOUGH RACERS')}flushReadyIntent(r);
 }
  async function command(action,data={}){
   if(action==='start'&&cupRoulette.active())return false;
   if(state.localCup){
    const c=state.localCup;
    if(action==='tournament-config'){
     if(!data.events?.length){clearOfflineCup();closeOfflineCup();return true}
     if(!configureOfflineCup(c,data.events))return false;saveOfflineCup(c);state.room=offlineCupRoom(c);updateLobby(state.room);return true
    }
    if(action==='start'){
     if(!beginOfflineCup(c)||!saveOfflineCup(c))return false;
     dialog.hidden=true;const url=cupEventURL(c,location.href);if(specialTrack(c.events[c.index].track))window.top.location.assign(url);else location.assign(url);return true
    }
    if(action==='tournament-next'){
     if(c.phase==='complete'){clearOfflineCup();closeOfflineCup();return true}
     if(!advanceOfflineCup(c))return false;saveOfflineCup(c);state.room=offlineCupRoom(c);state.cupEventSeen=false;showLobby(state.room);return true
    }
    return false;
   }
   if(action==='start'&&roadTrack(state.room?.track)&&!state.room.sharedMotorway){say('Online motorway server is updating. Please try again shortly.');return false}
   const epoch=state.epoch;
   while(state.pending&&epoch===state.epoch&&state.connected)await new Promise(resolve=>setTimeout(resolve,60));
   if(epoch!==state.epoch||!state.connected)return false;
   state.pending=true;
   try{const r=await request(action,data);if(epoch===state.epoch){consume(r);return true}}catch(e){if(epoch===state.epoch)say(e.message)}finally{if(epoch===state.epoch)state.pending=false}return false
 }
 function grid(slot){return {t:.018-Math.floor(slot/2)*.008,offset:slot%2===0?-3:3}}
 function removeRemote(){for(const v of remote.values())game.remove(v);remote.clear()}
 function syncRemote(r){
   for(const [id,v] of remote)if(!r.players.some(p=>p.id===id&&!p.disconnected)){game.remove(v);remote.delete(id)}
   for(const p of r.players){if(p.id===r.you||p.disconnected)continue;let v=remote.get(p.id);if(!v){v=game.spawn(p,grid(p.slot));remote.set(p.id,v)}if(p.state){const arrival=Date.now()+state.clockOffset;if(state.mode==='online'){if(!v.onlineMotion)v.onlineMotion=createOnlineMotion();if(pushOnlinePose(v.onlineMotion,p.state,arrival))v.latestCircuitContact=p.state}else{v.latestCircuitContact=p.state;if(!v.poseHistory)v.poseHistory=[];pushPose(v.poseHistory,p.state,arrival)}}v.finisher=p.finish!==null?p:null}
 }
 function consume(r){
   syncRoomAccountRewards(r);syncCircuitLaunchProgress(r);if(r.phase!=='race')cupIntro.hide();if(r.phase!=='lobby'){cupEventsViewer.close();cupRoulette.cancel();}state.room=r;if(r.mode==='online')state.mode='online';
   if(r.integrated===true&&r.footballProtocol===1&&shared){
    if(state.switching)return;state.switching=true;state.readyIntent=null;clearTimeout(state.timer);raceStream.stop();shared.suspend('ENTERING CAR FOOTBALL');
    sessionStorage.setItem('hancockFootballPending',JSON.stringify({room:r}));
    const target=new URL('car-football.html',location.href);target.searchParams.set('v','168');target.searchParams.set('integrated','1');location.assign(target.href);return;
   }
   if(r.phase==='shuffle-lobby'&&r.track==='shuffleboard'){state.readyIntent=null;if(!$('shuffleRedMembers'))showShuffleTeamLobby(r);else updateShuffleTeamLobby(r);return}
   if(r.phase==='lobby'&&state.view==='SHUFFLEBOARD LOBBY'){showLobby(r);return}
   if(r.phase==='lobby'&&!specialTrack(r.track)&&game.track()!==r.track&&shared&&!state.switching){state.switching=true;clearTimeout(state.timer);shared.suspend('LOADING '+trackName(r.track));say('Loading '+trackName(r.track)+'…');game.reloadForLAN('rematch',{track:r.track,laps:r.laps,code:r.code,you:r.you});return}
   if(r.phase==='race'&&r.track==='bombtag'&&shared){
    if(state.switching)return;state.switching=true;clearTimeout(state.timer);raceStream.stop();shared.suspend('LOADING BOMB TAG');
    sessionStorage.setItem('hancockBombTagRoom',JSON.stringify({room:r,clockOffset:state.clockOffset,returnTrack:game.track()}));
    const target=new URL('bomb-tag.html',location.href);target.searchParams.set('v','17');target.searchParams.set('online','1');location.assign(target.href);return;
   }
   if(r.phase==='race'&&r.track==='bowling'&&shared){
    if(state.switching)return;state.switching=true;clearTimeout(state.timer);raceStream.stop();shared.suspend('LOADING CAR BOWLING');
    sessionStorage.setItem('hancockBowlingRoom',JSON.stringify({room:r,clockOffset:state.clockOffset,returnTrack:game.track()}));
    const target=new URL('car-bowling.html',location.href);target.searchParams.set('v','42');target.searchParams.set('online','1');location.assign(target.href);return;
   }
   if(r.phase==='race'&&r.track==='shuffleboard'&&shared){
    if(state.switching)return;state.switching=true;clearTimeout(state.timer);raceStream.stop();shared.suspend('LOADING CAR SHUFFLEBOARD');
    sessionStorage.setItem('hancockShuffleboardRoom',JSON.stringify({room:r,clockOffset:state.clockOffset,returnTrack:game.track()}));
    const target=new URL('car-shuffleboard.html',location.href);target.searchParams.set('v','20');target.searchParams.set('online','1');location.assign(target.href);return;
   }
   if(r.phase==='race'&&roadTrack(r.track)&&shared){
    if(state.switching)return;state.switching=true;clearTimeout(state.timer);raceStream.stop();shared.suspend('LOADING '+trackName(r.track));
    sessionStorage.setItem('hancockMotorwayRoom',JSON.stringify({room:r,clockOffset:state.clockOffset,returnTrack:game.track()}));
    const target=new URL('motorway-mayhem.html',location.href);target.searchParams.set('v','40-19259');target.searchParams.set('online','1');location.assign(target.href);return;
   }
   if(r.phase==='race'&&r.round!==state.round){state.readyIntent=null;state.round=r.round;state.active=true;state.finished=false;state.resultsViewed=false;state.resultsOpenedAt=0;state.cupEventSeen=false;state.circuitContactAck=0;state.coneAck=0;state.conePending.clear();state.launchFinalEvidenceSent=false;state.finalPose=null;dialog.hidden=true;removeRemote();const mine=r.players.find(p=>p.id===r.you);game.setCar(mine.car,mine.color,mine);game.begin(grid(mine.slot),r.laps)}
   else if(r.phase==='lobby'&&state.active){state.active=false;state.finished=false;state.finalPose=null;removeRemote();game.home(true);showLobby(r)}
   else if(r.phase==='lobby')updateLobby(r);
   cupHud.update(r,state.active&&!state.finished);
   if(r.phase==='race'){
    game.raceLapTimes?.(r);syncRemote(r);consumeConeEvents(r);
    if(r.circuitContacts&&!state.finished&&state.active){
     state.circuitContactAck=consumeCircuitContacts(r.circuitContactEvents,{round:state.round,you:r.you,ack:state.circuitContactAck||0,serverNow:Date.now()+state.clockOffset,onEffect:(effect,hit)=>game.applyCircuitContact?.(effect,hit)});
    }
    if(state.finished){
     const mine=r.players.find(p=>p.id===r.you),rank=mine?.finishPlace;
     if(rank)game.celebrationLabel?.((['','1ST PLACE','2ND PLACE','3RD PLACE','4TH PLACE'][rank]||rank+' PLACE'));
     // Older clients retain their automatic return deadline. Reveal before it.
     if(!state.resultsViewed&&!r.manualCircuitResults&&r.returnAt&&r.returnAt-r.serverTime<4500&&!r.tournament)game.revealCelebration?.();
     if(state.resultsViewed)renderResults(r);
    }
   }
 }
 // A late final-light edge may not have reached a countdown poll.
 // Send independent held evidence first, then the claim on subsequent
 // network polls. HUD reads of game.pose never advance this send gate.
 function launchRacePose(){
  const pose=game.pose(false);
  if(pose.launchAttempt){
   if(!state.launchFinalEvidenceSent){state.launchFinalEvidenceSent=true;delete pose.launchAttempt}
  }
  return pose
 }
 // Only supporting cone-equipped circuit rooms send cone data. A tiny ordered event
 // log is acknowledged on the next normal pose poll, never a new stream.
 function reportConeHit(event){
  if(!state.room?.coneSync||!state.active||state.finished)return;
  state.conePending.set(event[0],{event:[...event,Math.max(0,Math.round(Date.now()+state.clockOffset-state.room.startAt))],attempts:0})
 }
 function coneWire(){
  if(!state.room?.coneSync||!state.active)return {};
  const hits=[];for(const [id,pending] of state.conePending){if(pending.attempts>=3){state.conePending.delete(id);continue}if(hits.length>=8)break;hits.push(pending.event);pending.attempts++}
  return {...(state.coneAck?{coneAck:state.coneAck}:{}),...(hits.length?{coneHits:hits}:{})}
 }
 function consumeConeEvents(r){
  if(!r.coneSync||!Array.isArray(r.coneEvents)||!Number.isInteger(r.coneFrom)||r.coneFrom>state.coneAck)return;
  for(let i=state.coneAck-r.coneFrom;i<r.coneEvents.length;i++){
   const event=r.coneEvents[i];state.conePending.delete(event[0]);
   game.applyConeHit?.(event,Math.max(0,(Date.now()+state.clockOffset-event[3])/1000));
   state.coneAck++;
  }
 }
 const raceStream=createRaceStream({
  pacing:()=>multiplayerCadence('circuit',state.room?.players.filter(p=>!p.disconnected).length||2,state.latency),
  send:()=>request('poll',{round:state.round,compactCup:1,compactRace:1,...coneWire(),state:{...launchRacePose(),circuitContactAck:state.circuitContactAck||0,circuitElapsed:Math.max(0,Date.now()+state.clockOffset-(state.room?.startAt||Date.now()))}},true),
  onSnapshot:r=>{state.failures=0;consume(r);if(!state.active||state.finished||state.switching)schedule()},
  onError:e=>{if(++state.failures>=3){transport.close();endLocal('Connection lost: '+e.message);return}say('Reconnecting…')}
 });
 function schedule(){clearTimeout(state.timer);if(!state.connected||state.switching){raceStream.stop();return}const racing=state.active&&!state.finished;
 if(state.mode==='online'&&racing){raceStream.start();return}raceStream.stop();
 const submittingFinish=state.active&&state.finished&&state.room?.players.find(p=>p.id===state.room.you)?.finish==null;const interval=racing?40:submittingFinish?25:650;const wait=racing?Math.max(10,interval-(performance.now()-state.lastPollAt)):interval;state.timer=setTimeout(poll,state.failures?Math.max(250,wait):wait)}
 async function poll(){
   if(!state.connected||state.switching)return;const epoch=state.epoch;
   if(state.pending){schedule();return}
   state.pending=true;state.lastPollAt=performance.now();
   try{const r=await request('poll',{round:state.round,...coneWire(),resultsViewed:state.resultsViewed&&(!state.room?.tournament||circuitCupStage(state.room)==='cup'),state:state.active?{...(state.finalPose||launchRacePose()),circuitContactAck:state.circuitContactAck||0,circuitElapsed:Math.max(0,Date.now()+state.clockOffset-(state.room?.startAt||Date.now()))}:null});if(epoch!==state.epoch)return;state.failures=0;consume(r)}
   catch(e){if(epoch!==state.epoch)return;if(++state.failures>=3){transport.close();endLocal('Connection lost: '+e.message);return}say('Reconnecting…')}
   finally{if(epoch===state.epoch){state.pending=false;schedule()}}
 }
 function circuitCupStage(r){if(state.localCup)return state.cupEventSeen?'cup':'event';const stage=cupResultsView.stage(r);return r.manualCircuitResults&&stage==='cup'&&!state.cupEventSeen&&!r.tournament?.reason&&performance.now()-state.resultsOpenedAt<7000?'event':stage}
 function renderResults(r){
   if(!$('lanResults')){
    page('RACE RESULTS','<div id="lanResults"><div class="lanResultMeta"><strong id="lanResultTitle" aria-live="polite">RACE FINISHED</strong><span id="lanLapAward" class="circuitLapAward" hidden></span><span id="lanResultCircuit"></span></div><div id="lanTournamentResults" hidden></div><div class="lanResultTable"><div class="lanResultHead"><span>POS</span><span>DRIVER</span><span class="lanVehicleHead">VEHICLE</span><span>TOTAL TIME</span><span>BEST LAP</span></div><div id="lanResultRows" aria-label="Live race scoreboard"></div></div><div class="lanResultFooter"><div><strong id="lanResultStatus" aria-live="polite"></strong><button id="lanExit" class="lanSecondary" type="button">LEAVE MATCH</button></div><button id="lanContinue" type="button">🏁 CONTINUE →</button></div></div>');button('lanExit',leave);button('lanContinue',()=>{if(circuitCupStage(state.room)==='event'){state.cupEventSeen=true;cupResultsView.reveal(state.room);renderResults(state.room)}else if(!openPendingCupPodium($('lanTournamentResults')))command(state.room?.tournament?'tournament-next':'continue')});$('lanTournamentResults').addEventListener('podium-viewed',()=>{if(state.room)renderResults(state.room)});
   }
   const mine=r.players.find(p=>p.id===r.you),rank=mine?.finishPlace,t=r.tournament;
   dialog.style.setProperty('--rr-backdrop','url('+ (tracks[r.track]?.art||tracks.sunset.art)+')');
   setCupBadge($('lanSelectionLogo'),t,logoSrc);putText(dialog.querySelector('.lanKicker'),cupEventLabel(t)||'RACE COMPLETE');
   const cupStage=circuitCupStage(r),tournamentResult=cupStage==='cup';if(!state.localCup)game.lapAward?.(r);if(tournamentResult)$('lanLapAward').hidden=true;putText($('lanTitle'),tournamentResult?'CUP STANDINGS':'RACE RESULTS');
   const resultTable=$('lanResults').querySelector('.lanResultTable');resultTable.hidden=!!tournamentResult;resultTable.style.display=tournamentResult?'none':'';
   $('lanTournamentResults').dataset.podiumFooter=String(!!r.host);
   renderTournamentStandings($('lanTournamentResults'),tournamentResult?t:null,r.you,{key:'circuit',name:game.carName,fallback:id=>r.players.find(p=>p.id===id),draw:(canvas,v)=>{game.carCard?.(v.car,v.color,canvas,v);return !canvas.hidden&&!!canvas.dataset.rendered}});
   $('lanResultTitle').textContent=rank===1?'WINNER!':rank?(['','1ST PLACE','2ND PLACE','3RD PLACE','4TH PLACE'][rank]||rank+' PLACE'):'RACE FINISHED';
   $('lanResultTitle').classList.toggle('winner',rank===1);
   $('lanResultCircuit').textContent=trackName(r.track)+' · '+raceLength(r.track,r.laps);if(state.localCup&&specialTrack(r.track))$('lanResults').querySelector('.lanResultTable').style.display='none';
   const list=$('lanResultRows'),rows=[...r.players].sort((a,b)=>(a.finishPlace??99)-(b.finishPlace??99)||Number(a.disconnected)-Number(b.disconnected)||(b.state?.progress??0)-(a.state?.progress??0)||a.slot-b.slot);
   for(const p of rows){
    let row=Array.from(list.children).find(el=>el.dataset.player===p.id);
    if(!row){row=document.createElement('div');row.dataset.player=p.id;row.className='lanResultRow';row.innerHTML='<div class="lanResultRank"><strong></strong></div><strong class="lanResultName"></strong><img class="lanResultBrand" alt=""><span class="lanResultModel"></span><canvas width="270" height="128" aria-label="Racer vehicle"></canvas><b class="lanResultTime"></b><b class="lanResultBest"></b>';const card=game.carCard?.(p.car,p.color,row.querySelector('canvas'),p);if(card){row.querySelector('img').src=card.logo;row.querySelector('img').alt=card.manufacturer;row.querySelector('.lanResultModel').textContent=game.carName(p.car)}else row.querySelector('.lanResultModel').textContent=game.carName(p.car);list.append(row)}
    row.dataset.rank=p.finishPlace??'pending';row.classList.toggle('isWinner',p.finishPlace===1);row.classList.toggle('isYou',p.id===r.you);row.classList.toggle('isRacing',p.finish===null&&!p.disconnected);
    row.querySelector('.lanResultRank strong').textContent=p.finishPlace??'—';row.querySelector('.lanResultName').textContent=p.name+(p.id===r.you?' (YOU)':'');row.querySelector('.lanResultTime').textContent=p.finish!==null?formatRaceTime(p.finish):state.localCup?'CLASSIFIED':p.disconnected?'DNF':'STILL RACING';row.querySelector('.lanResultBest').textContent=Number.isFinite(p.bestLap)?formatRaceTime(p.bestLap):'—';
   }
   for(const row of Array.from(list.children))if(!rows.some(p=>p.id===row.dataset.player))row.remove();
   rows.forEach((p,i)=>{const row=Array.from(list.children).find(el=>el.dataset.player===p.id);if(list.children[i]!==row)list.insertBefore(row,list.children[i]||null)});
   if(t){
    const celebrating=r.manualCircuitResults&&r.players.some(p=>!p.disconnected&&!p.resultsViewed);
    $('lanContinue').disabled=cupStage==='waiting'||(tournamentResult&&(!r.host||celebrating||(t.nextAt??0)>r.serverTime));
    $('lanContinue').textContent=cupStage==='waiting'?'WAITING FOR RACERS':cupStage==='event'?'VIEW CUP STANDINGS →':!r.host?'WAITING FOR HOST':t.finished?(pendingCupPodium($('lanTournamentResults'))?'VIEW PODIUM →':'🏆 RETURN TO LOBBY →'):'NEXT EVENT →';
    if(tournamentResult){$('lanResultTitle').textContent=t.finished?cupName(t).toUpperCase()+' COMPLETE':'EVENT '+(t.index+1)+' COMPLETE';$('lanResultTitle').classList.remove('winner');$('lanResultStatus').textContent=r.host?celebrating?'WAITING FOR RACERS TO VIEW RESULTS':(t.nextAt??0)>r.serverTime?'STANDINGS CONFIRMED · PLEASE WAIT':'STANDINGS CONFIRMED · CONTINUE WHEN READY':'HOST WILL CONTINUE WHEN READY';}else $('lanResultStatus').textContent=cupStage==='event'?r.manualCircuitResults?'FINAL RACE RESULTS · VIEW CUP STANDINGS':'FINAL RACE RESULTS · CUP STANDINGS IN '+cupResultsView.seconds(r)+'s':rows.filter(p=>p.finish!==null||p.disconnected).length+' / '+rows.length+' FINISHED';
    return;
   }
   const status=r.returnAt&&r.manualCircuitResults?'RACE COMPLETE · CONTINUE WHEN READY':r.returnAt?'RETURNING TO LOBBY IN '+Math.max(0,Math.ceil((r.returnAt-Date.now()-state.clockOffset)/1000))+'s':rows.filter(p=>p.finish!==null||p.disconnected).length+' / '+rows.length+' FINISHED · WAITING FOR REMAINING RACERS';
   $('lanResultStatus').textContent=status;$('lanContinue').disabled=!r.returnAt||!!mine?.continued;$('lanContinue').textContent=mine?.continued?'WAITING FOR RACERS':'🏁 CONTINUE →';
 }
 function formatRaceTime(ms){ms=Math.max(0,Math.floor(ms/10));return String(Math.floor(ms/6000)).padStart(2,'0')+':'+String(Math.floor(ms/100)%60).padStart(2,'0')+'.'+String(ms%100).padStart(2,'0')}
 function finish(){if(state.finished)return;cupIntro.hide();cupHud.hide();state.finished=true;state.resultsViewed=false;state.finalPose=game.pose(true);const reveal=()=>{if(!state.finished||state.resultsViewed)return;state.resultsViewed=true;state.resultsOpenedAt=performance.now();renderResults(state.room);schedule()};if(game.celebrate)game.celebrate(reveal);else{game.stop();reveal()}schedule()}
 function endLocal(error=''){
   try{wakeLock?.release()}catch{}wakeLock=null;
   cupRoulette.cancel();cupIntro.hide();cupHud.hide();clearTimeout(state.timer);raceStream.stop();state.epoch++;state.pending=false;state.editing=false;state.switching=false;state.readyIntent=null;state.connected=false;state.active=false;state.finished=false;state.finalPose=null;state.session=null;state.room=null;state.round=0;state.clockBestRtt=Infinity;state.clockOffset=0;state.latency=0;state.lastPollAt=0;removeRemote();game.home();open();say(error)
 }
 function closeOfflineCup(){
   cupRoulette.cancel();dialog.hidden=true;state.room=null;state.localCup=null;state.cupEventSeen=false;game.home();
 }
 function openOfflineCup(definition='sunset',existing=null,view='lobby'){
   if(state.connected||state.active)return false;
   let c=existing||readOfflineCup();if(!c||c.definition!==definition||c.phase==='complete'&&view==='lobby'&&!existing)c=createOfflineCup(game.profileLocal?.()||profile(),definition);
   state.localCup=c;state.mode='offline';state.room=null;state.cupEventSeen=view==='standings';
   if(c.phase==='event')retryOfflineCup(c);
   if(!saveOfflineCup(c)){say('Cup storage unavailable');state.localCup=null;return false}
   if(['results','complete'].includes(c.phase)){showOfflineCupResults(c,view!=='event-results');return true}
   state.room=offlineCupRoom(c);showLobby(state.room);return true;
 }
 function showOfflineCupResults(c,standings=false){
   state.localCup=c;state.mode='offline';state.cupEventSeen=standings;state.resultsOpenedAt=performance.now();
   const r=offlineCupRoom(c,'race'),result=c.results.at(-1);
   r.players=r.players.map(p=>{const x=result?.placements.find(v=>v.id===p.id);return {...p,...x?.vehicle,finishPlace:x?.rank??null,finish:x?.finish??null,bestLap:x?.bestLap??null,resultsViewed:true}});
   state.room=r;if($('lanResults'))body.replaceChildren();
   renderResults(r);dialog.querySelector('.lanBadgeText').textContent='OFFLINE CUP';return true;
 }
 async function leave(){
   if(state.localCup){closeOfflineCup();return}
   const hadSession=state.connected;endLocal();if(hadSession)try{await transport.request('leave')}catch{transport.close()}else transport.close()
 }
 $('lanBack').onclick=()=>{if($('lanTrackPicker')){$('lanTrackPicker').remove();return}if($('lanLobbySettings')){$('lanLobbySettings').remove();return}if($('lanJoinNamePrompt')){$('lanJoinNamePrompt').remove();return}if(state.localCup){closeOfflineCup();return}if(state.session){leave();return}state.epoch++;state.pending=false;transport.close();if(state.view!=='MULTIPLAYER'){showModeChoices();return}dialog.hidden=true};
 document.addEventListener('click',e=>{if(e.target.closest?.('#lanMode'))open()});
 addEventListener('pagehide',()=>{if(!state.switching)transport.close()});
 async function resume(pending){
  if(pending?.action==='rematch'&&shared){
   // The persistent shell is still in the original room. Retry harmless polls during the
   // iframe handoff instead of abandoning a match after a single slow response.
   state.switching=true;let room=null,error=null;
   const handoff=shared.handoffToken?.();
   const expected=pending.data||{};
   if(expected.fromMotorway||expected.fromFootball)state.mode='online';
   for(let attempt=0;attempt<3;attempt++){
    try{
     room=await request('poll',{coneReplay:1});
     if((expected.code&&room.code!==expected.code)||(expected.you&&room.you!==expected.you))throw Error('The original room is no longer available.');
     error=null;break;
    }catch(e){room=null;error=e;if(attempt<2)await new Promise(resolve=>setTimeout(resolve,400))}
   }
   state.switching=false;
   if(!room){transport.close();endLocal('Could not restore match: '+(error?.message||'Connection lost'));return}
   try{
    shared.attach();state.mode=room.mode==='online'?'online':'lan';state.session={code:room.code};state.connected=true;state.room=room;state.round=room.phase==='race'?0:room.round;state.failures=0;
    if(room.integrated===true&&room.footballProtocol===1){consume(room);return}
    if(room.phase!=='shuffle-lobby')showLobby(room);consume(room);keepAwake();schedule();
   }catch(e){transport.close();endLocal('Could not restore match: '+e.message)}
   finally{if(!state.switching)shared.completeHandoff?.(handoff)}
   return
  }
  if(!pending||!['host','join'].includes(pending.action)||!pending.data)return;
  const data={...pending.data,mode:'online'};state.mode='online';
  if(pending.action==='host'){hostSettings={track:data.track,laps:data.laps,...(data.tournamentEvents?{tournamentEvents:data.tournamentEvents}:{}),...(data.tournamentType?{tournamentType:data.tournamentType}:{}),...(data.worldCupEntry?{worldCupEntry:true,maxPlayers:2}:{})};showHost()}
  else showOnlineJoin();
  if($('lanName'))$('lanName').value=data.name||profile().name;if($('onlineRoomCode'))$('onlineRoomCode').value=data.code||'';return enter(pending.action,data);
 }
 return {open,path,resume,finish,leave,openOfflineCup,showOfflineCupResults,get active(){return state.active},get finishConfirmed(){return state.room?.players.find(p=>p.id===state.room.you)?.finish!=null},get connected(){return state.connected},get latency(){return state.latency},get playerCount(){return state.room?.players.filter(p=>!p.disconnected).length||0},get coneSync(){return !!(state.active&&state.room?.coneSync)},reportConeHit,get circuitContacts(){return !!(state.active&&state.room?.circuitContacts&&!state.finished)},get circuitAssists(){return !!(state.active&&state.room?.circuitAssists&&!state.finished)},assistRivals(){const now=Date.now()+state.clockOffset;return [...remote.values()].filter(v=>v.onlineMotion?.lastArrival!=null&&now-v.onlineMotion.lastArrival<900&&!v.finisher&&v.latestCircuitContact)},motionDiagnostics(){
 const now=Date.now()+state.clockOffset;let arrivalGap=0,sourceGap=0;
 for(const v of remote.values()){const m=v.onlineMotion;if(!m||v.finisher)continue;arrivalGap=Math.max(arrivalGap,m.worstArrivalGap,m.lastArrival===null?0:now-m.lastArrival);sourceGap=Math.max(sourceGap,m.worstSourceGap);m.worstArrivalGap=m.worstSourceGap=0}
 return {arrivalGap,sourceGap}
 },countdown(){const seconds=Math.max(0,(state.room.startAt-Date.now()-state.clockOffset)/1000);cupIntro.update(state.room,seconds,state.active&&!state.finished);return seconds},tick(dt){if(!state.active)return;const now=Date.now()+state.clockOffset;for(const v of remote.values()){if(v.finisher)v.target=game.cooldownPose(v.finisher,Math.max(0,(now-state.room.startAt-v.finisher.finish)/1000));else if(v.onlineMotion)v.target=sampleOnlinePose(v.onlineMotion,now,v.target||{});else if(v.poseHistory?.length)v.target=samplePose(v.poseHistory,now,v.target||{},65);if(v.target)game.interpolate(v,dt,now)}const me=state.room.players.find(p=>p.id===state.room.you);if(state.finished&&me?.finish!=null)game.driveCooldown(game.cooldownPose(me,Math.max(0,(now-state.room.startAt-me.finish)/1000)),dt)},position(){if(!state.room)return 'ONLINE';const mine=game.pose(state.finished);let rank=1;const me=state.room.players.find(p=>p.id===state.room.you);for(const p of state.room.players){if(p.id===state.room.you||p.disconnected)continue;if(p.finish!==null&&(me.finish===null||p.finish<me.finish)||p.finish===null&&me.finish===null&&(p.state?.progress??0)>mine.progress)rank++}return rank+' / '+state.room.players.length}};
}

