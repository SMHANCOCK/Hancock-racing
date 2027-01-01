// Optional original cockpit camera overlay. These are two composited photo layers,
// not a second 3D scene or an extra mirror render. No network/physics state.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function cockpitWheelAngle(previous,steer,dt){
 const desired=clamp(Number.isFinite(steer)?steer:0,-1,1)*75;
 return previous+(desired-previous)*(1-Math.exp(-clamp(dt,0,.12)*15));
}
export function cockpitActive(mode,{running,paused,finished,falling,celebrating}){
 return mode==='cockpit'&&running&&!paused&&!finished&&!falling&&!celebrating;
}
// Original photorealistic transparent artwork, two composited image layers.
// Each is loaded once; only the wheel's CSS transform changes while driving.
export function createCockpitOverlay(doc=document){
 const layer=doc.createElement('div');layer.id='circuitCockpit';layer.hidden=true;layer.setAttribute('aria-hidden','true');
 const cabin=doc.createElement('img'),wheel=doc.createElement('img');
 cabin.className='cockpit-shell';cabin.alt='';cabin.decoding='async';cabin.draggable=false;
 wheel.className='cockpit-wheel';wheel.id='cockpitWheelSpin';wheel.alt='';wheel.decoding='async';wheel.draggable=false;
 let prepared=false;
 function prepare(){if(prepared)return;prepared=true;cabin.src='menu-assets/cockpit/driver-cabin.webp?v=1';wheel.src='menu-assets/cockpit/wheel.webp?v=1';}
 layer.append(cabin,wheel);
 // Insert behind the unchanged race HUD. No second scene or render pass.
 doc.body.insertBefore(layer,doc.getElementById('hud'));
 let angle=0,last=NaN;
 function draw(a){if(Math.abs(a-last)<.12)return;last=a;wheel.style.transform='translate(-50%,-50%) rotate('+a.toFixed(2)+'deg)';wheel.dataset.angle=a.toFixed(2)}
 draw(0);
 return {layer,prepare,update(active,steer,dt){if(active)prepare();if(layer.hidden===active){layer.hidden=!active;doc.body.classList.toggle('hrc-cockpit-active',active)}if(active){angle=cockpitWheelAngle(angle,steer,dt);draw(angle)}else{angle=0;draw(0)}}};
}
