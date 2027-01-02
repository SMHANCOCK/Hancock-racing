import {activeOfflineCup,staleOfflineCupEntry,offlineCupTournament,saveOfflineCup,retryOfflineCup,cupHubURL,cupMatchRoster,cupFootballRows,recordOfflineCup} from './offline-cup.js?v=65';
import {unpackFootballReplay,FootballReplayClock,smoothFootballReplayBall} from './football-replay-wire.js?v=2';
import {WorldCupSeries,WORLD_CUP_NATIONS,nationName,isWorldCupNation} from './online-relay/world-cup.js';
import {fillWorldCupNations,renderWorldCupBracket,renderWorldCupLineup,renderWorldCupNationPicker,nextWorldCupNation,worldCupLabel,nationLabel} from './world-cup-ui.js?v=6';
import {renderFootballResults,renderFootballChampions,renderResultScore,teamInk} from './football-presentation.js?v=3';
import {grantLocalWorldCupReward} from './world-cup-local.js?v=7';
import {installCircuitTouch} from './circuit-touch.js?v=2';
import {createCupHud} from './cup-hud.js?v=19';
import {createCupEventIntro} from './cup-event-intro.js?v=18';
import {syncRoomAccountRewards,showLocalWorldCupRewards} from './account-rewards-ui.js?v=12';
import {newRankedRun,submitRankedScore} from './leaderboard-client.js?v=10';
import {accountToken,currentAccount} from './account-client.js?v=8';
import {renderTournamentStandings,setCupBadge,cupEventLabel,createCupResultsView,createCupEventsViewer,pendingCupPodium,openPendingCupPodium} from './tournament-ui.js?v=31';
import {VEHICLE_ROSTER,vehicleInfo} from './vehicle-roster.js?v=43';
import {canSelectVehicle,selectableVehicleId,revealVehicleTile,sortGarageTiles} from './secret-vehicle.js?v=17';
import {createSocketTransport,ONLINE_SOCKET_ENDPOINT} from './online-socket.js?football=1';
import {createMatch,makeTeams,stepMatch,setInput,matchSnapshot,neutral,STEP,FIELD,FOOTBALL_PROTOCOL,FOOTBALL_CARS,FOOTBALL_DRIVE,FOOTBALL_TEAM_PALETTE,WORLD_CUP_TRAITS,normaliseTeamColours,teamColour,GOAL_REPLAY_SECONDS,sampleGoalReplay} from './online-relay/football-engine.js?v=25';
import {captureMatchPose,interpolateMatchPose,SnapshotInterpolator,LocalFootballFeedback,footballTrialPacing,footballInputChanged,footballBoostGauge,footballBoostDispatchDelay} from './football-motion.js?v=13';
import {multiplayerCadence} from './online-motion.js?v=5';
import {createPerfMeter,createRenderLimiter} from './performance-tools.js?v=5';
import {readPad} from './game-input.js?v=2';
import {DEFAULT_CAMERA,nextCamera,cameraLabel,footballRenderCamera} from './football-view.js?v=6';
import {createCockpitOverlay} from './circuit-cockpit.js?v=2';
import {createArena,drawScorerCar} from './car-football-render.js?v=44';
import {brandLogos,brandInfo} from './football-garage-badges.js?v=10';
import {ownsCupSkin,ownedSkin,ownedLivery,accountGarage,garagePreference,watchCupAccount,saveCupGarage,installCupSkinControl} from './cup-livery-ui.js?v=29';
const $=id=>document.getElementById(id),show=(id,value)=>{const el=$(id),hidden=!value;if(el.hidden!==hidden)el.hidden=hidden};
const cupIntro=createCupEventIntro(),cupHud=createCupHud(()=>$('hud')),cupEventsViewer=createCupEventsViewer();cupEventsViewer.bind($('footballCupViewEvents'));
const nameStore='hancock-racer-name',nameBackup='hancock-racer-name-backup',carStore='hancock-football-car';
function read(k,def=''){try{return localStorage.getItem(k)||def}catch{return def}}
function save(k,v){try{localStorage.setItem(k,v)}catch{}}
const roster=VEHICLE_ROSTER.filter(v=>FOOTBALL_CARS.includes(v.id));
for(const [from,to] of [['duration','lobbyDuration'],['teamSize','lobbySize']])$(to).innerHTML=$(from).innerHTML;
$('name').value=read(nameStore,read(nameBackup,'RACER'));$('car').value=selectableVehicleId(read(carStore),roster,'fiesta');
let footballSkin=ownedSkin(accountGarage()?.skin||read('hancock-football-skin'),accountGarage()?.id||$('car').value);
// Mode selection and World Cup brackets are ordinary DOM. Allocate the
// expensive pitch only when it's actually drawn (or the garage needs it).
let arenaScene=null;
const ensureArena=()=>arenaScene||(arenaScene=createArena($('arena')));
const arena={draw:(...args)=>ensureArena().draw(...args),clear:()=>arenaScene?.clear(),garagePreview:(...args)=>ensureArena().garagePreview?.(...args),clearGaragePreview:()=>arenaScene?.clearGaragePreview?.(),get ratio(){return arenaScene?.ratio??1},get kind(){return arenaScene?.kind??'3D'}};
const footballCockpit=createCockpitOverlay();
const keys=new Set();let soloTeam='red',soloTeamColours=normaliseTeamColours(),screen='menu',mode='solo',cameraMode=DEFAULT_CAMERA,game=null,you=null,room=null,transport=null,connectionGeneration=0,requestSeq=0,lastReceivedSeq=0,latest=null,older=null,lastReceiveAt=0,roomReceivedAt=0,phaseKey='',lobbyKey='',pending=0,lastPoll=0,paused=false,errorCount=0,onlineBusy=false,health=null,goalEvent=null,goalFlashUntil=0;
let soloPrevious=null;const localFootballFeedback=new LocalFootballFeedback();let lastTrialInput=null;
const smoother=new SnapshotInterpolator({boundedPlayback:footballSmoothEnabled()});
let cachedReplay=null,replaying=false,goalCardKey='';const trialReplayClock=new FootballReplayClock();
let roundTrip=0,prevTime=0,acc=0,resultShown=false,exitOpen=false,frameNow=performance.now();
// Integrated football is another view of the main multiplayer socket, not
// a second connection. Session ownership stays with play.html's iframe shell.
const entryParams=new URLSearchParams(location.search);
function footballSmoothEnabled(){const mode=new URLSearchParams(location.search).get('ballSmooth');if(mode==='0'||mode==='1')return mode==='1';try{return sessionStorage.getItem('hancockBallSmooth')!=='0'}catch{return true}}
let ballSmooth=footballSmoothEnabled();

const integratedEntry=entryParams.get('integrated')==='1';
const offlineEntry=!integratedEntry&&entryParams.get('offline')==='1';
const offlineFootballCup=offlineEntry?activeOfflineCup('football',entryParams):null;
const staleFootballCup=offlineEntry?staleOfflineCupEntry('football',entryParams):null;if(staleFootballCup)location.replace(cupHubURL(staleFootballCup.cup,staleFootballCup.view));
function leaveFootballCup(view='lobby'){if(!offlineFootballCup)return false;if(offlineFootballCup.phase==='event'&&view==='lobby')retryOfflineCup(offlineFootballCup);saveOfflineCup(offlineFootballCup);location.assign(cupHubURL(offlineFootballCup,view));return true}
const offlineResultsMs=10000;let offlineReturnAt=0,offlineWorldCupSeries=null;
const mainVersion='19225';
let integrated=false,returnRequested=false,transitioning=false;
function mainURL(track){
 const target=new URL('index.html',location.href);target.searchParams.set('embedded','1');target.searchParams.set('v',mainVersion);
 if(typeof track==='string'&&track)target.searchParams.set('track',track);
 return target.href;
}
function pendingFootball(){
 if(!integratedEntry||window.parent===window)return null;
 try{
  const shared=window.parent.hancockLANTransport,pending=JSON.parse(sessionStorage.getItem('hancockFootballPending')||'null');
  const snapshot=pending?.room;
  if(!shared||typeof shared.request!=='function'||typeof shared.attach!=='function'||typeof shared.suspend!=='function'||
   snapshot?.footballProtocol!==FOOTBALL_PROTOCOL||snapshot.integrated!==true||!['lobby','match','results'].includes(snapshot.phase)||
   !Array.isArray(snapshot.players)||!snapshot.players.some(p=>p.id===snapshot.you))return null;
  return {shared,snapshot};
 }catch{return null}
}
function resumeFootball(){
 const pending=pendingFootball();if(!pending)return false;const handoff=pending.shared.handoffToken?.();
 // Consume only this view's handoff after validating the transport and room.
 try{pending.shared.attach();sessionStorage.removeItem('hancockFootballPending')}catch(e){status('homeStatus',e.message||'Could not resume the football room.');return false}
 integrated=true;mode='online';transport=pending.shared;connectionGeneration++;requestSeq=lastReceivedSeq=0;pendingReset();
 document.body.classList.add('integrated-football');accept(pending.snapshot);if(!transitioning)pending.shared.completeHandoff?.(handoff);return true;
}
function pendingReset(){pending=0;lastPoll=0;errorCount=0;returnRequested=transitioning=false}
function returnMainLobby(snapshot){
 if(!integrated||transitioning)return false;
 if(snapshot.code!==room?.code||snapshot.you!==you)throw Error('The original multiplayer room could not be verified.');
 if(typeof snapshot.track!=='string'||!Number.isInteger(snapshot.laps))throw Error('Invalid main lobby response. Try returning again.');
 const target=mainURL(snapshot.track);
 // Stash the real room identity for the circuit client; no new socket or code.
 sessionStorage.setItem('hancockLanPendingRace',JSON.stringify({action:'rematch',data:{track:snapshot.track,laps:snapshot.laps,fromFootball:true,code:snapshot.code,you:snapshot.you}}));
 transport.suspend('RETURNING TO RACE LOBBY');transitioning=true;connectionGeneration++;pending=0;transport=null;clearInput();
 location.replace(target);return true;
}
function returnPressed(){
 if(room?.tournament){if(room.tournament.finished)advanceFootballTournament();return}
 if(!integrated||!room?.host||room.phase!=='lobby'||returnRequested||transitioning)return;
 returnRequested=true;
 if(screen==='lobby')paintLobby();
 request('return-lobby');
}

// Use the actual Hancock logo in every screen, without duplicating the asset.
for(const logo of document.querySelectorAll('[data-football-logo]'))logo.src=$('footballLogo').src;
const portraitQuery=window.matchMedia('(orientation: portrait)');
let rotationBlocked=false;
function syncOrientation(){
 const blocked=screen==='match'&&portraitQuery.matches&&!exitOpen;
 if(blocked!==rotationBlocked){rotationBlocked=blocked;clearInput();acc=0;soloPrevious=null}
 show('rotateNotice',rotationBlocked);
 document.body.classList.toggle('football-playing',screen==='match');
 $('rotateText').textContent=mode==='online'?'Rotate to landscape to play. The online match continues.':'Rotate to landscape to play Car Football. Your match is paused.';
}
async function requestLandscape(force=false){
 if(!force&&!window.matchMedia('(pointer:coarse)').matches&&!(navigator.maxTouchPoints>0))return;
 try{if(document.documentElement.requestFullscreen&&!document.fullscreenElement)await document.documentElement.requestFullscreen()}catch{}
 try{if(window.screen.orientation?.lock)await window.screen.orientation.lock('landscape')}catch{}
}
portraitQuery.addEventListener?.('change',syncOrientation);
window.addEventListener('resize',syncOrientation);
// A match may enter native fullscreen or rotate the phone. Do not carry its
// old horizontal scroll offset (or the result panel's scroll position) into
// the next menu. The shared viewport adapter supplies balanced safe areas.
function resetFootballMenuScroll(resetVertical=false){
 const id=screen==='results'?'result':screen;
 if(!['menu','lobby','result','offlineModes'].includes(id))return;
 const overlay=$(id);if(!overlay||overlay.hidden)return;
 const root=document.documentElement,body=document.body;
 if(window.scrollX||root.scrollLeft||body.scrollLeft)window.scrollTo(0,resetVertical?0:window.scrollY||0);
 root.scrollLeft=0;body.scrollLeft=0;
 for(const el of [overlay,overlay.querySelector('.panel')]){
  if(!el)continue;el.scrollLeft=0;if(resetVertical)el.scrollTop=0;
 }
}
let footballLayoutFrame=0;
function scheduleFootballMenuCenter(){
 if(footballLayoutFrame)return;
 footballLayoutFrame=requestAnimationFrame(()=>{footballLayoutFrame=0;resetFootballMenuScroll()});
}
window.addEventListener('resize',scheduleFootballMenuCenter,{passive:true});
window.addEventListener('orientationchange',scheduleFootballMenuCenter,{passive:true});
window.visualViewport?.addEventListener('resize',scheduleFootballMenuCenter,{passive:true});
document.addEventListener('fullscreenchange',scheduleFootballMenuCenter);
document.addEventListener('webkitfullscreenchange',scheduleFootballMenuCenter);
$('landscapeBtn').onclick=()=>requestLandscape(true);
$('rotateExit').onclick=()=>openExit();
const thumbnails=new Map();
function paintCar(canvas,id,team=null,skin='',color=null,number=1,teamKitId=null,{yaw=-.99,width=240,height=128}={}){
 const car=vehicleInfo(id),paint=team?(color||teamColour(team)):car.color,key=JSON.stringify([id,team,paint,team?number:skin,teamKitId,yaw,width,height]);let thumb=thumbnails.get(key);
 if(!thumb){thumb=document.createElement('canvas');thumb.width=width;thumb.height=height;drawScorerCar(thumb,id,team,team?null:paint,yaw,1,team?{color:paint,number,teamKitId}:{skin});thumbnails.set(key,thumb);while(thumbnails.size>80)thumbnails.delete(thumbnails.keys().next().value)}else{thumbnails.delete(key);thumbnails.set(key,thumb)}
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);const scale=Math.min(canvas.width/thumb.width,canvas.height/thumb.height),w=thumb.width*scale,h=thumb.height*scale;ctx.drawImage(thumb,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
}
function setCarChoice(where,id,skin=where==='home'?footballSkin:'',preview=true){
 id=selectableVehicleId(id,roster,'fiesta');const home=where==='home',model=vehicleInfo(id);$(home?'car':'lobbyCar').value=id;
 $(home?'homeCarButtonName':'lobbyCarButtonName').textContent=model.name;
 $(home?'homeCarButton':'lobbyCarButton').setAttribute('aria-label','Choose your car: '+model.name);
 // Never build a hidden standalone thumbnail on offline/integrated entry.
 if(preview&&(!home||(!offlineEntry&&!integratedEntry)))paintCar($(home?'homeCarPreview':'lobbyCarPreview'),id,null,skin);
}
setCarChoice('home',$('car').value);
// Classic circuit garage: preview the real vehicle geometry without touching
// the team-colour rules. A draft selection is only sent after confirmation.
let garageDraft=null,garageDraftSkin='',garageOrigin=null,garageYaw=.95,garageDrag=null,garageDirty=false,garageBuilt=false;
const localFootballGarage=()=>garageOrigin==='home'||room?.offline===true;
const footballCupControl=installCupSkinControl($('vehiclePicker').querySelector('.garagePaintRow'),()=>garageDraft?{id:garageDraft,skin:garageDraftSkin}:null,skin=>{garageDraftSkin=skin;syncGarage()},localFootballGarage);
function openGarage(origin){
 if(screen!==(origin==='home'?'menu':'lobby')||garageDraft)return;
 const id=selectableVehicleId(origin==='home'?$('car').value:room?.players.find(p=>p.id===you)?.car,roster,'fiesta');
 if(!id)return;
 if(!garageBuilt){
  garageBuilt=true;
  for(const v of roster){
   const button=document.createElement('button');button.type='button';button.className='carTile';button.dataset.vehicle=v.id;
   const thumbnail=document.createElement('canvas');thumbnail.width=240;thumbnail.height=128;thumbnail.className='garageThumb';thumbnail.setAttribute('aria-hidden','true');if(canSelectVehicle(v.id)){paintCar(thumbnail,v.id);thumbnail.dataset.previewed='1'}
   const title=document.createElement('span');title.textContent=v.id==='countach'?'Lamborghini Countach QV':v.name;button.append(thumbnail,title);
   button.onclick=()=>{if(garageDraft&&canSelectVehicle(v.id)&&!button.hidden&&v.id!==garageDraft){garageDraft=v.id;syncGarage()}};
   $('garageGrid').append(button);revealVehicleTile(button);
  }
 }
 garageDraft=id;garageOrigin=origin;garageDraftSkin=ownedSkin(origin==='home'?footballSkin:room?.players.find(p=>p.id===you)?.skin,id,localFootballGarage());garageYaw=.95;garageDrag=null;$('vehiclePicker').classList.toggle('footballTeamGarage',origin==='lobby');
 $('menu').inert=true;$('lobby').inert=true;show('vehiclePicker',true);syncGarage();
 $('garageGrid').querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});$('garageDone').focus({preventScroll:true});
}
function syncGarage(){
 if(!garageDraft)return;garageDraft=selectableVehicleId(garageDraft,roster,'fiesta');garageDraftSkin=ownedSkin(garageDraftSkin,garageDraft,localFootballGarage());footballCupControl.sync();
 for(const b of $('garageGrid').children){const visible=revealVehicleTile(b);b.setAttribute('aria-pressed',String(b.dataset.vehicle===garageDraft));const thumb=b.querySelector('canvas');if(visible&&thumb&&!thumb.dataset.previewed){paintCar(thumb,b.dataset.vehicle);thumb.dataset.previewed='1'}}
 sortGarageTiles($('garageGrid'),roster);
 const v=vehicleInfo(garageDraft),brand=brandInfo[v.id]||[v.name,'',null];
 $('garageManufacturer').textContent=brand[0];$('garageModelName').textContent=brand[1]||v.name;
 const badge=$('garageBrandLogo');badge.src=brandLogos[brand[2]]||$('footballLogo').src;badge.alt=brand[0];badge.dataset.brand=brand[2]||'original';
 garageDirty=true;
}
function drawGarage(){
 if(!garageDirty||!garageDraft)return;garageDirty=false;
 const canvas=$('garagePreviewCanvas'),v=vehicleInfo(garageDraft),me=garageOrigin==='lobby'?room?.players.find(p=>p.id===you):null;
 const color=me?teamColour(me.team,room?.teamColours):v.color,number=me?.number??(me?.captain?1:2),livery=me?{teamLivery:true,color,number,teamKitId:room?.teamColours?.[me.team]}:{skin:garageDraftSkin};
 if(arena.garagePreview?.(canvas,v.id,color,garageYaw,livery))return;
 canvas.width=Math.max(1,Math.round(canvas.clientWidth*1.25));canvas.height=Math.max(1,Math.round(canvas.clientHeight*1.25));
 drawScorerCar(canvas,v.id,me?.team||null,me?null:color,-garageYaw,.82,livery);
}
function closeGarage(commit=false,restoreFocus=true){
 if(!garageDraft)return;
 const id=selectableVehicleId(garageDraft,roster,'fiesta'),origin=garageOrigin,allowLocal=localFootballGarage(),prior=garagePreference(allowLocal),skin=ownedSkin(origin==='lobby'?(prior?.skin??footballSkin):garageDraftSkin,id,allowLocal);garageDraftSkin='';
 garageDraft=garageOrigin=garageDrag=null;garageDirty=false;show('vehiclePicker',false);arena.clearGaragePreview?.();
 $('menu').inert=false;$('lobby').inert=false;
 if(commit){
  footballSkin=skin;save('hancock-football-skin',skin);saveCupGarage({...prior,id,color:prior?.id===id?prior?.color||vehicleInfo(id).color:vehicleInfo(id).color,skin,paintFinish:prior?.paintFinish},{allowLocal});
  if(origin==='home'){setCarChoice('home',id,skin);save(carStore,id)}
  else if(screen==='lobby'){const me=room?.players.find(p=>p.id===you);if(me&&(me.car!==id||(me.skin||'')!==skin))request('loadout',{car:id,skin})}
 }
 if(restoreFocus)$(origin==='home'?'homeCarButton':'lobbyCarButton').focus({preventScroll:true});
}
const syncFootballAccount=watchCupAccount({get:()=>({id:$('car').value,color:vehicleInfo($('car').value).color,skin:footballSkin}),apply:p=>{footballSkin=ownedSkin(p.skin,p.id);if(FOOTBALL_CARS.includes(p.id)&&canSelectVehicle(p.id))setCarChoice('home',p.id,footballSkin);else setCarChoice('home',$('car').value,footballSkin);if(room?.offline&&screen==='lobby'){const me=room.players[0];me.car=selectableVehicleId(p.id,roster,'fiesta');me.skin=footballSkin;me.ready=false;lobbyKey='';paintLobby()}},available:()=>!garageDraft&&(screen==='menu'||(screen==='lobby'&&room?.offline))});syncFootballAccount(true);window.addEventListener('hancock-account-changed',()=>{if(garageDraft)syncGarage()});
$('homeCarButton').onclick=()=>{syncFootballAccount();openGarage('home')};$('lobbyCarButton').onclick=()=>openGarage('lobby');
$('garageCancel').onclick=()=>closeGarage();$('garageDone').onclick=()=>closeGarage(true);
const garageCanvas=$('garagePreviewCanvas');
garageCanvas.addEventListener('pointerdown',e=>{if(!garageDraft)return;garageDrag={id:e.pointerId,x:e.clientX};garageCanvas.setPointerCapture?.(e.pointerId)});
garageCanvas.addEventListener('pointermove',e=>{if(garageDrag?.id!==e.pointerId)return;garageYaw+=(e.clientX-garageDrag.x)*.012;garageDrag.x=e.clientX;garageDirty=true});
for(const event of ['pointerup','pointercancel','lostpointercapture'])garageCanvas.addEventListener(event,()=>{garageDrag=null});
garageCanvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();garageYaw+=(e.key==='ArrowLeft'?-.2:.2);garageDirty=true}});
window.addEventListener('resize',()=>{if(garageDraft)garageDirty=true});
window.addEventListener('keydown',e=>{if(garageDraft&&e.key==='Escape'){e.preventDefault();closeGarage()}});
const status=(id,msg)=>{const el=$(id),next=msg||'';if(el.textContent!==next)el.textContent=next};
function visibleTeamName(team,choices){return normaliseTeamColours(choices)[team==='blue'?'blue':'red'].toUpperCase()}
function applyTeamColour(node,team,choices){
 if(!node)return;
 const id=normaliseTeamColours(choices)[team==='blue'?'blue':'red'];
 if(node.dataset.colour!==id){node.dataset.colour=id;const paint=teamColour(team,choices);node.style.setProperty('--team',paint);node.style.setProperty('--team-ink',teamInk(paint))}
}
function paintColourSelector(node,team,choices,canPick,onChoose,countryKits=false,allCountries=false){
 if(!node)return;
 const selected=normaliseTeamColours(choices),other=team==='red'?'blue':'red';node.replaceChildren();node.hidden=!canPick;
 if(!canPick)return;
 for(const [id,hex] of Object.entries(FOOTBALL_TEAM_PALETTE)){
  if(!allCountries&&!['red','blue','yellow','england','argentina'].includes(id))continue;
  if(!countryKits&&(id==='england'||id==='argentina'))continue;
  const b=document.createElement('button');b.type='button';b.className='teamColourSwatch';b.dataset.teamColour=id;b.style.setProperty('--swatch',hex);
  b.disabled=id===selected[other];b.setAttribute('aria-pressed',String(id===selected[team]));b.setAttribute('aria-label',id[0].toUpperCase()+id.slice(1)+' team kit'+(b.disabled?' — already used by opponents':''));b.title=b.getAttribute('aria-label');
  b.onclick=()=>{if(!b.disabled&&id!==selected[team])onChoose(id)};node.append(b);
 }
}
function paintSoloColours(){
 for(const team of ['red','blue']){
  const button=$(team==='red'?'soloRed':'soloBlue'),score=document.querySelector('.previewScores>.'+team);
  applyTeamColour(button,team,soloTeamColours);applyTeamColour(score,team,soloTeamColours);button.textContent=visibleTeamName(team,soloTeamColours);score.querySelector('span').textContent=visibleTeamName(team,soloTeamColours);
 }
 paintColourSelector($('soloTeamColours'),soloTeam,soloTeamColours,true,id=>{soloTeamColours={...soloTeamColours,[soloTeam]:id};paintSoloColours()},true);
}
function chooseTeam(team){soloTeam=team;for(const t of ['red','blue']){const el=$(t==='red'?'soloRed':'soloBlue');el.classList.toggle('chosen',t===team);el.setAttribute('aria-pressed',String(t===team))}paintSoloColours()}
$('soloRed').onclick=()=>chooseTeam('red');$('soloBlue').onclick=()=>chooseTeam('blue');paintSoloColours();
function profile(allowLocal=false){const name=currentAccount()?.username||$('name').value.trim().slice(0,24);if(!name)throw Error('Enter your racer name.');const car=selectableVehicleId($('car').value,roster,'fiesta');if(!currentAccount())save(nameStore,name);save(carStore,car);return {name,car,skin:ownedSkin(footballSkin,car,allowLocal),footballProtocol:FOOTBALL_PROTOCOL,rosterVersion:13,footballTeamColourVersion:3,teamColours:soloTeamColours,teamSize:+$('teamSize').value,duration:+$('duration').value}}
function switchScreen(next){
 if(next!=='lobby'){cupEventsViewer.close();show('worldCupBracketModal',false);show('worldCupNationPicker',false);$('worldCupLineup').replaceChildren()}
 if(screen!==next){closeGarage(false,false);clearInput();phaseKey='';screen=next}
 show('menu',next==='menu');show('offlineModes',next==='offlineModes');show('lobby',next==='lobby');show('hud',next==='match'||next==='results');show('result',next==='results');
 if(next!=='match'){footballCockpit.update(false,0,0);cupIntro.hide();cupHud.hide();show('worldCupHud',false);show('announcement',false);show('ballArrow',false)}
 if(next==='menu'||next==='lobby'||next==='offlineModes'){cachedReplay=null;goalCardKey='';setReplayUI(false);arena.clear();goalEvent=null;resultShown=false;latest=null;older=null;smoother.clear();soloPrevious=null;paused=false;exitOpen=false;show('exitDialog',false)}
 syncOrientation();
 if(next!=='match'){resetFootballMenuScroll(true);scheduleFootballMenuCenter()}
}
function clearInput(){keys.clear();footballTouch.clear()}
// Offline bot mode reuses the real team lobby and simulation. The local
// room is only a view model; it has no invitation code, transport or relay.
function enterOfflineLobby(initial=false,worldCup=false){
 if(initial){
  let mainCar=null;try{mainCar=JSON.parse(read('hancock-vehicle-test-selection-v1','null'))?.id}catch{}
  const savedOfflineCar=read('hancock-football-offline-car');
  const car=selectableVehicleId(offlineFootballCup?offlineFootballCup.players[0].car:FOOTBALL_CARS.includes(mainCar)&&canSelectVehicle(mainCar)?mainCar:FOOTBALL_CARS.includes(savedOfflineCar)&&canSelectVehicle(savedOfflineCar)?savedOfflineCar:$('car').value,roster,'fiesta');
  const name=offlineFootballCup?.players[0].name||currentAccount()?.username||$('name').value.trim().slice(0,24)||'RACER';
  offlineWorldCupSeries=null;you='local';mode='solo';room={offline:true,worldCupAvailable:true,worldCupSupported:true,phase:'lobby',host:true,you,teamColourSelection:true,countryTeamKits:true,teamColours:normaliseTeamColours(soloTeamColours),duration:+$('duration').value,teamSize:+$('teamSize').value,players:[{id:you,name,car,skin:ownedSkin(accountGarage()?.skin||footballSkin,car),team:soloTeam,ready:false,captain:true,bot:false}]};
  if(offlineFootballCup){room.teamSize=2;room.tournament=offlineCupTournament(offlineFootballCup)}
  // Build the World Cup room before the first paint. Previously this clicked
  // through the entire exhibition lobby and rendered its cars just to discard
  // them for the nation picker a moment later.
  else if(worldCup){offlineWorldCupSeries=new WorldCupSeries('england',Date.now());room.worldCup=offlineWorldCupSeries.snapshot();room.worldCupNationConfirmed=false;room.teamSize=2;room.players[0].team='red';room.teamColours={red:offlineWorldCupSeries.nation,blue:offlineWorldCupSeries.opponent}}
  document.body.classList.add('offline-football');$('footballLobbyKicker').textContent='HANCOCK RACING CO. / OFFLINE BOT MATCH';
 }else if(room?.offline){if(offlineWorldCupSeries?.phase==='playing'){offlineWorldCupSeries=null;delete room.worldCup;delete room.worldCupNationConfirmed;room.teamColours=normaliseTeamColours(soloTeamColours);room.players[0].team=soloTeam;}room.phase='lobby';room.players[0].ready=false}
 else return;
 offlineReturnAt=0;game=null;acc=0;switchScreen('lobby');lobbyKey='';paintLobby();
}
function offlineAction(action,data={}){
 if(!room?.offline||screen!=='lobby'||room.phase!=='lobby')return;
 const me=room.players[0];
 if(action==='ready'){if(data.ready===true&&room.worldCup&&room.worldCupNationConfirmed===false)return;me.ready=data.ready===true;}
 else if(action==='loadout'){
  if(!FOOTBALL_CARS.includes(data.car)||!canSelectVehicle(data.car))return;
  if(me.car!==data.car||(me.skin||'')!==ownedSkin(data.skin,data.car)){me.car=data.car;me.skin=ownedSkin(data.skin,data.car);me.ready=false;save('hancock-football-offline-car',me.car);if(offlineFootballCup){const old=offlineFootballCup.players[0];if(old.car!==me.car){old.car=me.car;old.color=vehicleInfo(me.car).color;old.skin='';old.paintFinish='standard';saveOfflineCup(offlineFootballCup)}}}
 }else if(action==='team'){
  if(room.worldCup||!['red','blue'].includes(data.team)||me.team===data.team)return;
  me.team=data.team;me.ready=false;
 }else if(action==='team-colour'){
  const choices=normaliseTeamColours(room.teamColours),other=me.team==='red'?'blue':'red';
  if(room.worldCup||!me.captain||!Object.hasOwn(FOOTBALL_TEAM_PALETTE,data.color)||data.color===choices[other])return;
  if(choices[me.team]!==data.color){room.teamColours={...choices,[me.team]:data.color};me.ready=false}
 }else if(action==='config'){
  if(data.worldCup!==undefined){if(offlineFootballCup)return;
   if(offlineWorldCupSeries?.started&&!offlineWorldCupSeries.complete)return;
   if(data.worldCup===true){
    const nation=data.nation||offlineWorldCupSeries?.nation||'england';if(!isWorldCupNation(nation))return;
    offlineWorldCupSeries=new WorldCupSeries(nation,Date.now());room.worldCup=offlineWorldCupSeries.snapshot();room.worldCupNationConfirmed=data.chooseNation!==true;room.teamSize=2;me.team='red';
    room.teamColours={red:nation,blue:offlineWorldCupSeries.opponent};me.ready=false;
   }else if(data.worldCup===false){
    offlineWorldCupSeries=null;delete room.worldCup;delete room.worldCupNationConfirmed;room.teamColours=normaliseTeamColours(soloTeamColours);me.team=soloTeam;me.ready=false;
   }
  }else{
   if(![1,2].includes(data.teamSize)||![60,120,180,300].includes(data.duration)||offlineWorldCupSeries?.started&&!offlineWorldCupSeries.complete)return;
   const size=offlineWorldCupSeries||offlineFootballCup?2:data.teamSize;
   if(room.teamSize!==size||room.duration!==data.duration){room.teamSize=size;room.duration=data.duration;me.ready=false}
  }
 }else if(action==='start'){
  if(!me.ready||offlineWorldCupSeries?.complete||room.worldCupNationConfirmed===false)return;
  if(offlineWorldCupSeries){offlineWorldCupSeries.start();room.worldCup=offlineWorldCupSeries.snapshot();room.teamColours={red:offlineWorldCupSeries.nation,blue:offlineWorldCupSeries.opponent}}
  newSolo({name:me.name,car:me.car,skin:ownedSkin(me.skin,me.car),teamSize:room.teamSize,duration:room.duration,teamColours:room.teamColours,...(offlineWorldCupSeries?{difficulty:'world-cup'}:{})},me.team);
  if(game){room.phase='match';if(offlineFootballCup)cupHud.update(room,true)}
  return;
 }else return;
 lobbyKey='';paintLobby();
}
function selectOfflineFootballMode(worldCup){
 worldCupReviewKey='';worldCupAutoStartKey='';enterOfflineLobby(true,worldCup);
}
function leaveOfflineGame(){
 if(!offlineEntry)return;if(leaveFootballCup())return;
 const target=new URL('play.html',location.href);target.searchParams.set('v',mainVersion);
 location.replace(target.href);
}
function offlineResults(now){
 if(!offlineEntry||screen!=='results'||!offlineReturnAt)return false;
 const seconds=Math.max(0,Math.ceil((offlineReturnAt-now)/1000));
 status('resultInfo',room?.worldCup?(room.worldCup.complete?'World Cup complete':room.worldCup.replay?'Draw · replay this round':'Next round: '+room.worldCup.round)+' · Team lobby in '+seconds+'s…':'Returning to team selection in '+seconds+'s…');
 $('resultProgress').style.setProperty?.('--progress',(100*Math.max(0,Math.min(1,1-(offlineReturnAt-now)/offlineResultsMs)))+'%');
 if(now>=offlineReturnAt){enterOfflineLobby();return true}
 return false;
}
let footballRankRun=null;
function newSolo(localProfile=null,team=soloTeam){
 try{
  const p=localProfile||profile(true);mode='solo';you='local';footballRankRun=p.difficulty==='world-cup'?null:newRankedRun();const teamColours=normaliseTeamColours(p.teamColours);game=createMatch(cupMatchRoster(offlineFootballCup,you,makeTeams([{id:you,name:p.name,car:selectableVehicleId(p.car,roster,'fiesta'),skin:ownedSkin(p.skin,selectableVehicleId(p.car,roster,'fiesta')),team,captain:true}],p.teamSize,teamColours)),{...p,teamColours});if(offlineFootballCup)game.phaseTime=6;
  arena.clear();soloPrevious=null;cachedReplay=null;goalCardKey='';setReplayUI(false);acc=0;paused=false;cameraMode=DEFAULT_CAMERA;syncCamButton();resultShown=false;goalEvent=null;goalFlashUntil=0;switchScreen('match');status('homeStatus','');show('connection',false);
 }catch(e){status('homeStatus',e.message)}
}
$('solo').onclick=()=>{requestLandscape();newSolo()};
function syncCamButton(){const btn=$('camera'),label=cameraLabel(cameraMode),next=cameraLabel(nextCamera(cameraMode,arena.kind==='3D'));btn.dataset.view=cameraMode;btn.setAttribute('aria-pressed',String(cameraMode==='cockpit'));btn.setAttribute('aria-label',label+' active. Switch to '+next);btn.title=label+' · Switch to '+next;}

function cycleCamera(){if(screen!=='match'||replaying||exitOpen||rotationBlocked)return;cameraMode=nextCamera(cameraMode,arena.kind==='3D');syncCamButton()}
$('camera').onclick=cycleCamera;
const controlCodes=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space']);
window.addEventListener('keydown',e=>{
 if(screen!=='match'||rotationBlocked||exitOpen||e.target.matches('input,select,textarea'))return;
 if(controlCodes.has(e.code)){e.preventDefault();keys.add(e.code)}
 if(e.code==='KeyC'&&!e.repeat)cycleCamera();if(e.code==='Escape'&&!e.repeat)openExit();
});
window.addEventListener('message',e=>{
 if(!integrated||e.source!==window.parent||e.origin!==location.origin||!e.data?.hancockControl)return;
 if(e.data.reset){clearInput();return}
 if(!e.data.down){keys.delete(e.data.code);return}
 if(screen!=='match'||rotationBlocked||exitOpen)return;
 if(controlCodes.has(e.data.code))keys.add(e.data.code);
 if(e.data.code==='Escape')openExit();
 if(e.data.code==='KeyC')cycleCamera();
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);window.addEventListener('pagehide',clearInput);document.addEventListener('visibilitychange',clearInput);
// iOS Safari loupe/selection protection follows the circuit and motorway
// controls. Limit gesture cancellation to the actual pitch/gameplay HUD;
// camera/exit buttons still receive native taps, and menu inputs edit normally.
function footballTextEntry(target){return !!target?.closest?.('input,textarea,select,[contenteditable="true"]')}
function footballGameplayTarget(target){
 if(screen!=='match'||rotationBlocked||exitOpen||footballTextEntry(target))return false;
 return !!target?.closest?.('#arena,#hud');
}
function footballGestureTarget(target){
 if(!footballGameplayTarget(target))return false;
 if(target?.closest?.('[data-drive],#driveControls,#arena'))return true;
 return !target?.closest?.('button,a,select');
}
for(const type of ['selectstart','contextmenu','dragstart']){
 document.addEventListener(type,e=>{if(footballGameplayTarget(e.target)&&e.cancelable)e.preventDefault()},{capture:true,passive:false});
}
document.addEventListener('selectionchange',()=>{
 if(screen!=='match'||rotationBlocked||exitOpen||footballTextEntry(document.activeElement))return;
 const selection=window.getSelection?.();
 const el=node=>node?.nodeType===1?node:node?.parentElement;
 if(selection?.rangeCount&&(footballGameplayTarget(el(selection.anchorNode))||footballGameplayTarget(el(selection.focusNode))))selection.removeAllRanges();
});
for(const type of ['touchstart','touchmove','touchend','gesturestart','gesturechange']){
 document.addEventListener(type,e=>{if(footballGestureTarget(e.target)&&e.cancelable)e.preventDefault()},{capture:true,passive:false});
}
// Share the circuit's tolerant hit zones, independent multi-touch holds,
// slide transfers and bounded one-shot capture of taps between polls.
const footballHeld={};
const footballTouch=installCircuitTouch($('driveControls'),{
 flags:footballHeld,
 selector:'[data-drive]',controlOf:b=>b.dataset.drive==='reverse'?'brake':b.dataset.drive,pressedClass:'active',
 isDriving:()=>screen==='match'&&!rotationBlocked&&!exitOpen&&!replaying,doc:document,win:window
});
document.addEventListener('touchcancel',e=>{footballTouch.clear();if(footballGestureTarget(e.target)&&e.cancelable)e.preventDefault()},{capture:true,passive:false});
function control(peek=false){
 if(screen!=='match'||rotationBlocked||exitOpen||document.hidden||replaying)return neutral();
 const t=peek?footballHeld:footballTouch.sample(),left=keys.has('ArrowLeft')||keys.has('KeyA')||t.left,right=keys.has('ArrowRight')||keys.has('KeyD')||t.right,gas=keys.has('ArrowUp')||keys.has('KeyW')||t.gas,reverse=keys.has('ArrowDown')||keys.has('KeyS')||t.brake,brake=keys.has('Space');
 let pad;try{pad=readPad([...navigator.getGamepads()].find(x=>x?.connected))}catch{}
 let steer=Number(right)-Number(left);if(!steer&&pad)steer=pad.steer;
 return {steer,throttle:Number(gas||pad?.gas||false)-Number(reverse||pad?.brake||false),brake:brake||pad?.drift===true};
}
function openExit(){
 if(screen!=='match'||exitOpen)return;exitOpen=true;clearInput();paused=mode==='solo';$('exitMessage').textContent=mode==='online'?'Leaving an online match gives your car to an AI bot. If you are the host, the room ends.':offlineEntry?'Return to the offline team-selection lobby.':'Return to the Car Football menu.';show('exitDialog',true);syncOrientation();
}
$('exit').onclick=openExit;$('cancelExit').onclick=()=>{exitOpen=false;paused=false;show('exitDialog',false);acc=0;soloPrevious=null;syncOrientation()};
$('confirmExit').onclick=()=>{exitOpen=false;show('exitDialog',false);paused=false;if(mode==='online')leaveRoom();else if(offlineEntry){if(!leaveFootballCup())enterOfflineLobby()}else{game=null;switchScreen('menu')}};
async function checkRelay(){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
 try{const r=await fetch(ONLINE_SOCKET_ENDPOINT+'/health?football=1',{cache:'no-store',signal:controller.signal});const d=await r.json();if(!r.ok||d.footballProtocol!==FOOTBALL_PROTOCOL)throw Error('The football relay update has not deployed yet. Single player is available now.');health=d;return d}finally{clearTimeout(timer)}
}
function busy(value){onlineBusy=value;$('host').disabled=value;$('join').disabled=value}
async function connect(action){
 if(onlineBusy||integrated||integratedEntry||offlineEntry)return;busy(true);const gen=++connectionGeneration;pending=0;requestSeq=0;lastReceivedSeq=0;errorCount=0;lastPoll=0;
 try{
  const p=profile();if(action==='join'&&!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test($('code').value.toUpperCase().replace(/[\s-]/g,'')))throw Error('Enter the eight-character room code.');
  status('homeStatus','Checking online football relay…');await checkRelay();
  if(gen!==connectionGeneration)return;transport?.close();transport=createSocketTransport();status('homeStatus',action==='host'?'Creating private room…':'Joining private room…');
  const token=accountToken(),signedIn=currentAccount();const snap=await transport.request(action,{...p,...(signedIn?{name:signedIn.username}:{}),...(token?{accountToken:token}:{}),code:$('code').value});if(gen!==connectionGeneration)return;
  mode='online';room=null;requestSeq=0;lastReceivedSeq=0;accept(snap);status('homeStatus','');
 }catch(e){if(gen===connectionGeneration){transport?.close();transport=null;status('homeStatus',e?.message||'Could not connect. Try again.')}}
 finally{if(gen===connectionGeneration)busy(false)}
}
$('host').onclick=()=>connect('host');$('join').onclick=()=>connect('join');
function formatCode(code){return code?code.slice(0,4)+'-'+code.slice(4):''}
$('code').addEventListener('input',()=>{$('code').value=$('code').value.toUpperCase().replace(/[^A-Z0-9-]/g,'')});
let copyReset=0;
$('copyCode').onclick=async()=>{
 const code=formatCode(room?.code);if(!code)return;
 const button=$('copyCode'),label=$('roomCodeCopyLabel'),icon=$('roomCodeCopyIcon');
 try{
  if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
  await navigator.clipboard.writeText(code);
  if(room?.code&&formatCode(room.code)!==code)return;
  clearTimeout(copyReset);label.textContent='COPIED!';icon.textContent='✓';button.classList.add('copied');button.setAttribute('aria-label','Room code copied '+code);
  copyReset=setTimeout(()=>{label.textContent='COPY ROOM CODE';icon.textContent='▢';button.classList.remove('copied');button.setAttribute('aria-label','Copy room code '+formatCode(room?.code))},1500);
 }catch{status('lobbyStatus','Share this code with family: '+code)}
};
function closeConnection(message=''){
 connectionGeneration++;transport?.close();transport=null;room=null;latest=older=null;game=null;pending=0;mode='solo';onlineBusy=false;busy(false);switchScreen('menu');if(message)status('homeStatus',message);
}
async function leaveRoom(){
 const t=transport;
 if(!integrated){if(t)t.request('leave').catch(()=>{});closeConnection();return}
 // A deliberate leave is different from returning the entire party to the
 // main lobby. Only this explicit action may close the persistent socket.
 if(transitioning)return;transitioning=true;connectionGeneration++;pending=0;clearInput();
 try{if(t)await Promise.race([t.request('leave').catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1800))])}finally{
  t?.close();transport=null;location.replace(mainURL());
 }
}
$('leave').onclick=()=>{if(integrated&&!window.confirm(room?.host?'Leave the multiplayer room? This will end the room for everyone.':'Leave the multiplayer room?'))return;leaveRoom()};
$('lobbyMainReturn').onclick=()=>{if(leaveFootballCup())return;if(offlineEntry){if(room?.worldCup?.started&&!room.worldCup.complete&&!window.confirm('Leave this World Cup? Your current tournament will end.'))return;game=null;room=null;offlineWorldCupSeries=null;switchScreen('offlineModes');lobbyKey='';worldCupReviewKey='';worldCupAutoStartKey=''}else returnPressed()};
$('offlineModeBack').onclick=()=>leaveOfflineGame();
$('offlineExhibition').onclick=()=>selectOfflineFootballMode(false);
$('offlineWorldCup').onclick=()=>selectOfflineFootballMode(true);
let boostSnapshotRtt=0;
function accept(s,sampleRtt=roundTrip){
 if(transitioning)return;syncRoomAccountRewards(s);
 if(integrated&&s?.footballProtocol!==FOOTBALL_PROTOCOL&&s?.mode==='online'&&s.phase==='lobby'){returnMainLobby(s);return}
 if(s?.footballProtocol!==FOOTBALL_PROTOCOL)throw Error('Wrong room type. Please create a Car Football room.');
 if(integrated&&s.integrated!==true)throw Error('The integrated football room could not be verified.');
 const oldRound=room?.round;room=s;roomReceivedAt=performance.now();you=s.you;errorCount=0;
 if(s.phase==='lobby'){
  const changed=screen!=='lobby';if(changed){switchScreen('lobby');lobbyKey='';status('lobbyStatus','')}
  paintLobby();return;
 }
 if(s.phase==='match'||s.phase==='results'){
  if(oldRound!==s.round||screen==='lobby'||screen==='menu'){
   arena.clear();cachedReplay=null;goalCardKey='';setReplayUI(false);latest=older=null;smoother.clear();resultShown=false;goalEvent=null;goalFlashUntil=0;cameraMode=DEFAULT_CAMERA;syncCamButton();switchScreen('match');
  }
  cupHud.update(s,screen==='match');
  if(s.match&&(!latest||s.match.tick>=latest.tick)){
   if(s.match.replay?.tick===s.match.goal?.tick&&s.match.replay?.frames?.length)cachedReplay=s.match.replay;
   if(ballSmooth&&s.match.replayPacked?.tick===s.match.goal?.tick&&cachedReplay?.tick!==s.match.goal?.tick){const clip=unpackFootballReplay(s.match.replayPacked);if(clip)cachedReplay=clip}
   if(!latest||s.match.tick>latest.tick||s.match.phase!==latest.phase){older=latest;latest=s.match;lastReceiveAt=performance.now();boostSnapshotRtt=sampleRtt;smoother.push(latest,lastReceiveAt)}
  }
  if(s.phase==='results'&&!resultShown&&s.match){showResults(s.match)}
  if(integrated&&s.phase==='results'&&resultShown)paintResultReturn(s);
 }
}
function connectionStatus(message){
 status(screen==='lobby'?'lobbyStatus':screen==='results'?'resultInfo':'homeStatus',message);
}
async function request(action,data={},silent=false){
 if(offlineEntry){offlineAction(action,data);return}
 if(!transport||transitioning||(integrated&&returnRequested&&!['return-lobby','tournament-next'].includes(action)))return;const gen=connectionGeneration,seq=++requestSeq,t=transport;pending++;
 try{
  const sent=performance.now();
  // During play use the persistent socket's independent low-latency pose
  // polls. Lobby/results commands remain serialized by the main shell.
  const result=await(integrated&&silent&&action==='poll'&&screen==='match'&&typeof t.racePoll==='function'?t.racePoll(data):t.request(action,data));
  const measuredRtt=performance.now()-sent;roundTrip=roundTrip?roundTrip*.8+measuredRtt*.2:measuredRtt;
  if(gen!==connectionGeneration)return;
  // A valid main-lobby snapshot always wins over an in-flight football poll.
  if(integrated&&result?.footballProtocol!==FOOTBALL_PROTOCOL&&result?.mode==='online'&&result.phase==='lobby'){
   accept(result);return;
  }
  if(seq<=lastReceivedSeq)return;
  lastReceivedSeq=seq;
  const recovering=errorCount>0;
  accept(result,measuredRtt);
  if(gen!==connectionGeneration)return;
  if(['return-lobby','tournament-next'].includes(action)&&integrated){returnRequested=false;lobbyKey='';if(screen==='lobby')paintLobby();else if(screen==='results')paintResultReturn(room);connectionStatus('Still in football. Returning again is safe.')}
  if((!silent||recovering)&&screen==='lobby'&&!returnRequested)status('lobbyStatus','');
 }catch(e){if(gen!==connectionGeneration)return;
  if(['return-lobby','tournament-next'].includes(action))returnRequested=false;
  if(!silent){
   if(integrated){lobbyKey='';if(screen==='lobby')paintLobby();else if(screen==='results')paintResultReturn(room)}
   connectionStatus(e.message||'The request failed. Try again.');
  }
  else if(++errorCount>=5){
   if(!integrated)closeConnection('Online room disconnected. Please create or join a new room.');
   // Do not destroy the party after a transient relay timeout. Poll slowly
   // and allow the host's return command to be retried.
   else if(screen!=='match')connectionStatus('Connection interrupted. Retrying…');
  }
 }finally{if(gen===connectionGeneration){
  pending=Math.max(0,pending-1);
  // Older commands can be superseded by a newer poll; never leave buttons
  // disabled if the corresponding command promise has already settled.
  if(integrated&&['return-lobby','tournament-next'].includes(action)&&returnRequested){returnRequested=false;lobbyKey='';if(screen==='lobby')paintLobby();else if(screen==='results')paintResultReturn(room)}
 }}
}
function memberRow(p,placeholder=false){
 const row=document.createElement('div');row.className='member'+(placeholder?' bot':'');
 const icon=document.createElement('canvas');icon.width=500;icon.height=255;icon.className='memberCar';icon.setAttribute('aria-hidden','true');paintCar(icon,p.car,p.team,p.skin,p.color,p.number??(p.captain?1:2),room?.teamColours?.[p.team],{yaw:p.team==='blue'?.99:-.99,width:500,height:255});
 const info=document.createElement('div'),name=document.createElement('strong'),sub=document.createElement('small'),tag=document.createElement(!placeholder&&p.id===you?'button':'span');
 name.textContent=placeholder?'AI BOT':p.name+(p.id===you?' (YOU)':'');
 sub.textContent=vehicleInfo(p.car).name+(p.captain?' · CAPTAIN':'')+(p.host&&!offlineEntry?' · HOST':'');
 tag.textContent=placeholder||p.ready?'✓ READY':p.id===you?'READY UP':'WAITING';tag.className=p.ready||placeholder?'readyTag':'waitingTag';
 if(!placeholder&&p.id===you){tag.id='ready';tag.type='button';tag.classList.add('readyToggle');tag.disabled=returnRequested;tag.setAttribute('aria-pressed',String(p.ready));tag.setAttribute('aria-label',p.ready?'Cancel ready':'Mark yourself ready');tag.onclick=()=>{const ready=!room?.players.find(x=>x.id===you)?.ready;if(ready&&!offlineEntry)requestLandscape();request('ready',{ready})}}
 const crown=document.createElement('span');crown.className='captainCrown teamNumberBadge';crown.textContent='#'+(p.number??(p.captain?1:'—'));crown.classList.toggle('captainNumber',p.captain===true);crown.setAttribute('aria-label',p.captain?'Captain, car number 1':'Car number '+(p.number??'unassigned'));crown.title=p.captain?'Captain · #1':'#'+(p.number??'—');
 info.append(name,sub);row.append(crown,icon,info,tag);return row;
}
let worldCupReviewKey='',worldCupAutoStartKey='',worldCupNationDraft='',worldCupNationBusy=false;
function selectingWorldCupNation(s){return !!s?.worldCup&&!s.worldCup.started&&s.worldCupNationConfirmed===false}
function paintNationPicker(s){
 if(!selectingWorldCupNation(s))return;
 if(!isWorldCupNation(worldCupNationDraft)||!s.host)worldCupNationDraft=s.worldCup.nation;
 renderWorldCupNationPicker($('worldCupNationPickerContent'),worldCupNationDraft,{host:s.host,online:!offlineEntry,traits:WORLD_CUP_TRAITS,busy:worldCupNationBusy,
  onStep:dir=>{if(!room?.host||!selectingWorldCupNation(room)||worldCupNationBusy)return;worldCupNationDraft=nextWorldCupNation(worldCupNationDraft,dir);paintNationPicker(room)},
  onConfirm:async nation=>{if(!room?.host||!selectingWorldCupNation(room)||worldCupNationBusy)return;worldCupNationBusy=true;paintNationPicker(room);await request('config',{worldCup:true,nation});worldCupNationBusy=false;if(selectingWorldCupNation(room)){paintNationPicker(room);status('worldCupPickerStatus','Could not confirm the nation. Please try again.')}},
  onBack:()=>{if(s.host)$('lobbyMainReturn').onclick();else $('leave').onclick()}
 });
}
function syncNationPicker(s){
 const pending=selectingWorldCupNation(s),wasOpen=!$('worldCupNationPicker').hidden;
 show('worldCupNationPicker',pending);
 if(pending){show('worldCupBracketModal',false);worldCupReviewKey='';worldCupAutoStartKey='';if(!wasOpen){worldCupNationDraft=s.worldCup.nation;worldCupNationBusy=false}paintNationPicker(s)}
 else{worldCupNationDraft='';worldCupNationBusy=false;if(wasOpen)$('worldCupNationPickerContent').replaceChildren()}
}
function openNationSelection(s=room){
 if(!s?.host||s.worldCup?.started&&!s.worldCup.complete)return;
 worldCupReviewKey='';worldCupAutoStartKey='';worldCupNationDraft=s.worldCup?.nation||'england';request('config',{worldCup:true,nation:worldCupNationDraft,chooseNation:true})
}
function worldCupBracketKey(wc){return JSON.stringify([wc.nation,wc.index,wc.rounds,wc.lastResult,wc.complete,wc.champion])}
function showCupReview(wc){
 if(!wc?.rounds)return;
 worldCupReviewKey=worldCupBracketKey(wc);
 const nextLabel=wc.complete?'RETURN TO CUP LOBBY ›':wc.replay?'REPLAY MATCH ›':'CONTINUE TO MATCH ›';
 renderWorldCupBracket($('worldCupBracketContent'),wc,{onNext:closeCupReview,nextLabel});
 $('worldCupBracketClose').textContent='× CLOSE';show('worldCupBracketModal',true);
 if(offlineEntry){requestAnimationFrame(()=>requestAnimationFrame(()=>{if(screen==='lobby'&&room?.worldCup&&!room.worldCup.complete){const warm=()=>{if(screen==='lobby'&&room?.worldCup&&!room.worldCup.complete)ensureArena()};if(typeof requestIdleCallback==='function')requestIdleCallback(warm,{timeout:1200});else setTimeout(warm,0)}}))}

}
function closeCupReview(){show('worldCupBracketModal',false);maybeStartWorldCup(room)}
function maybeStartWorldCup(s){
 if(!s?.worldCup||selectingWorldCupNation(s)||s.worldCup.complete||screen!=='lobby'||!s.host||$('start').disabled||!$('worldCupBracketModal').hidden||garageDraft)return;
 const k=JSON.stringify([s.round??0,worldCupBracketKey(s.worldCup),s.players.map(p=>[p.id,p.ready])]);
 if(k===worldCupAutoStartKey)return;worldCupAutoStartKey=k;
 // Only the host starts, after every human has confirmed ready in the relay.
 // Keep the existing start command and validation, and a manual retry button.
 request('start',{});
}
function paintLobby(){
 const s=room;if(!s)return;const me=s.players.find(p=>p.id===you);if(!me)return;
 cupEventsViewer.sync(s.tournament);
 for(const logo of document.querySelectorAll('#lobby [data-football-logo]')){setCupBadge(logo,s.tournament,$('footballLogo').src);if(s.worldCup){logo.src='menu-assets/world-cup-logo.webp?v=1';logo.alt='Car Football World Cup'}}
 $('footballLobbyKicker').textContent=s.worldCup?worldCupLabel(s.worldCup):cupEventLabel(s.tournament)||'HANCOCK RACING CO. · CAR FOOTBALL';
 document.querySelector('#lobby .lobbyTitle h1').textContent=s.tournament?'CUP FOOTBALL':s.worldCup?'WORLD CUP FOOTBALL':'FOOTBALL LOBBY';
 $('footballTeamGrid').dataset.teamSize=String(s.teamSize);
 document.querySelector('#lobby .brand').dataset.mode=s.worldCup?(offlineEntry?'OFFLINE WORLD CUP':'ONLINE CO-OP · '+s.players.length+'/2'):offlineEntry?'OFFLINE EXHIBITION':'PRIVATE ROOM · '+s.players.length+'/4';
 show('footballTournamentLobby',!!s.tournament?.finished);
 const wc=s.worldCup,worldLocked=!!wc?.started&&!wc.complete,selectingNation=selectingWorldCupNation(s);
 if(!wc){worldCupReviewKey='';worldCupAutoStartKey=''}
 show('worldCupLineup',!!wc&&!wc.complete&&!selectingNation);show('footballTeamGrid',!wc);show('footballSizeLabel',!wc);
 if(!wc||wc.complete||selectingNation)$('worldCupLineup').replaceChildren();
 const coop=!s.tournament&&(s.exhibitionCoop===true||!!wc);
 const choices=normaliseTeamColours(s.teamColours),canPick=s.teamColourSelection===true,countryKits=!!s.offline||s.countryTeamKits===true;
 const k=JSON.stringify([s.teamSize,s.duration,s.players,s.host,integrated,returnRequested,s.tournament,coop,wc,s.worldCupNationConfirmed,s.worldCupAvailable,choices,canPick,countryKits]);if(k===lobbyKey)return;lobbyKey=k;
 $('roomCode').textContent=formatCode(s.code);$('lobbyDuration').value=s.duration;$('lobbySize').value=s.teamSize;setCarChoice('lobby',me.car,'',false);if(!selectingNation)paintCar($('lobbyCarPreview'),me.car,me.team,me.skin,teamColour(me.team,choices),me.number??(me.captain?1:2),choices[me.team]);if(!offlineEntry&&$('car').value!==me.car){setCarChoice('home',me.car);save(carStore,me.car)}
 $('leave').textContent=integrated?'‹ LEAVE ROOM':'‹ LEAVE';
 show('copyCode',!offlineEntry);show('leave',!offlineEntry);
 show('lobbyMainReturn',offlineEntry||integrated&&s.host&&(!s.tournament||s.tournament.finished));$('lobbyMainReturn').disabled=returnRequested;
 $('lobbyMainReturn').textContent=offlineFootballCup?'‹ CUP LOBBY':offlineEntry?'‹ FOOTBALL MODES':returnRequested?'RETURNING…':s.tournament?.finished?'END TOURNAMENT':'RETURN TO MAIN LOBBY';
 $('lobbyDuration').disabled=!s.host||returnRequested||worldLocked;$('lobbySize').disabled=!s.host||returnRequested||!!wc||!!offlineFootballCup;
 paintWorldCupControls(s);
 const teams=cupMatchRoster(offlineFootballCup,you,makeTeams(s.players,s.teamSize,choices));
 if(wc&&!wc.complete&&!selectingNation){
  renderWorldCupLineup($('worldCupLineup'),wc,{players:teams,teamColours:choices,you,drawCar:drawScorerCar,vehicleName:id=>vehicleInfo(id).name,online:!offlineEntry,duration:s.duration,deferCars:offlineEntry&&!!wc.rounds&&worldCupReviewKey!==worldCupBracketKey(wc),onReady:ready=>{if(screen!=='lobby'||selectingWorldCupNation(room)||$('worldCupBracketModal').hidden===false)return;if(ready)requestLandscape();request('ready',{ready})}});
 }
 for(const team of ['red','blue']){
  const node=$(team+'Team'),panel=node.closest('.teamPanel'),name=visibleTeamName(team,choices);
  applyTeamColour(panel,team,choices);panel.querySelector('h2').textContent=name+' TEAM';
  node.replaceChildren(...(!wc?teams.filter(p=>p.team===team).sort((a,b)=>(a.number??99)-(b.number??99)).map(p=>memberRow(p,!!p.bot)):[]));
  const btn=document.querySelector('[data-team="'+team+'"]');btn.disabled=!!wc||me.team===team;btn.textContent=wc?(team==='red'?'YOUR NATION':'AI OPPONENTS'):me.team===team?'YOUR TEAM':'JOIN '+name;
  const autoExpand=coop&&s.teamSize===1&&s.players.length===2&&me.team!==team&&s.players.some(p=>p.team===team);
  btn.title=autoExpand?'Join the other human and switch to 2v2 against bots':'';
  paintColourSelector(panel.querySelector('.teamCaptainColours'),team,choices,canPick&&!wc&&me.team===team&&me.captain===true&&!returnRequested,id=>request('team-colour',{color:id}),countryKits);
 }
 $('teamColourNotice').hidden=!!wc||!me.captain||canPick&&countryKits;$('teamColourNotice').textContent=canPick?'England and Argentina kits are available when every player updates the game.':'Team kits use red and blue until every player updates the game.';
 if(garageDraft&&garageOrigin==='lobby')garageDirty=true;
 const balanced=['red','blue'].every(t=>{const n=s.players.filter(p=>p.team===t).length;return (coop||n>=1)&&n<=s.teamSize});
 const coOpMatch=coop&&s.players.length===2&&s.players[0].team===s.players[1].team&&s.teamSize===2;
 $('start').disabled=selectingNation||!!wc?.complete||(offlineEntry?!me.ready:!!s.tournament?.finished||returnRequested||!s.host||s.players.length<(wc?.started?1:2)||s.players.some(p=>!p.ready)||!balanced);
 $('start').textContent=s.host?(wc?.complete?'CUP COMPLETE':wc?'START '+wc.round.toUpperCase()+' ›':'START MATCH ›'):'WAITING FOR HOST';
 show('start',!wc||(!wc.complete&&s.host&&!$('start').disabled));
 syncNationPicker(s);
 if(wc&&!selectingNation){if(wc.rounds&&worldCupReviewKey!==worldCupBracketKey(wc))showCupReview(wc);else if(!$('worldCupBracketModal').hidden&&wc.rounds)renderWorldCupBracket($('worldCupBracketContent'),wc,{onNext:closeCupReview,nextLabel:wc.complete?'RETURN TO CUP LOBBY ›':wc.replay?'REPLAY MATCH ›':'CONTINUE TO MATCH ›'});if(s.players.some(p=>!p.ready))worldCupAutoStartKey='';maybeStartWorldCup(s)}
 if(wc)status('lobbyStatus',wc.complete?(wc.phase==='champion'?'WORLD CUP WINNER! Check your garage for rewards.':'Knockout complete. Start a new World Cup to try again.'):wc.replay?'Draw after extra time. Replay this round.':me.ready?'Ready for '+wc.round+'.':'Choose your car, then ready up for '+wc.round+'.');
 else if(offlineEntry)status('lobbyStatus',me.ready?'Ready for kick-off.':'Choose your team, mark yourself ready, then start. Bots fill all other slots.');
 else if(s.tournament?.finished){renderTournamentStandings($('footballTournamentLobby'),s.tournament,s.you,footballCupPreview(s));status('lobbyStatus','Tournament ended early because too few racers remain.');}
 else if(!balanced&&s.players.length>=2)status('lobbyStatus',coop?'Move players so neither team has more than '+s.teamSize+' humans.':'Move players so each team has at least one human and no more than '+s.teamSize+'.');
 else if(s.players.length<2)status('lobbyStatus','Share the room code with another player.');
 else if(coOpMatch)status('lobbyStatus','CO-OP: Two human teammates vs two AI bots.');
 else if(coop&&s.players.length===2)status('lobbyStatus','EXHIBITION: Join the same team to play 2v2 against AI.');
 else if(['Move players','Share the room','CO-OP:','EXHIBITION:'].some(text=>$('lobbyStatus').textContent.startsWith(text)))status('lobbyStatus','');
}
for(const b of document.querySelectorAll('[data-team]'))b.onclick=()=>request('team',{team:b.dataset.team});
$('start').onclick=()=>{requestLandscape();request('start',{})};
let championLineup=null,championKey='';
function paintChampions(s){
 const wc=s?.worldCup,active=wc?.phase==='champion'&&!!wc.champion;
 show('footballChampions',active);
 if(!active){championKey='';championLineup=null;$('footballChampions').replaceChildren();return}
 const players=championLineup?.nation===wc.champion?championLineup.players:makeTeams(s.players,s.teamSize,s.teamColours);
 const ownsElite=!!currentAccount()?.unlocks?.includes('world-cup-online-champion');
 const key=JSON.stringify([wc.champion,players,s.host,s.you,s.code,ownsElite]);if(key===championKey)return;championKey=key;
 renderFootballChampions($('footballChampions'),{nation:wc.champion,players,you,drawCar:drawScorerCar,vehicleName:id=>vehicleInfo(id).name,
  teamPaint:()=>FOOTBALL_TEAM_PALETTE[wc.champion],online:!offlineEntry,host:!!s.host,mainLobby:integrated,roomCode:s.code?formatCode(s.code):'',ownsElite,
  onBack:()=>offlineEntry||integrated&&s.host?$('lobbyMainReturn').onclick():$('leave').onclick(),
  onBracket:()=>showCupReview(room?.worldCup),onNew:()=>openNationSelection(),onCopy:async()=>{await $('copyCode').onclick();return $('roomCodeCopyLabel').textContent==='COPIED!'}});
}
function paintWorldCupControls(s){
 paintChampions(s);
 const wc=s.worldCup,allowed=!!wc||!s.tournament&&(offlineEntry||s.worldCupAvailable===true),locked=!!wc?.started&&!wc.complete;
 show('worldCupControls',allowed&&(!offlineEntry||!!wc));if(!allowed||offlineEntry&&!wc)return;
 const modeSelect=$('worldCupMode'),nationSelect=$('worldCupNation');fillWorldCupNations(nationSelect);modeSelect.value=wc?'world-cup':'exhibition';modeSelect.disabled=!s.host||locked||returnRequested;
 show('worldCupNationLabel',false);show('worldCupNationChange',!!wc&&s.host&&!locked&&!wc.complete);show('worldCupBracketOpen',!!wc&&!selectingWorldCupNation(s));show('worldCupSummary',!!wc?.complete);show('worldCupReset',!!wc?.complete&&s.host);
 if(wc){nationSelect.value=wc.nation;nationSelect.disabled=!s.host||locked||returnRequested;status('worldCupSummaryText',wc.complete?worldCupLabel(wc)+(wc.champion?' · '+nationLabel(wc.champion):''):worldCupLabel(wc)+' · '+nationLabel(wc.nation)+' vs '+nationLabel(wc.opponent));const own=WORLD_CUP_TRAITS[wc.nation],opp=WORLD_CUP_TRAITS[wc.opponent];status('worldCupTrait',wc.complete?'':nationName(wc.nation)+': '+(own?.label||'')+' · '+nationName(wc.opponent)+': '+(opp?.label||''));$('worldCupTrait').title=opp?.description||'';}

}
$('worldCupMode').onchange=()=>{if($('worldCupMode').value==='world-cup')openNationSelection();else request('config',{worldCup:false})};
$('worldCupNationChange').onclick=()=>openNationSelection();
$('worldCupReset').onclick=()=>openNationSelection();
$('worldCupBracketOpen').onclick=()=>showCupReview(room?.worldCup);
$('fpViewBracket').onclick=()=>showCupReview(room?.worldCup);
$('worldCupBracketClose').onclick=closeCupReview;
function configChange(){request('config',{duration:+$('lobbyDuration').value,teamSize:+$('lobbySize').value})}
$('lobbyDuration').onchange=configChange;$('lobbySize').onchange=configChange;
function showResults(s){
 if(offlineFootballCup&&recordOfflineCup(offlineFootballCup,'football',cupFootballRows(offlineFootballCup,s,you),{winner:s.winner,score:s.score})){saveOfflineCup(offlineFootballCup);room.tournament=offlineCupTournament(offlineFootballCup)}
 if(offlineWorldCupSeries&&mode==='solo'&&offlineWorldCupSeries.record(s)){room.worldCup=offlineWorldCupSeries.snapshot();if(offlineWorldCupSeries.complete){if(offlineWorldCupSeries.phase==='champion')showLocalWorldCupRewards(grantLocalWorldCupReward({nation:offlineWorldCupSeries.nation,complete:true,won:true}));}else room.teamColours={red:offlineWorldCupSeries.nation,blue:offlineWorldCupSeries.opponent};}
 if(mode==='online'&&room?.worldCup?.phase==='champion'&&!currentAccount())showLocalWorldCupRewards(grantLocalWorldCupReward({nation:room.worldCup.nation,complete:true,won:true}));
 if(mode==='solo'&&footballRankRun){const run=footballRankRun;footballRankRun=null;const mine=s.cars.find(c=>c.id===you);if(mine&&!mine.bot){void (async()=>{await submitRankedScore(run,'football_solo_goals',mine.goals,undefined,mine.car);if(s.winner===mine.team)await submitRankedScore(run,'football_solo_wins',1,undefined,mine.car)})()}}
 resultShown=true;setReplayUI(false);switchScreen('results');show('exitDialog',false);exitOpen=false;paused=false;
 for(const logo of document.querySelectorAll('#result [data-football-logo]')){setCupBadge(logo,room?.tournament,$('footballLogo').src);if(room?.worldCup){logo.src='menu-assets/world-cup-logo.webp?v=1';logo.alt='Car Football World Cup'}}
 $('footballResultKicker').textContent=room?.worldCup?'WORLD CUP · '+(room.worldCup.lastResult?['QUARTER-FINAL','SEMI-FINAL','FINAL'][room.worldCup.lastResult.index]:room.worldCup.round.toUpperCase()):cupEventLabel(room?.tournament)||'HANCOCK RACING CO. / CAR FOOTBALL';
 const choices=normaliseTeamColours(s.teamColours||room?.teamColours),title=s.winner?visibleTeamName(s.winner,choices)+' WINS!':'DRAW';
 const wc=room?.worldCup;if(wc?.phase==='champion')championLineup={nation:wc.champion,players:s.cars.filter(c=>c.team==='red').map(c=>({...c}))};
 for(const team of ['red','blue']){const card=document.querySelector('#result .finalScore>.'+team);applyTeamColour(card,team,choices);card.querySelector('span:not(.fpFlag)').textContent=visibleTeamName(team,choices);renderResultScore(card,choices[team],teamColour(team,choices),s.winner===team)}
 $('resultTitle').textContent='FULL TIME';$('resultTitle').style.color='';status('footballResultWinner',wc?.phase==='champion'?'WORLD CHAMPIONS!':wc?.phase==='eliminated'?'WORLD CUP ELIMINATED':wc&&s.winner==='red'?visibleTeamName('red',choices)+' ADVANCE':title);show('fpViewBracket',!!wc?.rounds);
 $('finalRed').textContent=s.score.red;$('finalBlue').textContent=s.score.blue;
 renderFootballResults($('resultPlayers'),s,{choices,you,teamPaint:side=>teamColour(side,choices),drawCar:drawScorerCar,vehicleName:id=>vehicleInfo(id).name,worldCup:!!wc});
 show('footballTournamentStandings',false);show('resultPlayers',true);show('worldCupResultBracket',false);
 show('resultProgress',offlineEntry||mode==='online');$('resultProgress').style.setProperty?.('--progress','0%');
 if(offlineFootballCup&&['results','complete'].includes(offlineFootballCup.phase)){room.phase='results';offlineReturnAt=0;show('resultProgress',false);show('resultBack',true);$('resultBack').disabled=false;$('resultBack').textContent='VIEW CUP STANDINGS ›';show('rematch',false);status('resultInfo','FULL TIME · VIEW CUP STANDINGS');return}
 if(offlineEntry){room.phase='results';offlineReturnAt=performance.now()+offlineResultsMs;show('resultBack',false);show('rematch',false);offlineResults(performance.now());return}
 if(integrated){paintResultReturn(room);return}
 show('resultBack',true);show('rematch',true);$('resultBack').disabled=false;$('rematch').disabled=false;
 $('resultBack').textContent=mode==='online'?'RETURN TO LOBBY':'BACK TO MENU';
 $('rematch').textContent=mode==='online'?'READY FOR NEXT MATCH':'PLAY AGAIN ›';
 status('resultInfo',mode==='online'?'Returning to the lobby automatically…':s.overtime?'Golden goal / extra time':'Full time');
}
const footballCupResults=createCupResultsView();
function footballCupPreview(s){return {key:'football',name:id=>vehicleInfo(id).name,fallback:id=>{const p=s.players.find(p=>p.id===id);return p&&{car:p.car,color:p.color,team:p.team,teamLivery:true,number:p.number,teamKitId:s.teamColours?.[p.team]}},draw:(canvas,v)=>drawScorerCar(canvas,v.car,v.teamLivery?v.team:null,v.teamLivery?null:v.color,-.99,1,v)}}
function advanceFootballTournament(){
 if(!room?.tournament||returnRequested||transitioning)return;
 if(screen==='results'&&footballCupResults.stage(room)==='event'){footballCupResults.reveal(room);paintResultReturn(room);return}
 if(!room.host)return;
 if(screen==='results'&&openPendingCupPodium($('footballTournamentStandings')))return;
 const t=room.tournament;
 if(!['results','complete'].includes(t.phase)||room.serverTime+Math.max(0,performance.now()-roomReceivedAt)<t.nextAt)return;
 returnRequested=true;if(screen==='lobby'){lobbyKey='';paintLobby()}else paintResultReturn(room);
 request('tournament-next');
}
function paintFootballTournamentResult(s){
 const t=s?.tournament;if(!t||!['results','complete'].includes(t.phase))return false;
 if(footballCupResults.stage(s)==='event'){
  renderTournamentStandings($('footballTournamentStandings'),null,s.you);show('resultPlayers',true);show('resultProgress',false);
  show('rematch',false);$('rematch').disabled=true;show('resultBack',true);$('resultBack').disabled=false;$('resultBack').textContent='VIEW CUP STANDINGS ›';
  status('resultInfo','Full time · Cup standings in '+footballCupResults.seconds(s)+'s');return true;
 }
 $('footballTournamentStandings').dataset.podiumFooter=String(!!s.host);
 renderTournamentStandings($('footballTournamentStandings'),t,s.you,footballCupPreview(s));show('resultPlayers',false);show('resultProgress',false);
 show('rematch',false);$('rematch').disabled=true;show('resultBack',s.host);
 const seconds=Math.max(0,Math.ceil((t.nextAt-s.serverTime-Math.max(0,performance.now()-roomReceivedAt))/1000));
 $('resultBack').disabled=returnRequested||seconds>0;$('resultBack').textContent=returnRequested?'RETURNING…':t.finished?(pendingCupPodium($('footballTournamentStandings'))?'VIEW PODIUM ›':'FINISH TOURNAMENT'):'NEXT EVENT ›';
 status('resultInfo',s.host?(seconds?'Standings locked · '+seconds+'s':t.finished?'Tournament complete. Return to the main lobby.':'Continue to the next event when ready.'):'Waiting for host to '+(t.finished?'finish the tournament.':'continue to the next event.'));
 return true;
}
function paintResultReturn(s){
 if(!integrated||!s||s.phase!=='results')return;
 if(paintFootballTournamentResult(s))return;
 show('resultBack',false);$('resultBack').disabled=true;
 show('rematch',false);$('rematch').disabled=true;
 const seconds=s.returnAt?Math.max(0,Math.ceil((s.returnAt-s.serverTime)/1000)):10;
 status('resultInfo',s.worldCup?(s.worldCup.complete?'World Cup complete':s.worldCup.replay?'Draw · replay this round':'Next round: '+s.worldCup.round)+' · Returning in '+seconds+'s…':'Returning everyone to team selection in '+seconds+'s…');
 $('resultProgress').style.setProperty?.('--progress',(100*Math.max(0,Math.min(1,1-seconds/10)))+'%');
}
$('resultBack').onclick=()=>{if(offlineFootballCup){leaveFootballCup('standings');return}if(room?.tournament){advanceFootballTournament();return}if(integrated){returnPressed();return}if(mode==='online')request('continue',{});else{game=null;switchScreen('menu')}};
$('rematch').onclick=()=>{
 if(integrated||integratedEntry||offlineEntry)return;
 if(mode==='online')request('continue',{});else{requestLandscape();newSolo()}
};
function interpolation(now){return smoother.sample(now)}
function paintScoringCar(goal){
 if(!goal.scorerCar||!goal.scorerTeam)return false;
 paintCar($('announceCar'),goal.scorerCar,goal.scorerTeam,'',goal.scorerColor||teamColour(goal.scorerTeam,room?.teamColours),goal.scorerNumber??1,room?.teamColours?.[goal.scorerTeam]);
 return true;
}
function paintGoalCard(goal){
 if(!goal)return;
 const key=[goal.tick,goal.scorer,goal.scorerCar,goal.scorerTeam,goal.scorerColor,goal.scorerNumber,goal.ownGoal].join('|');
 if(key===goalCardKey)return;goalCardKey=key;
 const name=goal.scorer||'GOAL SCORED',car=goal.scorerCar?vehicleInfo(goal.scorerCar).name:'';
 $('announceScorer').textContent=name;$('replayScorer').textContent=name;
 $('announceCarName').textContent=car;$('replayCarName').textContent=car;
 const ok=paintScoringCar(goal);
 if(ok){const c=$('replayCar');c.getContext('2d').clearRect(0,0,c.width,c.height);c.getContext('2d').drawImage($('announceCar'),0,0,c.width,c.height)}
 for(const id of ['announceCar','replayCar'])show(id,ok);
}
function setReplayUI(active){
 if(replaying===active)return;
 replaying=active;clearInput();
 $('hud').classList.toggle('replaying',active);
 show('replayBanner',active);
}
function replayView(state,now){
 if(!state||state.phase!=='goal'||!state.goal||screen!=='match'){if(ballSmooth)trialReplayClock.clear();setReplayUI(false);return null}
 const clip=mode==='solo'?state.replay:cachedReplay;
 // Use the server phase clock, not when a particular client received the goal.
 const phaseLeft=mode==='online'?(ballSmooth?trialReplayClock.sample(state.goal.tick,state.phaseTime,lastReceiveAt,now):Math.max(0,state.phaseTime-Math.min(.15,Math.max(0,(now-lastReceiveAt)/1000)))):state.phaseTime;
 const active=phaseLeft<=GOAL_REPLAY_SECONDS && clip?.tick===state.goal.tick && !!clip.frames?.length;
 setReplayUI(active);
 if(!active)return null;
 const progress=Math.max(0,Math.min(1,(GOAL_REPLAY_SECONDS-phaseLeft)/(GOAL_REPLAY_SECONDS-.55)));
 let view=sampleGoalReplay(state,clip,progress);
 if(ballSmooth&&mode==='online')view={...view,ball:smoothFootballReplayBall(clip,view.tick,view.ball)};
 paintGoalCard(state.goal);
 $('replayTeam').textContent=visibleTeamName(state.goal.team,state.teamColours||room?.teamColours)+' TEAM GOAL'+(state.goal.ownGoal?' · OWN GOAL':'');
 $('replayTeam').style.setProperty('--replay-team',teamColour(state.goal.team,state.teamColours||room?.teamColours));
 $('replayProgress').style.transform='scaleX('+Math.max(0,Math.min(1,1-phaseLeft/GOAL_REPLAY_SECONDS))+')';
 return view;
}
// Paint the player's actual team-kit car only when its identity or livery
// changes. Regular score/HUD updates never redraw the thumbnail.
let playerHudCarKey='';
function paintPlayerHudCar(me,choices){
 if(!me){$('youCard').hidden=true;playerHudCarKey='';return}
 const number=me.number??(me.captain?1:2),paint=me.color||teamColour(me.team,choices),team=visibleTeamName(me.team,choices);
 const key=JSON.stringify([me.id,me.car,me.team,team,paint,number]);
 if(key!==playerHudCarKey){
  playerHudCarKey=key;paintCar($('youCar'),me.car,me.team,'',paint,number,choices[me.team]);
  $('youNumber').textContent='#'+number;$('youLabel').textContent=team+' TEAM';
  $('youCard').style.borderColor=teamColour(me.team,choices);
  $('youCard').setAttribute('aria-label',vehicleInfo(me.car).name+', number '+number+', '+team+' team');
 }
 if($('youCard').hidden)$('youCard').hidden=false;
}
function paintFootballDriftMeter(me){
 if(me){
  const set=(id,v)=>{v=String(v);if($(id).textContent!==v)$(id).textContent=v};
  const c=me.charge||0,boost=me.boost||0,over=me.overheat||0,d=FOOTBALL_DRIVE,ready=me.drifting&&c>=d.blueMin&&c<=d.blueMax,hot=me.drifting&&c>d.blueMax;
  const state=boost>0?'boost':over>0||hot?'hot':ready?'ready':me.drifting?'charge':'idle';
  set('driftLabel',boost>0?'BLUE BOOST!':over>0?'OVERHEAT!':ready?'BLUE — ACCELERATE':hot?'TOO HOT':me.drifting?'SKIDDING — COUNTERSTEER':'');
  const el=$('driftHud');if(el.dataset.state!==state)el.dataset.state=state;
  // Circuit meter shows actual charge, not a separate boost countdown.
  const fill=Math.round(c*2)/2,edge=$('chargeEdge'),meter=$('driftMeter'),width=fill+'%',left=Math.min(99.5,Math.max(0,fill))+'%';
  if($('driftFill').style.width!==width)$('driftFill').style.width=width;
  if(edge.style.left!==left)edge.style.left=left;
  edge.classList.toggle('visible',me.drifting&&c>1);edge.classList.toggle('blue',c>=d.blueMin&&c<=d.blueMax);edge.classList.toggle('red',c>d.blueMax);
  meter.classList.toggle('in-blue',ready);meter.classList.toggle('in-red',hot);
 }
}
function hud(s,now){
 if(!s)return;
 const worldCup=room?.worldCup;show('worldCupHud',!!worldCup&&screen==='match');if(worldCup)status('worldCupHudText',worldCupLabel(worldCup));
 const second=Math.max(0,Math.ceil(s.remaining)),label=Math.floor(second/60)+':'+String(second%60).padStart(2,'0');
 const set=(id,v)=>{v=String(v);if($(id).textContent!==v)$(id).textContent=v};
 set('time',label);set('period',s.overtime?'GOLDEN GOAL':'MATCH TIME');set('redScore',s.score.red);set('blueScore',s.score.blue);
 const choices=normaliseTeamColours(s.teamColours||room?.teamColours);
 for(const team of ['red','blue']){const score=document.querySelector('.scoreboard .score.'+team);applyTeamColour(score,team,choices);const label=score.querySelector('span'),text=visibleTeamName(team,choices);if(label.textContent!==text)label.textContent=text}
 const me=s.cars.find(c=>c.id===you);paintPlayerHudCar(me,choices);
 if(mode==='online'){show('connection',true);set('connection',errorCount?'RECONNECTING…':'ONLINE · '+Math.round(roundTrip)+' ms')}else show('connection',false);
 show('driftHud',!!me&&s.phase==='play'&&screen==='match'&&!replaying);
 if(me&&!(ballSmooth&&mode==='online'&&s.phase==='play'&&!replaying))paintFootballDriftMeter(me);
 const intro=cupIntro.update(room,s.phase==='countdown'?s.phaseTime:0,(mode==='online'||!!offlineFootballCup)&&screen==='match');
 let title='',sub='';
 if(s.phase==='goal'&&!replaying){paintGoalCard(s.goal);title=visibleTeamName(s.goal.team,choices)+' GOAL!';sub=s.goal.ownGoal?'OWN GOAL':'GOAL SCORED';$('announceMain').style.color=teamColour(s.goal.team,choices)}
 else if(s.phase==='countdown'){title=s.phaseTime>0?String(Math.max(1,Math.ceil(s.phaseTime))):'GO!';sub=s.overtime?'GOLDEN GOAL':'KICK OFF';$('announceMain').style.color='white'}
 else if(s.phase==='play'&&phaseKey==='countdown'){goalFlashUntil=now+650}
 if(s.phase==='play'&&now<goalFlashUntil){title='GO!';sub='';$('announceMain').style.color='white'}
 show('announceCarCard',s.phase==='goal'&&!replaying&&!!s.goal?.scorer);
 phaseKey=s.phase;show('announcement',!intro&&!!title&&screen==='match');if(title){set('announceMain',title);set('announceSub',sub);$('announceSub').hidden=!sub}
 if(me&&s.phase==='play'&&(cameraMode==='chase'||cameraMode==='cockpit')){const a=Math.atan2(s.ball.x-me.x,s.ball.z-me.z)-me.yaw,relative=Math.atan2(Math.sin(a),Math.cos(a));show('ballArrow',Math.abs(relative)>.66);$('ballArrow').textContent=Math.abs(relative)>2.35?'▼ BALL BEHIND':relative>0?'◀ BALL':'BALL ▶'}else show('ballArrow',false);
 drawRadar(s,me);
}
const radar=$('minimap').getContext('2d');
function drawRadar(s,me){
 const cw=190,ch=244,pad=17,W=FIELD.halfWidth,L=FIELD.halfLength,sx=(cw-2*pad)/(W*2),sz=(ch-2*pad)/(L*2),flip=me?.team==='blue'?-1:1;
 const X=x=>cw/2-x*sx*flip,Y=z=>ch/2-z*sz*flip;
 radar.fillStyle='#132c40';radar.fillRect(0,0,cw,ch);radar.fillStyle='#203e55';radar.fillRect(pad,pad,cw-2*pad,ch-2*pad);radar.strokeStyle='#8baec5';radar.lineWidth=1.8;radar.strokeRect(pad,pad,cw-2*pad,ch-2*pad);radar.beginPath();radar.moveTo(pad,ch/2);radar.lineTo(cw-pad,ch/2);radar.stroke();radar.beginPath();radar.arc(cw/2,ch/2,8*sx,0,Math.PI*2);radar.stroke();
 for(const d of [-1,1]){radar.fillStyle=teamColour(d===1?'blue':'red',s.teamColours||room?.teamColours);radar.fillRect(cw/2-FIELD.goalHalf*sx,Y(d*L)-3,FIELD.goalHalf*sx*2,6)}
 for(const c of s.cars){radar.fillStyle=c.color||teamColour(c.team,s.teamColours||room?.teamColours);radar.beginPath();radar.arc(X(c.x),Y(c.z),c.id===you?7.5:5.5,0,Math.PI*2);radar.fill();if(c.id===you){radar.strokeStyle='#fff';radar.lineWidth=2.5;radar.stroke()}}
 radar.fillStyle='#fff';radar.beginPath();radar.arc(X(s.ball.x),Y(s.ball.z),4.5,0,Math.PI*2);radar.fill();
}
let lastRadar=0,lastBoostGauge=0,footballPollTimer=0,lastArenaDraw=0,lastGapReset=0;
const footballPerf=createPerfMeter(),footballRenderLimiter=createRenderLimiter();
function pollFootball(){
 const now=performance.now();
 let wait=mode==='online'&&screen==='match'?40:160;
 if(mode==='online'&&transport&&room&&!transitioning&&!returnRequested){
  const players=room.players.filter(p=>!p.disconnected).length,pacing=ballSmooth?footballTrialPacing(players,roundTrip):multiplayerCadence('football',players,roundTrip);
  const baseInterval=screen==='match'?(ballSmooth&&latest?.phase==='goal'?Math.max(100,pacing.interval):pacing.interval):screen==='results'?200:330;
  const interval=integrated&&errorCount>0?Math.min(4000,Math.max(300,baseInterval)*2**Math.min(errorCount,5)):baseInterval;
  wait=Math.max(16,interval-(now-lastPoll));
  if(now-lastPoll>=interval&&pending<(screen==='match'?pacing.maxInFlight:1)){lastPoll=now;wait=interval;const input=screen==='match'?control():neutral();if(ballSmooth)lastTrialInput=input;request('poll',{round:room.round,replayTick:cachedReplay?.tick,...(screen==='match'?{compactCup:1,compactFootball:1,...(ballSmooth?{ballPathSince:latest?.tick??0,compactReplay:1}:{})}:{}),input},true)}
 }

 footballPollTimer=setTimeout(pollFootball,wait);
}
pollFootball();
function sendTrialInput(now,input){
 if(!ballSmooth||mode!=='online'||screen!=='match'||latest?.phase!=='play'||!transport||!room||transitioning||returnRequested||pending>=3||!footballInputChanged(input,lastTrialInput))return;
 const release=input.throttle>.15&&(lastTrialInput?.throttle||0)<=.15&&!input.brake&&latest.cars?.find(c=>c.id===you)?.drifting;
 if(now-lastPoll<(release?16:30))return;
 lastPoll=now;const actual=control();lastTrialInput=actual;
 request('poll',{round:room.round,replayTick:cachedReplay?.tick,compactCup:1,compactFootball:1,ballPathSince:latest.tick,compactReplay:1,input:actual},true);
}
function loop(now){
 const dt=prevTime?Math.min(.25,(now-prevTime)/1000):0;prevTime=now;
 let state=null;
 if(mode==='solo'&&game&&(screen==='match'||screen==='results')){
  if(screen==='match'&&!paused&&!rotationBlocked){setInput(game,you,control());acc+=dt;let n=0;while(acc+1e-8>=STEP&&n++<15){soloPrevious=captureMatchPose(game);stepMatch(game);acc-=STEP}}
  state=game;
  if(game.phase==='finished'&&!resultShown)showResults(game);
 }else if(mode==='online'&&(screen==='match'||screen==='results'))state=interpolation(now);
 const replay=replayView(state,now);
 let rendered=mode==='solo'&&state&&!paused&&!rotationBlocked?interpolateMatchPose(soloPrevious,state,acc/STEP,state):state;
 if(ballSmooth&&mode==='online'&&screen==='match'&&!replay&&state?.phase==='play'){
  const input=control(true);sendTrialInput(now,input);rendered=localFootballFeedback.sample(rendered,latest,you,input,now,roundTrip);
  if(now-lastBoostGauge>=16){lastBoostGauge=now;paintFootballDriftMeter(footballBoostGauge(latest,you,input,now,lastReceiveAt,roundTrip,FOOTBALL_DRIVE,{snapshotRtt:boostSnapshotRtt,dispatchDelay:footballBoostDispatchDelay(now,lastPoll,pending,roundTrip)}))}
 }else{localFootballFeedback.clear();lastTrialInput=null}
 drawGarage();
 // Present gameplay at 60 FPS while input, interpolation and polling retain their cadence.
 const matchVisual=screen==='match',renderDue=matchVisual?footballRenderLimiter.allow(now):now-lastArenaDraw>=1000/24;if(!matchVisual)footballRenderLimiter.reset();
 if(!document.body.classList.contains('cup-podium-open')&&renderDue&&screen!=='offlineModes'&&!(screen==='lobby'&&room?.worldCup)){lastArenaDraw=now;
  const effective=footballRenderCamera(cameraMode,{matching:matchVisual,paused,exitOpen,rotationBlocked,replay,phase:rendered?.phase,hasLocal:!!rendered?.cars?.some(c=>c.id===you),supportsCockpit:arena.kind==='3D'});
  const cockpitRendered=arena.draw(replay||rendered,you,effective,now,mode==='online')===true;
  footballCockpit.update(cockpitRendered,cockpitRendered?control(true).steer:0,dt);
 }
 if(renderDue||mode!=='online'||screen!=='match')footballPerf.update(now,mode==='online'&&screen==='match',{rtt:roundTrip,ratio:arena.ratio??1,queue:pending,gap:smoother.samples.length?Math.max(smoother.maxArrivalGap,now-smoother.arrival):0,buffer:smoother.tick===null?0:Math.max(0,(smoother.samples.at(-1).tick-smoother.tick)*1000/60),...(ballSmooth?{recoveries:smoother.recoveries,playRecoveries:smoother.playRecoveries,peakBuffer:smoother.peakBuffer,lastRecovery:smoother.lastRecovery}:{})});
 if(now-lastGapReset>=1500){lastGapReset=now;smoother.maxArrivalGap=0}
 if(state&&(now-lastRadar>=33||phaseKey!==state.phase)){lastRadar=now;hud(state,now)}
 if(mode==='online'&&screen==='results'&&room?.tournament&&errorCount===0)paintFootballTournamentResult(room);
 else if(mode==='online'&&screen==='results'&&room?.returnAt&&errorCount===0){
  const seconds=Math.max(0,Math.ceil((room.returnAt-room.serverTime-Math.max(0,now-roomReceivedAt))/1000));status('resultInfo',room.worldCup?(room.worldCup.complete?'World Cup complete':room.worldCup.replay?'Draw · replay this round':'Next round: '+room.worldCup.round)+' · Returning in '+seconds+'s…':(integrated?'Returning everyone to team selection in ':'Returning to the lobby in ')+seconds+'s…');$('resultProgress').style.setProperty?.('--progress',(100*Math.max(0,Math.min(1,1-seconds/(integrated?10:14))))+'%');
 }
 offlineResults(now);
 requestAnimationFrame(loop);
}
window.addEventListener('pagehide',()=>{clearTimeout(footballPollTimer);footballPollTimer=0;if(!integrated)transport?.close()});
window.addEventListener('pageshow',event=>{if(event.persisted&&!footballPollTimer)pollFootball()});
syncCamButton();syncOrientation();
if(offlineEntry){document.body.classList.add('offline-football');if(offlineFootballCup)enterOfflineLobby(true);else switchScreen('offlineModes')}
else if(integratedEntry&&!resumeFootball()){
 // Bad/expired handoff must not silently create another socket.
 $('solo').disabled=$('host').disabled=$('join').disabled=true;
 show('menu',false);show('handoffError',true);$('handoffBack').href=mainURL();try{const shell=window.parent.hancockLANTransport;shell?.completeHandoff?.(shell.handoffToken?.())}catch{}
}
requestAnimationFrame(loop);
window.dispatchEvent?.(new Event('hancock-football-menu-ready'));
