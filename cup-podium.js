import {ROAD_MAX_LENGTH,ROAD_WORLD_SCALE} from './vehicle-scale.js?v=2';
import {createPodiumSunset,addPodiumGroundConfetti,GOLD_CONFETTI_TONES} from './cup-podium-sunset.js?v=2';
import {createEventCupPodiumArena} from './event-cup-podium-arena.js?v=1';
// Sunset Cup awards ceremony. Everything here is lazy and scoped to its open dialog.
export function podiumPositions(awards){
 const order=[2,1,3],sorted=[...awards].sort((a,b)=>order.indexOf(a.rank)-order.indexOf(b.rank)||String(a.id).localeCompare(String(b.id)));
 return sorted.map((p,i)=>({...p,x:(i-(sorted.length-1)/2)*5.05,height:{1:2.0,2:1.20,3:.78}[p.rank]||.65}));
}
import {cupName,cupBadge,isEventCup} from './event-cup.js?v=2';
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
function styles(){
 if(document.getElementById('cupPodiumStyle'))return;
 const s=make('style');s.id='cupPodiumStyle';s.textContent=`
 .cupPodium{padding:0;border:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;margin:0;background:#1b303c;color:#fff4df;font-family:system-ui,sans-serif;overflow:hidden;isolation:isolate}
 .cupPodium::backdrop{background:#151c20}
 .cupPodiumLoading{position:absolute;inset:0;z-index:5;display:grid;place-content:center;justify-items:center;gap:10px;text-align:center;background:radial-gradient(ellipse at center,#353028,#121b26 75%);color:#fff4dc;padding:20px}
 .cupPodiumLoading[hidden]{display:none}
 .cupPodiumLoading img{width:clamp(74px,24vmin,142px);height:auto}
 .cupPodiumLoading strong{font:italic 900 clamp(22px,6vmin,44px)/1.1 'Hancock Heritage',system-ui,sans-serif}
 .cupPodiumLoading span{font:700 clamp(11px,2.5vmin,16px)/1.3 system-ui,sans-serif;color:#e8d4ae}
 .cupPodiumLoading i{height:5px;width:70px;border-radius:8px;background:#efc65f;animation:podiumLoadingPulse 1s ease-in-out infinite alternate}
 @keyframes podiumLoadingPulse{from{transform:scaleX(.5);opacity:.45}to{transform:scaleX(1);opacity:1}}
 @media(prefers-reduced-motion:reduce){.cupPodiumLoading i{animation:none}}
 .cupPodiumWorld{position:absolute;inset:0;overflow:hidden}
 .cupPodiumWorld>canvas{display:block;width:100%;height:100%}
 .cupPodiumHeader{z-index:2;position:absolute;left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));display:flex;align-items:center;justify-content:space-between;gap:12px;pointer-events:none}
 .cupPodiumBrand{display:flex;align-items:center;gap:10px;text-shadow:0 2px 4px #26313f}
 .cupPodiumBrand>img{width:clamp(48px,10vmin,86px);height:auto}
 .cupPodiumHeading{font:italic 900 clamp(20px,5vmin,48px)/.98 'Hancock Heritage',system-ui,sans-serif;text-transform:uppercase;letter-spacing:-.03em}
 .cupPodiumHeading small{display:block;font:800 clamp(9px,1.8vmin,15px)/1.2 system-ui;letter-spacing:.18em;color:#ffe4a5;margin-bottom:5px}
 .cupPodiumClose{pointer-events:auto;min-height:44px;padding:8px 14px;border:1px solid #fff1d3;border-radius:6px;background:#a72029;color:#fff;font:800 clamp(11px,2vmin,17px)/1.15 system-ui;cursor:pointer;box-shadow:0 3px 12px #0005}
 .cupPodiumLabels{position:absolute;inset:0;pointer-events:none;z-index:1}
 .cupPodiumLabel{position:absolute;transform:translate(-50%,-100%);min-width:76px;max-width:23vw;padding:5px 8px;background:#251f19e8;color:#fff7e4;border:1px solid #e2c27a;border-radius:5px;text-align:center;box-shadow:0 4px 12px #0005;font-weight:900;font-size:clamp(10px,2.4vmin,18px);overflow-wrap:anywhere}
 .cupPodiumLabel small{display:block;font-size:.72em;color:#f7c966}
 .cupPodiumFooter{position:absolute;bottom:max(8px,env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:clamp(9px,1.65vmin,14px);font-weight:800;letter-spacing:.15em;text-shadow:0 2px 4px #000}
 .cupPodiumFallback{position:absolute;inset:16% 4% 9%;display:flex;align-items:flex-end;justify-content:center;gap:clamp(4px,2vw,18px)}
 .cupPodiumFallback article{display:grid;justify-items:center;align-content:end;gap:2px;min-width:0;max-width:29%;width:27%;background:#f3eee1;color:#31291e;border:4px solid #bea15d;border-radius:10px;padding:8px;box-shadow:0 7px 22px #151c2077}
 .cupPodiumFallback canvas{width:100%;height:auto}.cupPodiumFallback img{max-width:65px;width:60%;height:auto}.cupPodiumFallback strong{text-align:center;overflow-wrap:anywhere;font-size:clamp(10px,2vw,18px)}
 .cupPodiumFallback small{font-size:clamp(9px,1.8vw,14px)}
 @media(orientation:portrait){.cupPodiumHeader{align-items:flex-start}.cupPodiumClose{max-width:42vw}.cupPodiumLabel{min-width:50px;padding:4px;font-size:clamp(9px,2.3vw,14px);max-width:26vw}}
 `;document.head.append(s);
}
export async function openCupPodium({awards,you,preview,anchor,onClose,tournament}){
 const badge=cupBadge(tournament),name=cupName(tournament);
 styles();const slots=podiumPositions(awards),dialog=make('dialog','cupPodium');dialog.setAttribute('aria-label',name+' podium ceremony');
 const world=make('div','cupPodiumWorld'),labels=make('div','cupPodiumLabels'),header=make('header','cupPodiumHeader'),brand=make('div','cupPodiumBrand'),logo=make('img'),heading=make('div','cupPodiumHeading'),close=make('button','cupPodiumClose','VIEW FINAL STANDINGS →');
 logo.src=badge;logo.alt=name;heading.append(make('small','','HANCOCK RACING CO.'));heading.append(document.createTextNode('PODIUM CEREMONY'));brand.append(logo,heading);header.append(brand,close);
 const loading=make('div','cupPodiumLoading'),loadingLogo=make('img');loadingLogo.src=badge;loadingLogo.alt=name;loading.setAttribute('role','status');loading.append(loadingLogo,make('strong','','PREPARING THE PODIUM'),make('span','',isEventCup(tournament)?'Loading the bowling alley and winning cars…':'Loading Sunset Raceway and the winning cars…'),make('i'));
 dialog.append(world,labels,header,make('div','cupPodiumFooter',name.toUpperCase()+'  •  CHAMPIONSHIP COMPLETE'),loading);document.body.append(dialog);
 let closed=false,frame=0,renderer=null,scene=null,ro=null,observer=null;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let mediaChanged=null,visibilityChanged=null;
 function dispose(){
  if(closed)return;closed=true;cancelAnimationFrame(frame);ro?.disconnect();observer?.disconnect();if(mediaChanged)reduced.removeEventListener?.('change',mediaChanged);if(visibilityChanged)document.removeEventListener('visibilitychange',visibilityChanged);
  scene?.traverse(o=>{o.geometry?.dispose();if(o.material){const list=Array.isArray(o.material)?o.material:[o.material];for(const m of list){m.map?.dispose();m.dispose()}}});
  renderer?.dispose();renderer?.forceContextLoss();window.removeEventListener('pagehide',dispose);dialog.remove();document.body.classList.remove('cup-podium-open');onClose?.();
 }
 close.onclick=dispose;dialog.addEventListener('cancel',e=>{e.preventDefault();dispose()});dialog.addEventListener('close',dispose);window.addEventListener('pagehide',dispose,{once:true});
 dialog.showModal();document.body.classList.add('cup-podium-open');const loadingStart=performance.now();close.focus();
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));if(closed)return dispose;
 const visible=()=>anchor?.isConnected&&anchor.getClientRects().length>0&&!anchor.closest('[hidden]');
 observer=new MutationObserver(()=>{if(!visible())dispose()});for(let n=anchor;n;n=n.parentElement)observer.observe(n,{childList:true,attributes:true,attributeFilter:['hidden','class','style']});
 function fallback(){
  if(closed)return;world.replaceChildren();labels.replaceChildren();const row=make('div','cupPodiumFallback');
  for(const p of slots){const card=make('article');card.style.minHeight=(p.rank===1?'78%':p.rank===2?'61%':'49%');const trophy=make('img');trophy.src=isEventCup(tournament)?badge:'menu-assets/sunset-cup-'+p.metal+'.svg?v=2';if(isEventCup(tournament))trophy.style.filter=p.rank===1?'none':p.rank===2?'grayscale(1)':'sepia(.8) brightness(.8)';trophy.alt=p.label;
   const v=p.vehicle||preview?.fallback?.(p.id);if(v?.car&&preview?.draw){const canvas=make('canvas');canvas.width=240;canvas.height=140;try{if(preview.draw(canvas,v))card.append(canvas)}catch{}}
   card.append(trophy,make('strong','',p.name+(p.id===you?' (YOU)':'')),make('small','',p.label+' · '+p.points+' PTS'));row.append(card)}
  world.append(row);
 }
 try{
  const [T,{createVehicleVisual,vehicleInfo},{addKartNumberTen,footballKitPaint,footballKitStyle,ONLINE_CHAMPION_SKIN,ONLINE_CHAMPION_BODY,addKartOnlineChampion},{addKartFootballKit},{configureMetallicMaterial}]=await Promise.all([import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js'),import('./vehicle-roster.js?v=43'),import('./champion-livery.js?v=6'),import('./football-team-livery.js?v=3'),import('./metallic-paint.js?v=4')]);if(closed||!visible()){dispose();return dispose}
  renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(1.6,devicePixelRatio||1));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
  world.replaceChildren(renderer.domElement);scene=new T.Scene();scene.background=new T.Color('#e2ac83');scene.fog=new T.Fog('#dba381',65,120);
  const camera=new T.PerspectiveCamera(42,1,.1,360);
  scene.add(new T.HemisphereLight(0xfff2cd,0x668298,2.2));const sun=new T.DirectionalLight(0xffdfac,3);sun.position.set(-10,22,12);scene.add(sun);const rim=new T.DirectionalLight(0xc1e6ff,1.4);rim.position.set(12,8,-12);scene.add(rim);
  const mat=(color,metalness=0,roughness=.7)=>new T.MeshStandardMaterial({color,metalness,roughness,flatShading:true});
  const stone=mat('#d5b89b'),trim=mat('#754e3e'),dark=mat('#333c43'),grass=mat('#526c64'),gold=mat('#f7ce67',.58,.29),red=mat('#b32d36');
  function mesh(g,m,x,y,z,parent=scene){const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
  const manager=new T.LoadingManager();let assetFailure=false;let assetTimer;
  const assetsReady=new Promise(resolve=>{manager.onError=()=>{assetFailure=true};manager.onLoad=()=>{clearTimeout(assetTimer);resolve(!assetFailure)};assetTimer=setTimeout(()=>resolve(false),10000)});
  if(isEventCup(tournament))createEventCupPodiumArena(T,scene,manager);else createPodiumSunset(T,scene,manager);
  const metals={1:gold,2:mat('#b7c2c7',.55,.33),3:mat('#c88b58',.45,.38)};
  function kart(v){const g=new T.Group(),kit=footballKitPaint(v.skin),elite=v.skin===ONLINE_CHAMPION_SKIN,paint=mat(elite?ONLINE_CHAMPION_BODY:kit||(v.skin==='sunset-cup'?'#c69731':v.paintFinish==='gold'?'#d6a72e':v.color||'#ff5a3c')),glass=mat('#b9e9f1'),seat=mat('#313b4b');for(const [w,h,d,x,y,z,m] of [[2.2,.5,3.2,0,.65,0,paint],[1.75,.55,1.5,0,1.08,-.4,paint],[1.35,.3,.75,0,1.43,-.5,glass],[1.3,.5,.55,0,1.1,.75,seat],[2.7,.2,.48,0,.8,1.55,paint],[2.5,.25,.35,0,.65,-1.6,paint]])mesh(new T.BoxGeometry(w,h,d),m,x,y,z,g);for(const x of [-1.18,1.18])for(const z of [-1.04,1.04])mesh(new T.CylinderGeometry(.48,.48,.35,10),dark,x,.49,z,g).rotation.z=Math.PI/2;if(!elite&&['metallic','gold'].includes(v.paintFinish))configureMetallicMaterial(paint,false,v.paintFinish);if(v.skin==='sunset-cup')for(const side of [-1,1])for(const [w,d,y,z] of [[.23,.36,.907,1.12],[.23,.40,.907,-1.31],[.23,.31,.782,-1.60]])mesh(new T.BoxGeometry(w,.012,d),dark,side*.29,y,z,g);if(v.skin==='football-10')addKartNumberTen(T,g);if(kit)addKartFootballKit(T,g,footballKitStyle(v.skin));if(elite)addKartOnlineChampion(T,g);return g}
  const markers=[];
  for(const p of slots){const metal=metals[p.rank],y=p.height,x=p.x;
   mesh(new T.CylinderGeometry(2.45,2.55,y,40),metal,x,y/2+.2,0);mesh(new T.CylinderGeometry(2.57,2.57,.16,40),dark,x,.29,0);mesh(new T.CylinderGeometry(2.48,2.48,.15,40),stone,x,y+.2,0);
   const n=document.createElement('canvas');n.width=n.height=128;const c=n.getContext('2d');c.fillStyle='#292721';c.fillRect(0,0,128,128);c.font='900 88px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff0c9';c.fillText(String(p.rank),64,69);const tex=new T.CanvasTexture(n);mesh(new T.PlaneGeometry(.84,.84),new T.MeshBasicMaterial({map:tex}),x,.2+y*.55,2.61);
   const v=p.vehicle||preview?.fallback?.(p.id),model=v?.car==='original'?kart(v):v?.car?createVehicleVisual(T,v.car,v.color||vehicleInfo(v.car).color,v):null;
   if(model){const bounds=new T.Box3().setFromObject(model),factor=4.0/(ROAD_MAX_LENGTH*ROAD_WORLD_SCALE);model.scale.setScalar(factor);model.position.set(x,y+.3-bounds.min.y*factor,0);model.rotation.y=.12;scene.add(model)}
   const label=make('div','cupPodiumLabel');label.append(make('strong','',p.name+(p.id===you?' (YOU)':'')),make('small','',p.label+' · '+p.points+' PTS'));labels.append(label);markers.push({label,pos:new T.Vector3(x,y+2.55,0)});
  }
  // Original gold cup sculpture, behind rather than obscuring the winning cars.
  const trophy=new T.Group();trophy.position.set(0,0,-5.6);scene.add(trophy);mesh(new T.CylinderGeometry(1.15,1.45,.65,24),dark,0,.45,0,trophy);mesh(new T.CylinderGeometry(.28,.55,1.9,16),gold,0,1.55,0,trophy);mesh(new T.CylinderGeometry(1.55,.49,2.8,24),gold,0,3.25,0,trophy);mesh(new T.TorusGeometry(1.52,.14,10,36),gold,0,4.65,0,trophy).rotation.x=Math.PI/2;for(const sign of [-1,1])mesh(new T.TorusGeometry(.89,.15,9,24),gold,sign*1.48,3.55,0,trophy);
  addPodiumGroundConfetti(T,scene,slots);
  const confetti=[],goldTones=GOLD_CONFETTI_TONES,confettiMesh=new T.InstancedMesh(new T.PlaneGeometry(.12,.24),new T.MeshBasicMaterial({side:T.DoubleSide}),100),dummy=new T.Object3D();confettiMesh.frustumCulled=false;confettiMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(confettiMesh);for(let i=0;i<100;i++){confettiMesh.setColorAt(i,new T.Color(goldTones[i%goldTones.length]));confetti.push({x:Math.sin(i*91.23)*11,z:Math.cos(i*13.7)*8,y:(i*1.39)%10,s:.7+(i%7)*.13})}confettiMesh.instanceColor.needsUpdate=true;let lastDraw=-Infinity;const interval=1000/30;
  function render(now,animate){if(closed)return;if(!visible()){dispose();return}if(document.hidden||animate&&now-lastDraw<interval-1){if(animate)frame=requestAnimationFrame(n=>render(n,true));return}lastDraw=now;const w=world.clientWidth,h=world.clientHeight;if(!w||!h)return;const aspect=w/h;const distance=Math.max(13.5,(slots.length*5.1+1.2)/Math.max(.25,aspect*0.79));const t=animate?now*.00032:.48;camera.position.set(Math.sin(t)*distance*.18,distance*.40,distance);camera.lookAt(0,3.2,0);camera.aspect=aspect;camera.updateProjectionMatrix();for(let i=0;i<confetti.length;i++){const q=confetti[i];dummy.position.set(q.x+Math.sin(t*5+q.y)*.7,((q.y-(animate?now*.001*q.s:0))%10+10)%10+.8,q.z);dummy.rotation.set(t*3+q.y,q.s+t*4,q.x);dummy.updateMatrix();confettiMesh.setMatrixAt(i,dummy.matrix)}confettiMesh.instanceMatrix.needsUpdate=true;renderer.render(scene,camera);for(const m of markers){const q=m.pos.clone().project(camera);m.label.style.left=((q.x*.5+.5)*100)+'%';m.label.style.top=((-q.y*.5+.5)*100)+'%'}if(animate)frame=requestAnimationFrame(n=>render(n,true))}
  function resize(){if(closed)return;renderer.setSize(world.clientWidth,world.clientHeight,false);if(reduced.matches)render(performance.now(),false)}
  if(!await assetsReady)throw Error('Podium scenery unavailable');if(closed||!visible()){dispose();return dispose}
  ro=new ResizeObserver(resize);ro.observe(world);resize();mediaChanged=()=>{cancelAnimationFrame(frame);render(performance.now(),!reduced.matches)};reduced.addEventListener?.('change',mediaChanged);visibilityChanged=()=>{cancelAnimationFrame(frame);if(!document.hidden){lastDraw=-Infinity;render(performance.now(),!reduced.matches)}};document.addEventListener('visibilitychange',visibilityChanged);mediaChanged();
 }catch(e){if(!closed){renderer?.dispose();renderer?.forceContextLoss();renderer=null;fallback()}}
 // Keep the loading cover opaque for at least two seconds, and only reveal
 // after all scenery and the first rendered frame (or the safe fallback).
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,2000-(performance.now()-loadingStart))));
 if(!closed){await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));if(!closed)loading.hidden=true}
 return dispose;
}
