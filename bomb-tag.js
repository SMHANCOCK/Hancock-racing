import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {ARENA,ELIMINATION_MS,STEP,KEYS,createBombTag,advanceBombTag,bombInput,driveBombCar,bombFusePulse} from './bomb-tag-engine.js?v=1';
import {VEHICLE_ROSTER,vehicleInfo,createVehicleVisual,motorwaySelection} from './vehicle-roster.js?v=43';
import {accountGarage} from './cup-livery-ui.js?v=29';
import {canSelectVehicle} from './secret-vehicle.js?v=17';
import {readPad} from './game-input.js?v=2';
import {updateVehicleWheels} from './vehicle-wheel-motion.js?v=1';
import {installPartyFullscreen} from './party-fullscreen.js?v=2';
import {disposePartyCar,watchPartyContext} from './party-render-cache.js?v=1';
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
let pending=null;try{if(new URLSearchParams(location.search).get('online')==='1'&&parent!==window&&parent.hancockLANTransport)pending=JSON.parse(sessionStorage.getItem('hancockBombTagRoom')||'null')}catch{}
const online=pending?.room?.track==='bombtag',transport=online?parent.hancockLANTransport:null;
let room=online?pending.room:null,match=online?room.bombtag:null,players=online?room.players:[],you=online?room.you:'you',offset=online?Number(pending.clockOffset)||0:0,leaving=false,busy=false,pollTimer=0,screen=null,keyMask=0,pointerMask=0,graphicsLost=false,renderAt=0,acc=0,localPose=null,receivedAt=performance.now(),lastSerial=-1,flash='',flashUntil=0,lastHUD='',resultsAt=0;
const now=()=>Date.now()+offset,player=id=>players.find(p=>p.id===id),mine=()=>match?.cars.find(c=>c.id===you),allowed=()=>!!(match&&!match.finished&&!match.nextAt&&mine()?.alive&&now()>=match.startAt&&!screen?.blocked()&&!graphicsLost&&!leaving);
let favourite={};try{favourite=accountGarage()||JSON.parse(localStorage.getItem('hancock-vehicle-test-selection-v1')||'{}')}catch{}
const selected=motorwaySelection(canSelectVehicle(favourite.id)?favourite.id:'fiesta',favourite.color,favourite);
for(const v of VEHICLE_ROSTER){if(v.id==='original'||!canSelectVehicle(v.id))continue;const opt=document.createElement('option');opt.value=v.id;opt.textContent=v.name;$('car').append(opt)}$('car').value=selected.id;
const maskMap={ArrowLeft:1,KeyA:1,ArrowRight:2,KeyD:2,ArrowUp:4,KeyW:4,Space:4,ArrowDown:8,KeyS:8},controls=[['left',1],['right',2],['gas',4],['brake',8]];
function clear(){keyMask=pointerMask=0;for(const [id] of controls)$(id).classList.remove('active')}
function key(e,down){if(!(e.code in maskMap))return;if(down&&!allowed())return;e.preventDefault?.();if(down)keyMask|=maskMap[e.code];else keyMask&=~maskMap[e.code]}
addEventListener('keydown',e=>key(e,true));addEventListener('keyup',e=>key(e,false));addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
for(const [id,m] of controls){const b=$(id);b.addEventListener('pointerdown',e=>{if(!allowed())return;e.preventDefault();b.setPointerCapture?.(e.pointerId);pointerMask|=m});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>{pointerMask&=~m})}
for(const ev of ['selectstart','contextmenu','dragstart'])document.addEventListener(ev,e=>{if(!e.target?.closest?.('input,select,textarea'))e.preventDefault()},{capture:true,passive:false});
addEventListener('message',e=>{if(online&&e.origin===location.origin&&e.source===parent&&e.data?.hancockControl){if(e.data.reset)clear();else key({code:e.data.code},!!e.data.down)}});
function input(){if(!allowed())return 0;const p=readPad(Array.from(navigator.getGamepads?.()||[]).find(Boolean));return keyMask|pointerMask|(p.steer>.25?1:p.steer<-.25?2:0)|(p.gas?4:0)|(p.brake?8:0)}
const renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(1.4,devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();const sky=document.createElement('canvas');sky.width=4;sky.height=256;const skyCtx=sky.getContext('2d'),gradient=skyCtx.createLinearGradient(0,0,0,256);gradient.addColorStop(0,'#20314f');gradient.addColorStop(.52,'#66748b');gradient.addColorStop(.85,'#c2917b');gradient.addColorStop(1,'#dfaa7c');skyCtx.fillStyle=gradient;skyCtx.fillRect(0,0,4,256);const skyTexture=new THREE.CanvasTexture(sky);skyTexture.colorSpace=THREE.SRGBColorSpace;scene.background=skyTexture;scene.fog=new THREE.Fog(0x323d57,90,180);
const camera=new THREE.PerspectiveCamera(55,1,.2,220);
scene.add(new THREE.HemisphereLight(0xbacfff,0xe7a777,2.1));const sun=new THREE.DirectionalLight(0xffddae,2.25);sun.position.set(-40,50,-25);scene.add(sun);
const geo=new THREE.BoxGeometry(1,1,1),batches=new Map(),dummy=new THREE.Object3D();
function box(x,y,z,w,h,d,col,em=false){const k=col+':'+em;if(!batches.has(k))batches.set(k,{col,em,items:[]});batches.get(k).items.push([x,y,z,w,h,d])}
function plane(w,h,col,x,y,z){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({color:col,roughness:.92}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);scene.add(m);return m}
// Cheap baked asphalt texture, no costly real-time reflections/shadows.
const asphalt=document.createElement('canvas');asphalt.width=asphalt.height=256;let ctx=asphalt.getContext('2d'),seed=15;const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
ctx.fillStyle='#555861';ctx.fillRect(0,0,256,256);for(let i=0;i<10000;i++){const v=64+Math.floor(rand()*39);ctx.fillStyle='rgb('+v+','+(v+2)+','+(v+5)+')';ctx.fillRect(rand()*256,rand()*256,1,1)}
const texture=new THREE.CanvasTexture(asphalt);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(18,12);texture.colorSpace=THREE.SRGBColorSpace;const ground=plane(100,75,0xffffff,0,-.025,0);ground.material.map=texture;
const X=ARENA.x,Z=ARENA.z;
for(const sign of [-1,1]){
 box(sign*(X+.25),.22,0,.5,.44,Z*2+1,0xd2c4ad);box(0,.22,sign*(Z+.25),X*2+1,.44,.5,0xd2c4ad);
 for(let u=-34;u<=34;u+=3.4){box(u,.01,sign*20,.105,.025,8.6,0xc8c3ba)}
 for(let u=-34;u<=34;u+=7){box(u,.01,sign*15.7,3,.026,.10,0xc8c3ba)}
 for(let u=-31;u<=31;u+=20){box(u,.13,sign*28,6,.25,2.5,0x667764);box(u,4.4,sign*27,.15,8.8,.15,0x353d46);box(u,8.8,sign*26.2,.5,.17,1.85,0xffdca0,true)
 const lamp=new THREE.Mesh(new THREE.CircleGeometry(6,32),new THREE.MeshBasicMaterial({color:0xe6c37b,transparent:true,opacity:.067,depthWrite:false}));lamp.rotation.x=-Math.PI/2;lamp.position.set(u,.035,sign*21);scene.add(lamp)}
}
for(let x=-30;x<=30;x+=8){box(x,.012,0,3,.026,.12,0xb9b7ad)}
 for(let z=-22;z<=22;z+=4)for(const side of [-1,1]){box(side*40,.65,z,.16,1.3,.16,0x4e565a);box(side*40,.65,z+2,.09,.08,4,0x747779)}
 for(let x=-34;x<=34;x+=4){box(x,.72,25.8,.15,1.35,.15,0x52575b);box(x+2,.70,25.8,4,.08,.09,0x6d7375)}
 for(let x=-32;x<=32;x+=6){box(x,.5,-26.2,.22,1,.22,0xc5a84e);box(x,.71,-26.2,.23,.20,.23,0xece1c1)}
 
// Supermarket facade, illuminated display windows, loading bays and trees outside arena.
box(0,5, -37,92,10,13,0x83786a);box(0,8.5,-29.9,92,1.6,.5,0x353a46);
for(let x=-39;x<=39;x+=6){box(x,3.3,-30.38,4.9,5,.14,0x7898af);box(x,3.35,-30.24,4.6,4.65,.1,0x9cb6bc,true);box(x,3.4,-30.13,.13,4.7,.1,0x262c36)}
const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=128;ctx=signCanvas.getContext('2d');ctx.fillStyle='#242c38';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#fff0d2';ctx.font='bold italic 73px Arial';ctx.textAlign='center';ctx.fillText('HANCOCK MARKET',512,88);const signTex=new THREE.CanvasTexture(signCanvas);signTex.colorSpace=THREE.SRGBColorSpace;const signMesh=new THREE.Mesh(new THREE.PlaneGeometry(23,2.85),new THREE.MeshBasicMaterial({map:signTex}));signMesh.position.set(0,7.1,-29.6);scene.add(signMesh);
for(let x=-38;x<=38;x+=8){box(x,.3,29,6,.6,3,0x6e6d62);box(x,2.2,29,.45,4.4,.45,0x695645)}
const treeGeometry=new THREE.IcosahedronGeometry(1,1),treeMaterial=new THREE.MeshStandardMaterial({color:0x465d4a,roughness:.94});const foliage=new THREE.InstancedMesh(treeGeometry,treeMaterial,30);let ti=0;for(let x=-38;x<=38;x+=8)for(let j=0;j<3;j++){dummy.position.set(x+(j-1)*.7,4.65+j*.37,29+(j%2)*.5);dummy.scale.set(1.75,1.8,1.55);dummy.updateMatrix();foliage.setMatrixAt(ti++,dummy.matrix)}foliage.count=ti;foliage.computeBoundingSphere();scene.add(foliage);
for(const b of batches.values()){const mesh=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color:b.col,roughness:.85,emissive:b.em?b.col:0,emissiveIntensity:b.em?.45:0}),b.items.length);b.items.forEach(([x,y,z,w,h,d],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});mesh.computeBoundingSphere();scene.add(mesh)}
const carMeshes=new Map(),shadows=new Map(),display=new Map(),ghosts=new Map();
const shadowGeo=new THREE.CircleGeometry(1,24),shadowMat=new THREE.MeshBasicMaterial({color:0x11151a,transparent:true,opacity:.48,depthWrite:false});
// Original cartoon TNT crate: a purely visual hot-potato marker.
const crateArt=document.createElement('canvas');crateArt.width=crateArt.height=256;ctx=crateArt.getContext('2d');ctx.fillStyle='#b42b27';ctx.fillRect(0,0,256,256);for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#b93129':'#ca3d31';ctx.fillRect(0,i*64,256,62);ctx.fillStyle='#742218';ctx.fillRect(0,i*64+61,256,3)}
ctx.strokeStyle='#f8aa55';ctx.lineWidth=15;ctx.strokeRect(9,9,238,238);ctx.fillStyle='#ffd784';ctx.fillRect(25,91,206,74);ctx.fillStyle='#511a19';ctx.font='1000 67px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('TNT',128,131);ctx.fillStyle='#6a221c';for(const [x,y] of [[20,20],[236,20],[20,236],[236,236]]){ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill()}
const crateTex=new THREE.CanvasTexture(crateArt);crateTex.colorSpace=THREE.SRGBColorSpace;const crateSide=new THREE.MeshStandardMaterial({map:crateTex,roughness:.65,emissive:0xff4a35,emissiveIntensity:.08}),crateTop=new THREE.MeshStandardMaterial({color:0x9d3428,roughness:.7,emissive:0xff4a35,emissiveIntensity:.04});
const token=new THREE.Group();const crate=new THREE.Mesh(new THREE.BoxGeometry(1.26,1.26,1.26),[crateSide,crateSide,crateTop,crateTop,crateSide,crateSide]);token.add(crate);scene.add(token);
const crateHalo=new THREE.Mesh(new THREE.RingGeometry(.7,.8,28),new THREE.MeshBasicMaterial({color:0xff8b5b,transparent:true,opacity:.4,depthWrite:false,side:THREE.DoubleSide}));crateHalo.rotation.x=-Math.PI/2;token.add(crateHalo);crateHalo.position.y=-.67;
// Reusable stylised cloud and ghost; no new network messages or render passes.
const cloudGeo=new THREE.IcosahedronGeometry(1,2),cloudMat=new THREE.MeshBasicMaterial({color:0xffb867,transparent:true,opacity:0,depthWrite:false});
const cloud=new THREE.InstancedMesh(cloudGeo,cloudMat,12);cloud.frustumCulled=false;cloud.visible=false;scene.add(cloud);
const flashBall=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),new THREE.MeshBasicMaterial({color:0xfff2c4,transparent:true,opacity:0,depthWrite:false}));flashBall.visible=false;scene.add(flashBall);
const wingShape=new THREE.Shape();wingShape.moveTo(0,0);wingShape.bezierCurveTo(.5,.6,1.25,1.35,2.1,1.5);wingShape.bezierCurveTo(2.0,1.10,1.7,.78,1.44,.67);wingShape.quadraticCurveTo(1.91,.67,1.80,.35);wingShape.quadraticCurveTo(1.56,.17,1.15,.2);wingShape.quadraticCurveTo(1.42,-.04,1.11,-.18);wingShape.quadraticCurveTo(.58,-.38,0,0);
const wingGeo=new THREE.ShapeGeometry(wingShape,12),wingMaterial=new THREE.MeshBasicMaterial({color:0xfff7dd,transparent:true,opacity:.75,side:THREE.DoubleSide,depthWrite:false});
function makeGhost(id,mesh){let ghost=ghosts.get(id);if(ghost)return ghost;const group=new THREE.Group(),mat=new THREE.MeshBasicMaterial({color:0xc9f2ff,vertexColors:true,transparent:true,opacity:.62,depthWrite:false,side:THREE.DoubleSide});const body=new THREE.Mesh(mesh.geometry,mat);group.add(body);
 const wings=[];for(const side of [-1,1]){const pivot=new THREE.Group();pivot.position.set(side*.72,.80,-.08);const w=new THREE.Mesh(wingGeo,wingMaterial);w.scale.x=side;pivot.add(w);group.add(pivot);wings.push(pivot)}
 scene.add(group);ghost={group,mat,wings};ghosts.set(id,ghost);return ghost;
}
function buildCars(){for(const ghost of ghosts.values()){scene.remove(ghost.group);ghost.mat.dispose()}ghosts.clear();for(const mesh of carMeshes.values()){scene.remove(mesh);disposePartyCar(mesh)}for(const mesh of shadows.values())scene.remove(mesh);carMeshes.clear();shadows.clear();display.clear();
for(const p of players){const mesh=createVehicleVisual(THREE,p.car,p.color,p,{animateWheels:true});if(mesh){scene.add(mesh);carMeshes.set(p.id,mesh)}const shadow=new THREE.Mesh(shadowGeo,shadowMat);shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.15,2.1,1);scene.add(shadow);shadows.set(p.id,shadow)}
}
function localStart(){const id=$('car').value||selected.id,q=motorwaySelection(id,id===selected.id?selected.color:vehicleInfo(id).color,id===selected.id?selected:{});
 players=[{...q,id:you,car:q.id,name:'YOU'},{id:'ai1',name:'MINI AI',car:'mini',color:'#d83442'},{id:'ai2',name:'MONDEO AI',car:'sport',color:'#1f2734'},{id:'ai3',name:'CLIO AI',car:'clio',color:'#f2cd32'}];
 match=createBombTag(players,now()+3000,Math.floor(Math.random()*9999));lastSerial=-1;localPose=null;resultsAt=0;flash='';flashUntil=0;lastHUD='';clear();buildCars();if($('setup').open)$('setup').close();if($('results').open)$('results').close();screen.request();screen.sync()}
$('play').onclick=localStart;
function consume(r){if(leaving)return;if(r.phase==='lobby'){returnLobby(r);return}if(r.track!=='bombtag'||!r.bombtag)throw Error('Bomb Tag room changed.');room=r;match=r.bombtag;receivedAt=performance.now();if(!localPose&&mine())localPose={...mine()};$('connection').textContent=''}
async function poll(){if(!online||leaving||busy)return;busy=true;const began=Date.now();try{const r=await transport.racePoll({round:room.round,bombInput:input(),compactRace:1});const rtt=Date.now()-began;if(Number.isFinite(r.serverTime)&&rtt<1000)offset=lerp(offset,r.serverTime-(began+Date.now())/2,.12);consume(r)}catch(e){$('connection').textContent='Reconnecting…';clear()}finally{busy=false;if(!leaving)pollTimer=setTimeout(poll,match?.finished?250:65)}}
function returnLobby(r){if(leaving)return;leaving=true;clearTimeout(pollTimer);const track=pending.returnTrack||'sunset';sessionStorage.setItem('hancockLanPendingRace',JSON.stringify({action:'rematch',data:{track,laps:r.laps,code:r.code,you:r.you,clockOffset:offset,fromMotorway:true}}));sessionStorage.removeItem('hancockBombTagRoom');transport.suspend('RETURNING TO RACE LOBBY');const url=new URL('index.html',location.href);url.searchParams.set('embedded','1');url.searchParams.set('v','19220');url.searchParams.set('track',track);location.assign(url.href)}
async function leave(){if(!online){location.assign('play.html');return}if(!match?.finished&&!confirm('Leave the Bomb Tag match?'))return;leaving=true;clearTimeout(pollTimer);try{await transport.request('leave')}catch{}transport.close();sessionStorage.removeItem('hancockBombTagRoom');parent.location.assign(new URL('play.html',location.href).href)}
$('exit').onclick=leave;$('home').onclick=e=>{if(online){e.preventDefault();leave()}};
$('continue').onclick=async()=>{if(!online){localStart();return}$('continue').disabled=true;try{consume(await transport.request('continue'));$('continue').textContent='WAITING FOR RACERS…'}catch(e){$('continue').disabled=false;$('connection').textContent=e.message}};
for(const d of [$('setup'),$('results')])d.addEventListener('cancel',e=>e.preventDefault());
function hud(){if(!match)return;const t=now(),carrier=player(match.carrier),has=match.carrier===you,transition=!!match.nextAt,count=Math.ceil(Math.max(0,(transition?match.nextAt:match.deadline)-t)/1000),pre=t<match.startAt,signature=[match.serial,match.finished,match.carrier,count,pre,mine()?.alive].join('|');
 if(lastSerial!==match.serial){lastSerial=match.serial;const e=match.event;if(e){flash=e.kind==='new'?(e.id===you?'YOU HAVE IT!':(player(e.id)?.name||'RACER')+' HAS IT!'):e.kind==='tag'?(e.id===you?'YOU HAVE IT!':e.from===you?'PASS!':(player(e.id)?.name||'RACER')+' HAS IT!'):(player(e.id)?.name||'RACER')+' IS OUT!';flashUntil=t+1450}}
 $('timer').classList.toggle('danger',has||count<=5&&!pre);$('seconds').textContent=pre?Math.max(1,Math.ceil((match.startAt-t)/1000)):count;$('carrier').textContent=pre?'GET READY':match.finished?'FINISHED':transition?'NEXT ROUND':has?'PASS THE BOMB!':(carrier?.name||'RACER')+' HAS IT';
 $('banner').textContent=pre?'GET READY':transition?'PUFF!':t<flashUntil?flash:!mine()?.alive&&!match.finished?'SPECTATING':'';
 if(lastHUD!==signature){lastHUD=signature;$('roster').replaceChildren(...match.cars.map(c=>{const e=document.createElement('div');e.className='racer'+(!c.alive?' out':'')+(c.id===match.carrier?' hot':'')+(c.id===you?' me':'');e.style.setProperty('--car',player(c.id)?.color||'#ccc');e.textContent=(c.id===match.carrier?'● ':'')+(player(c.id)?.name||'RACER');return e}));document.querySelector('.driveControls').hidden=!mine()?.alive||match.finished||transition}
 if(match.finished){if(!resultsAt)resultsAt=t+ELIMINATION_MS;if(t>=resultsAt&&!$('results').open){$('winner').textContent=match.winner===you?'YOU WIN!':(player(match.winner)?.name||'NO RACER')+' WINS!';$('resultCars').replaceChildren(...[...match.cars].sort((a,b)=>(a.place||99)-(b.place||99)).map(c=>{const el=document.createElement('div');el.className='resultLine';el.style.setProperty('--car',player(c.id)?.color||'#aaa');const a=document.createElement('b'),b=document.createElement('span');a.textContent=(c.place||'–')+'. '+(player(c.id)?.name||'RACER');b.textContent=c.passes+' TAG'+(c.passes===1?'':'S');el.append(a,b);return el}));$('continue').disabled=false;$('continue').textContent=online?'RETURN TO LOBBY →':'PLAY AGAIN →';$('results').showModal()}}
}
let camPos=new THREE.Vector3(0,8,-12),camLook=new THREE.Vector3(),lastMap=0,w=0,h=0,cinematicId=null,cinematicShot=-1;
function resize(){const cw=$('view').clientWidth,ch=$('view').clientHeight;if(cw&&ch&&(cw!==w||ch!==h)){w=cw;h=ch;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}}
function minimap(ms){if(ms-lastMap<100)return;lastMap=ms;const c=$('map'),g=c.getContext('2d'),sx=c.width/(X*2+6),sz=c.height/(Z*2+6);g.clearRect(0,0,c.width,c.height);g.strokeStyle='#a0aaad';g.strokeRect(4,4,c.width-8,c.height-8);for(const p of match.cars){if(!p.alive)continue;g.fillStyle=p.id===match.carrier?'#ff5555':p.id===you?'#fff6cb':player(p.id)?.color||'#aaa';g.beginPath();g.arc(c.width/2+p.x*sx,c.height/2-p.z*sz,p.id===match.carrier?5:3.5,0,Math.PI*2);g.fill();if(p.id===you){g.strokeStyle='#fff';g.stroke()}}}
function draw(ms,dt){if(graphicsLost||!match)return;resize();const mineAuth=mine(),mask=input(),out=match.event?.kind==='out'&&now()-match.event.at<ELIMINATION_MS?match.event:null,targetId=out?.id||(mineAuth?.alive?you:match.carrier||match.winner);
 for(const [id,m] of controls)$(id).classList.toggle('active',!!(mask&m));
 if(online&&mineAuth?.alive&&!match.nextAt&&!match.finished){if(!localPose)localPose={...mineAuth};localPose.alive=true;acc+=dt;while(acc>=STEP){acc-=STEP;driveBombCar(localPose,mask,STEP)}const lag=clamp((performance.now()-receivedAt)/1000+.045,0,.15),tx=mineAuth.x+Math.sin(mineAuth.yaw)*mineAuth.speed*lag,tz=mineAuth.z+Math.cos(mineAuth.yaw)*mineAuth.speed*lag,d=Math.hypot(localPose.x-tx,localPose.z-tz),blend=1-Math.exp(-dt*(d>3?8:2.5));localPose.x=lerp(localPose.x,tx,blend);localPose.z=lerp(localPose.z,tz,blend);localPose.yaw+=angle(localPose.yaw,mineAuth.yaw)*Math.min(1,dt*(mask&3?1.5:4));localPose.speed=lerp(localPose.speed,mineAuth.speed,dt*2)}
 for(const c of match.cars){const mesh=carMeshes.get(c.id),shadow=shadows.get(c.id);if(!mesh)continue;if(!c.alive){mesh.visible=false;shadow.visible=false;const age=(now()-(c.outAt||0))/1000;let ghost=ghosts.get(c.id);if(c.outKind==='out'&&age>=.16&&age<2.9){ghost=makeGhost(c.id,mesh);const q=clamp((age-.16)/2.74,0,1);ghost.group.visible=true;ghost.group.position.set(c.x,.3+q*8,c.z);ghost.group.rotation.y=c.yaw+q*.65;ghost.group.scale.setScalar(1+q*.18);ghost.mat.opacity=.70*(1-q*.85);for(let j=0;j<2;j++)ghost.wings[j].rotation.z=(j===0?-1:1)*Math.sin(age*10)*.38}else if(ghost)ghost.group.visible=false;continue}let p=c;if(online){if(c.id===you&&localPose&&!match.nextAt)p=localPose;else{let d=display.get(c.id);if(!d){d={...c};display.set(c.id,d)}const lag=clamp((performance.now()-receivedAt)/1000+.05,0,.18),alpha=1-Math.exp(-dt*12);d.x=lerp(d.x,c.x+Math.sin(c.yaw)*c.speed*lag,alpha);d.z=lerp(d.z,c.z+Math.cos(c.yaw)*c.speed*lag,alpha);d.yaw+=angle(d.yaw,c.yaw)*alpha;d.speed=lerp(d.speed,c.speed,alpha);d.steer=c.steer;p=d}}
 mesh.visible=true;mesh.position.set(p.x,0,p.z);mesh.rotation.y=p.yaw;shadow.visible=true;shadow.position.set(p.x,.04,p.z);shadow.rotation.set(-Math.PI/2,0,-p.yaw);updateVehicleWheels(mesh,dt,{speed:p.speed,steer:p.steer})}
 const hot=carMeshes.get(match.carrier);token.visible=!!hot?.visible;if(token.visible){
 const {phase,pulse,urgency}=bombFusePulse(match,now());
 token.position.set(hot.position.x,2.20+.82*pulse,hot.position.z);token.rotation.y=hot.rotation.y+Math.sin(phase)*.10;token.rotation.z=Math.sin(phase)*.10;
 crateSide.emissiveIntensity=.10+pulse*(.22+.80*urgency);crateTop.emissiveIntensity=.05+pulse*(.15+.62*urgency);
 crateHalo.material.opacity=.12+pulse*.37;
 }
 const event=out,age=event?(now()-event.at)/1000:99;cloud.visible=!!event&&age>=0&&age<1.12;flashBall.visible=!!event&&age<.18;if(flashBall.visible){flashBall.position.set(event.x,.8,event.z);flashBall.scale.setScalar(2+age*10);flashBall.material.opacity=Math.max(0,.86-age*4.5)}
 if(cloud.visible){for(let i=0;i<12;i++){const a=i*Math.PI*2/12,r=.5+age*(2.5+(i%3)*.45);dummy.position.set(event.x+Math.sin(a)*r,.65+age*(1.9+i%4*.25),event.z+Math.cos(a)*r);dummy.scale.setScalar(.45+age*.95+(i%3)*.12);dummy.rotation.set(a,age,.2);dummy.updateMatrix();cloud.setMatrixAt(i,dummy.matrix)}cloud.instanceMatrix.needsUpdate=true;cloudMat.opacity=(1-age/1.12)*.82;cloudMat.color.set(age<.25?0xffaf55:0xc6c6c1)}
 if(match.nextAt&&mineAuth){localPose={...mineAuth};acc=0;clear()}
 
 const follow=carMeshes.get(targetId),p=out?new THREE.Vector3(out.x,0,out.z):follow?.position||new THREE.Vector3(),yaw=out?match.cars.find(c=>c.id===out.id)?.yaw||0:follow?.rotation.y||0;
 const rivals=match.cars.filter(c=>c.alive&&c.id!==you).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 const chase=match.carrier===you? rivals[0]:match.cars.find(c=>c.id===match.carrier);
 $('targetGuide').hidden=!mineAuth?.alive||!chase||match.finished||!!match.nextAt;if(!$('targetGuide').hidden){const dist=Math.hypot(chase.x-p.x,chase.z-p.z);$('targetArrow').style.transform='rotate('+(-angle(yaw,Math.atan2(chase.x-p.x,chase.z-p.z)))+'rad)';$('targetName').textContent=(match.carrier===you?'TAG ':'AVOID ')+(player(chase.id)?.name||'RACER')+' · '+Math.round(dist)+'m'}
 const desired=new THREE.Vector3(p.x-Math.sin(yaw)*10,7.8,p.z-Math.cos(yaw)*10),look=out?new THREE.Vector3(p.x,Math.min(4.5,age*2),p.z):new THREE.Vector3(p.x+Math.sin(yaw)*6,.7,p.z+Math.cos(yaw)*6);if(out){
  // Two original comedic shots: low three-quarter pop, then a sweeping
  // higher reverse angle following the ghost towards the sky.
  const second=age>=.90,shot=second?1:0,a=second?yaw-1.45-(age-.90)*.64:yaw+.62+age*.9;
  const distance=second?8.6:7.8,height=second?4.2+(age-.90)*2.8:2.65+age*.5;
  desired.set(out.x+Math.sin(a)*distance,height,out.z+Math.cos(a)*distance);
  look.set(out.x,second?Math.min(7,.7+age*2.9):.8+age*.7,out.z);
  if(cinematicId!==out.serial||cinematicShot!==shot){camPos.copy(desired);camLook.copy(look);cinematicId=out.serial;cinematicShot=shot}
  else{camPos.lerp(desired,1-Math.exp(-dt*11));camLook.lerp(look,1-Math.exp(-dt*12))}
 }else{camPos.lerp(desired,1-Math.exp(-dt*6));camLook.lerp(look,1-Math.exp(-dt*8));cinematicId=null;cinematicShot=-1}
 camera.position.copy(camPos);camera.lookAt(camLook);minimap(ms);renderer.render(scene,camera)
}
function frame(ms){requestAnimationFrame(frame);if(ms-renderAt<15.3)return;const dt=clamp((ms-renderAt)/1000,0,.07);renderAt=ms;if(!match)return;if(!online&&!graphicsLost){bombInput(match,you,input(),now());advanceBombTag(match,now(),['ai1','ai2','ai3'])}hud();draw(ms,dt)}
watchPartyContext(renderer.domElement,{lost:()=>{graphicsLost=true;clear();$('connection').textContent='Graphics interrupted — recovering…'},restored:()=>{graphicsLost=false;$('connection').textContent='';renderer.setPixelRatio(1)}});
screen=installPartyFullscreen({notice:$('partyRotate'),button:$('partyFullscreen'),hint:$('partyRotateHint'),setupOpen:()=>!online&&(!match||$('setup').open),onChange:clear});
if(online){buildCars();const token=transport.handoffToken?.();transport.attach();transport.completeHandoff?.(token);poll()}else $('setup').showModal();screen.sync();requestAnimationFrame(frame);
