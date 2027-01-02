import {makePartyNameTag,disposePartyNameTag} from './party-name-tag.js?v=1';
import {createBombCueTracker,playTntBeep,playGhostFlight,GHOST_WING_RATE} from './bomb-tag-audio.js?v=3';
import {driverInitials,standingsCarKey} from './live-standings.js?v=1';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {ARENA,BOMB_OBSTACLES,BOMB_PROPS,sampleBombProp,parkAlarmPulse,ELIMINATION_MS,STEP,KEYS,createBombTag,advanceBombTag,bombInput,driveBombCar,bombFusePulse} from './bomb-tag-engine.js?v=7';
import {VEHICLE_ROSTER,vehicleInfo,createVehicleVisual,motorwaySelection,rawVehicleFaces} from './vehicle-roster.js?v=43';
import {accountGarage} from './cup-livery-ui.js?v=29';
import {canSelectVehicle} from './secret-vehicle.js?v=17';
import {readPad} from './game-input.js?v=2';
import {updateVehicleWheels} from './vehicle-wheel-motion.js?v=1';
import {installPartyFullscreen} from './party-fullscreen.js?v=2';
import {disposePartyCar,watchPartyContext} from './party-render-cache.js?v=1';
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
let pending=null;try{if(new URLSearchParams(location.search).get('online')==='1'&&parent!==window&&parent.hancockLANTransport)pending=JSON.parse(sessionStorage.getItem('hancockBombTagRoom')||'null')}catch{}
const online=pending?.room?.track==='bombtag',transport=online?parent.hancockLANTransport:null;
let room=online?pending.room:null,match=online?room.bombtag:null,players=online?[...room.players,...(room.partyBots||[])]:[],you=online?room.you:'you',offset=online?Number(pending.clockOffset)||0:0,leaving=false,busy=false,pollTimer=0,screen=null,keyMask=0,pointerMask=0,graphicsLost=false,renderAt=0,acc=0,localPose=null,lastEscapeUntil=0,receivedAt=performance.now(),lastSerial=-1,flash='',flashUntil=0,lastHUD='',resultsAt=0;
const now=()=>Date.now()+offset,player=id=>players.find(p=>p.id===id),mine=()=>match?.cars.find(c=>c.id===you),allowed=()=>!!(match&&!match.finished&&!match.nextAt&&mine()?.alive&&!screen?.blocked()&&!graphicsLost&&!leaving);
let favourite={};try{favourite=accountGarage()||JSON.parse(localStorage.getItem('hancock-vehicle-test-selection-v1')||'{}')}catch{}
const selected=motorwaySelection(canSelectVehicle(favourite.id)?favourite.id:'fiesta',favourite.color,favourite);
for(const v of VEHICLE_ROSTER){if(v.id==='original'||!canSelectVehicle(v.id))continue;const opt=document.createElement('option');opt.value=v.id;opt.textContent=v.name;$('car').append(opt)}$('car').value=selected.id;
const maskMap={ArrowLeft:1,KeyA:1,ArrowRight:2,KeyD:2,ArrowUp:4,KeyW:4,Space:4,ArrowDown:8,KeyS:8},controls=[['left',1],['right',2],['gas',4],['brake',8]];
function clear(){keyMask=pointerMask=0;for(const [id] of controls)$(id).classList.remove('active')}
function key(e,down){if(!(e.code in maskMap))return;if(down&&!allowed())return;e.preventDefault?.();if(down)keyMask|=maskMap[e.code];else keyMask&=~maskMap[e.code]}
addEventListener('keydown',e=>key(e,true));addEventListener('keyup',e=>key(e,false));addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
for(const [id,m] of controls){const b=$(id);b.addEventListener('pointerdown',e=>{if(!allowed())return;e.preventDefault();b.setPointerCapture?.(e.pointerId);pointerMask|=m});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>{pointerMask&=~m})}
// Same mobile long-press protection as the other party games. Keep
// native selection/editing inside actual form fields, never driving UI.
const textEntry=target=>!!target?.closest?.('input,textarea,select,[contenteditable=true]');
for(const ev of ['selectstart','contextmenu','dragstart'])document.addEventListener(ev,e=>{if(!textEntry(e.target))e.preventDefault()},{capture:true,passive:false});
document.addEventListener('selectionchange',()=>{if(!textEntry(document.activeElement)){const s=window.getSelection?.();if(s?.rangeCount)s.removeAllRanges()}});
for(const ev of ['touchstart','touchmove','touchend','gesturestart','gesturechange'])document.addEventListener(ev,e=>{if(e.target?.closest?.('.driveControls,#view')&&e.cancelable)e.preventDefault()},{capture:true,passive:false});
addEventListener('message',e=>{if(online&&e.origin===location.origin&&e.source===parent&&e.data?.hancockControl){if(e.data.reset)clear();else key({code:e.data.code},!!e.data.down)}});
function input(){if(!allowed())return 0;const p=readPad(Array.from(navigator.getGamepads?.()||[]).find(Boolean));return keyMask|pointerMask|(p.steer>.25?1:p.steer<-.25?2:0)|(p.gas?4:0)|(p.brake?8:0)}
const renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(1.4,devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();const sky=document.createElement('canvas');sky.width=4;sky.height=256;const skyCtx=sky.getContext('2d'),gradient=skyCtx.createLinearGradient(0,0,0,256);gradient.addColorStop(0,'#0a1023');gradient.addColorStop(.52,'#16243c');gradient.addColorStop(.85,'#364159');gradient.addColorStop(1,'#756568');skyCtx.fillStyle=gradient;skyCtx.fillRect(0,0,4,256);const skyTexture=new THREE.CanvasTexture(sky);skyTexture.colorSpace=THREE.SRGBColorSpace;scene.background=skyTexture;scene.fog=new THREE.Fog(0x1c293f,75,150);
const camera=new THREE.PerspectiveCamera(55,1,.2,220);
scene.add(new THREE.HemisphereLight(0xadc5ff,0x9e8262,1.45));const sun=new THREE.DirectionalLight(0xffddae,1.55);sun.position.set(-40,50,-25);scene.add(sun);
const geo=new THREE.BoxGeometry(1,1,1),batches=new Map(),dummy=new THREE.Object3D();
function box(x,y,z,w,h,d,col,em=false){const k=col+':'+em;if(!batches.has(k))batches.set(k,{col,em,items:[]});batches.get(k).items.push([x,y,z,w,h,d])}
function plane(w,h,col,x,y,z){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({color:col,roughness:.92}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);scene.add(m);return m}
// Cheap baked asphalt texture, no costly real-time reflections/shadows.
const asphalt=document.createElement('canvas');asphalt.width=asphalt.height=256;let ctx=asphalt.getContext('2d'),seed=15;const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
ctx.fillStyle='#3d424b';ctx.fillRect(0,0,256,256);for(let i=0;i<10000;i++){const v=38+Math.floor(rand()*28);ctx.fillStyle='rgb('+v+','+(v+2)+','+(v+5)+')';ctx.fillRect(rand()*256,rand()*256,1,1)}
const texture=new THREE.CanvasTexture(asphalt);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(18,12);texture.colorSpace=THREE.SRGBColorSpace;const ground=plane(100,75,0xffffff,0,-.025,0);ground.material.map=texture;
const X=ARENA.x,Z=ARENA.z;
const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;let glowCtx=glowCanvas.getContext('2d'),rad=glowCtx.createRadialGradient(64,64,0,64,64,64);rad.addColorStop(0,'rgba(255,255,255,1)');rad.addColorStop(.20,'rgba(255,255,255,.82)');rad.addColorStop(.55,'rgba(255,255,255,.27)');rad.addColorStop(1,'rgba(255,255,255,0)');glowCtx.fillStyle=rad;glowCtx.fillRect(0,0,128,128);const glowTexture=new THREE.CanvasTexture(glowCanvas);glowTexture.colorSpace=THREE.SRGBColorSpace;
const poolMat=new THREE.MeshBasicMaterial({map:glowTexture,color:0xffc46b,transparent:true,opacity:.43,blending:THREE.AdditiveBlending,depthWrite:false}),poolGeo=new THREE.PlaneGeometry(21,21),lampGlows=new THREE.SpriteMaterial({map:glowTexture,color:0xffd392,transparent:true,opacity:.78,depthWrite:false,blending:THREE.AdditiveBlending}),lampFixtures=[];
function addLamp(x,z,y=8.7,gz=z){const pool=new THREE.Mesh(poolGeo,poolMat);pool.rotation.x=-Math.PI/2;pool.position.set(x,.045,z);scene.add(pool);const glow=new THREE.Sprite(lampGlows);glow.position.set(x,y,gz);glow.scale.set(3.6,3.6,1);scene.add(glow)}

for(const sign of [-1,1]){
 box(sign*(X+.25),.22,0,.5,.44,Z*2+1,0xd2c4ad);box(0,.22,sign*(Z+.25),X*2+1,.44,.5,0xd2c4ad);
 for(let u=-34;u<=34;u+=3.4){box(u,.01,sign*20,.105,.025,8.6,0xc8c3ba)}
 for(let u=-34;u<=34;u+=7){box(u,.01,sign*15.7,3,.026,.10,0xc8c3ba)}
 for(let u=-31;u<=31;u+=20){box(u,.13,sign*28,6,.25,2.5,0x667764);box(u,4.4,sign*27,.15,8.8,.15,0x353d46);box(u,8.8,sign*26.2,.5,.17,1.85,0xffdca0,true)
 addLamp(u,sign*21,8.7,sign*26.2)}
}
for(let x=-30;x<=30;x+=8){box(x,.012,0,3,.026,.12,0xb9b7ad)}
 
 
 for(let x=-32;x<=32;x+=6){box(x,.5,-26.2,.22,1,.22,0xc5a84e);box(x,.71,-26.2,.23,.20,.23,0xece1c1)}
 
// Supermarket facade, illuminated display windows, loading bays and trees outside arena.
box(0,5, -37,92,10,13,0x83786a);box(0,8.5,-29.9,92,1.6,.5,0x353a46);
for(let x=-39;x<=39;x+=6){box(x,3.3,-30.38,4.9,5,.14,0x7898af);box(x,3.35,-30.24,4.6,4.65,.1,0xb3a88f,true);box(x,3.4,-30.13,.13,4.7,.1,0x262c36)}
const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=128;ctx=signCanvas.getContext('2d');ctx.fillStyle='#242c38';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#fff0d2';ctx.font='bold italic 73px Arial';ctx.textAlign='center';ctx.fillText('HANCOCK MARKET',512,88);const signTex=new THREE.CanvasTexture(signCanvas);signTex.colorSpace=THREE.SRGBColorSpace;const signMesh=new THREE.Mesh(new THREE.PlaneGeometry(23,2.85),new THREE.MeshBasicMaterial({map:signTex}));signMesh.position.set(0,7.1,-29.6);scene.add(signMesh);

// Obstacles match the engine's shared collision layout.
const parked=[];
for(const o of BOMB_OBSTACLES){
 if(o.type==='car'){const m=createVehicleVisual(THREE,o.car,o.color,{});if(m){m.position.set(o.x,0,o.z);m.rotation.y=o.yaw;scene.add(m);parked.push({id:o.id,mesh:m})}}
 else if(o.type==='lamp'){box(o.x,.15,o.z,o.w,.30,o.l,0xa4a29b);box(o.x,3.85,o.z,.16,7.7,.16,0x42494e);box(o.x,7.70,o.z,2.9,.13,.15,0x4c5156);for(const side of [-1,1]){box(o.x+side*1.24,7.63,o.z,.56,.14,.42,0xffd39b,true);addLamp(o.x+side*2,o.z,7.7)}}
 else if(o.type==='island'){box(o.x,.18,o.z,o.w,.36,o.l,0xb7b4a1);box(o.x,.37,o.z,o.w-.3,.12,o.l-.3,0x495747);for(let j=-1;j<=1;j++){box(o.x,.76,o.z+j*2.15,o.w-.7,.78,1.8,0x425c43)}}
 else if(o.type==='shelter'){box(o.x,.075,o.z,o.w,.15,o.l,0x777d82);box(o.x,2.35,o.z,o.w+.18,.10,o.l+.25,0x657781);for(const dx of [-1,1])for(const dz of [-1,1])box(o.x+dx*(o.w/2-.1),1.2,o.z+dz*(o.l/2-.1),.13,2.4,.13,0xb7bcbb);
 const glass=new THREE.Mesh(new THREE.BoxGeometry(.06,1.65,o.l-.3),new THREE.MeshStandardMaterial({color:0x779da9,transparent:true,opacity:.35,roughness:.27,depthWrite:false}));glass.position.set(o.x-o.w/2+.12,1.22,o.z);scene.add(glass);const glass2=glass.clone();glass2.position.x=o.x+o.w/2-.12;scene.add(glass2);const rearGlass=new THREE.Mesh(new THREE.BoxGeometry(o.w-.25,1.65,.06),glass.material);rearGlass.position.set(o.x,1.22,o.z+o.l/2-.12);scene.add(rearGlass);for(const y of [.40,1.05,2.05]){for(const side of [-1,1])box(o.x+side*(o.w/2-.1),y,o.z,.07,.07,o.l,0xabb6b9);box(o.x,y,o.z+o.l/2-.1,o.w,.07,.07,0xabb6b9)}box(o.x,2.06,o.z-o.l/2,.94,.29,.13,0xcca847,true);
 }
}
// A pair of lit central perimeter poles for warm light across the chase.
for(const x of [-35,35]){box(x,4.1,0,.16,8.2,.16,0x353d46);box(x,8.3,0,2.0,.17,.4,0xffd49a,true);addLamp(x,0,8.3)}
const propMeshes=new Map(),coneGeometry=new THREE.ConeGeometry(.30,.78,12),coneMat=new THREE.MeshStandardMaterial({color:0xe87526,roughness:.78}),whiteMat=new THREE.MeshStandardMaterial({color:0xeae4d7,roughness:.85}),rubberMat=new THREE.MeshStandardMaterial({color:0x262b31,roughness:1}),metalMat=new THREE.MeshStandardMaterial({color:0x87939d,metalness:.6,roughness:.48}),handleMat=new THREE.MeshStandardMaterial({color:0xb92c39,roughness:.45});
function trolleyMesh(){const g=new THREE.Group();function part(w,h,d,x,y,z,mat){const m=new THREE.Mesh(geo,mat);m.scale.set(w,h,d);m.position.set(x,y,z);g.add(m)}
 part(.61,.07,.88,0,.39,0,metalMat);for(const s of [-1,1]){part(.035,.53,.92,s*.31,.66,0,metalMat);part(.62,.035,.035,0,.91,s*.46,metalMat);part(.62,.035,.035,0,.71,s*.46,metalMat);for(let k=0;k<4;k++)part(.026,.43,.026,s*.31,.65,-.34+k*.22,metalMat);part(.05,.66,.05,s*.29,.34,.37,metalMat)}
 part(.75,.07,.06,0,1.02,-.56,handleMat);for(const x of [-.27,.27])for(const z of [-.33,.33])part(.12,.14,.14,x,.10,z,rubberMat);return g}
for(const prop of BOMB_PROPS){let g;if(prop.type==='trolley')g=trolleyMesh();else{g=new THREE.Group();const cone=new THREE.Mesh(coneGeometry,coneMat);cone.position.y=.41;g.add(cone);const base=new THREE.Mesh(geo,rubberMat);base.scale.set(.76,.075,.76);base.position.y=.04;g.add(base);const band=new THREE.Mesh(new THREE.CylinderGeometry(.135,.193,.13,12),whiteMat);band.position.y=.46;g.add(band)}g.position.set(prop.x,0,prop.z);scene.add(g);propMeshes.set(prop.id,g)}
// Chain-link perimeter: transparent repeating mesh pattern, cheap static
// rails/posts, and dense tall hedging beyond the playing area.
const linkCanvas=document.createElement('canvas');linkCanvas.width=linkCanvas.height=64;const linkCtx=linkCanvas.getContext('2d');linkCtx.strokeStyle='#a2aeb4';linkCtx.lineWidth=2.2;for(let i=-64;i<=128;i+=32){linkCtx.beginPath();linkCtx.moveTo(i,0);linkCtx.lineTo(i+64,64);linkCtx.stroke();linkCtx.beginPath();linkCtx.moveTo(i,0);linkCtx.lineTo(i-64,64);linkCtx.stroke()}
function fence(x,z,length,rot){const tex=new THREE.CanvasTexture(linkCanvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(length/1.15,2.65/1.15);tex.colorSpace=THREE.SRGBColorSpace;const pane=new THREE.Mesh(new THREE.PlaneGeometry(length,2.65),new THREE.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.2,side:THREE.DoubleSide,depthWrite:true}));pane.position.set(x,1.40,z);pane.rotation.y=rot;scene.add(pane);const side=rot!==0;for(let i=-length/2;i<=length/2+.15;i+=3.9){box(x+(side?0:i),1.40,z+(side?i:0),.12,2.8,.12,0x7d8990)}for(const y of [.15,2.70])box(x,y,z,side?.08:length,.07,side?length:.08,0x65727b)}
fence(0,26.7,80,0);fence(-40,0,53.4,Math.PI/2);fence(40,0,53.4,Math.PI/2);fence(0,-44,88,0);
const leafCanvas=document.createElement('canvas');leafCanvas.width=leafCanvas.height=128;const leafCtx=leafCanvas.getContext('2d');leafCtx.fillStyle='#263f2c';leafCtx.fillRect(0,0,128,128);for(let i=0;i<1850;i++){const r=12+Math.floor(rand()*25),g=32+Math.floor(rand()*38),b=19+Math.floor(rand()*15);leafCtx.fillStyle='rgb('+r+','+g+','+b+')';leafCtx.beginPath();leafCtx.ellipse(rand()*128,rand()*128,1.5+rand()*3,1+rand()*1.7,rand()*6.28,0,Math.PI*2);leafCtx.fill()}
const leafTexture=new THREE.CanvasTexture(leafCanvas);leafTexture.wrapS=leafTexture.wrapT=THREE.RepeatWrapping;leafTexture.repeat.set(2,1.5);leafTexture.colorSpace=THREE.SRGBColorSpace;
const hedgeMat=new THREE.MeshStandardMaterial({map:leafTexture,color:0xbbc7ad,roughness:1}),hedgeGeo=new THREE.SphereGeometry(1,10,6),hedge=new THREE.InstancedMesh(hedgeGeo,hedgeMat,180);let hi=0;function hedgeRow(x,z,length,rot){for(let u=-length/2;u<length/2;u+=2.2){const side=rot!==0;dummy.position.set(x+(side?0:u),2.14+rand()*.13,z+(side?u:0));dummy.scale.set(side?1.7:2.1,2.55+rand()*.27,side?2.1:1.65);dummy.rotation.set(0,rand()*.3,0);dummy.updateMatrix();hedge.setMatrixAt(hi++,dummy.matrix)}}
hedgeRow(0,30,84,0);hedgeRow(-43,0,60,Math.PI/2);hedgeRow(43,0,60,Math.PI/2);hedgeRow(0,-47,90,0);hedge.count=hi;hedge.computeBoundingSphere();scene.add(hedge);
// A subtle mist band beyond the hedge. Soft radial transparency is baked,
// not an extra full-screen postprocessing pass.
const mistCanvas=document.createElement('canvas');mistCanvas.width=256;mistCanvas.height=64;const mistCtx=mistCanvas.getContext('2d'),fogGrad=mistCtx.createLinearGradient(0,0,0,64);fogGrad.addColorStop(0,'rgba(155,178,205,0)');fogGrad.addColorStop(.48,'rgba(145,168,190,.7)');fogGrad.addColorStop(1,'rgba(145,168,190,0)');mistCtx.fillStyle=fogGrad;mistCtx.fillRect(0,0,256,64);mistCtx.globalCompositeOperation='destination-in';const edge=mistCtx.createLinearGradient(0,0,256,0);edge.addColorStop(0,'rgba(255,255,255,0)');edge.addColorStop(.16,'rgba(255,255,255,1)');edge.addColorStop(.84,'rgba(255,255,255,1)');edge.addColorStop(1,'rgba(255,255,255,0)');mistCtx.fillStyle=edge;mistCtx.fillRect(0,0,256,64);const mistTexture=new THREE.CanvasTexture(mistCanvas);const mistMat=new THREE.MeshBasicMaterial({map:mistTexture,transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false});
for(const [x,z,rot] of [[0,42,0],[0,-57,0],[-57,0,Math.PI/2],[57,0,Math.PI/2]]){const mist=new THREE.Mesh(new THREE.PlaneGeometry(135,12),mistMat);mist.position.set(x,5,z);mist.rotation.y=rot;scene.add(mist)}
const moonCanvas=document.createElement('canvas');moonCanvas.width=moonCanvas.height=128;const moonCtx=moonCanvas.getContext('2d');moonCtx.fillStyle='#fff7dc';moonCtx.beginPath();moonCtx.arc(64,64,54,0,Math.PI*2);moonCtx.fill();moonCtx.save();moonCtx.beginPath();moonCtx.arc(64,64,54,0,Math.PI*2);moonCtx.clip();for(let i=0;i<23;i++){moonCtx.fillStyle='rgba(132,143,161,.12)';moonCtx.beginPath();moonCtx.ellipse(20+rand()*88,18+rand()*93,3+rand()*15,2+rand()*10,rand()*6,0,Math.PI*2);moonCtx.fill()}moonCtx.restore();const moonTex=new THREE.CanvasTexture(moonCanvas);moonTex.colorSpace=THREE.SRGBColorSpace;const moon=new THREE.Sprite(new THREE.SpriteMaterial({map:moonTex,color:0xfff7e2,fog:false,depthWrite:false}));moon.position.set(75,26,83);moon.scale.set(10,10,1);scene.add(moon);const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color:0xc8dcff,transparent:true,opacity:.27,blending:THREE.AdditiveBlending,fog:false,depthWrite:false}));halo.position.copy(moon.position);halo.scale.set(24,24,1);scene.add(halo);
dummy.rotation.set(0,0,0);
for(const b of batches.values()){const material=new THREE.MeshStandardMaterial({color:b.col,roughness:.85,emissive:b.em?b.col:0,emissiveIntensity:b.em?.45:0});if(b.em&&[0xffdca0,0xffd49a,0xffd39b].includes(b.col))lampFixtures.push({material,base:new THREE.Color(b.col)});const mesh=new THREE.InstancedMesh(geo,material,b.items.length);b.items.forEach(([x,y,z,w,h,d],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});mesh.computeBoundingSphere();scene.add(mesh)}
const headlamps=new Map(),parkedLights=new Map(),beamGeo=new THREE.PlaneGeometry(4.6,9.2);
const beamCanvas=document.createElement('canvas');beamCanvas.width=128;beamCanvas.height=256;const beamCtx=beamCanvas.getContext('2d');const beamGrad=beamCtx.createRadialGradient(64,12,2,64,12,242);beamGrad.addColorStop(0,'rgba(255,255,255,.86)');beamGrad.addColorStop(.25,'rgba(255,255,255,.54)');beamGrad.addColorStop(.56,'rgba(255,255,255,.24)');beamGrad.addColorStop(1,'rgba(255,255,255,0)');beamCtx.fillStyle=beamGrad;beamCtx.beginPath();beamCtx.moveTo(43,4);beamCtx.lineTo(85,4);beamCtx.lineTo(128,255);beamCtx.lineTo(0,255);beamCtx.closePath();beamCtx.fill();beamCtx.globalCompositeOperation='destination-in';const soft=beamCtx.createLinearGradient(0,0,128,0);soft.addColorStop(0,'rgba(255,255,255,0)');soft.addColorStop(.19,'rgba(255,255,255,.7)');soft.addColorStop(.5,'rgba(255,255,255,1)');soft.addColorStop(.81,'rgba(255,255,255,.7)');soft.addColorStop(1,'rgba(255,255,255,0)');beamCtx.fillStyle=soft;beamCtx.fillRect(0,0,128,256);const beamTexture=new THREE.CanvasTexture(beamCanvas);beamTexture.colorSpace=THREE.SRGBColorSpace;
function addCarLights(id,mesh,isParked=false){const group=new THREE.Group(),bb=mesh.geometry.boundingBox,front=bb.max.z,rear=bb.min.z,width=bb.max.x-bb.min.x,lightY=Math.min(.67,bb.max.y*.43);const mat=new THREE.MeshBasicMaterial({map:beamTexture,color:0xf9ead4,transparent:true,opacity:.39,blending:THREE.AdditiveBlending,depthWrite:false});const beam=new THREE.Mesh(beamGeo,mat);beam.rotation.x=-Math.PI/2;beam.position.set(0,.055,front+4.15);group.add(beam);
 const lmat=new THREE.SpriteMaterial({map:glowTexture,color:0xfff4d7,transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}),hazMat=new THREE.SpriteMaterial({map:glowTexture,color:0xffac39,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
 for(const side of [-1,1]){const lamp=new THREE.Sprite(lmat);lamp.position.set(side*width*.36,lightY,front-.10);lamp.scale.set(.62,.46,1);group.add(lamp);
 for(const z of [front-.13,rear+.16]){const hazard=new THREE.Sprite(hazMat);hazard.position.set(side*width*.48,lightY,z);hazard.scale.set(.46,.42,1);group.add(hazard)}}
 let tailMat=null;
 if(isParked){tailMat=new THREE.SpriteMaterial({map:glowTexture,color:0xff3b33,transparent:true,opacity:.92,depthWrite:false,blending:THREE.AdditiveBlending});for(const side of [-1,1]){const tail=new THREE.Sprite(tailMat);tail.position.set(side*width*.40,lightY,rear+.08);tail.scale.set(.48,.36,1);group.add(tail)}}
 scene.add(group);group.visible=!isParked;(isParked?parkedLights:headlamps).set(id,{group,mat,lmat,hazMat,tailMat})}
for(const {id,mesh} of parked)addCarLights(id,mesh,true);
function lightCar(id,mesh,isHot,pulse){const l=headlamps.get(id);if(!l)return;l.group.visible=mesh.visible;l.group.position.copy(mesh.position);l.group.rotation.y=mesh.rotation.y;const red=isHot&&pulse>.36;const col=red?0xff202b:0xffefd5;l.mat.color.set(col);l.lmat.color.set(col);l.mat.opacity=red?.35:.45;l.hazMat.opacity=isHot?pulse*.96:0}
// Last four seconds: the same server-timed fuse pulse drives every lamp.
// Keep a consistent base light so warning flashes never black out the arena.
const normalPool=new THREE.Color(0xffc46b),warnPool=new THREE.Color(0xff623c),normalGlow=new THREE.Color(0xffd392),warnGlow=new THREE.Color(0xff392e);
function updateLampWarning(match,t,pulse){const alert=match.carrier&&t>=match.startAt&&match.deadline-t<=4000&&match.deadline>t?pulse:0;poolMat.color.copy(normalPool).lerp(warnPool,alert*.82);poolMat.opacity=.43+alert*.10;lampGlows.color.copy(normalGlow).lerp(warnGlow,alert*.88);lampGlows.opacity=.78+alert*.16;for(const f of lampFixtures){f.material.color.copy(f.base).lerp(warnGlow,alert*.84);f.material.emissive.copy(f.base).lerp(warnGlow,alert*.85);f.material.emissiveIntensity=.45+alert*.32}}
// Small local, non-musical horn chirp. The shared alarm phase controls it;
// audio only starts following a player gesture and nearby cars are louder.
let alarmAudio=null,lastBeepAt=0;const alarmBeeps=new Map(),bombCues=createBombCueTracker();
function unlockAlarmAudio(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!alarmAudio)alarmAudio=new AC();if(alarmAudio.state==='suspended')alarmAudio.resume().catch(()=>{})}catch{}}
addEventListener('pointerdown',unlockAlarmAudio,{once:true,capture:true});addEventListener('keydown',unlockAlarmAudio,{once:true,capture:true});
function playAlarmChirp(distance){if(alarmAudio?.state!=='running'||performance.now()-lastBeepAt<110||distance>35)return;lastBeepAt=performance.now();
 const t=alarmAudio.currentTime,g=alarmAudio.createGain(),v=.040*Math.max(.08,1-distance/38);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.018);g.gain.setValueAtTime(v,t+.115);g.gain.exponentialRampToValueAtTime(.0001,t+.19);g.connect(alarmAudio.destination);
 for(const hz of [420,510]){const o=alarmAudio.createOscillator();o.type='triangle';o.frequency.setValueAtTime(hz,t);o.connect(g);o.start(t);o.stop(t+.20);o.onended=()=>o.disconnect()}setTimeout(()=>g.disconnect(),280);
}
function updateBombSounds(match,t){
 const cues=bombCues.sample(match,t);
 if(document.hidden||alarmAudio?.state!=='running')return;
 for(const cue of cues){
  if(cue.kind==='ghost'){playGhostFlight(alarmAudio,.87,cue.age);continue}
  const p=mine(),holder=match.cars.find(c=>c.id===cue.carrier),dist=p&&holder?Math.hypot(p.x-holder.x,p.z-holder.z):0;
  const volume=cue.carrier===you?1:Math.max(.28,1-dist/85);
  playTntBeep(alarmAudio,cue.urgency,volume);
 }
}
function updateParkedAlarms(match,t){
 for(const {id,mesh} of parked){const l=parkedLights.get(id),a=parkAlarmPulse(match,id,t);if(!l)continue;l.group.visible=a.active&&a.on;
 if(l.group.visible){l.group.position.copy(mesh.position);l.group.rotation.y=mesh.rotation.y;l.mat.color.set(0xffefd5);l.mat.opacity=.36;l.lmat.color.set(0xffefd5);l.hazMat.opacity=.95;
  const key=a.at+':'+a.phase;if(alarmBeeps.get(id)!==key){alarmBeeps.set(id,key);const p=mine();if(p)playAlarmChirp(Math.hypot(p.x-mesh.position.x,p.z-mesh.position.z))}}
 else if(!a.active)alarmBeeps.delete(id);
 }
}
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
// Wide, swept-back angel wings mounted above the roof line. Each wing
// lies almost horizontally at rest and flaps about its own root.
const wingShape=new THREE.Shape();wingShape.moveTo(0,0);
wingShape.bezierCurveTo(.38,.17,.84,.47,1.35,.77);wingShape.quadraticCurveTo(1.87,1.10,2.28,.90);
wingShape.quadraticCurveTo(2.19,.56,1.78,.41);wingShape.quadraticCurveTo(2.02,.36,1.91,.18);wingShape.quadraticCurveTo(1.79,.04,1.42,.02);
wingShape.quadraticCurveTo(1.61,-.13,1.31,-.24);wingShape.quadraticCurveTo(1.08,-.30,.88,-.18);wingShape.quadraticCurveTo(.92,-.36,.63,-.31);wingShape.quadraticCurveTo(.25,-.23,0,0);
const wingGeo=new THREE.ExtrudeGeometry(wingShape,{depth:.045,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:1,steps:1,curveSegments:12}),wingMaterial=new THREE.MeshBasicMaterial({color:0xfff7dd,transparent:true,opacity:.78,side:THREE.DoubleSide,depthWrite:false});
const veinGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(.25,0,.025),new THREE.Vector3(1.73,.53,.025),new THREE.Vector3(.40,-.06,.025),new THREE.Vector3(1.50,.05,.025),new THREE.Vector3(.30,-.13,.025),new THREE.Vector3(1.0,-.13,.025)]),veinMaterial=new THREE.LineBasicMaterial({color:0xe2cfab,transparent:true,opacity:.60,depthWrite:false});
function makeGhost(id,mesh){let ghost=ghosts.get(id);if(ghost)return ghost;const group=new THREE.Group(),mat=new THREE.MeshBasicMaterial({color:0xc9f2ff,vertexColors:true,transparent:true,opacity:.62,depthWrite:false,side:THREE.DoubleSide});const body=new THREE.Mesh(mesh.geometry,mat);group.add(body);
 const wings=[];for(const side of [-1,1]){const pivot=new THREE.Group();pivot.position.set(side*.68,1.13,-.15);const w=new THREE.Group(),surface=new THREE.Mesh(wingGeo,wingMaterial),veins=new THREE.LineSegments(veinGeo,veinMaterial);w.add(surface,veins);w.rotation.x=-Math.PI*.30;w.scale.x=side;pivot.add(w);group.add(pivot);wings.push(pivot)}
 scene.add(group);ghost={group,mat,wings};ghosts.set(id,ghost);return ghost;
}
const nameTags=new Map();
function buildCars(){for(const tag of nameTags.values())disposePartyNameTag(tag);nameTags.clear();for(const l of headlamps.values()){scene.remove(l.group);l.mat.dispose();l.lmat.dispose();l.hazMat.dispose()}headlamps.clear();for(const ghost of ghosts.values()){scene.remove(ghost.group);ghost.mat.dispose()}ghosts.clear();for(const mesh of carMeshes.values()){scene.remove(mesh);disposePartyCar(mesh)}for(const mesh of shadows.values())scene.remove(mesh);carMeshes.clear();shadows.clear();display.clear();
for(const p of players){const mesh=createVehicleVisual(THREE,p.car,p.color,p,{animateWheels:true});if(mesh){scene.add(mesh);carMeshes.set(p.id,mesh);addCarLights(p.id,mesh);if(p.id!==you){const tag=makePartyNameTag(THREE,p.name);tag.visible=false;scene.add(tag);nameTags.set(p.id,tag)}}const shadow=new THREE.Mesh(shadowGeo,shadowMat);shadow.rotation.x=-Math.PI*.30;shadow.scale.set(1.15,2.1,1);scene.add(shadow);shadows.set(p.id,shadow)}
}
function localStart(){alarmBeeps.clear();bombCues.reset();const id=$('car').value||selected.id,q=motorwaySelection(id,id===selected.id?selected.color:vehicleInfo(id).color,id===selected.id?selected:{});
 players=[{...q,id:you,car:q.id,name:'YOU'},{id:'ai1',name:'MINI AI',car:'mini',color:'#d83442'},{id:'ai2',name:'MONDEO AI',car:'sport',color:'#1f2734'},{id:'ai3',name:'CLIO AI',car:'clio',color:'#f2cd32'}];
 match=createBombTag(players,now()+3000,Math.floor(Math.random()*9999));lastSerial=-1;localPose=null;lastEscapeUntil=0;resultsAt=0;flash='';flashUntil=0;lastHUD='';clear();buildCars();if($('setup').open)$('setup').close();if($('results').open)$('results').close();screen.sync()}
$('play').onclick=()=>{screen.request();localStart()};
function consume(r){if(leaving)return;if(r.phase==='lobby'){returnLobby(r);return}if(r.track!=='bombtag'||!r.bombtag)throw Error('Bomb Tag room changed.');room=r;match=r.bombtag;receivedAt=performance.now();const c=mine();if(!localPose&&c)localPose={...c};if(c&&(c.protectedUntil||0)>lastEscapeUntil){lastEscapeUntil=c.protectedUntil;localPose={...c};acc=0}$('connection').textContent=''}
async function poll(){if(!online||leaving||busy)return;busy=true;const began=Date.now();try{const r=await transport.racePoll({round:room.round,bombInput:input(),compactRace:1});const rtt=Date.now()-began;if(Number.isFinite(r.serverTime)&&rtt<1000)offset=lerp(offset,r.serverTime-(began+Date.now())/2,.12);consume(r)}catch(e){$('connection').textContent='Reconnecting…';clear()}finally{busy=false;if(!leaving)pollTimer=setTimeout(poll,match?.finished?250:65)}}
function returnLobby(r){if(leaving)return;leaving=true;clearTimeout(pollTimer);const track=pending.returnTrack||'sunset';sessionStorage.setItem('hancockLanPendingRace',JSON.stringify({action:'rematch',data:{track,laps:r.laps,code:r.code,you:r.you,clockOffset:offset,fromMotorway:true}}));sessionStorage.removeItem('hancockBombTagRoom');transport.suspend('RETURNING TO RACE LOBBY');const url=new URL('index.html',location.href);url.searchParams.set('embedded','1');url.searchParams.set('v','19248');url.searchParams.set('track',track);location.assign(url.href)}
async function leave(){if(!online){location.assign('play.html');return}if(!match?.finished&&!confirm('Leave the Bomb Tag match?'))return;leaving=true;clearTimeout(pollTimer);try{await transport.request('leave')}catch{}transport.close();sessionStorage.removeItem('hancockBombTagRoom');parent.location.assign(new URL('play.html',location.href).href)}
$('exit').onclick=leave;$('home').onclick=e=>{if(online){e.preventDefault();leave()}};
$('continue').onclick=async()=>{if(!online){screen.request();localStart();return}$('continue').disabled=true;try{consume(await transport.request('continue'));$('continue').textContent='WAITING FOR RACERS…'}catch(e){$('continue').disabled=false;$('connection').textContent=e.message}};
for(const d of [$('setup'),$('results')])d.addEventListener('cancel',e=>e.preventDefault());
// Same three-quarter 2D model projection as the other party result screens.
// Draw once using the actual winning paint/livery; no extra WebGL context.
function paintWinnerCar(canvas,p){
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);if(!p)return;
 const faces=rawVehicleFaces(p.car,p.color,p),yaw=-1.02,sy=Math.sin(yaw),cy=Math.cos(yaw),se=.36,ce=Math.sqrt(1-se*se),rows=[];
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const f of faces){if(!f.p||f.p.length<3||typeof f.c!=='string')continue;
  const pts=f.p.map(p=>{const x=-p[2],y=p[1],z=p[0],r=x*sy+z*cy,u=x*cy-z*sy,v=y*ce-r*se,d=y*se+r*ce;minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);return [u,v,d]});
  rows.push({pts,depth:pts.reduce((sum,p)=>sum+p[2],0)/pts.length,color:f.c});
 }
 if(!rows.length)return;const w=canvas.width,h=canvas.height,scale=Math.min(w*.94/(maxX-minX),h*.92/(maxY-minY)),mx=(minX+maxX)/2,my=(minY+maxY)/2;rows.sort((a,b)=>a.depth-b.depth);
 for(const r of rows){ctx.beginPath();r.pts.forEach((p,i)=>{const x=w/2+(p[0]-mx)*scale,y=h/2-(p[1]-my)*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=r.color;ctx.fill();ctx.strokeStyle=r.color;ctx.lineWidth=.5;ctx.stroke()}
 canvas.setAttribute('aria-label',vehicleInfo(p.car).name+' winning car preview');
}
function showBombResults(){
 const winner=player(match.winner),c=match.cars.find(p=>p.id===match.winner);
 $('winner').textContent=match.winner===you?'YOU WIN!':winner?'WINNER!':'MATCH COMPLETE';
 $('resultHero').hidden=!winner;
 if(winner){$('winnerName').textContent=winner.name;$('winnerModel').textContent=vehicleInfo(winner.car).name;$('winnerTags').textContent=(c?.passes||0)+' TAG'+(c?.passes===1?'':'S');paintWinnerCar($('winnerCar'),winner)}
 $('resultCars').replaceChildren(...[...match.cars].sort((a,b)=>(a.place||99)-(b.place||99)).map(c=>{const el=document.createElement('div');el.className='resultLine';el.style.setProperty('--car',player(c.id)?.color||'#aaa');const a=document.createElement('b'),b=document.createElement('span');a.textContent=(c.place||'–')+'. '+(player(c.id)?.name||'RACER');b.textContent=c.passes+' TAG'+(c.passes===1?'':'S');el.append(a,b);return el}));
 $('continue').disabled=false;$('continue').textContent=online?'RETURN TO LOBBY →':'PLAY AGAIN →';$('results').showModal()
}
const rosterArtJobs=new Map();let rosterArtFrame=0;
function pumpRosterArt(){if(rosterArtFrame||!rosterArtJobs.size)return;rosterArtFrame=requestAnimationFrame(()=>{rosterArtFrame=0;const [id,job]=rosterArtJobs.entries().next().value||[];if(job){rosterArtJobs.delete(id);if(job.canvas.isConnected&&job.canvas.dataset.carKey!==job.key){paintWinnerCar(job.canvas,job.p);job.canvas.dataset.carKey=job.key}}pumpRosterArt()})}
function queueRosterArt(id,canvas,p){if(!p)return;const key=standingsCarKey(p);if(canvas.dataset.carKey===key||rosterArtJobs.get(id)?.key===key)return;rosterArtJobs.set(id,{canvas,p,key});pumpRosterArt()}
function hud(){if(!match)return;const t=now(),carrier=player(match.carrier),has=match.carrier===you,transition=!!match.nextAt,count=Math.ceil(Math.max(0,(transition?match.nextAt:match.deadline)-t)/1000),pre=t<match.startAt,signature=[match.serial,match.finished,match.carrier,pre,mine()?.alive].join('|');
 if(lastSerial!==match.serial){lastSerial=match.serial;const e=match.event;if(e){flash=e.kind==='new'?(e.id===you?'YOU HAVE IT!':(player(e.id)?.name||'RACER')+' HAS IT!'):e.kind==='tag'?(e.id===you?'YOU HAVE IT!':e.from===you?'PASS! BOOST!':(player(e.id)?.name||'RACER')+' HAS IT!'):(player(e.id)?.name||'RACER')+' IS OUT!';flashUntil=t+1450}}
 $('timer').classList.toggle('danger',has||count<=5&&!pre);$('seconds').textContent=pre?Math.max(1,Math.ceil((match.startAt-t)/1000)):count;$('carrier').textContent=pre?'GET READY':match.finished?'FINISHED':transition?'NEXT ROUND':has?'PASS THE BOMB!':(carrier?.name||'RACER')+' HAS IT';
 $('banner').textContent=pre?'GET READY':transition?'PUFF!':t<flashUntil?flash:!mine()?.alive&&!match.finished?'SPECTATING':'';
 if(lastHUD!==signature){lastHUD=signature;const roster=$('roster'),oldRows=new Map([...roster.children].map(e=>[e.dataset.id,{e,top:e.getBoundingClientRect().top}]));const sorted=[...match.cars].sort((a,b)=>Number(b.alive)-Number(a.alive)||(a.alive?a.slot-b.slot:(a.place??99)-(b.place??99)));
 for(const c of sorted){
  const e=oldRows.get(c.id)?.e||document.createElement('div'),p=player(c.id);e.dataset.id=c.id;e.className='racer'+(!c.alive?' out':'')+(c.id===match.carrier?' hot':'')+(c.id===you?' me':'');e.style.setProperty('--car',p?.color||'#ccc');
  if(!e.querySelector('.racerCar'))e.innerHTML='<span class="racerMarker" aria-hidden="true">●</span><span class="racerName"></span><canvas class="racerCar" width="108" height="64" aria-hidden="true"></canvas><span class="skull" aria-label="Eliminated"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a9 9 0 0 0-9 9c0 3.4 1.9 6 5 7.4V22h8v-3.6c3.1-1.4 5-4 5-7.4a9 9 0 0 0-9-9Zm-4 12a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Zm8 0a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Zm-5.5 3 1.5-2.3 1.5 2.3h-3Z"/></svg></span>';
  const name=p?.name||'RACER';e.querySelector('.racerName').textContent=c.id===you?'YOU':driverInitials(online?name:name.replace(/\s+AI$/i,''));e.querySelector('.racerMarker').style.visibility=c.id===match.carrier?'visible':'hidden';e.querySelector('.skull').hidden=c.alive;e.setAttribute('aria-label',name+(c.id===match.carrier?', carrying bomb':'')+(!c.alive?', eliminated':''));e.title=name;
  roster.append(e);queueRosterArt(c.id,e.querySelector('.racerCar'),p)
 }
 for(const [id,{e,top}] of oldRows){if(!sorted.some(c=>c.id===id)){e.remove();continue}const dy=top-e.getBoundingClientRect().top;if(Math.abs(dy)>1)e.animate?.([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:270,easing:'ease-out'})}
 document.querySelector('.driveControls').hidden=!mine()?.alive||match.finished||transition}
 if(match.finished){if(!resultsAt)resultsAt=t+ELIMINATION_MS;if(t>=resultsAt&&!$('results').open)showBombResults()}
}
let camPos=new THREE.Vector3(0,8,-12),camLook=new THREE.Vector3(),lastMap=0,w=0,h=0,cinematicId=null,cinematicShot=-1;
function resize(){const cw=$('view').clientWidth,ch=$('view').clientHeight;if(cw&&ch&&(cw!==w||ch!==h)){w=cw;h=ch;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}}
function minimap(ms){if(ms-lastMap<100)return;lastMap=ms;const c=$('map'),g=c.getContext('2d'),sx=c.width/(X*2+6),sz=c.height/(Z*2+6);g.clearRect(0,0,c.width,c.height);g.strokeStyle='#a0aaad';g.strokeRect(4,4,c.width-8,c.height-8);for(const p of match.cars){if(!p.alive)continue;g.fillStyle=p.id===match.carrier?'#ff5555':p.id===you?'#fff6cb':player(p.id)?.color||'#aaa';g.beginPath();g.arc(c.width/2+p.x*sx,c.height/2-p.z*sz,p.id===match.carrier?5:3.5,0,Math.PI*2);g.fill();if(p.id===you){g.strokeStyle='#fff';g.stroke()}}}
function draw(ms,dt){if(graphicsLost||!match)return;resize();const mineAuth=mine(),mask=input(),out=match.event?.kind==='out'&&now()-match.event.at<ELIMINATION_MS?match.event:null,targetId=out?.id||(mineAuth?.alive?you:match.carrier||match.winner);
 for(const [id,m] of controls)$(id).classList.toggle('active',!!(mask&m));
 if(online&&mineAuth?.alive&&!match.nextAt&&!match.finished&&now()>=match.startAt){if(!localPose)localPose={...mineAuth};localPose.alive=true;acc+=dt;while(acc>=STEP){acc-=STEP;driveBombCar(localPose,mask,STEP)}const lag=clamp((performance.now()-receivedAt)/1000+.045,0,.15),tx=mineAuth.x+Math.sin(mineAuth.yaw)*mineAuth.speed*lag,tz=mineAuth.z+Math.cos(mineAuth.yaw)*mineAuth.speed*lag,d=Math.hypot(localPose.x-tx,localPose.z-tz),blend=1-Math.exp(-dt*(d>3?8:2.5));localPose.x=lerp(localPose.x,tx,blend);localPose.z=lerp(localPose.z,tz,blend);localPose.yaw+=angle(localPose.yaw,mineAuth.yaw)*Math.min(1,dt*(mask&3?1.5:4));localPose.speed=lerp(localPose.speed,mineAuth.speed,dt*2)}
 for(const c of match.cars){const mesh=carMeshes.get(c.id),shadow=shadows.get(c.id);if(!mesh)continue;if(!c.alive){mesh.visible=false;shadow.visible=false;const tag=nameTags.get(c.id);if(tag)tag.visible=false;const age=(now()-(c.outAt||0))/1000;let ghost=ghosts.get(c.id);if(c.outKind==='out'&&age>=.16&&age<2.9){ghost=makeGhost(c.id,mesh);const q=clamp((age-.16)/2.74,0,1);ghost.group.visible=true;ghost.group.position.set(c.x,.3+q*8,c.z);ghost.group.rotation.y=c.yaw+q*.65;ghost.group.scale.setScalar(1+q*.18);ghost.mat.opacity=.70*(1-q*.85);for(let j=0;j<2;j++)ghost.wings[j].rotation.z=(j===0?-1:1)*(.45+Math.sin(age*GHOST_WING_RATE)*.55)}else if(ghost)ghost.group.visible=false;continue}let p=c;if(online){if(c.id===you&&localPose&&!match.nextAt)p=localPose;else{let d=display.get(c.id);if(!d){d={...c};display.set(c.id,d)}const lag=clamp((performance.now()-receivedAt)/1000+.05,0,.18),alpha=1-Math.exp(-dt*12);d.x=lerp(d.x,c.x+Math.sin(c.yaw)*c.speed*lag,alpha);d.z=lerp(d.z,c.z+Math.cos(c.yaw)*c.speed*lag,alpha);d.yaw+=angle(d.yaw,c.yaw)*alpha;d.speed=lerp(d.speed,c.speed,alpha);d.steer=c.steer;p=d}}
 mesh.visible=true;mesh.position.set(p.x,0,p.z);mesh.rotation.y=p.yaw;const tag=nameTags.get(c.id);if(tag){tag.position.set(p.x,c.id===match.carrier?3.65:2.5,p.z);tag.visible=!match.finished&&!out&&mesh.position.distanceToSquared(camera.position)<70*70}shadow.visible=true;shadow.position.set(p.x,.04,p.z);shadow.rotation.set(-Math.PI/2,0,-p.yaw);updateVehicleWheels(mesh,dt,{speed:p.speed,steer:p.steer})}
 const hot=carMeshes.get(match.carrier);token.visible=!!hot?.visible;if(token.visible){
 const {phase,pulse,urgency}=bombFusePulse(match,now());
 token.position.set(hot.position.x,2.20+.82*pulse,hot.position.z);token.rotation.y=hot.rotation.y+Math.sin(phase)*.10;token.rotation.z=Math.sin(phase)*.10;
 crateSide.emissiveIntensity=.10+pulse*(.22+.80*urgency);crateTop.emissiveIntensity=.05+pulse*(.15+.62*urgency);
 crateHalo.material.opacity=.12+pulse*.37;
 }
 const event=out,age=event?(now()-event.at)/1000:99;cloud.visible=!!event&&age>=0&&age<1.12;flashBall.visible=!!event&&age<.18;if(flashBall.visible){flashBall.position.set(event.x,.8,event.z);flashBall.scale.setScalar(2+age*10);flashBall.material.opacity=Math.max(0,.86-age*4.5)}
 if(cloud.visible){for(let i=0;i<12;i++){const a=i*Math.PI*2/12,r=.5+age*(2.5+(i%3)*.45);dummy.position.set(event.x+Math.sin(a)*r,.65+age*(1.9+i%4*.25),event.z+Math.cos(a)*r);dummy.scale.setScalar(.45+age*.95+(i%3)*.12);dummy.rotation.set(a,age,.2);dummy.updateMatrix();cloud.setMatrixAt(i,dummy.matrix)}cloud.instanceMatrix.needsUpdate=true;cloudMat.opacity=(1-age/1.12)*.82;cloudMat.color.set(age<.25?0xffaf55:0xc6c6c1)}
 if(match.nextAt&&mineAuth){localPose={...mineAuth};acc=0;clear()}
 
 const fusePulse=match.carrier?bombFusePulse(match,now()).pulse:0;updateLampWarning(match,now(),fusePulse);updateParkedAlarms(match,now());updateBombSounds(match,now());for(const [id,mesh] of carMeshes)lightCar(id,mesh,id===match.carrier,fusePulse);
 for(const prop of BOMB_PROPS){const mesh=propMeshes.get(prop.id),k=match.knocks?.find(k=>k.id===prop.id),q=sampleBombProp(prop,k,now());mesh.position.set(q.x,q.y,q.z);mesh.rotation.set(q.tilt,q.yaw,q.roll)}
 
 const follow=carMeshes.get(targetId),p=out?new THREE.Vector3(out.x,0,out.z):follow?.position||new THREE.Vector3(),yaw=out?match.cars.find(c=>c.id===out.id)?.yaw||0:follow?.rotation.y||0;
 const rivals=match.cars.filter(c=>c.alive&&c.id!==you).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 const chase=match.carrier===you? rivals[0]:match.cars.find(c=>c.id===match.carrier);
 $('targetGuide').hidden=!mineAuth?.alive||!chase||match.finished||!!match.nextAt;if(!$('targetGuide').hidden){const dist=Math.hypot(chase.x-p.x,chase.z-p.z);$('targetArrow').style.transform='rotate('+(-angle(yaw,Math.atan2(chase.x-p.x,chase.z-p.z)))+'rad)';$('targetName').textContent=(match.carrier===you?'TAG ':'AVOID ')+(player(chase.id)?.name||'RACER')+' · '+Math.round(dist)+'m'}
 const desired=new THREE.Vector3(p.x-Math.sin(yaw)*10,7.8,p.z-Math.cos(yaw)*10),look=out?new THREE.Vector3(p.x,Math.min(4.5,age*2),p.z):new THREE.Vector3(p.x+Math.sin(yaw)*6,.7,p.z+Math.cos(yaw)*6);if(out){
  // Two original comedic shots: low three-quarter pop, then a sweeping
  // higher reverse angle following the ghost towards the sky.
  const second=age>=.90,shot=second?1:0,a=second?yaw+Math.PI+.48-(age-.90)*.45:yaw+.45+age*.42;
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
const updateHeader=()=>{const r=document.querySelector('header')?.getBoundingClientRect();if(r)document.documentElement.style.setProperty('--hud-top',Math.ceil(r.bottom+8)+'px')};
 new ResizeObserver(updateHeader).observe(document.querySelector('header'));addEventListener('resize',updateHeader);updateHeader();
screen=installPartyFullscreen({notice:$('partyRotate'),button:$('partyFullscreen'),hint:$('partyRotateHint'),setupOpen:()=>!online&&(!match||$('setup').open),onChange:clear});
if(online){buildCars();const token=transport.handoffToken?.();transport.attach();transport.completeHandoff?.(token);poll()}else $('setup').showModal();screen.sync();requestAnimationFrame(frame);
