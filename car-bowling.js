import {DRIVE_STEP,DRIVE_KEYS,newLaunchCar,stepLaunchCar,launchIntent,drivePose,packDrive} from './bowling-drive.js?v=1';
import {readPad} from './game-input.js?v=2';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {BOWLING_LANE as BOARD,BOWLING_ROLL_MS as SHOT_MS,BOWLING_REPLAY_MS as REPLAY_MS,createBowlingMatch,bowlingTurn,advanceBowling,takeBowlingRoll,chooseBowlingAI,resolveBowlingRoll,bowlingScore,bowlingMark} from './bowling-engine.js?v=1';
import {VEHICLE_ROSTER,vehicleInfo,createVehicleVisual,motorwaySelection} from './vehicle-roster.js?v=43';
import {canSelectVehicle} from './secret-vehicle.js?v=17';
import {accountGarage} from './cup-livery-ui.js?v=29';
import {updateVehicleWheels,resetVehicleWheels} from './vehicle-wheel-motion.js?v=1';
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
let pending=null;try{if(new URLSearchParams(location.search).get('online')==='1'&&parent!==window&&parent.hancockLANTransport)pending=JSON.parse(sessionStorage.getItem('hancockBowlingRoom')||'null')}catch{}
const online=pending?.room?.track==='bowling',transport=online?parent.hancockLANTransport:null;
let room=online?pending.room:null,match=online?room.bowling:null,players=online?room.players:[],you=online?room.you:'you',clockOffset=online?Number(pending.clockOffset)||0:0,timer=0,busy=false,leaving=false,shotPending=false,viewTop=false,onlineStatus='',lastSerial=0,animation=null,seenEnd=0,flowTimer=0,feedbackUntil=0,feedback='',guideDirty=true,carKey='',carMesh=null,aimGuide=null,targetMarker=null,renderer=null,scene=null,camera=null,arenaWidth=0,arenaHeight=0,lastFrame=performance.now(),botAt=0;
const now=()=>Date.now()+clockOffset,teamColor=t=>t==='red'?0xcc2337:0x277cd6,player=id=>players.find(p=>p.id===id),turn=()=>bowlingTurn(match);
const buttons=['left','right','gas','brake'],controls=buttons.map(id=>$(id));
let localDrive=null,remotePose=null,aiDrive=null,turnIdentity='',queue=[],queueFrom=0,accum=0,driveWaiting=false,keyMask=0,pointerMask=0;
const canDrive=()=>!!match&&!match.finished&&!driveWaiting&&!leaving&&turn()?.id===you&&now()>=match.readyAt&&!match.next&&!$('setup').open&&!$('results').open;
function clearDriveInput(){keyMask=pointerMask=0;for(const el of controls)el.classList.remove('active')}
function syncDriveTurn(){
 const t=turn(),key=t?.id+'|'+t?.shot;
 if(key===turnIdentity)return;
 turnIdentity=key;localDrive=t?.id===you?newLaunchCar(player(you)?.car):null;aiDrive=null;remotePose=null;queue=[];queueFrom=0;accum=0;driveWaiting=false;botAt=0;clearDriveInput();
}
function controlMask(){
 const pad=readPad(Array.from(navigator.getGamepads?.()||[]).find(Boolean));return keyMask|pointerMask|(pad.steer<-.25?DRIVE_KEYS.LEFT:pad.steer>.25?DRIVE_KEYS.RIGHT:0)|(pad.gas?DRIVE_KEYS.GAS:0)|(pad.brake?DRIVE_KEYS.BRAKE:0);
}
function currentDrive(){
 const t=turn(),p=player(t?.id);if(!t||!p)return null;
 if(t.id===you)return localDrive||newLaunchCar(p.car);
 if(!online)return aiDrive||newLaunchCar(p.car);
 const authoritative=match.drive?.shot===t.shot&&match.drive.player===t.id?match.drive:newLaunchCar(p.car);
 return authoritative;
}
const rootCss=document.documentElement.style;
function preferred(){let p={};try{p=accountGarage()||JSON.parse(localStorage.getItem('hancock-vehicle-test-selection-v1')||'{}')}catch{}return motorwaySelection(canSelectVehicle(p.id)?p.id:'fiesta',p.color,p)}
const preferredCar=preferred();
for(const v of VEHICLE_ROSTER){if(v.id==='original'||!canSelectVehicle(v.id))continue;const o=document.createElement('option');o.value=v.id;o.textContent=v.name;$('car').append(o)}$('car').value=preferredCar.id;
function localStart(){
 turnIdentity='';clearDriveInput();
 const id=$('car').value||preferredCar.id,selection=motorwaySelection(id,id===preferredCar.id?preferredCar.color:vehicleInfo(id).color,id===preferredCar.id?preferredCar:{});
 players=[{...selection,id:you,name:'YOU',slot:0,car:selection.id,color:selection.color},{id:'ai',name:'CLUB AI',slot:1,car:'mini',color:'#226bc4'}];
 match=createBowlingMatch(players,now()+500);lastSerial=0;lastFeedbackSerial=0;animation=null;seenEnd=0;botAt=0;feedback='';feedbackUntil=0;shotPending=false;guideDirty=true;
 if($('setup').open)$('setup').close();if($('results').open)$('results').close();updateUI(true);
}
$('play').onclick=localStart;
let uiSignature='';
function updateUI(force=false){
 if(!match)return;
 syncDriveTurn();const current=turn(),ready=canDrive(),settling=now()<match.readyAt&&!!match.lastRoll&&!!match.next,replaying=settling&&match.lastRoll?.replay&&now()-match.lastRoll.at>=SHOT_MS;
 const sig=[match.serial,match.frame,match.index,match.finished,ready,settling,current?.id,feedback,onlineStatus,replaying,match.drive?.steps].join('|');
 if(!force&&sig===uiSignature)return;uiSignature=sig;
 const actor=settling?player(match.lastRoll.id):player(current?.id),active=actor?.id||you;
 const scoreNode=$('scores');scoreNode.replaceChildren(...match.order.map(id=>{const el=document.createElement('div');el.className='bowlingScore'+(id===active?' active':'');const name=document.createElement('span');name.textContent=player(id)?.name||'RACER';const score=document.createElement('b');score.textContent=bowlingScore(match.frames[id]).total;el.append(name,score);return el}));
 const frames=match.frames[active]||match.frames[you],scores=bowlingScore(frames),frame=settling?match.lastRoll.frame:current?.frame||10;
 $('framePlayer').textContent='FRAME '+frame;$('frameGrid').replaceChildren(...frames.map((f,i)=>{const n=document.createElement('div');n.className='frameCell'+(i===frame-1?' active':'');const label=document.createElement('small'),marks=document.createElement('span'),total=document.createElement('b');label.textContent=i+1;marks.textContent=bowlingMark(f,i).join(' ');total.textContent=scores.totals[i]??'–';n.append(label,marks,total);return n}));
 $('turnTeam').textContent='BALL '+(settling?match.lastRoll.ball:current?.ball||1);$('turnTeam').classList.toggle('blue',actor?.id!==you);
 $('turnName').textContent=match.finished?'MATCH COMPLETE':settling?(actor?.id===you?'YOUR SHOT':(actor?.name||'PLAYER')+' BOWLS'):actor?.id===you?'YOUR TURN':actor?'WAITING FOR '+actor.name:'WAITING';
 $('turnHint').textContent=match.finished?'TEN FRAMES':settling?(replaying?'REPLAY · GREAT SHOT':'BALL IN MOTION'):ready?'DRIVE INTO THE BALL':actor?.id===you?(driveWaiting?'SHOT SENT…':'GET READY'):'WAIT FOR YOUR TURN';
 $('pinsLeft').textContent=match.pins.length+' PIN'+(match.pins.length===1?'':'S');
 for(const el of controls)el.disabled=!ready;
 $('status').textContent=onlineStatus||'Ten frames · two rolls per frame · strikes and spares earn bonus pins.';
 const banner=$('endBanner');
 if(feedback&&now()<feedbackUntil){$('endLabel').textContent='FRAME '+(match.lastRoll?.frame||frame);$('endScore').textContent=feedback;$('endDetail').textContent=(match.lastRoll?.knocked??0)+' PINS DOWN';banner.hidden=false}else banner.hidden=true;
 if(match.finished&&!$('results').open){clearTimeout(flowTimer);flowTimer=setTimeout(showResults,1200)}
}
function showResults(){
 if(!match?.finished||leaving||$('results').open)return;
 const ordered=[...match.order].sort((a,b)=>bowlingScore(match.frames[b]).total-bowlingScore(match.frames[a]).total);
 $('resultTitle').textContent=match.winners.includes(you)?(match.winners.length>1?'TIED FOR FIRST!':'YOU WIN!'):'MATCH COMPLETE';
 $('resultScore').textContent=bowlingScore(match.frames[you]).total+' PINS';
 $('resultTeams').textContent=ordered.map((id,i)=>(i+1)+'. '+(player(id)?.name||'Player')+'  ·  '+bowlingScore(match.frames[id]).total).join('\n');
 $('continue').textContent=online?'RETURN TO LOBBY →':'PLAY AGAIN →';$('continue').disabled=false;$('results').showModal();
}
function pointerButton(id,mask){
 const el=$(id),release=e=>{pointerMask&=~mask;el.classList.remove('active')};
 el.addEventListener('pointerdown',e=>{if(!canDrive())return;e.preventDefault();el.setPointerCapture?.(e.pointerId);pointerMask|=mask;el.classList.add('active')});for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,release);
}
for(const [id,mask] of [['left',1],['right',2],['gas',4],['brake',8]])pointerButton(id,mask);
$('camera').onclick=()=>{viewTop=!viewTop;$('camera').textContent=viewTop?'◉ CHASE':'◉ VIEW'};
// Mobile Chrome/iOS: long-held pedals must never launch text selection,
// callouts or drag images; preserve native form editing and pointer capture.
const textEntry=target=>!!target?.closest?.('input,textarea,select,[contenteditable="true"]');
for(const ev of ['selectstart','contextmenu','dragstart'])document.addEventListener(ev,e=>{if(!textEntry(e.target))e.preventDefault()},{capture:true,passive:false});
document.addEventListener('selectionchange',()=>{if(!textEntry(document.activeElement)){const s=window.getSelection?.();if(s?.rangeCount)s.removeAllRanges()}});
for(const ev of ['touchstart','touchmove','touchend','gesturestart','gesturechange'])document.addEventListener(ev,e=>{if(e.target?.closest?.('.driveControls')&&e.cancelable)e.preventDefault()},{capture:true,passive:false});
const KEY_MASK={ArrowLeft:1,KeyA:1,ArrowRight:2,KeyD:2,ArrowUp:4,KeyW:4,Space:4,ArrowDown:8,KeyS:8};
function driveKey(e,down){if(!(e.code in KEY_MASK))return;if(down&&!canDrive())return;e.preventDefault?.();if(down)keyMask|=KEY_MASK[e.code];else keyMask&=~KEY_MASK[e.code]}
addEventListener('keydown',e=>driveKey(e,true));addEventListener('keyup',e=>driveKey(e,false));addEventListener('blur',clearDriveInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearDriveInput()});
if(online)addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data?.hancockControl){if(e.data.reset)clearDriveInput();else driveKey({code:e.data.code},!!e.data.down)}});
function completeLocalHit(p,id){
 const t=turn(),intent={shot:t.shot,...launchIntent(p)},impact=drivePose(p);
 takeBowlingRoll(match,id,intent,now());match.lastRoll.carImpact=impact;consumeMatch(match);clearDriveInput();updateUI(true);
}
function driveFrame(dt){
 syncDriveTurn();if(canDrive()&&localDrive){
  accum+=dt;const mask=controlMask();for(let i=0;i<controls.length;i++)controls[i].classList.toggle('active',!!(mask&[1,2,4,8][i]));
  // Do not accrue idle inputs while a stationary car awaits the driver's first move.
  if(!mask&&Math.abs(localDrive.speed)<.012){accum=0;return}
  while(accum>=DRIVE_STEP){accum-=DRIVE_STEP;stepLaunchCar(localDrive,mask);if(online)queue.push(mask);
   if(localDrive.hit){if(online){driveWaiting=true;clearDriveInput();clearTimeout(timer);if(!busy)poll()}else completeLocalHit(localDrive,you);break}
  }
 }
}
function consumeMatch(m){
 match=m;
 const t=turn();if(online&&match.drive?.player===you&&match.drive.shot===t?.shot){const ack=match.drive.steps;if(ack>=queueFrom){queue.splice(0,ack-queueFrom);queueFrom=ack}}
 syncDriveTurn();
 if(match.lastRoll&&match.lastRoll.serial>lastSerial){
  lastSerial=match.lastRoll.serial;const shot=match.lastRoll,{frames,after}=resolveBowlingRoll(shot.before,shot,true);
  animation={shot,frames,after,start:shot.at};feedback='';feedbackUntil=0;
 }
}
function consume(r){
 if(leaving)return;if(r.phase==='lobby'){returnLobby(r);return}if(r.track!=='bowling'||!r.bowling)throw Error('Bowling room changed.');
 room=r;players=r.players;you=r.you;consumeMatch(r.bowling);updateUI();
}
async function poll(){
 if(!online||leaving||busy)return;busy=true;
 try{const t=Date.now(),payload={round:room.round};
 if(turn()?.id===you&&queue.length)payload.bowlingDrive={shot:turn().shot,...packDrive(queue,queueFrom)};
 const r=await transport.request('poll',payload);if(Number.isFinite(r.serverTime)&&Date.now()-t<1000)clockOffset=lerp(clockOffset,r.serverTime-(t+Date.now())/2,.18);onlineStatus='';consume(r)}catch(e){onlineStatus=e.message||'Connection lost. Reconnecting…';updateUI(true)}finally{busy=false;if(!leaving)timer=setTimeout(poll,driveWaiting?90:200)}
}
function returnLobby(r){
 if(leaving)return;leaving=true;clearTimeout(timer);const track=pending.returnTrack||'sunset';
 sessionStorage.setItem('hancockLanPendingRace',JSON.stringify({action:'rematch',data:{track,laps:r.laps,code:r.code,you:r.you,clockOffset,fromMotorway:true}}));
 sessionStorage.removeItem('hancockBowlingRoom');transport.suspend('RETURNING TO RACE LOBBY');
 const url=new URL('index.html',location.href);url.searchParams.set('embedded','1');url.searchParams.set('v','19209');url.searchParams.set('track',track);location.assign(url.href);
}
$('continue').onclick=async()=>{if(!online){localStart();return}$('continue').disabled=true;try{consume(await transport.request('continue'));$('continue').textContent='WAITING FOR TEAMMATES…'}catch(e){$('continue').disabled=false;onlineStatus=e.message;updateUI(true)}};
async function leave(){
 if(!online){location.assign('play.html');return}
 if(!match?.finished&&!confirm('Leave this bowling match?'))return;
 leaving=true;clearTimeout(timer);try{await transport.request('leave')}catch{}transport.close();sessionStorage.removeItem('hancockBowlingRoom');parent.location.assign(new URL('play.html',location.href).href);
}
$('exit').onclick=leave;$('home').onclick=e=>{if(online){e.preventDefault();leave()}};
for(const dialog of [$('results'),$('setup')])dialog.addEventListener('cancel',e=>e.preventDefault());
function setup3D(){
 renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));renderer.setClearColor(0x332b25);
 renderer.outputColorSpace=THREE.SRGBColorSpace;scene=new THREE.Scene();scene.background=new THREE.Color(0x332b25);scene.fog=new THREE.Fog(0x332b25,65,115);
 camera=new THREE.PerspectiveCamera(52,1,.1,160);
 scene.add(new THREE.HemisphereLight(0xffe4b9,0x4c3527,2.0));const light=new THREE.DirectionalLight(0xfff1d6,2.3);light.position.set(-11,20,-3);scene.add(light);
 const materials=new Map(),mat=(col,metal=0,rough=.75)=>{const key=col+':'+metal+':'+rough;if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color:col,metalness:metal,roughness:rough}));return materials.get(key)};
 const box=(w,h,l,x,y,z,col)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),mat(col));o.position.set(x,y,z);scene.add(o);return o};
 box(70,.3,85,0,-.4,16,0x4d4840);
 // Warm indoor racing-club venue: enclosed timber walls, cream dado,
 // dark steel ribs, warm ceiling strips and red/cream track banners.
 box(28,8,.35,0,3.5,49,0x63442e);box(28,1.6,.39,0,.7,48.7,0xd0b591);
 for(const side of [-1,1]){
  box(.28,.35,67,side*10.7,8.15,17,0x313435);box(.32,8,67,side*13,3.5,17,0x63442e);box(.38,1.55,67,side*12.76,.7,17,0xd0b591);
  for(const z of [-10,2,14,26,38,48]){box(.34,8.7,.24,side*12.55,4,z,0x2b3335);box(.2,1.2,.2,side*11.7,6.6,z,0x292a26);const lamp=box(.7,.12,1.8,side*11.1,6.0,z,0xf0ca79);lamp.material=new THREE.MeshBasicMaterial({color:0xffe4a4});box(.95,.12,2,side*11.1,6.18,z,0x2c2b28)}
  for(const z of [5,23,40]){box(.10,2.3,4.5,side*12.5,4.35,z,0x9d2530);box(.12,.12,4.5,side*12.42,4.35,z,0xe7d5b3)}
 }
 const grain=document.createElement('canvas');grain.width=256;grain.height=256;const gc=grain.getContext('2d');gc.fillStyle='#735033';gc.fillRect(0,0,256,256);for(let i=0;i<8;i++){gc.fillStyle=i%2?'#5d3d26':'#6c482d';gc.fillRect(i*32,0,31,256);gc.fillStyle='#332419';gc.fillRect(i*32,0,1,256);for(let j=0;j<7;j++){gc.strokeStyle='#a4774432';gc.beginPath();gc.moveTo(i*32+4+j*3,0);gc.lineTo(i*32+3+j*3,256);gc.stroke()}}
 const timber=new THREE.CanvasTexture(grain);timber.colorSpace=THREE.SRGBColorSpace;timber.wrapS=timber.wrapT=THREE.RepeatWrapping;timber.repeat.set(5,1);for(const o of scene.children)if(o.material?.color?.getHex()===0x63442e){o.material=new THREE.MeshStandardMaterial({map:timber,roughness:.9})}
 const logoCanvas=document.createElement('canvas');logoCanvas.width=logoCanvas.height=256;const logoCtx=logoCanvas.getContext('2d'),wallLogo=new THREE.CanvasTexture(logoCanvas);wallLogo.colorSpace=THREE.SRGBColorSpace;const branded=new Image();branded.onload=()=>{logoCtx.save();logoCtx.beginPath();logoCtx.arc(128,128,126,0,Math.PI*2);logoCtx.clip();logoCtx.drawImage(branded,0,0,256,256);logoCtx.restore();wallLogo.needsUpdate=true};branded.src='menu-assets/hancock-logo.webp';
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(5.2,5.2),new THREE.MeshBasicMaterial({map:wallLogo,transparent:true}));sign.position.set(0,4.3,48.42);sign.rotation.y=Math.PI;scene.add(sign);
 const banner=document.createElement('canvas');banner.width=512;banner.height=128;const bc=banner.getContext('2d');bc.fillStyle='#982631';bc.fillRect(0,0,512,128);bc.fillStyle='#efe2c3';bc.fillRect(0,0,512,8);bc.fillRect(0,120,512,8);bc.font='italic 800 42px Arial';bc.textAlign='center';bc.fillText('HANCOCK BOWLING CLUB',256,78);
 const bannerMap=new THREE.CanvasTexture(banner);bannerMap.colorSpace=THREE.SRGBColorSpace;
 for(const side of [-1,1]){const b=new THREE.Mesh(new THREE.PlaneGeometry(7,1.75),new THREE.MeshBasicMaterial({map:bannerMap}));b.rotation.y=-side*Math.PI/2;b.position.set(side*12.31,4.3,15);scene.add(b)}
 // Parked garage silhouettes rendered from the existing real roster, not boxes.
 for(const [id,x,z,yaw,color] of [['sport',-9.6,41,-.18,'#344a59'],['mini',9.6,39,.16,'#b52432']]){const o=createVehicleVisual(THREE,id,color,{});if(o){o.position.set(x,-.22,z);o.rotation.y=yaw;scene.add(o)}}

 box(7.4,.6,45,0,-.05,13,0xb68b55);box(6,.12,35,0,.27,17.5,0xe4c68e);box(6,.12,9,0,.27,-4.5,0xd9b980);for(let z=-8;z<.1;z+=.65)box(.036,.009,.27,0,.338,z,0xe5cfab);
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
 const mark=new THREE.CanvasTexture(wood);mark.colorSpace=THREE.SRGBColorSpace;mark.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());const boardSurface=new THREE.Mesh(new THREE.PlaneGeometry(6,35),new THREE.MeshStandardMaterial({map:mark,roughness:.29,metalness:.04}));boardSurface.rotation.x=-Math.PI/2;boardSurface.position.set(0,.337,17.5);scene.add(boardSurface);
 const logo=new Image();logo.onload=()=>{ctx.save();ctx.globalAlpha=.85;ctx.beginPath();ctx.ellipse(192,1024,72.5,58,0,0,Math.PI*2);ctx.clip();ctx.drawImage(logo,119.5,966,145,116);ctx.restore();mark.needsUpdate=true};logo.src='menu-assets/hancock-logo.webp';
 // Outer gullies catch invalid shots. The board itself has no colliding rails.
 for(const x of [-3.32,3.32]){box(.56,.055,44,x,.19,13,0x151817);box(.15,.18,45,x*1.12,.25,13,0xe3c38c)}
 box(7.3,.10,1.5,0,.19,35.8,0x171a19);box(7.4,.18,.14,0,.25,36.55,0xe3c38c);
 // Approach foul line and real lane arrows at the third of the lane.
 box(6,.009,.075,0,.345,0,0x4b3725);
 for(let i=-3;i<=3;i++){const z=9.2+Math.abs(i)*.48,x=i*.58;const marker=new THREE.Shape();marker.moveTo(-.075,-.18);marker.lineTo(.075,-.18);marker.lineTo(0,.16);marker.closePath();const o=new THREE.Mesh(new THREE.ShapeGeometry(marker),new THREE.MeshBasicMaterial({color:0x674b32,side:THREE.DoubleSide}));o.rotation.x=-Math.PI/2;o.position.set(x,.346,z);scene.add(o)}
 // Pin deck and side lanes in a warm bowling hall, with light strips and
 // a dark pinsetter canopy, all static meshes.
 box(6,.015,5.4,0,.348,32.3,0xc49d64);box(6.8,1.5,.45,0,1.1,36.5,0x2b2628);box(7.3,.75,3.0,0,4.5,34.8,0x38212b);box(6.9,.10,.40,0,4.08,33.5,0xffc77e);
 for(const side of [-1,1]){const x=side*7.7;box(6,.11,35,x,.27,17.5,0xc6a878);box(.55,.055,35,x-3.28,.19,17.5,0x222326);box(.55,.055,35,x+3.28,.19,17.5,0x222326);box(6.6,1.4,.4,x,1.05,35.9,0x322831);box(6.6,.6,2.5,x,2.7,34.6,0x4c273b)}
 const tableLegs=[0,10,20,30,40];for(const z of tableLegs)for(const x of [-3,3])box(.32,.6,.4,x,-.3,z,0x3c2920);
 // Arena barriers, lamps and flags are static and inexpensive.
 for(const side of [-1,1]){
  box(.16,.75,50,side*8,.15,18,0x342f25);
  for(let i=0;i<7;i++){const z=-4+i*7;box(.22,2.5,.22,side*8,1.15,z,0x4c5046);box(.95,.14,.55,side*8,2.42,z,0xe6cc82);box(.4,.18,.4,side*8,2.6,z,0x9c875e)}
  for(const z of [3,24,41]){box(.12,1.9,.12,side*5.4,.75,z,0x43473e);box(.06,.8,1.8,side*5.4,1.5,z,side<0?0x9e2431:0x205ea1)}
 }
 const resize=()=>{const r=$('arena').getBoundingClientRect();if(!r.width||!r.height)return;arenaWidth=r.width;arenaHeight=r.height;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe($('arena'));resize();
}
const pinMeshes=new Map();let ballMesh=null;
function bowlingBall(){
 if(ballMesh)return ballMesh;
 const root=new THREE.Group(),sphere=new THREE.Mesh(new THREE.SphereGeometry(BOARD.radius,28,20),new THREE.MeshStandardMaterial({color:0x982233,metalness:.3,roughness:.24}));root.add(sphere);
 const holeMat=new THREE.MeshStandardMaterial({color:0x1b1718,roughness:.8});
 for(const [x,z] of [[-.18,.13],[.18,.13],[0,-.20]]){const hole=new THREE.Mesh(new THREE.SphereGeometry(.085,10,8),holeMat);hole.scale.set(1,.18,1);hole.position.set(x,Math.sqrt(BOARD.radius**2-x*x-z*z)-.012,z);root.add(hole)}
 scene.add(root);ballMesh=root;return root;
}
function pinMesh(p){
 if(pinMeshes.has(p.id))return pinMeshes.get(p.id);
 const root=new THREE.Group(),shape=[[0,0],[.20,0],[.22,.09],[.30,.38],[.32,.62],[.25,.87],[.14,1.08],[.13,1.30],[.20,1.47],[.18,1.63],[.08,1.72],[0,1.74]].map(v=>new THREE.Vector2(...v));
 const body=new THREE.Mesh(new THREE.LatheGeometry(shape,20),new THREE.MeshStandardMaterial({color:0xf6efe1,roughness:.38,metalness:.03}));root.add(body);
 const material=new THREE.MeshStandardMaterial({color:0xb4192a,roughness:.42});for(const y of [1.15,1.28]){const ring=new THREE.Mesh(new THREE.CylinderGeometry(.146,.147,.075,20),material);ring.position.y=y;root.add(ring)}
 scene.add(root);pinMeshes.set(p.id,root);return root;
}
function ensureCar(id){
 const p=player(id)||players[0];if(!p)return;const key=[p.car,p.color,p.roofColor,p.stripeColor,p.skin,p.paintFinish].join('|');if(key===carKey&&carMesh)return;
 if(carMesh){scene.remove(carMesh);carMesh.geometry?.dispose();carMesh.material?.dispose()}carKey=key;carMesh=createVehicleVisual(THREE,p.car||'fiesta',p.color||'#c9ad16',p,{animateWheels:true});if(carMesh){scene.add(carMesh);resetVehicleWheels(carMesh)}
}
let lastTactical=0,lastRenderAt=0;
function tacticalBoard(pins,ball){
 const c=$('miniBoard'),ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.fillStyle='#251f21';ctx.fillRect(0,0,w,h);ctx.fillStyle='#e7c996';ctx.fillRect(8,8,w-16,h-16);
 for(const p of pins){const x=w/2+p.x*14,z=34+(p.z-BOARD.head)*37;ctx.beginPath();ctx.arc(x,z,9,0,Math.PI*2);ctx.fillStyle=p.down?'#62564b':'#fff8e8';ctx.fill();ctx.strokeStyle='#9d2032';ctx.lineWidth=2;ctx.stroke()}
 ctx.fillStyle='#5d4431';ctx.font='bold 15px Arial';ctx.textAlign='center';ctx.fillText(pins.filter(p=>!p.down).length+' STANDING',w/2,h-28);
}
let cameraPosition=new THREE.Vector3(0,13,-10),cameraLook=new THREE.Vector3(0,.35,16),lastFeedbackSerial=0;
function render(nowMs,dt){
 if(!renderer||!match||$('setup').open||$('results').open)return;
 const t=now(),shot=animation?.shot,wallElapsed=shot?t-animation.start:Infinity,replaying=!!shot?.replay&&wallElapsed>=SHOT_MS&&wallElapsed<SHOT_MS+REPLAY_MS,elapsed=replaying?(wallElapsed-SHOT_MS)*SHOT_MS/REPLAY_MS:wallElapsed,playing=!!shot&&(wallElapsed<SHOT_MS||replaying)&&!!match.next;
 const fraction=playing?clamp(elapsed/SHOT_MS,0,1):1,frameIndex=playing?fraction*(animation.frames.length-1):0,frameA=playing?animation.frames[Math.floor(frameIndex)]:null,frameB=playing?animation.frames[Math.ceil(frameIndex)]:null,f=frameIndex-Math.floor(frameIndex);
 const current=turn(),pins=playing?frameA.pins:match.pins,seen=new Set();
 for(const p of pins){const mesh=pinMesh(p);seen.add(p.id);const q=frameB?.pins.find(v=>v.id===p.id)||p,fall=lerp(p.fall||0,q.fall||0,f)*1.52,dir=p.fallDir||0;mesh.position.set(lerp(p.x,q.x,f),.36,lerp(p.z,q.z,f));mesh.rotation.set(Math.cos(dir)*fall,0,-Math.sin(dir)*fall);mesh.visible=true}
 for(const [id,m] of pinMeshes)if(!seen.has(id))m.visible=false;
 const ball=playing?frameA.ball:{x:0,z:BOARD.launch,out:false,gutter:false},q=frameB?.ball||ball,b=bowlingBall(),bx=lerp(ball.x,q.x,f),bz=lerp(ball.z,q.z,f);
 b.position.set(bx,ball.gutter?.20:.36+BOARD.radius,bz);b.visible=!ball.out&&(playing||!match.finished&&!match.next);b.rotation.set(bz/BOARD.radius,playing?elapsed*.002*shot.spin:0,-bx/BOARD.radius);
 const actor=playing?shot.id:current?.id;if(actor){ensureCar(actor);if(carMesh){carMesh.visible=true;let pose=playing?shot.carImpact:currentDrive();if(!pose)pose=newLaunchCar(player(actor)?.car);if(!playing&&current?.id!==you&&online){if(!remotePose)remotePose={...pose};for(const k of ['x','z','yaw','speed','steer'])remotePose[k]=lerp(remotePose[k],pose[k],1-Math.exp(-dt*13));pose=remotePose}carMesh.position.set(pose.x,.35,pose.z);carMesh.rotation.y=pose.yaw;updateVehicleWheels(carMesh,dt,{speed:playing?0:pose.speed,steer:pose.steer})}}else if(carMesh)carMesh.visible=false;
 if(shot&&lastFeedbackSerial!==shot.serial&&wallElapsed>=SHOT_MS-400){lastFeedbackSerial=shot.serial;feedback=shot.strike?'STRIKE!':shot.spare?'SPARE!':shot.knocked===9?'SO CLOSE!':shot.knocked===0?'GUTTER BALL!':shot.knocked+' PINS!';feedbackUntil=t+(shot.replay?REPLAY_MS+500:900);updateUI(true)}
 if(nowMs-lastTactical>120){lastTactical=nowMs;tacticalBoard(pins,ball)}
 const focusZ=playing?Math.min(30,bz):0,portrait=arenaWidth<arenaHeight,desiredPos=viewTop?new THREE.Vector3(0,49,18):playing?new THREE.Vector3(replaying?6:0,portrait?8.5:7.2,Math.max(-9,focusZ-8)):new THREE.Vector3((currentDrive()?.x||0)*.45,portrait?9.5:5.8,Math.min(-12.7,(currentDrive()?.z||-5)-7.1));
 const desiredLook=viewTop?new THREE.Vector3(0,0,18.5):playing?new THREE.Vector3(0,.5,Math.min(33,focusZ+3.1)):new THREE.Vector3(0,.35,1.2);
 if(portrait&&viewTop)desiredPos.y=55;const fov=viewTop?48:playing?43:46;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}const blend=1-Math.exp(-dt*5);cameraPosition.lerp(desiredPos,blend);cameraLook.lerp(desiredLook,blend);camera.position.copy(cameraPosition);camera.lookAt(cameraLook);renderer.render(scene,camera);
}
function tick(ms){
 requestAnimationFrame(tick);if(ms-lastRenderAt<15.8)return;lastRenderAt=ms;const dt=clamp((ms-lastFrame)/1000,0,.06);lastFrame=ms;
 if(match&&!online){advanceBowling(match,now());syncDriveTurn();const current=turn();
  if(!match.finished&&current?.id==='ai'&&now()>=match.readyAt&&!match.next){
   if(!botAt){botAt=now()+650;const choice=chooseBowlingAI(match),c=newLaunchCar(player('ai')?.car);if(choice){const yaw=clamp(choice.aim*.25,-.19,.19),gap=(choice.power*8.65)**2/(2*6.8),distance=gap+c.length*.5+BOARD.radius;c.yaw=yaw;c.x=-Math.sin(yaw)*distance;c.z=Math.max(-9+c.length*.5,BOARD.launch-Math.cos(yaw)*distance)}aiDrive=c;accum=0}
   if(now()>=botAt&&aiDrive){accum+=dt;while(accum>=DRIVE_STEP){accum-=DRIVE_STEP;stepLaunchCar(aiDrive,DRIVE_KEYS.GAS);if(aiDrive.hit){completeLocalHit(aiDrive,'ai');botAt=0;break}if(aiDrive.steps>200){aiDrive=newLaunchCar(player('ai')?.car);break}}}
  }else botAt=0;
 }
 if(match)driveFrame(dt);
 if(feedback&&now()>=feedbackUntil){feedback='';updateUI(true)}updateUI();render(ms,dt);
}
try{setup3D();if(online){consumeMatch(room.bowling);const token=transport.handoffToken?.();transport.attach();transport.completeHandoff?.(token);poll()}else $('setup').showModal();updateUI(true);requestAnimationFrame(tick)}catch(e){console.error(e);$('status').textContent='Unable to initialize 3D. Please refresh on a WebGL-enabled device.'}
