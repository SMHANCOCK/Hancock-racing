import {newDirectCar,stepDirectCar,directIntent,resolveDirectRoll,directCarFrame,advanceDirectBots} from './bowling-direct.js?v=1';
import {createPartyCupFlow} from './party-cup.js?v=7';
import {bowlingHudLanes,bowlingHudTotal,paintBowlingHudCar} from './bowling-hud.js?v=1';
import {bowlingResultRows,bowlingSpectatorCandidates,bowlingSpectatorTarget,nextBowlingSpectator} from './bowling-presentation.js?v=1';
import {RETRO_MURAL_HEIGHT,RETRO_MURAL_Y,RETRO_TV_Y,RETRO_CEILING_Y,RETRO_ART_WIDTH,RETRO_ART_HEIGHT,paintRetroMural,paintRetroFascia,paintRetroReflection,attachRetroLaneReflection} from './bowling-retro-art.js?v=2';
import {bowlingTvCamera,createBowlingScoreCamera} from './bowling-tv-camera.js?v=2';
const scoreCamera=createBowlingScoreCamera();
import {MONITOR_WIDTH,MONITOR_HEIGHT,bowlingMonitorModel,bowlingMonitorEvent,paintBowlingScoreboard,paintBowlingCelebration,paintBowlingSharedScoreboard} from './bowling-monitor.js?v=3';
import {createPartyCache,disposePartyCar,watchPartyContext} from './party-render-cache.js?v=1';
import {installPartyFullscreen} from './party-fullscreen.js?v=2';
import {DRIVE_STEP,DRIVE_KEYS,newLaunchCar,stepLaunchCar,launchIntent,drivePose,packDrive,canAlignCar,bowlingAlignment,bowlingCoastPower,bowlingPowerQuality,BOWLING_AMBER_MIN,BOWLING_SWEET_MIN,BOWLING_SWEET_MAX,BOWLING_AMBER_MAX,BOWLING_APPROACH} from './bowling-drive.js?v=17';
import {bowlingReturnPose,reverseActive,BOWLING_RETURN_MS,bowlingReturnElapsed} from './bowling-return.js?v=3';
import {installReverseLights,setReverseLights} from './bowling-reverse-lights.js?v=1';
import {createBowlingSoundscape,bowlingFrameSpeed,bowlingContactElapsed,bowlingGutterElapsed,bowlingSideAudioMix} from './bowling-audio.js?v=6';
import {bowlingFeedbackAt} from './bowling-replay-ui.js?v=1';
import {bowlingBallColour} from './bowling-ball-colour.js?v=1';
import {advanceBowlingBots} from './bowling-ai.js?v=5';
import {makePartyNameTag,disposePartyNameTag} from './party-name-tag.js?v=1';
import {pinsetterFrame,sweepLinkage,PARKED_SWEEP} from './bowling-pinsetter.js?v=11';
import {readPad} from './game-input.js?v=2';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {BOWLING_LANE as BOARD,BOWLING_ROLL_MS as SHOT_MS,BOWLING_REPLAY_MS as REPLAY_MS,BOWLING_REVEAL_MS as REVEAL_MS,bowlingRollUnrevealed,bowlingDisplayFrames,createBowlingMatch,bowlingTurn,takeBowlingRoll,resolveBowlingRoll,bowlingScore,newPins,gutterProfile,gutterClearance,BOWLING_GUTTER_STEPS} from './bowling-engine.js?v=14';
import {VEHICLE_ROSTER,vehicleInfo,createVehicleVisual,motorwaySelection} from './vehicle-roster.js?v=43';
import {canSelectVehicle} from './secret-vehicle.js?v=18';
import {accountGarage} from './cup-livery-ui.js?v=30';
import {currentAccount} from './account-client.js?v=9';
import {updateVehicleWheels,resetVehicleWheels} from './vehicle-wheel-motion.js?v=1';
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
let pending=null;try{if(new URLSearchParams(location.search).get('online')==='1'&&parent!==window&&parent.hancockLANTransport)pending=JSON.parse(sessionStorage.getItem('hancockBowlingRoom')||'null')}catch{}
const online=pending?.room?.track==='bowling',transport=online?parent.hancockLANTransport:null;
const partyCup=createPartyCupFlow('bowling',online);
const direct=!online&&!partyCup.offline&&new URLSearchParams(location.search).get('direct')==='1';
const homeCar=(car,place=true)=>direct?newDirectCar(car):newLaunchCar(car,place);
const canLineUp=p=>direct?!!p&&!p.hit&&Math.abs(p.speed)<.08&&p.z<0:canAlignCar(p);
const variantResolve=(before,shot,record)=>direct?resolveDirectRoll(before,shot,record):resolveBowlingRoll(before,shot,record);
let room=online?pending.room:null,match=online?room.bowling:null,players=online?[...room.players,...(room.partyBots||[])]:[],you=online?room.you:partyCup.offline?'player':'you',clockOffset=online?Number(pending.clockOffset)||0:0,timer=0,busy=false,leaving=false,shotPending=false,viewTop=false,onlineStatus='',lastSerial=0,animation=null,seenEnd=0,flowTimer=0,feedbackUntil=0,feedback='',guideDirty=true,carKey='',carMesh=null,aimGuide=null,targetMarker=null,renderer=null,scene=null,camera=null,arenaWidth=0,arenaHeight=0,lastFrame=performance.now();
const now=()=>Date.now()+clockOffset,teamColor=t=>t==='red'?0xcc2337:0x277cd6,player=id=>players.find(p=>p.id===id),turn=()=>bowlingTurn(match,you),own=()=>match?.lanes[you];
// The chase camera looks along +z, so positive world x is screen-left.
const LANE_X=[BOARD.spacing,0,-BOARD.spacing,-BOARD.spacing*2],SIDE_X=[BOARD.spacing,-BOARD.spacing,-BOARD.spacing*2],HALL_X=-BOARD.spacing/2,laneX=id=>id===you?0:SIDE_X[match.order.filter(v=>v!==you).indexOf(id)];
const pinsetters=new Map();
const PIN_HOUSE_FRONT=BOARD.head-2.45;
// Use the sampled physics clock instead of stretching fast shots to fill the timer.
const rollIndex=(ms,frames)=>Math.min(frames.length-1,Math.max(ms*.030,ms/(SHOT_MS*.82)*(frames.length-1)));
const monitorArt={};
for(const kind of ['strike','spare','split']){const img=new Image();img.src='bowling-monitor-'+kind+'.webp?v=1';monitorArt[kind]=img}
const animations=new Map(),sideCars=new Map(),sideBalls=new Map(),sidePoses=new Map(),sideTags=new Map(),hallScreens=new Map();
let sidePins=null,sideRings=null,sideDummy=null,pinReflections=null,reflectionDummy=null;const sparePins=newPins();
const buttons=['left','right','gas','brake'],controls=buttons.map(id=>$(id)),powerTrack=$('powerTrack'),powerFill=$('powerFill'),powerLabel=$('powerLabel');let lastPower=-1,lastPowerQuality='',powerResult=null;
for(const [key,value] of [['amber-min',BOWLING_AMBER_MIN],['sweet-min',BOWLING_SWEET_MIN],['sweet-max',BOWLING_SWEET_MAX],['amber-max',BOWLING_AMBER_MAX]])powerTrack.style.setProperty('--'+key,(value*100)+'%');
function updatePower(){
 if(direct){powerTrack.hidden=true;return}
 const enabled=canDrive()&&localDrive&&!localDrive.placingBall&&!localDrive.releaseGas;
 const result=powerResult&&performance.now()<powerResult.until?powerResult:null;
 const show=!!enabled||!!result;if(powerTrack.hidden===show)powerTrack.hidden=!show;
 const power=result?result.power:enabled?bowlingCoastPower(localDrive):0,quality=power<.025&&!result?'normal':bowlingPowerQuality(power);
 const v=Math.round(power*1000);if(v!==lastPower){powerFill.style.transform='translateX('+(v/10)+'%)';lastPower=v}
 const key=quality+'|'+!!result;if(key!==lastPowerQuality){
  lastPowerQuality=key;powerTrack.dataset.quality=quality;powerTrack.classList.toggle('is-result',!!result);
  powerLabel.textContent=result?(quality==='sweet'?'SWEET SPOT':quality==='near'?'CLOSE':quality==='underhit'?'UNDERHIT':'OVERHIT'):'POWER';
 }
}
function showPowerResult(p){const {power}=launchIntent(p);powerResult={power,until:performance.now()+900};}

let localDrive=null,turnIdentity='',queue=[],queueFrom=0,accum=0,driveWaiting=false,keyMask=0,pointerMask=0;
let partyScreen=null,graphicsLost=false;
const carCache=createPartyCache(4,disposePartyCar),bowlingSound=createBowlingSoundscape();
for(const event of ['pointerdown','keydown'])document.addEventListener(event,()=>bowlingSound.unlock(),{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)bowlingSound.clear()});
addEventListener('pagehide',()=>bowlingSound.close());
if(online)bowlingSound.unlock();
const canDrive=()=>!scoreCamera.view(animation?.shot,now())&&!graphicsLost&&!partyScreen?.blocked()&&!!match&&!match.finished&&!driveWaiting&&!leaving&&turn()?.id===you&&now()>=own().readyAt&&!own().next&&!$('setup').open&&!$('results').open;
function clearDriveInput(){keyMask=pointerMask=0;for(const el of controls)el.classList.remove('active')}
function syncDriveTurn(){
 const t=turn(),key=t?.id+'|'+t?.shot;
 if(key===turnIdentity)return;
 turnIdentity=key;localDrive=t?.id===you?homeCar(player(you)?.car):null;queue=[];queueFrom=0;accum=0;driveWaiting=false;clearDriveInput();
}
function controlMask(){
 const pad=readPad(Array.from(navigator.getGamepads?.()||[]).find(Boolean));return keyMask|pointerMask|(pad.steer<-.25?DRIVE_KEYS.RIGHT:pad.steer>.25?DRIVE_KEYS.LEFT:0)|(pad.gas?DRIVE_KEYS.GAS:0)|(pad.brake?DRIVE_KEYS.BRAKE:0);
}
function currentDrive(){return turn()?localDrive||homeCar(player(you)?.car):null}
const rootCss=document.documentElement.style;
function preferred(){let p={};try{p=accountGarage()||JSON.parse(localStorage.getItem('hancock-vehicle-test-selection-v1')||'{}')}catch{}return motorwaySelection(canSelectVehicle(p.id)?p.id:'fiesta',p.color,p)}
const preferredCar=preferred();
if(direct){document.title='Pin Smash | Hancock Racing Co.';document.body.classList.add('directBowling');document.querySelector('.identity strong').innerHTML='PIN <em>SMASH</em>';document.querySelector('#setup h1').innerHTML='PIN <em>SMASH</em>';document.querySelector('#setup .art').src='hancock-track-art/pin-smash-preview.webp?v=1';document.querySelector('#setup .art').alt='Cars driving down the bowling lanes toward the pins';document.querySelector('#setup p').textContent='Drive straight down the lane into the pins! Line up at the start, steer as you accelerate, and brake to vary your impact. Steer too far and you will drop into the gutter. Ten frames against three AI drivers.';document.querySelector('#results .kicker').textContent='PIN SMASH · RESULTS';$('bowlingVariation').textContent='← Classic Car Bowling';$('bowlingVariation').href='car-bowling.html?v=44';}
for(const v of VEHICLE_ROSTER){if(v.id==='original'||!canSelectVehicle(v.id))continue;const o=document.createElement('option');o.value=v.id;o.textContent=v.name;$('car').append(o)}$('car').value=preferredCar.id;
let offlineMonitorName='YOU',spectatorId=null;
function watchedBowler(t=now()){
 const next=bowlingSpectatorTarget(match,you,spectatorId,t);
 if(next&&!spectatorId)viewTop=false;
 spectatorId=next;return next;
}

function localStart(){
 try{offlineMonitorName=partyCup.offline?.players[0].name||(currentAccount()?.username||localStorage.getItem('hancock-racer-name')||localStorage.getItem('hancock-racer-name-backup')||'YOU').trim().slice(0,24)||'YOU'}catch{offlineMonitorName='YOU'}
 turnIdentity='';powerResult=null;scoreCamera.reset();spectatorId=null;viewTop=false;bowlingSound.clear();clearTimeout(flowTimer);flowTimer=0;clearDriveInput();
 const id=$('car').value||preferredCar.id,selection=motorwaySelection(id,id===preferredCar.id?preferredCar.color:vehicleInfo(id).color,id===preferredCar.id?preferredCar:{});
 players=partyCup.offline?partyCup.offline.players.map(p=>({...p})):[{...selection,id:you,name:'YOU',slot:0,car:selection.id,color:selection.color},{id:'ai1',name:'CLUB AI',bot:true,slot:1,car:'mini',color:'#226bc4'},{id:'ai2',name:'ACE AI',bot:true,slot:2,car:'focus',color:'#b82a3c'},{id:'ai3',name:'PIN AI',bot:true,slot:3,car:'mx5',color:'#e6b948'}];
 clearSideVisuals();animations.clear();const start=now()+(partyCup.offline?4500:500);partyCup.start(start);match=createBowlingMatch(players,start);lastSerial=0;lastFeedbackSerial=0;animation=null;seenEnd=0;feedback='';feedbackUntil=0;shotPending=false;guideDirty=true;
 if($('setup').open)$('setup').close();if($('results').open)$('results').close();updateUI(true);
}
$('play').onclick=()=>{partyScreen?.request();localStart();partyScreen?.sync()};
let uiSignature='',hudRosterKey='';const hudLanes=new Map();
function playerDisplayName(id){return !online&&id===you?offlineMonitorName:player(id)?.name||'RACER'}
function updateBowlingHud(visibleFrames,active){
 const lanes=bowlingHudLanes(match.order,you),key=JSON.stringify(lanes.map(({id,lane})=>{const p=player(id);return [id,lane,playerDisplayName(id),p?.car,p?.color,p?.skin,p?.roofColor,p?.stripeColor,p?.paintFinish]}));
 if(key!==hudRosterKey){
  hudRosterKey=key;hudLanes.clear();const host=$('scores');host.replaceChildren();host.style.gridTemplateColumns='repeat('+lanes.length+',minmax(0,1fr))';
  for(const {id,lane} of lanes){
   const p=player(id),cell=document.createElement('div');cell.className='bowlingScore';cell.dataset.lane=String(lane);cell.dataset.player=id;
   const car=document.createElement('canvas');car.className='bowlingCarPreview';car.width=184;car.height=98;paintBowlingHudCar(car,p);
   const info=document.createElement('div');info.className='bowlingScoreText';
   const name=document.createElement('span');name.className='bowlingScoreName';name.textContent=playerDisplayName(id);name.title=name.textContent;
   const label=document.createElement('small');label.className='bowlingLaneLabel';label.textContent='LANE '+lane;
   const total=document.createElement('b');total.setAttribute('aria-label','Total score');info.append(name,label);cell.append(car,info,total);host.append(cell);hudLanes.set(id,{cell,total});
  }
 }
 for(const {id} of lanes){const node=hudLanes.get(id),value=String(bowlingHudTotal(visibleFrames,id));if(node.total.textContent!==value)node.total.textContent=value;node.cell.classList.toggle('active',id===active)}
}
function updateUI(force=false){
 if(!match)return;
 syncDriveTurn();const current=turn(),ready=canDrive(),settling=now()<own().readyAt&&!!own().lastRoll&&!!own().next,replaying=settling&&own().lastRoll?.replay&&now()-own().lastRoll.at>=SHOT_MS&&now()-own().lastRoll.at<SHOT_MS+REPLAY_MS;
 const tv=scoreCamera.view(animation?.shot,now()),watch=watchedBowler(),watchLane=watch?match.lanes[watch]:null,watchTurn=watch?bowlingTurn(match,watch):null;
 const unrevealed=bowlingRollUnrevealed(match,now(),you),placing=ready&&!!localDrive?.placingBall,align=ready&&canLineUp(localDrive),resetting=!!pinsetterFrame(own(),animation,now());
 const sig=[...match.order.map(id=>{const l=match.lanes[id];return [l.serial,l.frame,l.finished,bowlingRollUnrevealed(match,now(),id)]}),match.finished,ready,settling,feedback,onlineStatus,replaying,unrevealed,placing,align,resetting,tv?.phase,scoreCamera.isManual(),watch,viewTop].join('|');
 if(!force&&sig===uiSignature)return;uiSignature=sig;const visibleFrames=bowlingDisplayFrames(match,now());updateHallScore(visibleFrames,now());
 const actor=settling?player(own().lastRoll.id):player(current?.id),active=watch||actor?.id||you;
 updateBowlingHud(visibleFrames,active);
 const frame=settling?own().lastRoll.frame:current?.frame||10;
 $('turnTeam').textContent='BALL '+(settling?own().lastRoll.ball:current?.ball||1);$('turnTeam').classList.toggle('blue',actor?.id!==you);
 $('turnName').textContent=match.finished?'MATCH COMPLETE':settling?(actor?.id===you?'YOUR SHOT':(actor?.name||'PLAYER')+' BOWLS'):actor?.id===you?'YOUR TURN':own().finished?'YOUR GAME COMPLETE':'GET READY';
 $('turnHint').textContent=tv?.phase==='screen'?'SCORE DISPLAY':tv?.phase==='return'?'GET READY':match.finished?'TEN FRAMES':settling?(resetting?'RESETTING PINS':replaying?'REPLAY · GREAT SHOT':(direct?'CAR IN MOTION':'BALL IN MOTION')):ready?(direct?(align?'LINE UP · THEN DRIVE':'STEER INTO THE PINS'):placing?'MOVE BALL LEFT OR RIGHT · SET BALL':align?'LINE UP CAR · THEN GO':'LIFT THROTTLE TO CONTROL POWER'):actor?.id===you?(driveWaiting?'SHOT SENT…':'GET READY'):own().finished?'WATCH THE OTHER LANES':'GET READY';
 if(watch){
  const watchRolling=!!(watchLane.next&&watchLane.lastRoll);
  $('turnTeam').textContent='FRAME '+Math.min(10,watchLane.frame+1);
  $('turnTeam').classList.add('blue');
  $('turnName').textContent='WATCHING '+playerDisplayName(watch);
  $('turnHint').textContent=tv?.phase==='screen'?'SCORE DISPLAY':(watchRolling?'BALL '+watchLane.lastRoll.ball+' · IN PLAY':'BALL '+(watchTurn?.ball||1)+' · GETTING READY')+' · YOUR GAME COMPLETE';
 }
 const arena=$('arena'),spectateButton=$('spectatorNext'),spectating=!!watch;
 arena.classList.toggle('is-spectating',spectating);
 spectateButton.hidden=!spectating;spectateButton.disabled=bowlingSpectatorCandidates(match,you).length<2;
 if(spectating)spectateButton.setAttribute('aria-label','Watch next bowler, currently '+playerDisplayName(watch));
 $('scoreMonitor').setAttribute('aria-label',spectating?playerDisplayName(watch)+' lane scoreboard':'Your lane scoreboard');
 $('camera').textContent=viewTop?(spectating?'◉ FOLLOW':'◉ CHASE'):(spectating?'◉ OVERHEAD':'◉ VIEW');
 const shownLane=watchLane||own(),visibleCount=bowlingRollUnrevealed(match,now(),watch||you)?shownLane.lastRoll.before.length:shownLane.pins.length;
 $('pinsLeft').textContent=visibleCount+' PIN'+(visibleCount===1?'':'S');
 for(const el of controls)el.disabled=!ready;
 for(const el of controls.slice(0,2)){el.disabled=direct?!ready:!align&&!placing;el.querySelector('small').textContent=direct?(align?'LINE UP':'STEER'):placing?'MOVE BALL':align?'LINE UP':'AIM LOCKED';el.setAttribute('aria-label',(direct?'Steer ':placing?'Move ball ':align?'Move car ':'Aim locked ')+el.id)}
 $('brake').disabled=!ready||placing;$('gas').querySelector('b').textContent=placing?'SET BALL':'THROTTLE';
 if(!direct&&!align&&!placing){pointerMask&=~3;keyMask&=~3}
 const statusMessage=(graphicsLost?'Graphics interrupted — recovering…':'')||onlineStatus||'';const status=$('status');status.textContent=statusMessage;status.hidden=!statusMessage;
 const scoreButton=$('scoreboardView');scoreButton.textContent=scoreCamera.isManual()?'BACK TO LANE':tv?.phase==='screen'?'HOLD SCOREBOARD':'SCOREBOARD';scoreButton.setAttribute('aria-pressed',String(scoreCamera.isManual()));scoreButton.setAttribute('aria-label',scoreCamera.isManual()?'Back to lane':tv?.phase==='screen'?'Hold scoreboard open':'View scoreboard');
 const banner=$('endBanner'),showFeedback=!!feedback&&now()<feedbackUntil&&!replaying&&!tv&&!watch;
 $('arena').classList.toggle('is-cinematic',settling||!!tv);$('arena').classList.toggle('is-replaying',replaying);$('arena').classList.toggle('is-tv-reveal',!!tv);$('arena').classList.toggle('has-shot-feedback',showFeedback);$('replayLabel').hidden=!replaying;
 if(showFeedback){$('endLabel').textContent='FRAME '+(own().lastRoll?.frame||frame);$('endScore').textContent=feedback;$('endDetail').textContent=(own().lastRoll?.knocked??0)+' PINS DOWN';banner.hidden=false}else banner.hidden=true;
 if(match.finished&&!tv&&!$('results').open&&!flowTimer){flowTimer=setTimeout(()=>{flowTimer=0;if(!scoreCamera.view(animation?.shot,now()))showResults()},1200)}
}
function showResults(){
 if(!match?.finished||leaving||$('results').open)return;
 const ranked=bowlingResultRows(match,players,you),winners=ranked.filter(r=>r.winner),top=winners[0];
 $('resultTitle').textContent=top?(winners.length>1?'JOINT WINNERS':top.own?'YOU WIN!':playerDisplayName(top.id)+' WINS!'):'MATCH COMPLETE';
 $('resultWinner').textContent=winners.map(r=>playerDisplayName(r.id)).join(' · ')||'';
 $('resultScore').textContent=top?top.score+' PINS':'—';
 $('yourResult').textContent='YOUR SCORE · '+bowlingScore(match.frames[you]||[]).total+' PINS';
 const results=$('resultTeams');results.replaceChildren();
 for(const row of ranked){
  const tr=document.createElement('div');tr.className='bowlingResultRow'+(row.winner?' is-winner':'')+(row.own?' is-you':'');tr.setAttribute('role','listitem');
  const rank=document.createElement('b');rank.className='resultRank';rank.textContent=row.rank===null?'DNF':'#'+row.rank;
  const car=document.createElement('canvas');car.width=184;car.height=98;car.className='resultCarPreview';if(row.player)paintBowlingHudCar(car,row.player);
  const info=document.createElement('div');info.className='resultDriver';
  const name=document.createElement('strong');name.textContent=playerDisplayName(row.id);
  const tags=document.createElement('small');tags.textContent=[row.player?.car?vehicleInfo(row.player.car).name:null,row.own?'YOU':null,row.bot?'AI':null,row.winner?'WINNER':null].filter(Boolean).join(' · ');
  info.append(name,tags);
  const score=document.createElement('b');score.className='resultPins';score.textContent=String(row.score);score.setAttribute('aria-label',row.score+' pins');
  tr.append(rank,car,info,score);results.append(tr);
 }
 $('continue').textContent=online?'RETURN TO LOBBY →':'PLAY AGAIN →';$('continue').disabled=false;$('results').showModal();partyCup.results(room,match,players,{key:'bowling',name:id=>vehicleInfo(id).name,draw:(canvas,v)=>{paintBowlingHudCar(canvas,v);return true}});
}
function pointerButton(id,mask){
 const el=$(id),release=e=>{pointerMask&=~mask;el.classList.remove('active')};
 el.addEventListener('pointerdown',e=>{if(!canDrive())return;e.preventDefault();el.setPointerCapture?.(e.pointerId);pointerMask|=mask;el.classList.add('active')});for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,release);
}
for(const [id,mask] of [['left',2],['right',1],['gas',4],['brake',8]])pointerButton(id,mask);
$('camera').onclick=()=>{viewTop=!viewTop;updateUI(true)};
$('spectatorNext').onclick=()=>{if(!watchedBowler())return;spectatorId=nextBowlingSpectator(match,you,spectatorId);viewTop=false;updateUI(true)};
$('scoreboardView').onclick=()=>{if(!match||leaving||$('setup').open||$('results').open)return;clearDriveInput();accum=0;const opened=scoreCamera.toggle(animation?.shot,now());if(opened&&flowTimer){clearTimeout(flowTimer);flowTimer=0}updateUI(true)};
// Mobile Chrome/iOS: long-held pedals must never launch text selection,
// callouts or drag images; preserve native form editing and pointer capture.
const textEntry=target=>!!target?.closest?.('input,textarea,select,[contenteditable="true"]');
for(const ev of ['selectstart','contextmenu','dragstart'])document.addEventListener(ev,e=>{if(!textEntry(e.target))e.preventDefault()},{capture:true,passive:false});
document.addEventListener('selectionchange',()=>{if(!textEntry(document.activeElement)){const s=window.getSelection?.();if(s?.rangeCount)s.removeAllRanges()}});
for(const ev of ['touchstart','touchmove','touchend','gesturestart','gesturechange'])document.addEventListener(ev,e=>{if(e.target?.closest?.('.driveControls')&&e.cancelable)e.preventDefault()},{capture:true,passive:false});
const KEY_MASK={ArrowLeft:2,KeyA:2,ArrowRight:1,KeyD:1,ArrowUp:4,KeyW:4,Space:4,ArrowDown:8,KeyS:8};
function driveKey(e,down){if(!(e.code in KEY_MASK))return;if(down&&!canDrive())return;e.preventDefault?.();if(down)keyMask|=KEY_MASK[e.code];else keyMask&=~KEY_MASK[e.code]}
addEventListener('keydown',e=>driveKey(e,true));addEventListener('keyup',e=>driveKey(e,false));addEventListener('blur',clearDriveInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearDriveInput()});
if(online)addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data?.hancockControl){if(e.data.reset)clearDriveInput();else driveKey({code:e.data.code},!!e.data.down)}});
function completeLocalHit(p,id){
 const t=bowlingTurn(match,id),intent={shot:t.shot,...(direct?directIntent(p):launchIntent(p))},impact=direct?{...p}:drivePose(p);
 takeBowlingRoll(match,id,intent,now(),direct?resolveDirectRoll:resolveBowlingRoll);match.lanes[id].lastRoll.carImpact=impact;consumeMatch(match);if(id===you)clearDriveInput();updateUI(true);
}
function driveFrame(dt){
 syncDriveTurn();if(canDrive()&&localDrive){
  accum+=dt;const mask=controlMask();for(let i=0;i<controls.length;i++)controls[i].classList.toggle('active',!!(mask&[2,1,4,8][i]));
  // Do not accrue idle inputs while a stationary car awaits the driver's first move.
  if(!mask&&!localDrive.releaseGas&&Math.abs(localDrive.speed)<.012){accum=0;return}
  while(accum>=DRIVE_STEP){accum-=DRIVE_STEP;(direct?stepDirectCar:stepLaunchCar)(localDrive,mask);if(online)queue.push(mask);
   if(localDrive.hit){if(!direct)showPowerResult(localDrive);if(online){driveWaiting=true;clearDriveInput();clearTimeout(timer);if(!busy)poll()}else completeLocalHit(localDrive,you);break}
  }
 }
}
function consumeMatch(m){
 match=m;const t=turn(),l=own();
 if(online&&l.drive?.player===you&&l.drive.shot===t?.shot){const ack=l.drive.steps;if(ack>=queueFrom){queue.splice(0,ack-queueFrom);queueFrom=ack}}
 syncDriveTurn();
 for(const id of match.order){const lane=match.lanes[id],shot=lane.lastRoll,previous=animations.get(id);
  if(shot&&shot.serial!==previous?.shot.serial){const {frames}=variantResolve(shot.before,shot,true);animations.set(id,{shot,frames,start:shot.at,contactAt:bowlingContactElapsed(frames,shot,SHOT_MS),gutterAt:bowlingGutterElapsed(frames,SHOT_MS)});if(id===you){animation=animations.get(id);lastSerial=shot.serial;feedback='';feedbackUntil=0}}
 }
}
function consume(r){
 if(leaving)return;if(r.phase==='lobby'){returnLobby(r);return}if(r.track!=='bowling'||!r.bowling)throw Error('Bowling room changed.');
 room=r;players=[...r.players,...(r.partyBots||[])];you=r.you;consumeMatch(r.bowling);updateUI();partyCup.paint(room);
}
async function poll(){
 if(!online||leaving||busy)return;busy=true;
 try{const t=Date.now(),payload={round:room.round,compactCup:1};
 if(turn()?.id===you&&queue.length)payload.bowlingDrive={shot:turn().shot,...packDrive(queue,queueFrom)};
 const r=await transport.request('poll',payload);if(Number.isFinite(r.serverTime)&&Date.now()-t<1000)clockOffset=lerp(clockOffset,r.serverTime-(t+Date.now())/2,.18);onlineStatus='';consume(r)}catch(e){onlineStatus=e.message||'Connection lost. Reconnecting…';updateUI(true)}finally{busy=false;if(!leaving)timer=setTimeout(poll,driveWaiting?90:200)}
}
function returnLobby(r){
 if(leaving)return;leaving=true;clearTimeout(timer);const track=pending.returnTrack||'sunset';
 sessionStorage.setItem('hancockLanPendingRace',JSON.stringify({action:'rematch',data:{track,laps:r.laps,code:r.code,you:r.you,clockOffset,fromMotorway:true}}));
 sessionStorage.removeItem('hancockBowlingRoom');transport.suspend('RETURNING TO RACE LOBBY');
 const url=new URL('index.html',location.href);url.searchParams.set('embedded','1');url.searchParams.set('v','19261');url.searchParams.set('track',track);location.assign(url.href);
}
$('continue').onclick=async()=>{if(await partyCup.click(room,transport,consume,e=>{onlineStatus=e.message;updateUI(true)}))return;if(!online){partyScreen?.request();localStart();partyScreen?.sync();return}$('continue').disabled=true;try{consume(await transport.request('continue'));$('continue').textContent='WAITING FOR TEAMMATES…'}catch(e){$('continue').disabled=false;onlineStatus=e.message;updateUI(true)}};
async function leave(){
 if(!online){if(!partyCup.go('lobby'))location.assign('play.html');return}
 if(!match?.finished&&!confirm('Leave this bowling match?'))return;
 leaving=true;clearTimeout(timer);try{await transport.request('leave')}catch{}transport.close();sessionStorage.removeItem('hancockBowlingRoom');parent.location.assign(new URL('play.html',location.href).href);
}
$('exit').onclick=leave;$('home').onclick=e=>{if(online||partyCup.offline){e.preventDefault();leave()}};
for(const dialog of [$('results'),$('setup')])dialog.addEventListener('cancel',e=>e.preventDefault());
let ballMaterialTexture=null,laneEnvironment=null,carShadow=null,ballShadow=null,ballReflections=null,ballReflectionDummy=null,hallScoreCanvas=null,hallScoreTexture=null,hallScoreKey='';
function setup3D(){
 renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));watchPartyContext(renderer.domElement,{lost:()=>{graphicsLost=true;clearDriveInput();if(match)updateUI(true)},restored:()=>{graphicsLost=false;renderer.setPixelRatio(Math.min(1,devicePixelRatio||1));if(match)updateUI(true)}});renderer.setClearColor(0x3b2b41);
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;scene=new THREE.Scene();scene.background=new THREE.Color(0x342a3c);scene.fog=new THREE.Fog(0x53434a,104,165);
 camera=new THREE.PerspectiveCamera(52,1,.1,185);
 scene.add(new THREE.HemisphereLight(0xffeed6,0x9696ae,1.60));const light=new THREE.DirectionalLight(0xffefd8,1.88);light.position.set(-8,16,8);scene.add(light);const fill=new THREE.DirectionalLight(0xd1e7f8,.65);fill.position.set(10,8,35);scene.add(fill);
 // Static solid architecture is batched by material: all lanes, gutters,
 // columns, beams and rails are instanced rather than individually rendered.
 const batches=new Map(),box=(w,h,l,x,y,z,col,basic=false,rough=.72)=>{
  const key=col+':'+basic+':'+rough;if(!batches.has(key))batches.set(key,{col,basic,rough,items:[]});
  batches.get(key).items.push({w,h,l,x,y,z});
 };
 const flushBoxes=()=>{const g=new THREE.BoxGeometry(1,1,1),o=new THREE.Object3D();for(const b of batches.values()){const m=b.basic?new THREE.MeshBasicMaterial({color:b.col}):new THREE.MeshStandardMaterial({color:b.col,roughness:b.rough,metalness:b.rough<.35?.12:0});const mesh=new THREE.InstancedMesh(g,m,b.items.length);b.items.forEach((v,i)=>{o.position.set(v.x,v.y,v.z);o.scale.set(v.w,v.h,v.l);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh)}};
 const textPlane=(canvas,w,h,x,y,z,yaw=0)=>{const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false}));mesh.position.set(x,y,z);mesh.rotation.y=yaw;scene.add(mesh);return tex};
 const extra=BOARD.length-35,half=BOARD.length/2;
 const cvs=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 // Retro Colour Pop bowling centre: warm timber, burgundy/purple and teal.
 // A single-sided ceiling remains invisible from the optional overhead camera.
 box(54,.26,78+extra,HALL_X,-.99,16+extra/2,0xcac6ba);box(43,11.2,.34,HALL_X,5.4,BOARD.length+2.4,0x56364d);
 for(const side of [-1,1]){
  const x=HALL_X+side*21.1;
  box(.32,11.2,61+extra,x,5.4,10+extra/2,0x9d6350);box(.40,1.9,61+extra,x-side*.12,.75,10+extra/2,0x285b65);
  box(.42,.18,61+extra,x-side*.12,1.80,10+extra/2,0x773b68);
  // Warm timber panelling, painted acoustic panels and slim brass trim.
  box(.44,.10,61+extra,x-side*.15,2.02,10+extra/2,0xd2a46e,false,.42);
  box(.37,1.18,61+extra,x-side*.13,.31,10+extra/2,0x493a32,false,.47);
  for(let z=-16;z<BOARD.length;z+=2.5){
   box(.03,1.05,.055,x-side*.34,.32,z,0x9d7b55);
   box(.10,3.55,1.75,x-side*.21,4.18,z,0x77474e);
   box(.11,3.40,1.58,x-side*.27,4.18,z,0x985f59);
  }
  for(const z of [-15,-9,1,11,21,31,41,51,BOARD.length+2]){
   box(.7,11.2,.65,x-side*.35,5.4,z,0x754355);box(.76,.32,.72,x-side*.35,10.66,z,0x412e46);
   box(1.35,.10,2.4,x-side*1.8,10.37,z,0x514153);box(1.17,.035,2.1,x-side*1.8,10.31,z,0xffebc3,true);
  }
  // Cream seating/approach trim, safely outside the driving lane.
  box(.38,.28,46+extra,x-side*.8,.08,13+extra/2,0xe2f0ec);
 }
 const check=cvs(256,32),ch=check.getContext('2d');for(let row=0;row<2;row++)for(let col=0;col<16;col++){ch.fillStyle=(row+col)%2?'#25222f':'#f6dfab';ch.fillRect(col*16,row*16,16,16)}
 const checkTex=new THREE.CanvasTexture(check);checkTex.colorSpace=THREE.SRGBColorSpace;checkTex.wrapS=THREE.RepeatWrapping;checkTex.repeat.set(24,1);
 for(const side of [-1,1]){
  const x=HALL_X+side*21.1,strip=new THREE.Mesh(new THREE.PlaneGeometry(61+extra,.32),new THREE.MeshBasicMaterial({map:checkTex,toneMapped:false}));strip.rotation.y=-side*Math.PI/2;strip.position.set(x-side*.38,2.03,10+extra/2);scene.add(strip);
  for(const z of [-12,0,12,24,36,48]){box(.22,.68,.42,x-side*.45,4.9,z,0x9d7146,false,.28);box(.08,.47,.33,x-side*.60,4.9,z,0xffce83,true);box(.15,.055,.43,x-side*.61,4.9,z,0x69472f,false,.32)}
 }
 // Broad recessed ceiling fixtures like a family bowling alley.
 for(const z of [-15,-5,5,15,25,35,45,BOARD.length-2]){
  box(42,.25,.32,HALL_X,10.66,z,0x573950);box(42,.065,.18,HALL_X,10.50,z,0x3b3341);for(const x of LANE_X){
   box(3.4,.12,.55,x,10.37,z,0x69586b);box(3.2,.04,.43,x,10.29,z,0xffebc3,true);
   box(3.35,.05,.10,x,10.27,z-.27,0x433d45);box(3.35,.05,.10,x,10.27,z+.27,0x433d45);
  }
 }
 // Warm 1990s acoustic panel ceiling, seen only from underneath.
 const ceiling=cvs(256,256),cg=ceiling.getContext('2d');cg.fillStyle='#38313a';cg.fillRect(0,0,256,256);cg.strokeStyle='#59454b';cg.lineWidth=3;for(let i=0;i<=256;i+=64){cg.beginPath();cg.moveTo(i,0);cg.lineTo(i,256);cg.moveTo(0,i);cg.lineTo(256,i);cg.stroke()}
 const ct=new THREE.CanvasTexture(ceiling);ct.colorSpace=THREE.SRGBColorSpace;ct.wrapS=ct.wrapT=THREE.RepeatWrapping;ct.repeat.set(4,8);
 const roof=new THREE.Mesh(new THREE.PlaneGeometry(42,76),new THREE.MeshBasicMaterial({map:ct,side:THREE.FrontSide}));roof.rotation.x=Math.PI/2;roof.position.set(HALL_X,RETRO_CEILING_Y,16);scene.add(roof);
 // One pale maple varnish texture shared by all three lanes. Baked fixture
 // reflections and fine plank grain cost nothing per frame.
 const wood=cvs(384,3072),ctx=wood.getContext('2d');ctx.fillStyle='#be9157';ctx.fillRect(0,0,384,3072);
 let rng=325;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 for(let n=0;n<24;n++){ctx.fillStyle=n%3?'#f5deb225':'#9b6d3923';ctx.fillRect(n*16,0,16,3072);ctx.fillStyle='#a57d4b55';ctx.fillRect(n*16,0,1,3072);for(let j=0;j<5;j++){ctx.fillStyle='#9c733d38';ctx.fillRect(n*16,random()*2970,16,1)}}
 for(let i=0;i<1040;i++){const x=random()*384,y=random()*3072,len=12+random()*190;ctx.strokeStyle=random()>.4?'#ad8a4722':'#fff8d332';ctx.lineWidth=.5+random();ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+random()*2-1,y+len*.3,x+random()*2-1,y+len*.7,x,y+len);ctx.stroke()}
 for(let n=0;n<9;n++){const y=110+n*340;for(const x of [87,297]){ctx.save();ctx.translate(x,y);ctx.scale(1,3.5);const shine=ctx.createRadialGradient(0,0,0,0,0,42);shine.addColorStop(0,'#fffceb5e');shine.addColorStop(.23,'#fff7d944');shine.addColorStop(.6,'#fff2cc16');shine.addColorStop(1,'#fff3d000');ctx.fillStyle=shine;ctx.fillRect(-42,-42,84,84);ctx.restore()}}
 const satin=ctx.createLinearGradient(0,0,384,0);satin.addColorStop(0,'#fff5d400');satin.addColorStop(.18,'#fffce422');satin.addColorStop(.34,'#fff5d400');satin.addColorStop(.77,'#fff8dc1e');satin.addColorStop(1,'#fff5d400');ctx.fillStyle=satin;ctx.fillRect(0,0,384,3072);
 // Broad soft reflected ceiling banks, elongated down the lane like
 // varnished maple. Preserve grain rather than drawing opaque white stripes.
 for(const y of [440,1000,1560,2120,2700,2940]){
  ctx.save();ctx.translate(192,y);ctx.scale(1,.72);
  const lightBand=ctx.createRadialGradient(0,0,10,0,0,150);
  lightBand.addColorStop(0,'#fff9e8a0');lightBand.addColorStop(.36,'#fff7e36e');lightBand.addColorStop(.74,'#fff6df20');lightBand.addColorStop(1,'#fff6df00');
  ctx.fillStyle=lightBand;ctx.fillRect(-150,-150,300,300);ctx.restore();
 }
 const mark=new THREE.CanvasTexture(wood);mark.colorSpace=THREE.SRGBColorSpace;mark.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());// A shared, small environment texture models the bright ceiling strips.
 // It produces moving specular highlights without rendering a second scene.
 const env=cvs(512,256),ec=env.getContext('2d'),sky=ec.createLinearGradient(0,0,0,256);
 sky.addColorStop(0,'#e7d7ad');sky.addColorStop(.32,'#a69d88');sky.addColorStop(.49,'#665d51');sky.addColorStop(.58,'#392f28');sky.addColorStop(1,'#665131');ec.fillStyle=sky;ec.fillRect(0,0,512,256);
 for(const y of [23,48,74,104])for(let k=0;k<4;k++){const x=k*128+12,grad=ec.createLinearGradient(0,y-6,0,y+9);grad.addColorStop(0,'#fff7d800');grad.addColorStop(.42,'#fffceb');grad.addColorStop(.65,'#fffceb');grad.addColorStop(1,'#fff7d800');ec.fillStyle=grad;ec.fillRect(x,y-6,104,15)}
 const envTex=new THREE.CanvasTexture(env);envTex.colorSpace=THREE.SRGBColorSpace;envTex.mapping=THREE.EquirectangularReflectionMapping;laneEnvironment=envTex;
 // Seamless resin marbling for every bowling ball, shared in memory.
 const resin=cvs(256,128),rgx=resin.getContext('2d'),data=rgx.createImageData(256,128);
 for(let yy=0;yy<128;yy++)for(let xx=0;xx<256;xx++){
  const a=xx/256*Math.PI*2,b=yy/128*Math.PI,k=(yy*256+xx)*4;
  const wave=Math.sin(4*a+5*b+1.8*Math.sin(3*a-4*b)+.6*Math.sin(8*b+2*a));
  const swirl=Math.pow((wave+1)/2,6),grain=.5+.5*Math.sin(17*a+15*b+1.8*Math.sin(5*a));
  const value=Math.round(157+78*swirl+15*grain);data.data[k]=value;data.data[k+1]=value;data.data[k+2]=Math.min(255,value+4);data.data[k+3]=255;
 }
 rgx.putImageData(data,0,0);ballMaterialTexture=new THREE.CanvasTexture(resin);ballMaterialTexture.colorSpace=THREE.SRGBColorSpace;
 const laneMaterial=new THREE.MeshPhysicalMaterial({map:mark,roughness:.19,metalness:.02,clearcoat:1,clearcoatRoughness:.045,envMap:envTex,envMapIntensity:1.25});
 // Lane number markers, matching approach/runway and pin decks. The centre
 // lane and all pinsetter architecture share the authoritative 50m length.
 const gutterVertices=[],gutterIndices=[],sections=BOWLING_GUTTER_STEPS,gutterLen=BOARD.length+BOWLING_APPROACH+1.6;
 for(let i=0;i<=sections;i++){const x=(i/sections-.5)*BOARD.gutterWidth,y=gutterProfile(x);gutterVertices.push(x,y,-gutterLen/2,x,y,gutterLen/2);if(i<sections){const a=i*2;gutterIndices.push(a,a+1,a+2,a+1,a+3,a+2)}}
 const gutterGeo=new THREE.BufferGeometry();gutterGeo.setAttribute('position',new THREE.Float32BufferAttribute(gutterVertices,3));gutterGeo.setIndex(gutterIndices);gutterGeo.computeVertexNormals();
 const gutters=new THREE.InstancedMesh(gutterGeo,new THREE.MeshStandardMaterial({color:0x354959,metalness:.18,roughness:.38,side:THREE.DoubleSide}),LANE_X.length*2),gutterDummy=new THREE.Object3D();let gutterIndex=0;
 for(const [i,x] of LANE_X.entries()){
  box(6,.50,BOARD.length+BOWLING_APPROACH,x,-.15,(BOARD.length-BOWLING_APPROACH)/2,0xd8bd89);box(6,.12,BOARD.length,x,.27,half,0xe4c68e);box(6,.12,BOWLING_APPROACH,x,.27,-BOWLING_APPROACH/2,0xe6cfa4);
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(6,BOARD.length),laneMaterial);surface.rotation.x=-Math.PI/2;surface.position.set(x,.337,half);scene.add(surface);
  const approachGeo=new THREE.PlaneGeometry(6,BOWLING_APPROACH),uv=approachGeo.attributes.uv;for(let j=0;j<uv.count;j++)uv.setY(j,uv.getY(j)*BOWLING_APPROACH/BOARD.length);const approach=new THREE.Mesh(approachGeo,laneMaterial);approach.rotation.x=-Math.PI/2;approach.position.set(x,.337,-BOWLING_APPROACH/2);scene.add(approach);
  for(const side of [-1,1]){
   gutterDummy.position.set(x+side*BOARD.gutterCenter,0,(BOARD.length-BOWLING_APPROACH+1.6)/2);gutterDummy.updateMatrix();gutters.setMatrixAt(gutterIndex++,gutterDummy.matrix);
   box(.13,.15,BOARD.length+BOWLING_APPROACH,x+side*4.76,.26,(BOARD.length-BOWLING_APPROACH)/2,0xd3dce0,false,.30);
   box(.045,.06,BOARD.length+BOWLING_APPROACH,x+side*3.0,.30,(BOARD.length-BOWLING_APPROACH)/2,0x8699a4,false,.25);
   // Recessed channel's support and the raised divider between lanes.
   box(.16,.80,BOARD.length+BOWLING_APPROACH,x+side*4.82,-.37,(BOARD.length-BOWLING_APPROACH)/2,0x8ea1a8);
  }
  box(6,.009,.075,x,.345,0,0x5e5747);box(9.5,.10,2.3,x,-.82,BOARD.length+1.1,0x222d39);
  // Real bowling-alley masking unit: a deep, dark rectangular opening
  // recessed behind the wall face. The sweeping/reset mechanism lives inside.
  const housingDepth=BOARD.length+1.55-PIN_HOUSE_FRONT,housingCenter=PIN_HOUSE_FRONT+housingDepth/2;
  box(9.8,7.95,.46,x,6.69,PIN_HOUSE_FRONT,0x4c294f);
  box(9.8,.14,.55,x,2.77,PIN_HOUSE_FRONT-.04,0x455963,false,.30);
  box(9.4,.11,.16,x,2.63,PIN_HOUSE_FRONT+.21,0xfff7d9,true);
  box(9.35,4.6,.28,x,2.40,BOARD.length+2.25,0x17252e);
  
  // The tall tunnel walls stop at the lane divider, leaving both gutters open.
  for(const side of [-1,1]){
   box(.38,4.75,housingDepth,x+side*4.69,2.25,housingCenter,0x243441);
   box(.42,2.8,.65,x+side*4.68,1.32,PIN_HOUSE_FRONT,0x637d89);

  }
  for(let j=-3;j<=3;j++){const z=9.2+Math.abs(j)*.48,xx=x+j*.58;const marker=new THREE.Shape();marker.moveTo(-.075,-.18);marker.lineTo(.075,-.18);marker.lineTo(0,.16);marker.closePath();const o=new THREE.Mesh(new THREE.ShapeGeometry(marker),new THREE.MeshBasicMaterial({color:0x67543e,side:THREE.DoubleSide}));o.rotation.x=-Math.PI/2;o.position.set(xx,.346,z);scene.add(o)}
 }
 gutters.instanceMatrix.needsUpdate=true;gutters.computeBoundingSphere();scene.add(gutters);
 // Approved Colour Pop mural: one continuous static masking-unit texture.
 const mural=cvs(RETRO_ART_WIDTH,RETRO_ART_HEIGHT),mg=mural.getContext('2d'),muralWidth=BOARD.spacing*LANE_X.length;
 paintRetroMural(mg,null);
 const muralTex=textPlane(mural,muralWidth,RETRO_MURAL_HEIGHT,HALL_X,RETRO_MURAL_Y,PIN_HOUSE_FRONT-.25,Math.PI);
 const fascia=cvs(2048,48);paintRetroFascia(fascia.getContext('2d'),fascia.width,fascia.height);
 textPlane(fascia,muralWidth,.65,HALL_X,2.99,PIN_HOUSE_FRONT-.30,Math.PI);
 // Blend the static reflection into the wood material, not a second
 // nearly coincident plane. This prevents depth flicker on phone GPUs.
 const reflected=cvs(RETRO_ART_WIDTH,RETRO_ART_HEIGHT),muralReflectionCtx=reflected.getContext('2d');
 paintRetroReflection(muralReflectionCtx,mural,reflected.width,reflected.height);
 const refTex=new THREE.CanvasTexture(reflected);refTex.colorSpace=THREE.SRGBColorSpace;
 attachRetroLaneReflection(laneMaterial,refTex,new THREE.Vector4(HALL_X-muralWidth/2,muralWidth,PIN_HOUSE_FRONT-14,PIN_HOUSE_FRONT-.4));
 const muralLogo=new Image();muralLogo.onload=()=>{paintRetroMural(mg,muralLogo);muralTex.needsUpdate=true;paintRetroReflection(muralReflectionCtx,mural,reflected.width,reflected.height);refTex.needsUpdate=true};muralLogo.src='menu-assets/hancock-logo.webp';
 for(const [i,x] of LANE_X.entries()){
  const screen=cvs(MONITOR_WIDTH,MONITOR_HEIGHT);
  paintBowlingScoreboard(screen.getContext('2d'),bowlingMonitorModel({name:'OPEN PLAY',lane:i+1}));
  box(5.40,3.06,.18,x,RETRO_TV_Y,PIN_HOUSE_FRONT-.25,0x20242d,false,.28);
  // A dark mount above each television, as in the approved concept.
  box(.20,.60,.22,x,RETRO_TV_Y+1.75,PIN_HOUSE_FRONT-.30,0x25232b);
  const tex=textPlane(screen,5.12,2.88,x,RETRO_TV_Y,PIN_HOUSE_FRONT-.36,Math.PI);
  hallScreens.set(x,{canvas:screen,texture:tex,key:""});if(i===1){hallScoreCanvas=screen;hallScoreTexture=tex}
 }
 // Round Hancock emblem printed on the playable lane only (small, flat).
 const logo=cvs(256,256),lc=logo.getContext('2d'),logoTexture=new THREE.CanvasTexture(logo);logoTexture.colorSpace=THREE.SRGBColorSpace;
 const branded=new Image();branded.onload=()=>{lc.save();lc.beginPath();lc.arc(128,128,126,0,Math.PI*2);lc.clip();lc.drawImage(branded,0,0,256,256);lc.restore();logoTexture.needsUpdate=true};branded.src='menu-assets/hancock-logo.webp';
 const emblem=new THREE.Mesh(new THREE.PlaneGeometry(1.75,1.75),new THREE.MeshBasicMaterial({map:logoTexture,transparent:true,opacity:.85,depthWrite:false}));emblem.rotation.x=-Math.PI/2;emblem.position.set(0,.349,BOARD.length*.443);scene.add(emblem);
 // Static neighbouring lanes have real ten-pin silhouettes. Two instanced
 // meshes for all adjacent pins, not sixty separate per-pin draw calls.
 const pinShape=[[0,0],[.20,0],[.22,.09],[.30,.38],[.32,.62],[.25,.87],[.14,1.08],[.13,1.30],[.20,1.47],[.18,1.63],[.08,1.72],[0,1.74]].map(v=>new THREE.Vector2(...v));
 sidePins=new THREE.InstancedMesh(new THREE.LatheGeometry(pinShape,14),new THREE.MeshStandardMaterial({color:0xfbf6e9,roughness:.28,envMap:laneEnvironment,envMapIntensity:.24}),30);
 sideRings=new THREE.InstancedMesh(new THREE.CylinderGeometry(.147,.147,.075,12),new THREE.MeshStandardMaterial({color:0xba2334,roughness:.42}),60);sideDummy=new THREE.Object3D();
 sidePins.count=0;sideRings.count=0;sidePins.frustumCulled=sideRings.frustumCulled=false;scene.add(sidePins,sideRings);
 flushBoxes();
 // Free-fall pinsetter concealed behind the masking fascia. The
 // sweep gate is articulated on two connected side linkages, not rails.
 // A spotting table contains ten separate open pin-gripper cups.
 const bladeMat=new THREE.MeshStandardMaterial({color:0x23373f,metalness:.24,roughness:.32}),steelMat=new THREE.MeshStandardMaterial({color:0x87939b,metalness:.45,roughness:.30}),darkMat=new THREE.MeshStandardMaterial({color:0x303b43,metalness:.24,roughness:.46}),rubberMat=new THREE.MeshStandardMaterial({color:0x222d35,roughness:.77});
 const sweepGeo=new THREE.BoxGeometry(5.92,.31,.22),bumperGeo=new THREE.BoxGeometry(5.92,.085,.25),rodGeo=new THREE.BoxGeometry(.105,1,.15),pinGeo=new THREE.CylinderGeometry(.17,.17,.18,12),cupGeo=new THREE.CylinderGeometry(.22,.29,.23,12,1,true),rimGeo=new THREE.TorusGeometry(.275,.035,6,12),tableGeo=new THREE.BoxGeometry(5.55,.16,3.48),frontGeo=new THREE.BoxGeometry(5.62,.30,.23),liftGeo=new THREE.CylinderGeometry(.08,.08,1,8);
 const rigDummy=new THREE.Object3D();
 for(const x of LANE_X){
  const group=new THREE.Group(),gate=new THREE.Group(),blade=new THREE.Mesh(sweepGeo,bladeMat),bumper=new THREE.Mesh(bumperGeo,rubberMat);
  bumper.position.y=-.14;gate.add(blade,bumper);
  // Long industrial sweep face with end shoes and hinge barrels.
  for(const side of [-1,1]){const edge=new THREE.Mesh(new THREE.BoxGeometry(.20,.43,.24),darkMat);edge.position.x=side*2.83;gate.add(edge)}
  const label=cvs(256,48),lg=label.getContext('2d');lg.fillStyle='#253942';lg.fillRect(0,0,256,48);lg.fillStyle='#d1dad8';lg.font='800 28px Arial';lg.textAlign='center';lg.fillText('HANCOCK',128,34);
  const labelTex=new THREE.CanvasTexture(label);labelTex.colorSpace=THREE.SRGBColorSpace;const badge=new THREE.Mesh(new THREE.PlaneGeometry(2.15,.24),new THREE.MeshBasicMaterial({map:labelTex}));badge.rotation.y=Math.PI;badge.position.set(0,0,-.116);gate.add(badge);
  group.add(gate);
  const arms=[],joints=[];
  for(const side of [-1,1]){
   const xx=side*2.84,pair=[new THREE.Mesh(rodGeo,steelMat),new THREE.Mesh(rodGeo,steelMat)],hinges=[0,1,2].map(()=>new THREE.Mesh(pinGeo,darkMat));
   for(const hinge of hinges){hinge.rotation.z=Math.PI/2;group.add(hinge)}group.add(...pair);arms.push({x:xx,pair});joints.push({x:xx,hinges});
  }
  const table=new THREE.Group(),deck=new THREE.Mesh(tableGeo,darkMat),front=new THREE.Mesh(frontGeo,bladeMat),centerZ=BOARD.head+1.23;deck.position.y=.23;front.position.set(0,.10,-1.74);table.add(deck,front);
  const cups=new THREE.InstancedMesh(cupGeo,new THREE.MeshStandardMaterial({color:0x8e999c,metalness:.35,roughness:.37,side:THREE.DoubleSide}),10),rims=new THREE.InstancedMesh(rimGeo,rubberMat,10);cups.frustumCulled=rims.frustumCulled=false;
  table.add(cups,rims);table.position.z=centerZ;group.add(table);
  const liftRods=[-1,1].map(side=>{const rod=new THREE.Mesh(liftGeo,steelMat);rod.position.x=side*2.49;rod.position.z=centerZ;group.add(rod);return rod});
  // Upper fixed actuator housing, visible only through the pin opening.
  const motor=new THREE.Mesh(new THREE.BoxGeometry(5.8,.52,.74),darkMat);motor.position.set(0,3.68,BOARD.head+2.30);group.add(motor);
  group.position.x=x;scene.add(group);
  pinsetters.set(x,{group,gate,blade,table,cups,rims,arms,joints,liftRods,centerZ,rigDummy});showPinsetter(x,null);
 }
 // Soft dynamically updated pin reflections, just one instanced draw call.
 // Fade and flatten when pins fall; no costly mirror render or shadow maps.
 const rc=cvs(64,160),rg=rc.getContext('2d');rg.translate(32,0);
 const reflection=rg.createLinearGradient(0,0,0,160);reflection.addColorStop(0,'#fff8dfb8');reflection.addColorStop(.36,'#fff6d698');reflection.addColorStop(.62,'#fff6d65c');reflection.addColorStop(1,'#fff8e000');
 rg.fillStyle=reflection;rg.beginPath();rg.moveTo(-16,0);rg.bezierCurveTo(-27,34,-23,49,-10,78);rg.bezierCurveTo(-6,92,-13,110,-12,123);rg.quadraticCurveTo(-8,156,0,158);rg.quadraticCurveTo(8,156,12,123);rg.bezierCurveTo(13,110,6,92,10,78);rg.bezierCurveTo(23,49,27,34,16,0);rg.closePath();rg.fill();
 rg.fillStyle='#a72e333f';rg.fillRect(-10,102,20,7);rg.fillRect(-11,117,22,7);
 const rt=new THREE.CanvasTexture(rc);rt.colorSpace=THREE.SRGBColorSpace;pinReflections=new THREE.InstancedMesh(new THREE.PlaneGeometry(.66,2.45),new THREE.MeshBasicMaterial({map:rt,transparent:true,opacity:.72,depthWrite:false,side:THREE.DoubleSide}),40);pinReflections.frustumCulled=false;pinReflections.count=0;reflectionDummy=new THREE.Object3D();scene.add(pinReflections);
 aimGuide=new THREE.Mesh(new THREE.PlaneGeometry(.075,1),new THREE.MeshBasicMaterial({color:0x567c72,transparent:true,opacity:.77,depthWrite:false}));aimGuide.rotation.x=-Math.PI/2;scene.add(aimGuide);
 // Two soft contact shadows follow the actual moving car/ball. No shadow maps
 // or reflection pass; the transparent planar gradient is very inexpensive.
 const sc=cvs(96,96),sg=sc.getContext('2d'),fade=sg.createRadialGradient(48,48,2,48,48,46);fade.addColorStop(0,'#242b3780');fade.addColorStop(.5,'#242b3745');fade.addColorStop(1,'#242b3700');sg.fillStyle=fade;sg.fillRect(0,0,96,96);const st=new THREE.CanvasTexture(sc);st.colorSpace=THREE.SRGBColorSpace;
 const makeShadow=(w,l)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,l),new THREE.MeshBasicMaterial({map:st,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.352;scene.add(m);return m};carShadow=makeShadow(2.65,4.9);ballShadow=makeShadow(1.8,1.8);
 const brc=cvs(96,96),brg=brc.getContext('2d'),brf=brg.createRadialGradient(48,43,1,48,48,45);
 brf.addColorStop(0,'#ffffffe0');brf.addColorStop(.32,'#ffffff9c');brf.addColorStop(.65,'#ffffff35');brf.addColorStop(1,'#ffffff00');
 brg.fillStyle=brf;brg.fillRect(0,0,96,96);
 const brt=new THREE.CanvasTexture(brc);brt.colorSpace=THREE.SRGBColorSpace;
 ballReflections=new THREE.InstancedMesh(new THREE.PlaneGeometry(BOARD.radius*1.65,BOARD.radius*3.2),new THREE.MeshBasicMaterial({map:brt,transparent:true,opacity:.38,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}),4);
 ballReflections.count=0;ballReflections.frustumCulled=false;ballReflectionDummy=new THREE.Object3D();scene.add(ballReflections);

 const resize=()=>{const r=$('arena').getBoundingClientRect();if(!r.width||!r.height)return;arenaWidth=r.width;arenaHeight=r.height;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe($('arena'));resize();
}
let lastHallAnimation=0,sharedScoreCanvas=null,sharedScoreKey='',personalScoreKey='';
function updateHallScore(visibleFrames,time=now()){
 if(!match)return;
 const rows=LANE_X.map((x,i)=>{
  const id=match.order.find(id=>laneX(id)===x),l=match.lanes[id],actor=player(id),frames=visibleFrames[id]||[],name=!online&&id===you?offlineMonitorName:actor?.name||'OPEN PLAY';
  return {x,id,model:bowlingMonitorModel({name,lane:i+1,frame:l?Math.min(10,l.frame+1):1,finished:!!l?.finished,frames}),event:id===you&&scoreCamera.isManual()?null:bowlingMonitorEvent(l?.lastRoll,time,id===you?bowlingTvCamera(l?.lastRoll,time):null)};
 });
 const models=rows.filter(r=>r.id).map(r=>r.model),sharedKey=JSON.stringify(models);
 if(sharedScoreKey!==sharedKey||!sharedScoreCanvas){
  sharedScoreKey=sharedKey;if(!sharedScoreCanvas){sharedScoreCanvas=document.createElement('canvas');sharedScoreCanvas.width=MONITOR_WIDTH;sharedScoreCanvas.height=MONITOR_HEIGHT}
  paintBowlingSharedScoreboard(sharedScoreCanvas.getContext('2d'),models);
 }
 for(const {x,id,event} of rows){
  const screen=hallScreens.get(x);if(!screen)continue;
  const key=event?'event|'+id+'|'+event.serial+'|'+event.kind+'|'+Math.floor(event.elapsed/125)+'|'+Number(monitorArt[event.kind]?.complete):'shared|'+sharedScoreKey;
  if(key===screen.key)continue;screen.key=key;
  const g=screen.canvas.getContext('2d');
  if(event)paintBowlingCelebration(g,event,monitorArt[event.kind]);
  else g.drawImage(sharedScoreCanvas,0,0);
  screen.texture.needsUpdate=true;
 }
 const ownRow=rows.find(r=>r.id===(watchedBowler(time)||you));
 if(ownRow){const key=JSON.stringify(ownRow.model);if(key!==personalScoreKey){personalScoreKey=key;const hud=$('scoreMonitorCanvas');paintBowlingScoreboard(hud.getContext('2d'),ownRow.model)}}
}
const pinMeshes=new Map();let ballMesh=null;
function bowlingResin(color){return new THREE.MeshPhysicalMaterial({color,map:ballMaterialTexture,envMap:laneEnvironment,envMapIntensity:.85,roughness:.18,metalness:.12,clearcoat:1,clearcoatRoughness:.045})}
function bowlingBall(){
 const color=bowlingBallColour(player(you));
 if(ballMesh){if(ballMesh.userData.paint!==color){ballMesh.children[0].material.color.set(color);ballMesh.userData.paint=color}return ballMesh;}
 const root=new THREE.Group(),sphere=new THREE.Mesh(new THREE.SphereGeometry(BOARD.radius,28,20),bowlingResin(color));root.add(sphere);
 const holeMat=new THREE.MeshStandardMaterial({color:0x1b1718,roughness:.8});
 for(const [x,z] of [[-.18,.13],[.18,.13],[0,-.20]]){const hole=new THREE.Mesh(new THREE.SphereGeometry(.085,10,8),holeMat);hole.scale.set(1,.18,1);hole.position.set(x,Math.sqrt(BOARD.radius**2-x*x-z*z)-.012,z);root.add(hole)}
 root.userData.paint=color;scene.add(root);ballMesh=root;return root;
}
function pinMesh(p){
 if(pinMeshes.has(p.id))return pinMeshes.get(p.id);
 const root=new THREE.Group(),shape=[[0,0],[.20,0],[.22,.09],[.30,.38],[.32,.62],[.25,.87],[.14,1.08],[.13,1.30],[.20,1.47],[.18,1.63],[.08,1.72],[0,1.74]].map(v=>new THREE.Vector2(...v));
 const body=new THREE.Mesh(new THREE.LatheGeometry(shape,20),new THREE.MeshStandardMaterial({color:0xf6efe1,roughness:.28,metalness:.03,envMap:laneEnvironment,envMapIntensity:.24}));root.add(body);
 const material=new THREE.MeshStandardMaterial({color:0xb4192a,roughness:.42});for(const y of [1.15,1.28]){const ring=new THREE.Mesh(new THREE.CylinderGeometry(.146,.147,.075,20),material);ring.position.y=y;root.add(ring)}
 scene.add(root);pinMeshes.set(p.id,root);return root;
}
function ensureCar(id){
 const p=player(id)||players[0];if(!p)return;const key=[p.car,p.color,p.roofColor,p.stripeColor,p.skin,p.paintFinish].join('|');if(key===carKey&&carMesh)return;
 if(carMesh)scene.remove(carMesh);carKey=key;carMesh=carCache.use(key,()=>createVehicleVisual(THREE,p.car||'fiesta',p.color||'#c9ad16',p,{animateWheels:true}));if(carMesh){scene.add(carMesh);installReverseLights(THREE,carMesh);resetVehicleWheels(carMesh)}
}
function clearSideVisuals(){for(const tag of sideTags.values())disposePartyNameTag(tag);sideTags.clear();for(const m of sideCars.values()){scene?.remove(m);disposePartyCar(m)}sideCars.clear();for(const m of sideBalls.values()){scene?.remove(m);m.geometry.dispose();m.material.dispose()}sideBalls.clear();sidePoses.clear()}
const rigAxis=new THREE.Vector3(0,1,0),rigDirection=new THREE.Vector3();
function showPinsetter(x,reset){
 const m=pinsetters.get(x);if(!m)return;
 // Parked geometry is unchanged between frames. No per-frame allocations
 // or instance uploads unless the small mechanism is actually moving.
 if(!reset&&m.parked)return;m.parked=!reset;m.group.visible=!!reset;
 const bar=reset?.bar||PARKED_SWEEP,links=sweepLinkage(bar),points=[links.anchor,links.joint,links.end];
 m.gate.position.set(0,bar.y,bar.z);m.gate.rotation.x=bar.angle;
 for(const {x:xx,pair} of m.arms)for(let i=0;i<2;i++){
  const a=points[i],b=points[i+1],rod=pair[i];rod.position.set(xx,(a.y+b.y)/2,(a.z+b.z)/2);
  rigDirection.set(0,b.y-a.y,b.z-a.z);rod.scale.y=rigDirection.length();rod.quaternion.setFromUnitVectors(rigAxis,rigDirection.normalize());
 }
 for(const {x:xx,hinges} of m.joints)for(let i=0;i<3;i++)hinges[i].position.set(xx,points[i].y,points[i].z);
 const y=reset?.tableY??4.6;m.table.position.y=y;
 for(const rod of m.liftRods){const low=y+.31,high=5.18;rod.position.y=(low+high)/2;rod.scale.y=Math.max(.05,high-low)}
 const cupPositions=reset?.cups||sparePins,o=m.rigDummy;
 for(let i=0;i<cupPositions.length;i++){const p=cupPositions[i];o.position.set(p.x,-.01,p.z-m.centerZ);o.rotation.set(0,0,0);o.updateMatrix();m.cups.setMatrixAt(i,o.matrix);
  o.position.y=-.14;o.rotation.x=Math.PI/2;o.updateMatrix();m.rims.setMatrixAt(i,o.matrix)}
 m.cups.instanceMatrix.needsUpdate=m.rims.instanceMatrix.needsUpdate=true;
}
function reflectPin(x,p,idx){
 if((p.y??.36)>.55||p.z<BOARD.head-1.5||p.down||p.fall>.1)return idx;
 const o=reflectionDummy;o.position.set(x+p.x,.353,p.z-1.23);o.rotation.set(-Math.PI/2,0,Math.PI);o.scale.set(1,1,1);o.updateMatrix();pinReflections.setMatrixAt(idx++,o.matrix);return idx;
}
function reflectBall(mesh,ball,idx,color){
 if(!ballReflections||!mesh?.visible||!ball||ball.gutter||ball.out||ball.z>BOARD.length)return idx;
 const o=ballReflectionDummy;o.position.set(mesh.position.x,.357,mesh.position.z-.63);o.rotation.set(-Math.PI/2,0,0);o.scale.set(1,1,1);o.updateMatrix();
 ballReflections.setMatrixAt(idx,o.matrix);ballReflections.setColorAt(idx,color);return idx+1;
}
function sideFrame(id,t,dt){
 const l=match.lanes[id],anim=animations.get(id),shot=anim?.shot,elapsed=shot?t-shot.at:Infinity,playing=!!(l.next&&shot&&elapsed>=0&&elapsed<SHOT_MS);
 const idx=playing?rollIndex(elapsed,anim.frames):0,a=playing?anim.frames[Math.floor(idx)]:null,b=playing?anim.frames[Math.ceil(idx)]:null,f=idx-Math.floor(idx);
 const reset=pinsetterFrame(l,anim,t),pins=l.finished?[]:reset?reset.pins:playing?a.pins.map((p,i)=>{const q=b.pins[i];return {...p,x:lerp(p.x,q.x,f),z:lerp(p.z,q.z,f),fall:lerp(p.fall||0,q.fall||0,f),rockX:lerp(p.rockX||0,q.rockX||0,f),rockZ:lerp(p.rockZ||0,q.rockZ||0,f)}}):l.next&&anim?anim.frames.at(-1).pins:l.pins;
 let ball=playing?{...a.ball,x:lerp(a.ball.x,b.ball.x,f),z:lerp(a.ball.z,b.ball.z,f),spinYaw:lerp(a.ball.spinYaw||0,b.ball.spinYaw||0,f),y:lerp(a.ball.y??.36+BOARD.radius,b.ball.y??.36+BOARD.radius,f)}:l.next?shot&&anim?.frames.at(-1).ball:null;
 const identity=l.serial+'|'+!!l.next,home=homeCar(player(id)?.car),pose=direct?(playing?directCarFrame(a.ball,b.ball,f,home):l.next?home:l.drive):l.next&&shot?bowlingReturnPose(shot.carImpact,home,bowlingReturnElapsed(shot,t)):l.drive,raw=pose||home;
 let smooth=sidePoses.get(id);if(!smooth||!online||(l.next&&elapsed>=BOWLING_RETURN_MS))smooth={...raw,key:identity};else{for(const k of ['x','z','yaw','speed','steer','ballX'])smooth[k]=lerp(smooth[k]||0,raw[k]||0,1-Math.exp(-dt*13));smooth.key=identity}sidePoses.set(id,smooth);
 if(!ball&&!l.next)ball={x:smooth.ballX||0,z:BOARD.launch};
 return {pins,ball,reset,pose:smooth,playing,shot,elapsed,a,contactAt:anim?.contactAt,gutterAt:anim?.gutterAt,speed:playing?bowlingFrameSpeed(anim.frames,idx):0,showCar:!match.disconnected.includes(id)&&(!direct||!smooth.out),showBall:!direct&&!l.finished&&!!ball&&!ball.out&&(!l.next||playing)};
}
function renderSides(t,dt,reflectionCount,ballReflectionCount,replaying,watch){
 let n=0,k=0,watched=null;
 for(const x of SIDE_X){const id=match.order.find(id=>laneX(id)===x),v=id?sideFrame(id,t,dt):null;
  showPinsetter(x,v?.reset);
  for(const p of v?.pins||sparePins){reflectionCount=reflectPin(x,p,reflectionCount);const o=sideDummy,fall=(p.fall||0)*1.52,dir=p.fallDir||0;o.position.set(x+p.x,p.y??.36,p.z);o.rotation.set(Math.cos(dir)*fall+(p.rockX||0),0,-Math.sin(dir)*fall+(p.rockZ||0));o.updateMatrix();sidePins.setMatrixAt(n++,o.matrix);
   for(const h of [1.15,1.28]){const saved=o.position.clone();o.position.add(new THREE.Vector3(0,h,0).applyQuaternion(o.quaternion));o.updateMatrix();sideRings.setMatrixAt(k++,o.matrix);o.position.copy(saved)}
  }
  if(!id)continue;if(id===watch)watched={...v,x};const p=player(id);if(!p)continue;let car=sideCars.get(id);
  if(!car){car=createVehicleVisual(THREE,p.car||'fiesta',p.color||'#226bc4',p,{animateWheels:true});if(car){scene.add(car);sideCars.set(id,car);installReverseLights(THREE,car);resetVehicleWheels(car)}}
  if(car){car.visible=v.showCar;car.position.set(x+v.pose.x,direct?(v.pose.y??.35):.35,v.pose.z);car.rotation.y=v.pose.yaw;updateVehicleWheels(car,dt,{speed:v.pose.speed,steer:v.pose.steer});setReverseLights(car,v.showCar&&reverseActive(v.pose));
   let tag=sideTags.get(id);if(!tag){tag=makePartyNameTag(THREE,p.name||'Racer');if(tag){car.add(tag);sideTags.set(id,tag)}}
   if(tag)tag.visible=v.showCar&&!replaying;
  }
  let ball=sideBalls.get(id);if(!ball){ball=new THREE.Mesh(new THREE.SphereGeometry(BOARD.radius,20,12),bowlingResin(bowlingBallColour(p)));ball.userData.paint=bowlingBallColour(p);scene.add(ball);sideBalls.set(id,ball)}else if(ball.userData.paint!==bowlingBallColour(p)){ball.userData.paint=bowlingBallColour(p);ball.material.color.set(ball.userData.paint)}
  bowlingSound.update(id,{shot:v.playing?v.shot:null,elapsed:v.elapsed,frame:v.playing?v.a:null,speed:v.speed,time:performance.now(),...bowlingSideAudioMix(x),contactAt:v.contactAt,gutterAt:v.gutterAt,reset:v.reset?{progress:v.reset.progress,serial:v.shot.serial,knocked:v.shot.knocked}:null});
  ball.visible=v.showBall;if(v.ball){ball.position.set(x+v.ball.x,v.ball.gutter?Math.max(v.ball.y??.36+BOARD.radius,gutterClearance(v.ball.x)):v.ball.y??.36+BOARD.radius,v.ball.z);ball.rotation.set(v.ball.z/BOARD.radius,v.ball.spinYaw||0,-v.ball.x/BOARD.radius);ballReflectionCount=reflectBall(ball,v.ball,ballReflectionCount,ball.material.color)}
 }
 sidePins.count=n;sideRings.count=k;sidePins.instanceMatrix.needsUpdate=true;sideRings.instanceMatrix.needsUpdate=true;pinReflections.count=reflectionCount;pinReflections.instanceMatrix.needsUpdate=true;ballReflections.count=ballReflectionCount;ballReflections.instanceMatrix.needsUpdate=true;if(ballReflections.instanceColor)ballReflections.instanceColor.needsUpdate=true;
 return watched;
}
let lastRenderAt=0;
let cameraPosition=new THREE.Vector3(0,13,-10),cameraLook=new THREE.Vector3(0,.35,16),lastFeedbackSerial=0,tvCameraOrigin=null,tvCameraKey='';
function strikeCelebration(){
 const host=$('celebration');if(!host)return;host.replaceChildren();
 for(let i=0;i<20;i++){const p=document.createElement('i');p.style.setProperty('--x',((i*47)%100)+'%');p.style.setProperty('--dx',((i%7-3)*13)+'px');p.style.setProperty('--delay',(i%5)*.045+'s');p.style.setProperty('--rot',((i%2?1:-1)*(180+i*21))+'deg');host.append(p)}
 setTimeout(()=>host.replaceChildren(),1750);
}
function render(nowMs,dt){
 if(graphicsLost||!renderer||!match||$('setup').open||$('results').open){bowlingSound.clear();return}
 const t=now();if(nowMs-lastHallAnimation>=125){lastHallAnimation=nowMs;updateHallScore(bowlingDisplayFrames(match,t),t)}
 const shot=animation?.shot,wallElapsed=shot?t-animation.start:Infinity,replaying=!!shot?.replay&&wallElapsed>=SHOT_MS&&wallElapsed<SHOT_MS+REPLAY_MS,elapsed=replaying?(wallElapsed-SHOT_MS)*SHOT_MS/REPLAY_MS:wallElapsed,playing=!!shot&&(wallElapsed<SHOT_MS||replaying)&&!!own().next;
 const frameIndex=playing?rollIndex(elapsed,animation.frames):0,frameA=playing?animation.frames[Math.floor(frameIndex)]:null,frameB=playing?animation.frames[Math.ceil(frameIndex)]:null,f=frameIndex-Math.floor(frameIndex);
 const reset=pinsetterFrame(own(),animation,t),current=turn(),pins=reset?reset.pins:playing?frameA.pins:own().finished?[]:own().next&&animation?animation.frames.at(-1).pins:own().pins,seen=new Set();showPinsetter(0,reset);
 let reflectionCount=0;for(const p of pins){reflectionCount=reflectPin(0,p,reflectionCount);const mesh=pinMesh(p);seen.add(p.id);const q=frameB?.pins.find(v=>v.id===p.id)||p,fall=lerp(p.fall||0,q.fall||0,f)*1.52,dir=p.fallDir||0;mesh.position.set(lerp(p.x,q.x,f),p.y??.36,lerp(p.z,q.z,f));mesh.rotation.set(Math.cos(dir)*fall+lerp(p.rockX||0,q.rockX||0,f),0,-Math.sin(dir)*fall+lerp(p.rockZ||0,q.rockZ||0,f));mesh.visible=true}
 for(const [id,m] of pinMeshes)if(!seen.has(id))m.visible=false;
 const ball=playing?frameA.ball:{x:currentDrive()?.ballX||0,z:BOARD.launch,out:false,gutter:false},q=frameB?.ball||ball,b=bowlingBall(),bx=lerp(ball.x,q.x,f),bz=lerp(ball.z,q.z,f);
 b.position.set(bx,ball.gutter||q.gutter?Math.max(lerp(ball.y??.36+BOARD.radius,q.y??.36+BOARD.radius,f),gutterClearance(bx)):lerp(ball.y??.36+BOARD.radius,q.y??.36+BOARD.radius,f),bz);b.visible=!direct&&!ball.out&&(playing||!own().finished&&!match.finished&&!own().next);b.rotation.set(bz/BOARD.radius,playing?lerp(ball.spinYaw||0,q.spinYaw||0,f):0,-bx/BOARD.radius);if(ballShadow){ballShadow.visible=b.visible&&!ball.gutter&&bz<=BOARD.length;ballShadow.position.set(bx,.354,bz)}
 const ballReflectionCount=reflectBall(b,{...ball,x:bx,z:bz},0,b.children[0].material.color);
 bowlingSound.update(you,{shot:playing?shot:null,replay:replaying,elapsed,frame:playing?frameA:null,speed:playing?bowlingFrameSpeed(animation.frames,frameIndex):0,time:performance.now(),volume:replaying?.62:.95,panning:0,contactAt:animation?.contactAt,gutterAt:animation?.gutterAt,reset:reset?{progress:reset.progress,serial:shot.serial,knocked:shot.knocked}:null});
 const actor=you;if(actor){ensureCar(actor);if(carMesh){const home=homeCar(player(actor)?.car),pose=direct?(playing?directCarFrame(frameA.ball,frameB.ball,f,home):own().next?home:currentDrive()||home):own().next&&shot?bowlingReturnPose(shot.carImpact,home,bowlingReturnElapsed(shot,t)):currentDrive()||home;carMesh.visible=!direct||!pose.out;carMesh.position.set(pose.x,direct?(pose.y??.35):.35,pose.z);carMesh.rotation.y=pose.yaw;updateVehicleWheels(carMesh,dt,{speed:pose.speed,steer:pose.steer});setReverseLights(carMesh,reverseActive(pose))}}else if(carMesh){carMesh.visible=false;setReverseLights(carMesh,false)};if(carShadow){carShadow.visible=!!carMesh?.visible;if(carShadow.visible){carShadow.position.set(carMesh.position.x,.353,carMesh.position.z);carShadow.rotation.set(-Math.PI/2,0,-carMesh.rotation.y);const dims=carMesh.geometry?.boundingBox;if(dims){carShadow.scale.set((dims.max.x-dims.min.x)/2.0,(dims.max.z-dims.min.z)/3.7,1)}}}
 if(shot&&own().next&&lastFeedbackSerial!==shot.serial&&wallElapsed>=bowlingFeedbackAt(shot,SHOT_MS,REPLAY_MS,REVEAL_MS)){lastFeedbackSerial=shot.serial;feedback=shot.strike?'STRIKE!':shot.spare?'SPARE!':shot.knocked===9?'SO CLOSE!':shot.knocked===0?'GUTTER BALL!':shot.knocked+' PINS!';feedbackUntil=t+(shot.replay?1350:900);if(shot.strike)strikeCelebration();updateUI(true)}
 const watched=renderSides(t,dt,reflectionCount,ballReflectionCount,replaying,watchedBowler(t));
 if(aimGuide){const pose=currentDrive();aimGuide.visible=!direct&&canDrive()&&(pose?.placingBall||canAlignCar(pose));if(aimGuide.visible){if(pose.placingBall){aimGuide.rotation.z=Math.PI/2;aimGuide.position.set(0,.349,BOARD.launch);aimGuide.scale.y=4.2;aimGuide.material.color.setHex(0x507c67)}else{aimGuide.rotation.z=0;const front=pose.z+pose.length*.5,d=Math.max(.01,BOARD.launch-front);aimGuide.position.set(pose.x,.349,front+d*.5);aimGuide.scale.y=d;aimGuide.material.color.setHex(bowlingAlignment(pose).valid?0x507c67:0xa84b2f)}}}

 const tv=scoreCamera.view(shot,t),autoReturn=tv?.phase==='return'&&!tv.manual,monitorReset=!!reset&&!tv&&!!bowlingMonitorEvent(shot,t);
 const focusZ=reset?BOARD.head:playing?Math.min(BOARD.head-.5,bz):0,portrait=arenaWidth<arenaHeight,topView=tv?.phase!=='screen'&&!autoReturn&&(viewTop||own().finished&&!watched),desiredPos=tv?.phase==='screen'?new THREE.Vector3(0,RETRO_TV_Y-.15,PIN_HOUSE_FRONT-(portrait?14.5:7.4)):autoReturn?new THREE.Vector3(0,portrait?8.8:6.8,-14.6):topView?new THREE.Vector3(HALL_X,49+(BOARD.length-35)*1.3,BOARD.length/2+.5):reset?(monitorReset?new THREE.Vector3(0,3.9,BOARD.head-13.6):new THREE.Vector3(0,2.55,BOARD.head-7.5)):playing?new THREE.Vector3(replaying?3.6:bx*.18,portrait?4.6:2.9,Math.max(-9,focusZ-6.8)):new THREE.Vector3((currentDrive()?.x||0)*.45,portrait?8.8:6.8,Math.min(-14.6,(currentDrive()?.z||-5)-9.2));
 const desiredLook=tv?.phase==='screen'?new THREE.Vector3(0,RETRO_TV_Y,PIN_HOUSE_FRONT-.36):autoReturn?new THREE.Vector3(0,.35,1.2):topView?new THREE.Vector3(HALL_X,0,BOARD.length/2+1):reset?(monitorReset?new THREE.Vector3(0,3.6,BOARD.head+.7):new THREE.Vector3(0,1.4,BOARD.head+2.1)):playing?new THREE.Vector3(bx*.12,.9,Math.min(BOARD.length-1.8,focusZ+5.0)):new THREE.Vector3(0,.35,1.2);
 // Hold launch briefly, then keep the ball and pinsetter views uninterrupted.
 if(!direct&&playing&&!replaying&&!topView&&tv?.phase!=='screen'&&wallElapsed<1000){const q=clamp((wallElapsed-430)/570,0,1),intro=1-q*q*(3-2*q);desiredPos.lerp(new THREE.Vector3(0,portrait?8.8:6.8,-14.6),intro);desiredLook.lerp(new THREE.Vector3(0,.35,1.2),intro)}
 // Follow the actual side-frame data that rendered the selected player's
 // car, ball and pinsetter; never run a second simulation or WebGL renderer.
 if(watched&&!topView&&tv?.phase!=='screen'&&!autoReturn){
  const x=watched.x,ball=watched.ball,pose=watched.pose;
  if(watched.reset){desiredPos.set(x,2.55,BOARD.head-7.5);desiredLook.set(x,1.4,BOARD.head+2.1)}
  else if(watched.playing&&ball){
   const focus=Math.min(BOARD.head-.5,ball.z);desiredPos.set(x+ball.x*.18,portrait?4.6:2.9,Math.max(-9,focus-6.8));desiredLook.set(x+ball.x*.12,.9,Math.min(BOARD.length-1.8,focus+5));
   if(!direct&&watched.elapsed<1000){const q=clamp((watched.elapsed-430)/570,0,1),intro=1-q*q*(3-2*q);desiredPos.lerp(new THREE.Vector3(x,portrait?8.8:6.8,-14.6),intro);desiredLook.lerp(new THREE.Vector3(x,.35,1.2),intro)}
  }else{desiredPos.set(x+(pose?.x||0)*.45,portrait?8.8:6.8,Math.min(-14.6,(pose?.z||-5)-9.2));desiredLook.set(x,.35,1.2)}
 }
 if(direct&&!tv&&!topView&&!reset){
  if(playing||watched?.playing){const x=watched?watched.x+(watched.ball?.x||0):bx,z=watched?watched.ball.z:bz;desiredPos.set(x+(replaying?1.35:0),2.45,Math.min(BOARD.head-6.9,z-5.9));desiredLook.set(x*.65+(watched?watched.x*.35:0),.85,Math.min(BOARD.length,z+4.2));}
  else{const p=watched?watched.pose:currentDrive(),x=(watched?.x||0)+(p?.x||0),z=p?.z??-7.5;const near=clamp((z-28)/11,0,1);desiredPos.set(x-Math.sin(p?.yaw||0)*2,lerp(4.4,2.45,near),z-lerp(8.0,5.9,near));desiredLook.set(x,.8,Math.min(BOARD.head,z+7))}
 }
 if(portrait&&topView)desiredPos.y=55+(BOARD.length-35)*1.3;let fov=tv?.phase==='screen'?36:topView?48:playing?54:59;if(watched?.playing&&!topView&&tv?.phase!=='screen'&&!autoReturn)fov=54;
 const blend=1-Math.exp(-dt*(playing?8:5));
 if(tv){
  const key=(tv.manual?'manual|'+tv.start:(shot?.serial??0))+'|'+tv.phase;
  if(key!==tvCameraKey){tvCameraKey=key;tvCameraOrigin={pos:cameraPosition.clone(),look:cameraLook.clone(),fov:camera.fov}}
  // Wall-clock easing reaches the monitor even when a phone skips a frame.
  const q=clamp(tv.phase==='screen'?tv.elapsed/500:(t-tv.holdEnd)/(tv.end-tv.holdEnd),0,1),ease=q*q*(3-2*q);
  cameraPosition.copy(tvCameraOrigin.pos).lerp(desiredPos,ease);cameraLook.copy(tvCameraOrigin.look).lerp(desiredLook,ease);camera.fov=lerp(tvCameraOrigin.fov,fov,ease);camera.updateProjectionMatrix();
 }else{
  // On a skipped frame, complete the return before the pedals become
  // visible again rather than leaving the driver looking at the TV.
  if(tvCameraKey){cameraPosition.copy(desiredPos);cameraLook.copy(desiredLook);camera.fov=fov;camera.updateProjectionMatrix()}
  else{if(Math.abs(camera.fov-fov)>.03){camera.fov=lerp(camera.fov,fov,blend);camera.updateProjectionMatrix()}cameraPosition.lerp(desiredPos,blend);cameraLook.lerp(desiredLook,blend)}
  tvCameraKey='';tvCameraOrigin=null;
 }
 camera.position.copy(cameraPosition);camera.lookAt(cameraLook);renderer.render(scene,camera);
}
function tick(ms){
 requestAnimationFrame(tick);if(ms-lastRenderAt<15.8)return;lastRenderAt=ms;const dt=clamp((ms-lastFrame)/1000,0,.06);lastFrame=ms;
 if(match&&!online&&!graphicsLost){const scored=direct?advanceDirectBots(match,players.filter(p=>p.id!==you),now()):advanceBowlingBots(match,players.filter(p=>p.id!==you),now());syncDriveTurn();if(scored)consumeMatch(match)}
 if(match){partyCup.tick(room,match.finished,now());driveFrame(dt);updatePower()}
 if(feedback&&now()>=feedbackUntil){feedback='';updateUI(true)}updateUI();render(ms,dt);
}
try{partyScreen=installPartyFullscreen({notice:$('partyRotate'),button:$('partyFullscreen'),hint:$('partyRotateHint'),setupOpen:()=>!online&&(!match||$('setup').open),onChange:()=>{clearDriveInput();if(match)updateUI(true)}});setup3D();if(online){consumeMatch(room.bowling);const token=transport.handoffToken?.();transport.attach();transport.completeHandoff?.(token);poll()}else if(partyCup.offline)localStart();else $('setup').showModal();partyScreen.sync();updateUI(true);requestAnimationFrame(tick)}catch(e){console.error(e);$('status').textContent='Unable to initialize 3D. Please refresh on a WebGL-enabled device.'}
