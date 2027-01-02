import {createPartyCache,disposePartyCar,watchPartyContext} from './party-render-cache.js?v=1';
import {installPartyFullscreen} from './party-fullscreen.js?v=2';
import {DRIVE_STEP,DRIVE_KEYS,newLaunchCar,stepLaunchCar,launchIntent,drivePose,packDrive} from './bowling-drive.js?v=2';
import {readPad} from './game-input.js?v=2';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {BOWLING_LANE as BOARD,BOWLING_ROLL_MS as SHOT_MS,BOWLING_REPLAY_MS as REPLAY_MS,BOWLING_REVEAL_MS as REVEAL_MS,bowlingRollUnrevealed,bowlingDisplayFrames,createBowlingMatch,bowlingTurn,advanceBowling,takeBowlingRoll,chooseBowlingAI,resolveBowlingRoll,bowlingScore,bowlingMark} from './bowling-engine.js?v=2';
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
let partyScreen=null,graphicsLost=false;
const carCache=createPartyCache(4,disposePartyCar);
const canDrive=()=>!graphicsLost&&!partyScreen?.blocked()&&!!match&&!match.finished&&!driveWaiting&&!leaving&&turn()?.id===you&&now()>=match.readyAt&&!match.next&&!$('setup').open&&!$('results').open;
function clearDriveInput(){keyMask=pointerMask=0;for(const el of controls)el.classList.remove('active')}
function syncDriveTurn(){
 const t=turn(),key=t?.id+'|'+t?.shot;
 if(key===turnIdentity)return;
 turnIdentity=key;localDrive=t?.id===you?newLaunchCar(player(you)?.car):null;aiDrive=null;remotePose=null;queue=[];queueFrom=0;accum=0;driveWaiting=false;botAt=0;clearDriveInput();
}
function controlMask(){
 const pad=readPad(Array.from(navigator.getGamepads?.()||[]).find(Boolean));return keyMask|pointerMask|(pad.steer<-.25?DRIVE_KEYS.RIGHT:pad.steer>.25?DRIVE_KEYS.LEFT:0)|(pad.gas?DRIVE_KEYS.GAS:0)|(pad.brake?DRIVE_KEYS.BRAKE:0);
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
$('play').onclick=()=>{partyScreen?.request();localStart();partyScreen?.sync()};
let uiSignature='';
function updateUI(force=false){
 if(!match)return;
 syncDriveTurn();const current=turn(),ready=canDrive(),settling=now()<match.readyAt&&!!match.lastRoll&&!!match.next,replaying=settling&&match.lastRoll?.replay&&now()-match.lastRoll.at>=SHOT_MS;
 const unrevealed=bowlingRollUnrevealed(match,now());
 const sig=[match.serial,match.frame,match.index,match.finished,ready,settling,current?.id,feedback,onlineStatus,replaying,unrevealed,match.drive?.steps].join('|');
 if(!force&&sig===uiSignature)return;uiSignature=sig;const visibleFrames=bowlingDisplayFrames(match,now());updateHallScore(visibleFrames,unrevealed);
 const actor=settling?player(match.lastRoll.id):player(current?.id),active=actor?.id||you;
 const scoreNode=$('scores');scoreNode.replaceChildren(...match.order.map(id=>{const el=document.createElement('div');el.className='bowlingScore'+(id===active?' active':'');const name=document.createElement('span');name.textContent=player(id)?.name||'RACER';const score=document.createElement('b');score.textContent=bowlingScore(visibleFrames[id]).total;el.append(name,score);return el}));
 const frames=visibleFrames[active]||visibleFrames[you],scores=bowlingScore(frames),frame=settling?match.lastRoll.frame:current?.frame||10;
 $('framePlayer').textContent='FRAME '+frame;$('frameGrid').replaceChildren(...frames.map((f,i)=>{const n=document.createElement('div');n.className='frameCell'+(i===frame-1?' active':'');const label=document.createElement('small'),marks=document.createElement('span'),total=document.createElement('b');label.textContent=i+1;marks.textContent=bowlingMark(f,i).join(' ');total.textContent=scores.totals[i]??'–';n.append(label,marks,total);return n}));
 $('turnTeam').textContent='BALL '+(settling?match.lastRoll.ball:current?.ball||1);$('turnTeam').classList.toggle('blue',actor?.id!==you);
 $('turnName').textContent=match.finished?'MATCH COMPLETE':settling?(actor?.id===you?'YOUR SHOT':(actor?.name||'PLAYER')+' BOWLS'):actor?.id===you?'YOUR TURN':actor?'WAITING FOR '+actor.name:'WAITING';
 $('turnHint').textContent=match.finished?'TEN FRAMES':settling?(replaying?'REPLAY · GREAT SHOT':'BALL IN MOTION'):ready?'DRIVE INTO THE BALL':actor?.id===you?(driveWaiting?'SHOT SENT…':'GET READY'):'WAIT FOR YOUR TURN';
 const visibleCount=unrevealed?match.lastRoll.before.length:match.pins.length;
 $('pinsLeft').textContent=visibleCount+' PIN'+(visibleCount===1?'':'S');
 for(const el of controls)el.disabled=!ready;
 $('status').textContent=(graphicsLost?'Graphics interrupted — recovering…':'')||onlineStatus||'Ten frames · two rolls per frame · strikes and spares earn bonus pins.';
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
for(const [id,mask] of [['left',2],['right',1],['gas',4],['brake',8]])pointerButton(id,mask);
$('camera').onclick=()=>{viewTop=!viewTop;$('camera').textContent=viewTop?'◉ CHASE':'◉ VIEW'};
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
 const t=turn(),intent={shot:t.shot,...launchIntent(p)},impact=drivePose(p);
 takeBowlingRoll(match,id,intent,now());match.lastRoll.carImpact=impact;consumeMatch(match);clearDriveInput();updateUI(true);
}
function driveFrame(dt){
 syncDriveTurn();if(canDrive()&&localDrive){
  accum+=dt;const mask=controlMask();for(let i=0;i<controls.length;i++)controls[i].classList.toggle('active',!!(mask&[2,1,4,8][i]));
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
 const url=new URL('index.html',location.href);url.searchParams.set('embedded','1');url.searchParams.set('v','19225');url.searchParams.set('track',track);location.assign(url.href);
}
$('continue').onclick=async()=>{if(!online){partyScreen?.request();localStart();partyScreen?.sync();return}$('continue').disabled=true;try{consume(await transport.request('continue'));$('continue').textContent='WAITING FOR TEAMMATES…'}catch(e){$('continue').disabled=false;onlineStatus=e.message;updateUI(true)}};
async function leave(){
 if(!online){location.assign('play.html');return}
 if(!match?.finished&&!confirm('Leave this bowling match?'))return;
 leaving=true;clearTimeout(timer);try{await transport.request('leave')}catch{}transport.close();sessionStorage.removeItem('hancockBowlingRoom');parent.location.assign(new URL('play.html',location.href).href);
}
$('exit').onclick=leave;$('home').onclick=e=>{if(online){e.preventDefault();leave()}};
for(const dialog of [$('results'),$('setup')])dialog.addEventListener('cancel',e=>e.preventDefault());
let carShadow=null,ballShadow=null,hallScoreCanvas=null,hallScoreTexture=null,hallScoreKey='';
function setup3D(){
 renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));watchPartyContext(renderer.domElement,{lost:()=>{graphicsLost=true;clearDriveInput();if(match)updateUI(true)},restored:()=>{graphicsLost=false;renderer.setPixelRatio(Math.min(1,devicePixelRatio||1));if(match)updateUI(true)}});renderer.setClearColor(0xf0eacb);
 renderer.outputColorSpace=THREE.SRGBColorSpace;scene=new THREE.Scene();scene.background=new THREE.Color(0xf0eacb);scene.fog=new THREE.Fog(0xf0eacb,104,165);
 camera=new THREE.PerspectiveCamera(52,1,.1,185);
 scene.add(new THREE.HemisphereLight(0xfff9eb,0xb8bfc8,2.15));const light=new THREE.DirectionalLight(0xfff7e5,2.0);light.position.set(-8,16,8);scene.add(light);
 // Static solid architecture is batched by material: all lanes, gutters,
 // columns, beams and rails are instanced rather than individually rendered.
 const batches=new Map(),box=(w,h,l,x,y,z,col,basic=false,rough=.72)=>{
  const key=col+':'+basic+':'+rough;if(!batches.has(key))batches.set(key,{col,basic,rough,items:[]});
  batches.get(key).items.push({w,h,l,x,y,z});
 };
 const flushBoxes=()=>{const g=new THREE.BoxGeometry(1,1,1),o=new THREE.Object3D();for(const b of batches.values()){const m=b.basic?new THREE.MeshBasicMaterial({color:b.col}):new THREE.MeshStandardMaterial({color:b.col,roughness:b.rough,metalness:b.rough<.35?.12:0});const mesh=new THREE.InstancedMesh(g,m,b.items.length);b.items.forEach((v,i)=>{o.position.set(v.x,v.y,v.z);o.scale.set(v.w,v.h,v.l);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh)}};
 const textPlane=(canvas,w,h,x,y,z,yaw=0)=>{const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:true}));mesh.position.set(x,y,z);mesh.rotation.y=yaw;scene.add(mesh);return tex};
 const extra=BOARD.length-35,half=BOARD.length/2;
 const cvs=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 // Bright cream bowling centre with muted aqua accents and honey-yellow
 // pillars. The ceiling stays open for the optional overhead camera.
 box(49,.26,78+extra,0,-.38,16+extra/2,0xcac6ba);box(27,9,.34,0,4.3,BOARD.length+2.4,0xf2e4ad);
 for(const side of [-1,1]){
  const x=side*12.7;
  box(.32,9,55+extra,x,4.3,13+extra/2,0xf1dfa4);box(.40,1.9,55+extra,x-side*.12,.75,13+extra/2,0xc2d8d6);
  box(.42,.18,55+extra,x-side*.12,1.80,13+extra/2,0x5f969e);
  for(const z of [-9,1,11,21,31,41,51,BOARD.length+2]){
   box(.7,9,.65,x-side*.35,4.3,z,0xeac46c);box(.76,.32,.72,x-side*.35,8.65,z,0xf9edcb);
   box(1.35,.10,2.4,x-side*1.8,7.7,z,0x5e7180);box(1.17,.035,2.1,x-side*1.8,7.64,z,0xfff9dc,true);
  }
  // Cream seating/approach trim, safely outside the driving lane.
  box(.38,.28,46+extra,x-side*.8,.08,13+extra/2,0xe2f0ec);
 }
 // Broad recessed ceiling fixtures like a family bowling alley.
 for(const z of [-5,5,15,25,35,45,BOARD.length-2]){
  box(24,.25,.32,0,8,z,0xe5d7ad);for(const x of [-7.7,0,7.7]){
   box(3.4,.12,.55,x,7.7,z,0xcbd0c7);box(3.2,.04,.43,x,7.62,z,0xfff9e5,true);
  }
 }
 // One pale maple varnish texture shared by all three lanes. Baked fixture
 // reflections and fine plank grain cost nothing per frame.
 const wood=cvs(384,3072),ctx=wood.getContext('2d');ctx.fillStyle='#e8cfa0';ctx.fillRect(0,0,384,3072);
 let rng=325;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 for(let n=0;n<12;n++){ctx.fillStyle=n%2?'#fff4ce48':'#aa85502c';ctx.fillRect(n*32,0,32,3072);ctx.fillStyle='#ae8a5b55';ctx.fillRect(n*32,0,1,3072);for(let j=0;j<4;j++){ctx.fillStyle='#b18a5740';ctx.fillRect(n*32,random()*2970,32,1)}}
 for(let i=0;i<1040;i++){const x=random()*384,y=random()*3072,len=12+random()*190;ctx.strokeStyle=random()>.4?'#ad8a4722':'#fff8d332';ctx.lineWidth=.5+random();ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+random()*2-1,y+len*.3,x+random()*2-1,y+len*.7,x,y+len);ctx.stroke()}
 for(let n=0;n<9;n++){const y=110+n*340;for(const x of [87,297]){ctx.save();ctx.translate(x,y);ctx.scale(1,3.5);const shine=ctx.createRadialGradient(0,0,0,0,0,42);shine.addColorStop(0,'#fffcebb8');shine.addColorStop(.23,'#fff7d99a');shine.addColorStop(.6,'#fff2cc37');shine.addColorStop(1,'#fff3d000');ctx.fillStyle=shine;ctx.fillRect(-42,-42,84,84);ctx.restore()}}
 const satin=ctx.createLinearGradient(0,0,384,0);satin.addColorStop(0,'#fff5d400');satin.addColorStop(.18,'#fffce44d');satin.addColorStop(.34,'#fff5d400');satin.addColorStop(.77,'#fff8dc40');satin.addColorStop(1,'#fff5d400');ctx.fillStyle=satin;ctx.fillRect(0,0,384,3072);
 const mark=new THREE.CanvasTexture(wood);mark.colorSpace=THREE.SRGBColorSpace;mark.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());const laneMaterial=new THREE.MeshStandardMaterial({map:mark,roughness:.25,metalness:.06});
 // Lane number markers, matching approach/runway and pin decks. The centre
 // lane and all pinsetter architecture share the authoritative 50m length.
 for(const [i,x] of [-7.7,0,7.7].entries()){
  box(7.4,.50,BOARD.length+10,x,-.15,13+extra/2,0xd8bd89);box(6,.12,BOARD.length,x,.27,half,0xe4c68e);box(6,.12,9,x,.27,-4.5,0xe6cfa4);
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(6,BOARD.length),laneMaterial);surface.rotation.x=-Math.PI/2;surface.position.set(x,.337,half);scene.add(surface);
  for(const side of [-1,1]){box(.60,.055,BOARD.length+9,x+side*3.33,.145,13+extra/2,0x263746,true,.23);box(.13,.15,BOARD.length+10,x+side*3.69,.23,13+extra/2,0xd3dce0,false,.30);box(.10,.045,BOARD.length,x+side*3.03,.225,half,0x74828c,false,.24)}
  box(6,.009,.075,x,.345,0,0x5e5747);box(6,.015,5.4,x,.348,BOARD.length-2.7,0xd8bd89);box(7.3,.10,1.5,x,.19,BOARD.length+.8,0x222d39);
  // Deep dark pinsetter opening surrounded by pale metal and thin light bar.
  box(6.75,2.8,.4,x,1.4,BOARD.length+1.5,0x202b39);box(6.7,.17,.4,x,2.89,BOARD.length+1.25,0xeef2dd,true);
  for(const side of [-1,1])box(.18,3.25,.68,x+side*3.37,1.58,BOARD.length+1.48,0x8ba4aa);
  for(let j=-3;j<=3;j++){const z=9.2+Math.abs(j)*.48,xx=x+j*.58;const marker=new THREE.Shape();marker.moveTo(-.075,-.18);marker.lineTo(.075,-.18);marker.lineTo(0,.16);marker.closePath();const o=new THREE.Mesh(new THREE.ShapeGeometry(marker),new THREE.MeshBasicMaterial({color:0x67543e,side:THREE.DoubleSide}));o.rotation.x=-Math.PI/2;o.position.set(xx,.346,z);scene.add(o)}
 }
 // An original colourful bowling mural over each deck, not a recreation of
 // any game's protected graphics. Large high-contrast pins, ball and motion stripes.
 const palettes=[['#407bb9','#b7e6e4','#f7c25a'],['#c75c40','#f7d49a','#4d8dcc'],['#4e9d83','#d5ecc6','#e89953']];
 for(const [i,x] of [-7.7,0,7.7].entries()){
  const c=cvs(768,240),g=c.getContext('2d'),[base,pale,accent]=palettes[i],gradient=g.createLinearGradient(0,0,768,240);gradient.addColorStop(0,base);gradient.addColorStop(1,pale);g.fillStyle=gradient;g.fillRect(0,0,768,240);
  g.fillStyle='#ffffff35';for(let j=0;j<7;j++){g.beginPath();g.moveTo(j*155-180,240);g.lineTo(j*155+40,0);g.lineTo(j*155+110,0);g.lineTo(j*155-110,240);g.closePath();g.fill()}
  g.save();g.translate(600,118);g.rotate(-.20);for(let j=0;j<3;j++){g.save();g.translate((j-1)*58,0);g.rotate((j-1)*.18);g.fillStyle='#fffdf4';g.beginPath();g.moveTo(-19,72);g.bezierCurveTo(-37,36,-23,9,-10,-12);g.bezierCurveTo(-8,-30,-25,-37,-18,-60);g.bezierCurveTo(-11,-84,17,-84,22,-61);g.bezierCurveTo(26,-40,9,-30,10,-12);g.bezierCurveTo(23,9,36,38,20,72);g.closePath();g.fill();g.fillStyle='#b92531';g.fillRect(-12,-26,25,10);g.fillRect(-11,-10,23,8);g.restore()}g.restore();
  g.fillStyle=accent;g.beginPath();g.arc(180,145,57,0,Math.PI*2);g.fill();g.fillStyle='#253746';for(const [dx,dy] of [[-15,-18],[16,-14],[0,10]]){g.beginPath();g.arc(180+dx,145+dy,7,0,Math.PI*2);g.fill()}
  g.fillStyle='#173343';g.font='italic 900 58px Arial';g.fillText(['ROLL','BOWL','STRIKE'][i],32,68);g.fillStyle='#163540';g.font='bold 26px Arial';g.fillText('HANCOCK BOWLING CENTRE',25,220);
  textPlane(c,7.0,2.18,x,4.02,BOARD.length+1.16,Math.PI);
  const screen=cvs(512,190),sctx=screen.getContext('2d');sctx.fillStyle='#1d3246';sctx.fillRect(0,0,512,190);sctx.strokeStyle='#619ea9';sctx.lineWidth=9;sctx.strokeRect(4,4,504,182);sctx.fillStyle='#dcefdc';sctx.font='900 44px Arial';sctx.textAlign='center';sctx.fillText('LANE 0'+(i+1),256,64);sctx.font='bold 31px Arial';sctx.fillStyle='#ffd37f';sctx.fillText(i===1?'HANCOCK RACING':'OPEN PLAY',256,130);
  box(5.3,1.96,.16,x,6.42,BOARD.length+1.24,0x536c79);
  const tex=textPlane(screen,5.05,1.87,x,6.42,BOARD.length+1.13,Math.PI);if(i===1){hallScoreCanvas=screen;hallScoreTexture=tex}
 }
 // Round Hancock emblem printed on the playable lane only (small, flat).
 const logo=cvs(256,256),lc=logo.getContext('2d'),logoTexture=new THREE.CanvasTexture(logo);logoTexture.colorSpace=THREE.SRGBColorSpace;
 const branded=new Image();branded.onload=()=>{lc.save();lc.beginPath();lc.arc(128,128,126,0,Math.PI*2);lc.clip();lc.drawImage(branded,0,0,256,256);lc.restore();logoTexture.needsUpdate=true};branded.src='menu-assets/hancock-logo.webp';
 const emblem=new THREE.Mesh(new THREE.PlaneGeometry(1.75,1.75),new THREE.MeshBasicMaterial({map:logoTexture,transparent:true,opacity:.85,depthWrite:false}));emblem.rotation.x=-Math.PI/2;emblem.position.set(0,.349,BOARD.length*.443);scene.add(emblem);
 // Static neighbouring lanes have real ten-pin silhouettes. Two instanced
 // meshes for all adjacent pins, not sixty separate per-pin draw calls.
 const pinShape=[[0,0],[.20,0],[.22,.09],[.30,.38],[.32,.62],[.25,.87],[.14,1.08],[.13,1.30],[.20,1.47],[.18,1.63],[.08,1.72],[0,1.74]].map(v=>new THREE.Vector2(...v));
 const sidePins=new THREE.InstancedMesh(new THREE.LatheGeometry(pinShape,14),new THREE.MeshStandardMaterial({color:0xfbf6e9,roughness:.38}),20),rings=new THREE.InstancedMesh(new THREE.CylinderGeometry(.147,.147,.075,12),new THREE.MeshStandardMaterial({color:0xba2334,roughness:.42}),40),o=new THREE.Object3D();let n=0,k=0;
 for(const x of [-7.7,7.7])for(let row=0;row<4;row++)for(let col=0;col<=row;col++){o.position.set(x+(col-row/2)*.95,.36,BOARD.head+row*.82);o.updateMatrix();sidePins.setMatrixAt(n++,o.matrix);for(const y of [1.15,1.28]){o.position.y=.36+y;o.updateMatrix();rings.setMatrixAt(k++,o.matrix)}}
 sidePins.instanceMatrix.needsUpdate=true;rings.instanceMatrix.needsUpdate=true;sidePins.computeBoundingSphere();rings.computeBoundingSphere();scene.add(sidePins,rings);
 flushBoxes();
 // Two soft contact shadows follow the actual moving car/ball. No shadow maps
 // or reflection pass; the transparent planar gradient is very inexpensive.
 const sc=cvs(96,96),sg=sc.getContext('2d'),fade=sg.createRadialGradient(48,48,2,48,48,46);fade.addColorStop(0,'#242b3780');fade.addColorStop(.5,'#242b3745');fade.addColorStop(1,'#242b3700');sg.fillStyle=fade;sg.fillRect(0,0,96,96);const st=new THREE.CanvasTexture(sc);st.colorSpace=THREE.SRGBColorSpace;
 const makeShadow=(w,l)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,l),new THREE.MeshBasicMaterial({map:st,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.352;scene.add(m);return m};carShadow=makeShadow(2.65,4.9);ballShadow=makeShadow(1.8,1.8);
 const resize=()=>{const r=$('arena').getBoundingClientRect();if(!r.width||!r.height)return;arenaWidth=r.width;arenaHeight=r.height;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe($('arena'));resize();
}
function updateHallScore(visibleFrames,unrevealed){
 if(!hallScoreCanvas||!match)return;const t=turn(),actor=player(t?.id),key=[match.serial,t?.id,t?.frame,match.finished,unrevealed].join('|');if(key===hallScoreKey)return;hallScoreKey=key;
 const g=hallScoreCanvas.getContext('2d'),name=actor?.name||'MATCH COMPLETE',score=actor?bowlingScore(visibleFrames[actor.id]).total:'–';g.fillStyle='#1c344a';g.fillRect(0,0,512,190);g.strokeStyle='#86b4b2';g.lineWidth=9;g.strokeRect(4,4,504,182);g.textAlign='center';g.fillStyle='#f5e0a6';g.font='900 32px Arial';g.fillText('LANE 02  /  FRAME '+(t?.frame||10),256,42);g.fillStyle='#fff9e9';g.font='900 37px Arial';g.fillText(name.slice(0,20),256,101);g.fillStyle='#bdeeee';g.font='900 32px Arial';g.fillText('SCORE '+score,256,153);hallScoreTexture.needsUpdate=true;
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
 if(carMesh)scene.remove(carMesh);carKey=key;carMesh=carCache.use(key,()=>createVehicleVisual(THREE,p.car||'fiesta',p.color||'#c9ad16',p,{animateWheels:true}));if(carMesh){scene.add(carMesh);resetVehicleWheels(carMesh)}
}
let lastTactical=0,lastRenderAt=0;
function tacticalBoard(pins,ball){
 const c=$('miniBoard'),ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.fillStyle='#251f21';ctx.fillRect(0,0,w,h);ctx.fillStyle='#e7c996';ctx.fillRect(8,8,w-16,h-16);
 for(const p of pins){const x=w/2+p.x*14,z=34+(p.z-BOARD.head)*37;ctx.beginPath();ctx.arc(x,z,9,0,Math.PI*2);ctx.fillStyle=p.down?'#62564b':'#fff8e8';ctx.fill();ctx.strokeStyle='#9d2032';ctx.lineWidth=2;ctx.stroke()}
 ctx.fillStyle='#5d4431';ctx.font='bold 15px Arial';ctx.textAlign='center';ctx.fillText(pins.filter(p=>!p.down).length+' STANDING',w/2,h-28);
}
let cameraPosition=new THREE.Vector3(0,13,-10),cameraLook=new THREE.Vector3(0,.35,16),lastFeedbackSerial=0;
function render(nowMs,dt){
 if(graphicsLost||!renderer||!match||$('setup').open||$('results').open)return;
 const t=now(),shot=animation?.shot,wallElapsed=shot?t-animation.start:Infinity,replaying=!!shot?.replay&&wallElapsed>=SHOT_MS&&wallElapsed<SHOT_MS+REPLAY_MS,elapsed=replaying?(wallElapsed-SHOT_MS)*SHOT_MS/REPLAY_MS:wallElapsed,playing=!!shot&&(wallElapsed<SHOT_MS||replaying)&&!!match.next;
 const fraction=playing?clamp(elapsed/SHOT_MS,0,1):1,frameIndex=playing?fraction*(animation.frames.length-1):0,frameA=playing?animation.frames[Math.floor(frameIndex)]:null,frameB=playing?animation.frames[Math.ceil(frameIndex)]:null,f=frameIndex-Math.floor(frameIndex);
 const current=turn(),pins=playing?frameA.pins:match.pins,seen=new Set();
 for(const p of pins){const mesh=pinMesh(p);seen.add(p.id);const q=frameB?.pins.find(v=>v.id===p.id)||p,fall=lerp(p.fall||0,q.fall||0,f)*1.52,dir=p.fallDir||0;mesh.position.set(lerp(p.x,q.x,f),.36,lerp(p.z,q.z,f));mesh.rotation.set(Math.cos(dir)*fall,0,-Math.sin(dir)*fall);mesh.visible=true}
 for(const [id,m] of pinMeshes)if(!seen.has(id))m.visible=false;
 const ball=playing?frameA.ball:{x:0,z:BOARD.launch,out:false,gutter:false},q=frameB?.ball||ball,b=bowlingBall(),bx=lerp(ball.x,q.x,f),bz=lerp(ball.z,q.z,f);
 b.position.set(bx,ball.gutter?.20:.36+BOARD.radius,bz);b.visible=!ball.out&&(playing||!match.finished&&!match.next);b.rotation.set(bz/BOARD.radius,playing?elapsed*.002*shot.spin:0,-bx/BOARD.radius);if(ballShadow){ballShadow.visible=b.visible&&!ball.gutter;ballShadow.position.set(bx,.354,bz)}
 const actor=playing?shot.id:current?.id;if(actor){ensureCar(actor);if(carMesh){carMesh.visible=true;let pose=playing?shot.carImpact:currentDrive();if(!pose)pose=newLaunchCar(player(actor)?.car);if(!playing&&current?.id!==you&&online){if(!remotePose)remotePose={...pose};for(const k of ['x','z','yaw','speed','steer'])remotePose[k]=lerp(remotePose[k],pose[k],1-Math.exp(-dt*13));pose=remotePose}carMesh.position.set(pose.x,.35,pose.z);carMesh.rotation.y=pose.yaw;updateVehicleWheels(carMesh,dt,{speed:playing?0:pose.speed,steer:pose.steer})}}else if(carMesh)carMesh.visible=false;if(carShadow){carShadow.visible=!!carMesh?.visible;if(carShadow.visible){carShadow.position.set(carMesh.position.x,.353,carMesh.position.z);carShadow.rotation.set(-Math.PI/2,0,-carMesh.rotation.y);const dims=carMesh.geometry?.boundingBox;if(dims){carShadow.scale.set((dims.max.x-dims.min.x)/2.0,(dims.max.z-dims.min.z)/3.7,1)}}}
 if(shot&&lastFeedbackSerial!==shot.serial&&wallElapsed>=REVEAL_MS){lastFeedbackSerial=shot.serial;feedback=shot.strike?'STRIKE!':shot.spare?'SPARE!':shot.knocked===9?'SO CLOSE!':shot.knocked===0?'GUTTER BALL!':shot.knocked+' PINS!';feedbackUntil=t+(shot.replay?REPLAY_MS+500:900);updateUI(true)}
 if(nowMs-lastTactical>120){lastTactical=nowMs;tacticalBoard(pins,ball)}
 const focusZ=playing?Math.min(BOARD.head-.5,bz):0,portrait=arenaWidth<arenaHeight,desiredPos=viewTop?new THREE.Vector3(0,49+(BOARD.length-35)*1.3,BOARD.length/2+.5):playing?new THREE.Vector3(replaying?3.6:bx*.18,portrait?4.6:2.9,Math.max(-9,focusZ-6.8)):new THREE.Vector3((currentDrive()?.x||0)*.45,portrait?8.8:5.4,Math.min(-12.7,(currentDrive()?.z||-5)-7.1));
 const desiredLook=viewTop?new THREE.Vector3(0,0,BOARD.length/2+1):playing?new THREE.Vector3(bx*.12,.9,Math.min(BOARD.length-1.8,focusZ+5.0)):new THREE.Vector3(0,.35,1.2);
 if(portrait&&viewTop)desiredPos.y=55+(BOARD.length-35)*1.3;const fov=viewTop?48:playing?49:46;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}const blend=1-Math.exp(-dt*5);cameraPosition.lerp(desiredPos,blend);cameraLook.lerp(desiredLook,blend);camera.position.copy(cameraPosition);camera.lookAt(cameraLook);renderer.render(scene,camera);
}
function tick(ms){
 requestAnimationFrame(tick);if(ms-lastRenderAt<15.8)return;lastRenderAt=ms;const dt=clamp((ms-lastFrame)/1000,0,.06);lastFrame=ms;
 if(match&&!online&&!graphicsLost){advanceBowling(match,now());syncDriveTurn();const current=turn();
  if(!match.finished&&current?.id==='ai'&&now()>=match.readyAt&&!match.next){
   if(!botAt){botAt=now()+650;const choice=chooseBowlingAI(match),c=newLaunchCar(player('ai')?.car);if(choice){const yaw=clamp(choice.aim*.25,-.19,.19),gap=(choice.power*8.65)**2/(2*6.8),distance=gap+c.length*.5+BOARD.radius;c.yaw=yaw;c.x=-Math.sin(yaw)*distance;c.z=Math.max(-9+c.length*.5,BOARD.launch-Math.cos(yaw)*distance)}aiDrive=c;accum=0}
   if(now()>=botAt&&aiDrive){accum+=dt;while(accum>=DRIVE_STEP){accum-=DRIVE_STEP;stepLaunchCar(aiDrive,DRIVE_KEYS.GAS);if(aiDrive.hit){completeLocalHit(aiDrive,'ai');botAt=0;break}if(aiDrive.steps>200){aiDrive=newLaunchCar(player('ai')?.car);break}}}
  }else botAt=0;
 }
 if(match)driveFrame(dt);
 if(feedback&&now()>=feedbackUntil){feedback='';updateUI(true)}updateUI();render(ms,dt);
}
try{partyScreen=installPartyFullscreen({notice:$('partyRotate'),button:$('partyFullscreen'),hint:$('partyRotateHint'),setupOpen:()=>!online&&(!match||$('setup').open),onChange:()=>{clearDriveInput();if(match)updateUI(true)}});setup3D();if(online){consumeMatch(room.bowling);const token=transport.handoffToken?.();transport.attach();transport.completeHandoff?.(token);poll()}else $('setup').showModal();partyScreen.sync();updateUI(true);requestAnimationFrame(tick)}catch(e){console.error(e);$('status').textContent='Unable to initialize 3D. Please refresh on a WebGL-enabled device.'}
