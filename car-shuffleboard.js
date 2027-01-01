import {createShufflePoseSmoother,sampleShuffleSand,hudPuckAllocation,SAND_COUNT,SAND_MS} from './shuffleboard-visual.js?v=1';
import {createPartyCache,disposePartyCar,watchPartyContext} from './party-render-cache.js?v=1';
import {installPartyFullscreen} from './party-fullscreen.js?v=2';
import {provisionalScore,roundScene,sweepPucks} from './shuffleboard-presentation.js?v=6';
import {collectPuckFalls,puckFallPose,puckFloorPose,PUCK_FALL_TAIL_MS} from './shuffleboard-fall.js?v=2';
import {DRIVE_STEP,DRIVE_KEYS,newLaunchCar,stepLaunchCar,launchIntent,drivePose,packDrive,canAlignCar,alignmentInfo} from './shuffleboard-drive.js?v=9';
import {readPad} from './game-input.js?v=2';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {BOARD,SHOT_MS,REPLAY_MS,END_MS,createShuffleMatch,shuffleTurn,advanceShuffle,takeShuffleShot,chooseShuffleAI,resolveShot,puckPoints,shotReaction} from './shuffleboard-engine.js?v=9';
import {VEHICLE_ROSTER,vehicleInfo,createVehicleVisual,motorwaySelection,rawVehicleFaces} from './vehicle-roster.js?v=43';
import {canSelectVehicle} from './secret-vehicle.js?v=17';
import {accountGarage} from './cup-livery-ui.js?v=29';
import {updateVehicleWheels,resetVehicleWheels} from './vehicle-wheel-motion.js?v=1';
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
let pending=null;try{if(new URLSearchParams(location.search).get('online')==='1'&&parent!==window&&parent.hancockLANTransport)pending=JSON.parse(sessionStorage.getItem('hancockShuffleboardRoom')||'null')}catch{}
const online=pending?.room?.track==='shuffleboard',transport=online?parent.hancockLANTransport:null;
let room=online?pending.room:null,match=online?room.shuffleboard:null,players=online?room.players:[],you=online?room.you:'you',clockOffset=online?Number(pending.clockOffset)||0:0,timer=0,busy=false,leaving=false,shotPending=false,viewTop=false,onlineStatus='',lastSerial=0,animation=null,seenEnd=0,flowTimer=0,feedbackUntil=0,feedback='',feedbackDetail='',feedbackLabel='',guideDirty=true,carKey='',carMesh=null,aimGuide=null,targetMarker=null,renderer=null,scene=null,camera=null,sandCloud=null,arenaWidth=0,arenaHeight=0,lastFrame=performance.now(),botAt=0;
const now=()=>Date.now()+clockOffset,teamColor=t=>t==='red'?0xcc2337:0x277cd6,player=id=>players.find(p=>p.id===id),turn=()=>shuffleTurn(match);
const buttons=['left','right','gas','brake'],controls=buttons.map(id=>$(id));
const spectatorSmoother=createShufflePoseSmoother();
let localDrive=null,aiDrive=null,turnIdentity='',queue=[],queueFrom=0,accum=0,driveWaiting=false,keyMask=0,pointerMask=0;
let partyScreen=null,graphicsLost=false;
const carCache=createPartyCache(4,disposePartyCar);
const canDrive=()=>!graphicsLost&&!partyScreen?.blocked()&&!!match&&!match.finished&&!driveWaiting&&!leaving&&turn()?.id===you&&now()>=match.readyAt&&match.shot<BOARD.shots*2&&!$('setup').open&&!$('results').open;
function clearDriveInput(){keyMask=pointerMask=0;for(const el of controls)el.classList.remove('active')}
function syncDriveTurn(){
 const t=turn(),key=t?.id+'|'+t?.shot;
 if(key===turnIdentity)return;
 turnIdentity=key;localDrive=t?.id===you?newLaunchCar(player(you)?.car,true):null;aiDrive=null;spectatorSmoother.reset();queue=[];queueFrom=0;accum=0;driveWaiting=false;botAt=0;clearDriveInput();
}
function controlMask(){
 const pad=readPad(Array.from(navigator.getGamepads?.()||[]).find(Boolean));return keyMask|pointerMask|(pad.steer<-.25?DRIVE_KEYS.RIGHT:pad.steer>.25?DRIVE_KEYS.LEFT:0)|(pad.gas?DRIVE_KEYS.GAS:0)|(pad.brake?DRIVE_KEYS.BRAKE:0);
}
function currentDrive(){
 const t=turn(),p=player(t?.id);if(!t||!p)return null;
 if(t.id===you)return localDrive||newLaunchCar(p.car,true);
 if(!online)return aiDrive||newLaunchCar(p.car);
 const authoritative=match.drive?.shot===t.shot&&match.drive.player===t.id?match.drive:newLaunchCar(p.car,true);
 return authoritative;
}
const rootCss=document.documentElement.style;
function preferred(){let p={};try{p=accountGarage()||JSON.parse(localStorage.getItem('hancock-vehicle-test-selection-v1')||'{}')}catch{}return motorwaySelection(canSelectVehicle(p.id)?p.id:'fiesta',p.color,p)}
const preferredCar=preferred();
for(const v of VEHICLE_ROSTER){if(v.id==='original'||!canSelectVehicle(v.id))continue;const o=document.createElement('option');o.value=v.id;o.textContent=v.name;$('car').append(o)}$('car').value=preferredCar.id;
function localStart(){
 turnIdentity='';hudRosterKey='';clearTimeout(flowTimer);flowTimer=0;fallenPucks.clear();for(const mesh of meshes.values())scene.remove(mesh);meshes.clear();clearDriveInput();
 const id=$('car').value||preferredCar.id,selection=motorwaySelection(id,id===preferredCar.id?preferredCar.color:vehicleInfo(id).color,id===preferredCar.id?preferredCar:{});
 players=[{...selection,id:you,name:'YOU',slot:0,car:selection.id,color:selection.color},{id:'ai',name:'CLUB AI',slot:1,car:'mini',color:'#226bc4'}];
 match=createShuffleMatch(players,now()+500);lastSerial=0;lastFeedbackSerial=0;animation=null;seenEnd=0;botAt=0;feedback='';feedbackDetail='';feedbackLabel='';feedbackUntil=0;shotPending=false;guideDirty=true;
 if($('setup').open)$('setup').close();if($('results').open)$('results').close();updateUI(true);
}
$('play').onclick=()=>{partyScreen?.request();localStart();partyScreen?.sync()};
function countShots(team){if(!match)return 0;return Math.min(4,team===match.first?Math.ceil(match.shot/2):Math.floor(match.shot/2))}
const turnPreviewCache=createPartyCache(4);
let uiSignature='',hudRosterKey='';const hudNodes=new Map();
const sideName=team=>(match?.teams[team]||[]).map(id=>player(id)?.name||'Player').join(' & ')||team.toUpperCase();
function paintHudCar(canvas,p){
 const ctx=canvas.getContext('2d'),key=p?[p.car,p.color,p.skin,p.roofColor,p.stripeColor,p.paintFinish].join('|'):'';
 ctx.clearRect(0,0,canvas.width,canvas.height);if(!p)return;
 const cached=turnPreviewCache.get(key);if(cached){ctx.putImageData(cached,0,0);canvas.setAttribute('aria-label',vehicleInfo(p.car).name+' '+p.color+' preview');return}
 const faces=rawVehicleFaces(p.car,p.color,p),yaw=-1.02,sy=Math.sin(yaw),cy=Math.cos(yaw),se=.36,ce=Math.sqrt(1-se*se),rows=[];
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const f of faces){if(!f.p||f.p.length<3||typeof f.c!=='string')continue;
  const pts=f.p.map(p=>{const x=-p[2],y=p[1],z=p[0],r=x*sy+z*cy,u=x*cy-z*sy,v=y*ce-r*se,d=y*se+r*ce;minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);return [u,v,d]});
  rows.push({pts,depth:pts.reduce((sum,p)=>sum+p[2],0)/pts.length,color:f.c});
 }
 if(!rows.length)return;const w=canvas.width,h=canvas.height,scale=Math.min(w*.94/(maxX-minX),h*.92/(maxY-minY)),mx=(minX+maxX)/2,my=(minY+maxY)/2;rows.sort((a,b)=>a.depth-b.depth);
 for(const r of rows){ctx.beginPath();r.pts.forEach((p,i)=>{const x=w/2+(p[0]-mx)*scale,y=h/2-(p[1]-my)*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=r.color;ctx.fill();ctx.strokeStyle=r.color;ctx.lineWidth=.5;ctx.stroke()}
 turnPreviewCache.use(key,()=>ctx.getImageData(0,0,canvas.width,canvas.height));
 canvas.setAttribute('aria-label',vehicleInfo(p.car).name+' '+p.color+' preview');
}
function syncHudRoster(round,actor){
 const rosterKey=JSON.stringify(['red','blue'].map(team=>(match.teams[team]||[]).map(id=>{const p=player(id);return [id,p?.name,p?.car,p?.color,p?.skin,p?.roofColor,p?.stripeColor,p?.paintFinish]})));
 if(rosterKey!==hudRosterKey){
  hudRosterKey=rosterKey;hudNodes.clear();
  for(const team of ['red','blue']){
   const host=$(team+'Roster'),ids=match.teams[team]||[];host.replaceChildren();host.classList.toggle('twoPlayers',ids.length>1);
   for(const id of ids){
    const p=player(id),cell=document.createElement('div');cell.className='hudPlayer';
    const canvas=document.createElement('canvas');canvas.className='hudCar';canvas.width=184;canvas.height=98;paintHudCar(canvas,p);
    const info=document.createElement('div');info.className='hudInfo';
    const name=document.createElement('span');name.className='hudName';name.textContent=p?.name||'PLAYER';name.title=name.textContent;
    const pucks=document.createElement('div');pucks.className='hudPucks';info.append(name,pucks);cell.append(canvas,info);host.append(cell);hudNodes.set(id,{cell,pucks});
   }
  }
 }
 for(const team of ['red','blue']){
  const ids=match.teams[team]||[],used=round&&round.phase!=='next'?4:countShots(team);
  ids.forEach((id,index)=>{
   const node=hudNodes.get(id);if(!node)return;const {total,remaining}=hudPuckAllocation(ids.length,index,used);
   while(node.pucks.children.length<total){const puck=document.createElement('i');puck.className='hudPuck';puck.setAttribute('aria-hidden','true');node.pucks.append(puck)}
   while(node.pucks.children.length>total)node.pucks.lastChild.remove();
   for(let i=0;i<total;i++)node.pucks.children[i].classList.toggle('spent',i>=remaining);
   node.pucks.setAttribute('aria-label',remaining+' pucks remaining');node.cell.classList.toggle('currentPlayer',actor?.id===id&&!round);
  });
 }
}
function scoredBoard(t){
 const shot=match.lastShot;
 if(!shot||shot.end!==match.end)return match.pucks;
 const delay=animation?.falls?.size?80:820;
 return t-shot.at>=SHOT_MS-delay?match.pucks:shot.before;
}
function updateScore(t){
 const pts=provisionalScore(match,scoredBoard(t));
 for(const team of ['red','blue']){
  $(team+'Score').textContent=pts[team];
 }
}
function updateUI(force=false){
 if(!match)return;
 syncDriveTurn();const t=now(),current=turn(),ready=canDrive(),settling=t<match.readyAt&&match.lastShot?.end===match.end,replaying=settling&&match.lastShot?.replay&&t-match.lastShot.at>=SHOT_MS,round=roundScene(match,t);
 const pts=provisionalScore(match,scoredBoard(t)),pose=ready?currentDrive():null,placing=ready&&pose?.placingPuck,align=ready&&canAlignCar(pose),contact=alignmentInfo(pose),aimText=!contact.valid?'TOO FAR · LINE UP':Math.abs(contact.offset)<.12?'CENTER · STRAIGHT SHOT':contact.offset<0?'LEFT SIDE · SPIN':'RIGHT SIDE · SPIN';
 const sig=[match.serial,match.end,match.teams.red.join(','),match.teams.blue.join(','),pts.red,pts.blue,match.finished,ready,placing,align,aimText,settling,current?.id,feedback,feedbackDetail,feedbackLabel,onlineStatus,match.endResult?.end,round?.phase,replaying,match.drive?.steps].join('|');
 if(!force&&sig===uiSignature)return;uiSignature=sig;
 updateScore(t);$('endNumber').textContent='ROUND '+(round&&round.phase!=='next'?match.endResult.end:match.end);
 const actor=settling?player(match.lastShot?.player):player(current?.id);
 syncHudRoster(round,actor);
 $('turnName').textContent=match.finished?'MATCH COMPLETE':round?.phase==='winner'?'ROUND COMPLETE':round?.phase==='sweep'?'RESETTING BOARD':actor?(actor.id===you?(settling?'YOUR SHOT':'YOUR TURN'):actor.name+(settling?' · SHOT':"'S TURN")):'WAITING';
 if(!placing&&!align){pointerMask&=~3;keyMask&=~3;for(const el of controls.slice(0,2))el.classList.remove('active')}
 for(const el of controls)el.disabled=!ready;
 for(const el of controls.slice(0,2))el.disabled=!ready||(!placing&&!align);
 $('brake').disabled=!ready||placing;
 $('gas').querySelector('b').textContent=placing?'SET PUCK':'THROTTLE';
 for(const el of controls.slice(0,2)){el.querySelector('small').textContent=placing?'MOVE PUCK':align?'LINE UP':'AIM LOCKED';el.setAttribute('aria-label',(placing?'Move puck ':align?'Line up ':'Aim locked ')+el.id)}
 $('status').textContent=(graphicsLost?'Graphics interrupted — recovering…':'')||onlineStatus;$('status').hidden=!$('status').textContent;
 const banner=$('endBanner'),result=match.endResult;
 if(round?.phase==='winner'){
  seenEnd=result.end;feedback='';banner.classList.remove('shotBanner');$('endLabel').textContent='ROUND '+result.end+' COMPLETE';
  $('endScore').textContent=result.winner?(sideName(result.winner)==='YOU'?'YOU WIN!':sideName(result.winner)+' WINS!'):'DRAW';
  $('endDetail').textContent=result.red+' — '+result.blue;banner.hidden=false;
 }else if(round?.phase==='sweep'){banner.hidden=true}
 else if(round?.phase==='next'){banner.classList.remove('shotBanner');$('endLabel').textContent='NEXT UP';$('endScore').textContent='ROUND '+match.end;$('endDetail').textContent=actor?.name?actor.name+' TO PLAY':'';banner.hidden=false}
 else if(feedback&&t<feedbackUntil&&!result){banner.classList.add('shotBanner');$('endLabel').textContent=feedbackLabel;$('endScore').textContent=feedback;$('endDetail').textContent=feedbackDetail;banner.hidden=false}
 else banner.hidden=true;
 if(match.finished&&!$('results').open&&!flowTimer)flowTimer=setTimeout(()=>{flowTimer=0;showResults()},2300);

}
function showResults(){
 if(!match?.finished||leaving||$('results').open)return;const mine=match.teams.red.includes(you)?'red':'blue';
 $('resultTitle').textContent=match.winner===mine?'YOU WIN!':sideName(match.winner)+' WINS!';
 const winning=match.winner,losing=winning==='red'?'blue':'red';
 $('resultWin').textContent=match.scores[winning];$('resultLose').textContent=match.scores[losing];$('resultScore').setAttribute('aria-label','Final score '+match.scores[winning]+' to '+match.scores[losing]);
 const winners=$('resultTeams');winners.replaceChildren();
 for(const id of match.teams[winning]||[]){
  const p=player(id),card=document.createElement('div');card.className='resultWinner';
  const canvas=document.createElement('canvas');canvas.width=184;canvas.height=98;paintHudCar(canvas,p);
  const name=document.createElement('strong');name.textContent=p?.name||'PLAYER';name.title=name.textContent;card.append(canvas,name);winners.append(card);
 }
 $('continue').textContent=online?'RETURN TO LOBBY →':'PLAY AGAIN →';$('continue').disabled=false;$('results').showModal();
}
// Mobile browser text selection/long-press must not intercept throttle.
function shuffleTextEntry(target){return !!target?.closest?.('input,textarea,select,[contenteditable=true]')}
for(const event of ['selectstart','contextmenu','dragstart'])document.addEventListener(event,e=>{if(!shuffleTextEntry(e.target))e.preventDefault()},{capture:true,passive:false});
document.addEventListener('selectionchange',()=>{if(shuffleTextEntry(document.activeElement))return;const selection=window.getSelection?.();if(selection?.rangeCount)selection.removeAllRanges()});
for(const event of ['touchstart','touchmove','touchend','gesturestart','gesturechange'])document.addEventListener(event,e=>{if(e.target?.closest?.('.controls,#view')&&e.cancelable)e.preventDefault()},{capture:true,passive:false});
function pointerButton(id,mask){
 const el=$(id),release=e=>{pointerMask&=~mask;el.classList.remove('active')};
 el.addEventListener('pointerdown',e=>{if(!canDrive())return;e.preventDefault();el.setPointerCapture?.(e.pointerId);pointerMask|=mask;el.classList.add('active')});for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,release);
}
for(const [id,mask] of [['left',2],['right',1],['gas',4],['brake',8]])pointerButton(id,mask);
$('camera').onclick=()=>{viewTop=!viewTop;$('camera').textContent=viewTop?'◉ CHASE':'◉ VIEW'};
const KEY_MASK={ArrowLeft:2,KeyA:2,ArrowRight:1,KeyD:1,ArrowUp:4,KeyW:4,Space:4,ArrowDown:8,KeyS:8};
function driveKey(e,down){if(!(e.code in KEY_MASK))return;if(down&&!canDrive())return;e.preventDefault?.();if(down)keyMask|=KEY_MASK[e.code];else keyMask&=~KEY_MASK[e.code]}
addEventListener('keydown',e=>driveKey(e,true));addEventListener('keyup',e=>driveKey(e,false));addEventListener('blur',clearDriveInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearDriveInput()});
if(online)addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data?.hancockControl){if(e.data.reset)clearDriveInput();else driveKey({code:e.data.code},!!e.data.down)}});
function completeLocalHit(p,id){
 const t=turn(),intent={shot:t.shot,...launchIntent(p)},impact=drivePose(p);
 takeShuffleShot(match,id,intent,now());match.lastShot.carImpact=impact;consumeMatch(match);clearDriveInput();updateUI(true);
}
function driveFrame(dt){
 syncDriveTurn();if(canDrive()&&localDrive){
  accum+=dt;const mask=controlMask();for(let i=0;i<controls.length;i++)controls[i].classList.toggle('active',!!(mask&[2,1,4,8][i]));
  // Do not accrue idle inputs while a stationary car awaits the driver's first move.
  if(!mask&&!localDrive.releaseGas&&Math.abs(localDrive.speed)<.012){accum=0;return}
  while(accum>=DRIVE_STEP){accum-=DRIVE_STEP;stepLaunchCar(localDrive,mask);if(online)queue.push(mask);
   if(localDrive.hit){if(online){driveWaiting=true;clearDriveInput();clearTimeout(timer);if(!busy)poll()}else completeLocalHit(localDrive,you);break}
  }
 }
}
function consumeMatch(m){
 match=m;
 const t=turn();if(online&&match.drive?.player===you&&match.drive.shot===t?.shot){const ack=match.drive.steps;if(ack>=queueFrom){queue.splice(0,ack-queueFrom);queueFrom=ack}}
 syncDriveTurn();
 if(match.lastShot&&match.lastShot.serial>lastSerial){
  lastSerial=match.lastShot.serial;const shot=match.lastShot,{frames,board}=resolveShot(shot.before,shot,true);
  animation={shot,frames,board,falls:collectPuckFalls(frames,BOARD),start:shot.at};feedback='';feedbackDetail='';feedbackLabel='';feedbackUntil=0;guideDirty=true;
 }
}
function consume(r){
 if(leaving)return;if(r.phase==='lobby'){returnLobby(r);return}if(r.track!=='shuffleboard'||!r.shuffleboard)throw Error('Shuffleboard room changed.');
 room=r;players=r.players;you=r.you;consumeMatch(r.shuffleboard);updateUI();
}
async function poll(){
 if(!online||leaving||busy)return;busy=true;
 try{const t=Date.now(),payload={round:room.round};
 if(turn()?.id===you&&queue.length)payload.shuffleDrive={shot:turn().shot,...packDrive(queue,queueFrom)};
 const r=await transport.request('poll',payload);if(Number.isFinite(r.serverTime)&&Date.now()-t<1000)clockOffset=lerp(clockOffset,r.serverTime-(t+Date.now())/2,.18);onlineStatus='';consume(r)}catch(e){onlineStatus=e.message||'Connection lost. Reconnecting…';updateUI(true)}finally{busy=false;if(!leaving)timer=setTimeout(poll,driveWaiting?90:200)}
}
function returnLobby(r){
 if(leaving)return;leaving=true;clearTimeout(timer);const track=pending.returnTrack||'sunset';
 sessionStorage.setItem('hancockLanPendingRace',JSON.stringify({action:'rematch',data:{track,laps:r.laps,code:r.code,you:r.you,clockOffset,fromMotorway:true}}));
 sessionStorage.removeItem('hancockShuffleboardRoom');transport.suspend('RETURNING TO RACE LOBBY');
 const url=new URL('index.html',location.href);url.searchParams.set('embedded','1');url.searchParams.set('v','19217');url.searchParams.set('track',track);location.assign(url.href);
}
$('continue').onclick=async()=>{if(!online){partyScreen?.request();localStart();partyScreen?.sync();return}$('continue').disabled=true;try{consume(await transport.request('continue'));$('continue').textContent='WAITING FOR TEAMMATES…'}catch(e){$('continue').disabled=false;onlineStatus=e.message;updateUI(true)}};
async function leave(){
 if(!online){location.assign('play.html');return}
 if(!match?.finished&&!confirm('Leave this shuffleboard match?'))return;
 leaving=true;clearTimeout(timer);try{await transport.request('leave')}catch{}transport.close();sessionStorage.removeItem('hancockShuffleboardRoom');parent.location.assign(new URL('play.html',location.href).href);
}
$('exit').onclick=leave;$('home').onclick=e=>{if(online){e.preventDefault();leave()}};
for(const dialog of [$('results'),$('setup')])dialog.addEventListener('cancel',e=>e.preventDefault());
function setup3D(){
 renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));watchPartyContext(renderer.domElement,{lost:()=>{graphicsLost=true;clearDriveInput();if(match)updateUI(true)},restored:()=>{graphicsLost=false;renderer.setPixelRatio(Math.min(1,devicePixelRatio||1));if(match)updateUI(true)}});renderer.setClearColor(0x332b25);
 renderer.outputColorSpace=THREE.SRGBColorSpace;scene=new THREE.Scene();scene.background=new THREE.Color(0x332b25);scene.fog=new THREE.Fog(0x332b25,78,135);
 camera=new THREE.PerspectiveCamera(52,1,.1,160);
 scene.add(new THREE.HemisphereLight(0xffe4b9,0x4c3527,2.0));const light=new THREE.DirectionalLight(0xfff1d6,2.3);light.position.set(-11,20,-3);scene.add(light);
 const materials=new Map(),mat=(col,metal=0,rough=.75)=>{const key=col+':'+metal+':'+rough;if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color:col,metalness:metal,roughness:rough}));return materials.get(key)};
 const box=(w,h,l,x,y,z,col)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),mat(col));o.position.set(x,y,z);scene.add(o);return o};
 box(70,.3,105,0,-.47,10,0x4d4840);
 // Polished hardwood clubhouse floor. A single baked texture provides
 // staggered planks, fine grain and soft overhead highlights; no reflection pass.
 const floorArt=document.createElement('canvas');floorArt.width=1024;floorArt.height=2048;
 const fc=floorArt.getContext('2d');fc.fillStyle='#8b5932';fc.fillRect(0,0,1024,2048);
 let floorSeed=719;const fr=()=>{floorSeed=(Math.imul(floorSeed,1664525)+1013904223)>>>0;return floorSeed/4294967296};
 const floorPalette=['#9b693d','#ac7849','#946038','#b4804e','#a16d40','#885832','#b47c4c'];
 for(let row=0;row<40;row++){
  const x=row*25.6;let y=-fr()*180;
  while(y<2048){const len=95+fr()*120;fc.fillStyle=floorPalette[Math.floor(fr()*floorPalette.length)];fc.fillRect(x,y,25.6,len);
   fc.fillStyle='#442c1a55';fc.fillRect(x,y,1.3,len);fc.fillRect(x,y,25.6,1.5);
   fc.fillStyle='#e6b77a33';fc.fillRect(x+1.7,y+1.8,1.2,len-2);
   for(let k=0;k<9;k++){const gx=x+2+fr()*21,gy=y+fr()*len,gl=9+fr()*55;fc.strokeStyle=fr()<.5?'#5e381829':'#e6b77929';fc.lineWidth=.5+fr()*.6;fc.beginPath();fc.moveTo(gx,gy);fc.bezierCurveTo(gx+fr()*2-1,gy+gl*.3,gx+fr()*2-1,gy+gl*.7,gx,Math.min(y+len,gy+gl));fc.stroke()}
   y+=len;
  }
 }
 for(const x of [180,355,669,844])for(let y=120;y<2048;y+=320){
  fc.save();fc.translate(x,y);fc.scale(1,2.7);const gloss=fc.createRadialGradient(0,0,1,0,0,58);gloss.addColorStop(0,'#fff3d37a');gloss.addColorStop(.3,'#ffe9bc43');gloss.addColorStop(1,'#ffeac100');fc.fillStyle=gloss;fc.fillRect(-58,-58,116,116);fc.restore();
 }
 const floorMap=new THREE.CanvasTexture(floorArt);floorMap.colorSpace=THREE.SRGBColorSpace;floorMap.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 const hardwood=new THREE.Mesh(new THREE.PlaneGeometry(28,91),new THREE.MeshStandardMaterial({map:floorMap,roughness:.31,metalness:.02}));hardwood.rotation.x=-Math.PI/2;hardwood.position.set(0,-.25,8);scene.add(hardwood);
 // Warm indoor racing-club venue: enclosed timber walls, cream dado,
 // dark steel ribs, warm ceiling strips and red/cream track banners.
 box(28,8,.35,0,3.5,49,0x63442e);box(28,1.6,.39,0,.7,48.7,0xd0b591);
 for(const side of [-1,1]){
  box(.28,.35,84,side*10.7,8.15,9,0x313435);box(.32,8,84,side*13,3.5,9,0x63442e);box(.38,1.55,84,side*12.76,.7,9,0xd0b591);
  for(const z of [-20,-10,2,14,26,38,48]){box(.34,8.7,.24,side*12.55,4,z,0x2b3335);box(.2,1.2,.2,side*11.7,6.6,z,0x292a26);const lamp=box(.7,.12,1.8,side*11.1,6.0,z,0xf0ca79);lamp.material=new THREE.MeshBasicMaterial({color:0xffe4a4});box(.95,.12,2,side*11.1,6.18,z,0x2c2b28)}
  for(const z of [5,23,40]){box(.10,2.3,4.5,side*12.5,4.35,z,0x9d2530);box(.12,.12,4.5,side*12.42,4.35,z,0xe7d5b3)}
 }
 const grain=document.createElement('canvas');grain.width=256;grain.height=256;const gc=grain.getContext('2d');gc.fillStyle='#735033';gc.fillRect(0,0,256,256);for(let i=0;i<8;i++){gc.fillStyle=i%2?'#5d3d26':'#6c482d';gc.fillRect(i*32,0,31,256);gc.fillStyle='#332419';gc.fillRect(i*32,0,1,256);for(let j=0;j<7;j++){gc.strokeStyle='#a4774432';gc.beginPath();gc.moveTo(i*32+4+j*3,0);gc.lineTo(i*32+3+j*3,256);gc.stroke()}}
 const timber=new THREE.CanvasTexture(grain);timber.colorSpace=THREE.SRGBColorSpace;timber.wrapS=timber.wrapT=THREE.RepeatWrapping;timber.repeat.set(5,1);for(const o of scene.children)if(o.material?.color?.getHex()===0x63442e){o.material=new THREE.MeshStandardMaterial({map:timber,roughness:.9})}
 const logoCanvas=document.createElement('canvas');logoCanvas.width=logoCanvas.height=256;const logoCtx=logoCanvas.getContext('2d'),wallLogo=new THREE.CanvasTexture(logoCanvas);wallLogo.colorSpace=THREE.SRGBColorSpace;const branded=new Image();branded.onload=()=>{logoCtx.save();logoCtx.beginPath();logoCtx.arc(128,128,126,0,Math.PI*2);logoCtx.clip();logoCtx.drawImage(branded,0,0,256,256);logoCtx.restore();wallLogo.needsUpdate=true};branded.src='menu-assets/hancock-logo.webp';
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(5.2,5.2),new THREE.MeshBasicMaterial({map:wallLogo,transparent:true}));sign.position.set(0,4.3,48.42);sign.rotation.y=Math.PI;scene.add(sign);
 const banner=document.createElement('canvas');banner.width=512;banner.height=128;const bc=banner.getContext('2d');bc.fillStyle='#982631';bc.fillRect(0,0,512,128);bc.fillStyle='#efe2c3';bc.fillRect(0,0,512,8);bc.fillRect(0,120,512,8);bc.font='italic 800 42px Arial';bc.textAlign='center';bc.fillText('HANCOCK RACING CO.',256,78);
 const bannerMap=new THREE.CanvasTexture(banner);bannerMap.colorSpace=THREE.SRGBColorSpace;
 for(const side of [-1,1]){const b=new THREE.Mesh(new THREE.PlaneGeometry(7,1.75),new THREE.MeshBasicMaterial({map:bannerMap}));b.rotation.y=-side*Math.PI/2;b.position.set(side*12.31,4.3,15);scene.add(b)}
 // Parked garage silhouettes rendered from the existing real roster, not boxes.
 for(const [id,x,z,yaw,color] of [['sport',-9.6,41,-.18,'#344a59'],['mini',9.6,39,.16,'#b52432']]){const o=createVehicleVisual(THREE,id,color,{});if(o){o.position.set(x,-.22,z);o.rotation.y=yaw;scene.add(o)}}

 const laneLength=BOARD.length-BOARD.launchMin,playLength=BOARD.length-BOARD.start,laneMid=(BOARD.length+BOARD.launchMin)/2,playMid=(BOARD.length+BOARD.start)/2;
 box(7.4,.6,laneLength+1,0,-.05,laneMid,0xb68b55);box(6,.12,playLength,0,.27,playMid,0xe4c68e);box(6,.12,BOARD.start-BOARD.launchMin,0,.27,(BOARD.start+BOARD.launchMin)/2,0xd9b980);
 for(let z=BOARD.launchMin+1;z<BOARD.start;z+=.65)box(.036,.009,.27,0,.338,z,0xe5cfab);
 // One baked maple surface: fine grain, subtle plank seams, bold scoring lines,
 // and Hancock's central printed mark. No extra frame-by-frame geometry.
 const wood=document.createElement('canvas');wood.width=384;wood.height=2048;const ctx=wood.getContext('2d');ctx.fillStyle='#e7ca92';ctx.fillRect(0,0,384,2048);
 let rng=325;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 for(let n=0;n<12;n++){ctx.fillStyle=n%2?'#f1d6a22c':'#ad81431b';ctx.fillRect(n*32,0,32,2048);ctx.fillStyle='#b18a573c';ctx.fillRect(n*32,0,1,2048)}
 for(let i=0;i<620;i++){const x=random()*384,y=random()*2048,len=12+random()*190;ctx.strokeStyle=random()>.4?'#a97d3320':'#fff8d22d';ctx.lineWidth=.5+random();ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+random()*2-1,y+len*.3,x+random()*2-1,y+len*.7,x,y+len);ctx.stroke()}
 // Baked reflected overhead strips: broad soft bright cores taper into
 // the maple grain, mimicking polished varnish without reflection renders.
 for(let n=0;n<6;n++){
  const y=120+n*310;
  for(const x of [84,300]){ctx.save();ctx.translate(x,y);ctx.scale(1,3.7);const shine=ctx.createRadialGradient(0,0,1,0,0,40);shine.addColorStop(0,'rgba(255,250,224,.68)');shine.addColorStop(.18,'rgba(255,248,215,.53)');shine.addColorStop(.52,'rgba(255,238,187,.22)');shine.addColorStop(1,'rgba(255,245,214,0)');ctx.fillStyle=shine;ctx.fillRect(-40,-40,80,80);ctx.restore()}
 }
 const satin=ctx.createLinearGradient(0,0,384,0);satin.addColorStop(0,'#fff5d400');satin.addColorStop(.18,'#fff9e43b');satin.addColorStop(.33,'#fff5d400');satin.addColorStop(.75,'#fff8dc30');satin.addColorStop(1,'#fff5d400');ctx.fillStyle=satin;ctx.fillRect(0,0,384,2048);
 const mark=new THREE.CanvasTexture(wood);mark.colorSpace=THREE.SRGBColorSpace;mark.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());const boardSurface=new THREE.Mesh(new THREE.PlaneGeometry(6,playLength),new THREE.MeshStandardMaterial({map:mark,roughness:.29,metalness:.04}));boardSurface.rotation.x=-Math.PI/2;boardSurface.position.set(0,.337,playMid);scene.add(boardSurface);
 const logo=new Image();logo.onload=()=>{ctx.save();ctx.globalAlpha=.85;ctx.beginPath();ctx.ellipse(192,940,72.5,58,0,0,Math.PI*2);ctx.clip();ctx.drawImage(logo,119.5,882,145,116);ctx.restore();mark.needsUpdate=true};logo.src='menu-assets/hancock-logo.webp';
 // Outer gullies catch invalid shots. The board itself has no colliding rails.
 for(const x of [-3.32,3.32]){box(.56,.055,laneLength,x,.19,laneMid,0x151817);box(.15,.18,laneLength+1,x*1.12,.25,laneMid,0xe3c38c)}
 box(7.3,.10,.8,0,.19,40.4,0x171a19);box(7.4,.18,.14,0,.25,40.86,0xe3c38c);
 for(const z of [BOARD.one,BOARD.two,BOARD.three])box(6,.007,z===BOARD.one?.13:.075,0,.345,z,0x343028);
 // Gold scoring overlays and painted edge identifiers.
 for(const [z,n] of [[(BOARD.one+BOARD.two)/2,1],[(BOARD.two+BOARD.three)/2,2],[(BOARD.three+BOARD.length)/2,3]]){
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#442b25';x.textAlign='center';x.textBaseline='middle';x.font='italic bold 94px Arial';x.fillText(String(n),64,64);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;for(const side of [-1,1]){const n=new THREE.Mesh(new THREE.PlaneGeometry(.85,.85),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));n.rotation.x=-Math.PI/2;n.position.set(side*2.35,.365,z);scene.add(n)}
 }
 const tableLegs=[-16,-8,0,10,20,30,40];for(const z of tableLegs)for(const x of [-3,3])box(.32,.6,.4,x,-.3,z,0x3c2920);
 // Arena barriers and flags are static and inexpensive; freestanding lamps removed.
 for(const side of [-1,1]){
  box(.16,.75,laneLength+2,side*8,.15,laneMid,0x342f25);
  for(const z of [3,24,41]){box(.12,1.9,.12,side*5.4,.75,z,0x43473e);box(.06,.8,1.8,side*5.4,1.5,z,side<0?0x9e2431:0x205ea1)}
 }
 // One reusable contact-line mesh shows the straight approach while lining up.
 aimGuide=new THREE.Mesh(new THREE.PlaneGeometry(.045,1),new THREE.MeshBasicMaterial({color:0x7fba50,transparent:true,opacity:.76,depthWrite:false}));aimGuide.rotation.x=-Math.PI/2;aimGuide.visible=false;scene.add(aimGuide);
 // One reusable particle draw. Sand dust is reconstructed from the same
 // authoritative shot in every client and during goal/shot replays.
 const sandCanvas=document.createElement('canvas');sandCanvas.width=sandCanvas.height=64;
 const sc=sandCanvas.getContext('2d'),sg=sc.createRadialGradient(32,32,2,32,32,31);
 sg.addColorStop(0,'rgba(255,244,209,.93)');sg.addColorStop(.3,'rgba(232,210,167,.58)');sg.addColorStop(1,'rgba(225,199,150,0)');
 sc.fillStyle=sg;sc.fillRect(0,0,64,64);
 const sandMap=new THREE.CanvasTexture(sandCanvas);
 const sandGeo=new THREE.BufferGeometry();sandGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(SAND_COUNT*3),3).setUsage(THREE.DynamicDrawUsage));
 sandCloud=new THREE.Points(sandGeo,new THREE.PointsMaterial({map:sandMap,color:0xc9a36f,transparent:true,opacity:0,depthWrite:false,size:.47,sizeAttenuation:true}));
 sandCloud.frustumCulled=false;sandCloud.visible=false;scene.add(sandCloud);
 const resize=()=>{const r=$('arena').getBoundingClientRect();if(!r.width||!r.height)return;arenaWidth=r.width;arenaHeight=r.height;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe($('arena'));resize();
}
const meshes=new Map(),fallenPucks=new Map();let fallRound=0;
let puckAssets=null;
function puckMesh(p){
 if(meshes.has(p.id))return meshes.get(p.id);
 if(!puckAssets)puckAssets={baseGeometry:new THREE.CylinderGeometry(BOARD.radius,BOARD.radius,.19,32),topGeometry:new THREE.CylinderGeometry(.32,.32,.035,32),stripeGeometry:new THREE.BoxGeometry(.20,.018,.5),
  baseMaterial:new THREE.MeshStandardMaterial({color:0xc3c5c5,roughness:.28,metalness:.7}),stripeMaterial:new THREE.MeshStandardMaterial({color:0xf0eae0}),topMaterials:Object.fromEntries(['red','blue'].map(team=>[team,new THREE.MeshStandardMaterial({color:teamColor(team),roughness:.36,metalness:.12})]))};
 const root=new THREE.Group(),base=new THREE.Mesh(puckAssets.baseGeometry,puckAssets.baseMaterial);base.position.y=.11;root.add(base);
 const top=new THREE.Mesh(puckAssets.topGeometry,puckAssets.topMaterials[p.team]);top.position.y=.22;root.add(top);
 const stripe=new THREE.Mesh(puckAssets.stripeGeometry,puckAssets.stripeMaterial);stripe.position.y=.246;root.add(stripe);scene.add(root);meshes.set(p.id,root);return root;
}
function ensureCar(id){
 const p=player(id)||players[0];if(!p)return;const key=[p.car,p.color,p.roofColor,p.stripeColor,p.skin,p.paintFinish].join('|');if(key===carKey&&carMesh)return;
 if(carMesh)scene.remove(carMesh);carKey=key;carMesh=carCache.use(key,()=>createVehicleVisual(THREE,p.car||'fiesta',p.color||'#c9ad16',p,{animateWheels:true}));if(carMesh){scene.add(carMesh);resetVehicleWheels(carMesh)}
}
let lastTactical=0,lastRenderAt=0;
function tacticalBoard(board,settled=false){
 const c=$('miniBoard'),ctx=c.getContext('2d'),w=c.width,h=c.height,left=14,right=w-14,top=8,bottom=h-10;const X=x=>left+(x+BOARD.width/2)/BOARD.width*(right-left),Z=z=>bottom-(z-BOARD.start)/(BOARD.length-BOARD.start)*(bottom-top);
 ctx.fillStyle='#211f1b';ctx.fillRect(0,0,w,h);ctx.fillStyle='#e6c68a';ctx.fillRect(left,top,right-left,bottom-top);
 for(const [z,n] of [[BOARD.one,1],[BOARD.two,2],[BOARD.three,3]]){ctx.fillStyle='#3c3024';ctx.fillRect(left,Z(z),right-left,2);ctx.font='900 16px Arial';ctx.textAlign='left';ctx.fillText(n,left+5,Z(z)-6)}
 ctx.strokeStyle='#957344';ctx.lineWidth=2;ctx.strokeRect(left,top,right-left,bottom-top);
 for(const puck of board){if(puck.out||puck.z<BOARD.start)continue;ctx.beginPath();ctx.arc(X(puck.x),Z(puck.z),7,0,Math.PI*2);ctx.fillStyle=puck.team==='red'?'#c22136':'#2869c1';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();const points=settled&&!puck.id.startsWith('staged-')?puckPoints(puck):0;if(points){ctx.fillStyle='#fff';ctx.font='bold 10px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(points,X(puck.x),Z(puck.z)+.5)}}
 if(targetMarker?.visible&&targetMarker.userData.valid){ctx.beginPath();ctx.arc(X(targetMarker.position.x),Z(targetMarker.position.z),8,0,Math.PI*2);ctx.strokeStyle='#8c551d';ctx.setLineDash([3,2]);ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([])}
}
let cameraPosition=new THREE.Vector3(0,13,-10),cameraLook=new THREE.Vector3(0,.35,16),lastFeedbackSerial=0;
function render(nowMs,dt){
 if(graphicsLost||!renderer||!match||$('setup').open||$('results').open)return;
 const t=now(),shot=animation?.shot,wallElapsed=shot?t-animation.start:Infinity,replaying=!!shot?.replay&&wallElapsed>=SHOT_MS&&wallElapsed<SHOT_MS+REPLAY_MS,elapsed=replaying?(wallElapsed-SHOT_MS)*SHOT_MS/REPLAY_MS:wallElapsed,playing=!!shot&&(wallElapsed<SHOT_MS||replaying)&&shot.end===match.end,approach=shot?.carImpact?0:600;
 const landingTail=animation?.falls?.size?PUCK_FALL_TAIL_MS:820,travelMs=SHOT_MS-approach-landingTail;
 const landed=playing&&elapsed>=approach+travelMs,settled=landed&&(!animation?.falls?.size||elapsed>=SHOT_MS-80);
 const fraction=playing?clamp((elapsed-approach)/travelMs,0,1):1;
 const frameIndex=playing?fraction*(animation.frames.length-1):0,frameA=playing?animation.frames[Math.floor(frameIndex)]:null,frameB=playing?animation.frames[Math.ceil(frameIndex)]:null,f=frameIndex-Math.floor(frameIndex);
 const current=turn(),round=roundScene(match,t),sweeping=round?.phase==='sweep',resetting=!!round;
 const rawPose=currentDrive(),displayPose=!playing&&!resetting&&online&&current?.id!==you?spectatorSmoother.sample(rawPose,nowMs):rawPose;
 if(sandCloud){const pos=sandCloud.geometry.attributes.position;
  const opacity=playing&&shot?.carImpact?sampleShuffleSand(elapsed,shot.serial,shot.startX||0,BOARD.launch,pos.array):0;
  sandCloud.visible=opacity>0;sandCloud.material.opacity=opacity;
  if(sandCloud.visible){pos.needsUpdate=true;sandCloud.material.size=.5+.37*clamp(elapsed/SAND_MS,0,1)}
 }
 if(fallRound!==match.end&&!resetting){fallenPucks.clear();fallRound=match.end}
 let board=playing?frameA:match.endResult&&t<match.readyAt?match.endResult.pucks:match.pucks;
 if(sweeping)board=sweepPucks(match.endResult.pucks,round.progress);else if(round?.phase==='next')board=[];
 if(!playing&&!resetting&&current&&match.shot<8&&t>=match.readyAt)board=[...board,{id:'staged-'+current.team,team:current.team,x:displayPose?.puckX||0,z:BOARD.launch,out:false}];
 const seen=new Set();let focusZ=BOARD.launch,focusX=0,fallFocus=null;
 for(const p of board){
  const mesh=puckMesh(p);seen.add(p.id);const q=frameB?.find(v=>v.id===p.id)||p;const x=lerp(p.x,q.x,f),z=lerp(p.z,q.z,f);
  mesh.position.set(x,.36,z);mesh.rotation.x=mesh.rotation.z=0;mesh.visible=!p.out;
  if(p.id===shot?.id&&playing){focusZ=z;focusX=x;mesh.rotation.y=elapsed*.004*(shot.spin||.13)}
  if(playing&&p.out){
   const fall=puckFallPose(animation.falls?.get(p.id),elapsed,travelMs,animation.frames.length,approach);
   if(fall){mesh.visible=true;mesh.position.set(fall.x,fall.y,fall.z);mesh.rotation.set(fall.rx,fall.spin,fall.rz);fallFocus=fall}
   else if(animation.falls?.has(p.id)){const meta=animation.falls.get(p.id),due=approach+meta.index/(animation.frames.length-1)*travelMs;if(elapsed>=due){const floor=puckFloorPose(meta);fallenPucks.set(p.id,floor);mesh.visible=true;mesh.position.set(floor.x,floor.y,floor.z);mesh.rotation.set(0,floor.spin,0);fallFocus=floor}}
   else if(fallenPucks.has(p.id)){const floor=fallenPucks.get(p.id);mesh.visible=true;mesh.position.set(floor.x,floor.y,floor.z);mesh.rotation.set(0,floor.spin,0)}
  }else if(p.out&&!resetting&&fallenPucks.has(p.id)){
   const floor=fallenPucks.get(p.id);mesh.visible=true;mesh.position.set(floor.x,floor.y,floor.z);mesh.rotation.set(0,floor.spin,0);
  }
 }
 if(fallFocus!==null){focusZ=fallFocus.z;focusX=fallFocus.x}
 for(const [id,mesh] of meshes)if(!seen.has(id)){mesh.visible=false;if(!id.startsWith('staged-')&&Number(id.slice(1))<match.serial-8){scene.remove(mesh);meshes.delete(id)}}
 const aimPose=!playing&&!resetting&&current&&match.shot<8&&t>=match.readyAt?displayPose:null;
 if(aimGuide){aimGuide.visible=canAlignCar(aimPose);if(aimGuide.visible){const front=aimPose.z+aimPose.length*.5,distance=Math.max(.01,BOARD.launch-front);aimGuide.position.set(aimPose.x,.348,front+distance*.5);aimGuide.scale.y=distance;aimGuide.material.color.setHex(alignmentInfo(aimPose).valid?0x4e8f3c:0xc75b29)}}
 const actor=resetting?null:playing?shot.player:current?.id;
 if(actor){ensureCar(actor);if(carMesh){carMesh.visible=true;let pose=playing?shot.carImpact:displayPose;
  if(!pose)pose=newLaunchCar(player(actor)?.car);
  carMesh.position.set(pose.x,.35,pose.z);carMesh.rotation.y=pose.yaw;updateVehicleWheels(carMesh,dt,{speed:playing?0:pose.speed,steer:pose.steer});
 }}else if(carMesh)carMesh.visible=false;
 if(shot&&shot.end===match.end&&!match.endResult&&lastFeedbackSerial!==shot.serial&&wallElapsed>=approach+travelMs+(animation?.falls?.size?PUCK_FALL_TAIL_MS-80:0)){
  lastFeedbackSerial=shot.serial;const puck=animation.board.find(p=>p.id===shot.id),points=puck?puckPoints(puck):0;
  feedback=points?points+' '+(points===1?'POINT':'POINTS'):puck?.out?'OUT OF PLAY':'NO POINTS';
  feedbackLabel=(player(shot.player)?.name||'PLAYER')+' · SHOT RESULT';feedbackDetail=shotReaction(shot,animation.board);
  if(!feedbackDetail.includes('PUCK'))feedbackDetail='';
  feedbackUntil=Math.max(t+1300,match.readyAt||0);updateUI(true)
 }
 if(nowMs-lastTactical>120){lastTactical=nowMs;tacticalBoard(board,!playing||settled)}
 if(sweeping&&board.length){focusZ=board.reduce((a,p)=>a+p.z,0)/board.length;focusX=0}
 const portrait=arenaWidth<arenaHeight,landing=playing?clamp((elapsed-approach-travelMs+450)/850,0,1):0;
 // A low, close tracking dolly sells the length of the lane. As the puck
 // stops, drift to a three-quarter close-up; replay alternates the side.
 const focusSide=(shot?.serial||0)%2?1:-1,side=replaying?-focusSide:focusSide,impactAngle=playing?1-clamp(elapsed/900,0,1):0;
 const desiredPos=sweeping?new THREE.Vector3(4.2,5.1,focusZ+6.8):round?.phase==='winner'?new THREE.Vector3(3.0,6.1,33.5):viewTop?new THREE.Vector3(0,52,19.5):playing?new THREE.Vector3(focusX+side*lerp(lerp(replaying?2.3:.7,2.8,landing),4.8,impactAngle),lerp(portrait?lerp(4.5,4.8,landing):lerp(2.2,3.5,landing),4.5,impactAngle),focusZ-lerp(lerp(replaying?4.0:5.0,3.5,landing),4.4,impactAngle)):new THREE.Vector3((displayPose?.x||0)*.45,portrait?9.5:5.8,Math.min(BOARD.launch-12,(displayPose?.z||BOARD.launch-8)-7.1));
 const desiredLook=sweeping?new THREE.Vector3(0,.35,focusZ):round?.phase==='winner'?new THREE.Vector3(0,.35,36):viewTop?new THREE.Vector3(0,0,20):playing?new THREE.Vector3(focusX,fallFocus?fallFocus.y+.16:.42,focusZ+lerp(1.1,0,landing)):new THREE.Vector3((displayPose?.puckX||0)*.5,.35,lerp(displayPose?.z||BOARD.launch-8,BOARD.launch,.60));
 if(portrait&&viewTop&&!sweeping)desiredPos.y=64;
 const fov=viewTop?48:playing?50:46;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}const blend=1-Math.exp(-dt*(playing?9:5));cameraPosition.lerp(desiredPos,blend);cameraLook.lerp(desiredLook,blend);camera.position.copy(cameraPosition);camera.lookAt(cameraLook);renderer.render(scene,camera);
}
function tick(ms){
 requestAnimationFrame(tick);if(ms-lastRenderAt<15.8)return;lastRenderAt=ms;const dt=clamp((ms-lastFrame)/1000,0,.06);lastFrame=ms;
 if(match&&!online&&!graphicsLost){advanceShuffle(match,now());syncDriveTurn();const current=turn();
  if(!match.finished&&current?.id==='ai'&&now()>=match.readyAt&&match.shot<8){
   if(!botAt){botAt=now()+650;const choice=chooseShuffleAI(match),c=newLaunchCar(player('ai')?.car);if(choice){const gap=(choice.power*8.65)**2/(2*BOARD.accel),distance=gap+c.length*.5+BOARD.radius;c.yaw=0;c.x=-choice.aim*c.width*.5;c.z=Math.max(BOARD.launchMin+c.length*.5,BOARD.launch-distance)}aiDrive=c;accum=0}
   if(now()>=botAt&&aiDrive){accum+=dt;while(accum>=DRIVE_STEP){accum-=DRIVE_STEP;stepLaunchCar(aiDrive,DRIVE_KEYS.GAS);if(aiDrive.hit){completeLocalHit(aiDrive,'ai');botAt=0;break}if(aiDrive.steps>300){aiDrive=newLaunchCar(player('ai')?.car);break}}}
  }else botAt=0;
 }
 if(match)driveFrame(dt);
 if(feedback&&now()>=feedbackUntil){feedback='';updateUI(true)}updateUI();render(ms,dt);
}
try{partyScreen=installPartyFullscreen({notice:$('partyRotate'),button:$('partyFullscreen'),hint:$('partyRotateHint'),setupOpen:()=>!online&&(!match||$('setup').open),onChange:()=>{clearDriveInput();if(match)updateUI(true)}});setup3D();if(online){consumeMatch(room.shuffleboard);const token=transport.handoffToken?.();transport.attach();transport.completeHandoff?.(token);poll()}else $('setup').showModal();partyScreen.sync();updateUI(true);requestAnimationFrame(tick)}catch(e){console.error(e);$('status').hidden=false;$('status').textContent='Unable to initialize 3D. Please refresh on a WebGL-enabled device.'}
