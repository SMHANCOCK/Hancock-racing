// Camera-only motorway view. The two existing cockpit photos are composited
// above the single 3D world render; the actual selected bonnet is clipped
// locally. Nothing changes in the simulation or network protocol.
import {createCockpitBonnetView} from './circuit-bonnet.js?v=2';
import {cockpitWheelAngle} from './circuit-cockpit.js?v=2';

export function motorwayViewAvailable(state,panel,blocked,canvasFallback){
 return (state==='run'||state==='countdown')&&!panel&&!blocked&&!canvasFallback;
}
export function motorwayViewFov(aspect,cockpit=false){
 if(!cockpit)return aspect<.9?67:56;
 // Preserve roughly 57 degrees of horizontal road visibility on phones.
 return aspect<.9?Math.max(83,Math.min(114,2*Math.atan(Math.tan(57*Math.PI/360)/Math.max(.25,aspect))*180/Math.PI)):76;
}
export function createMotorwayCockpit(THREE,renderer,doc=document){
 const button=doc.getElementById('motorwayCameraToggle');
 const layer=doc.createElement('div'),cabin=doc.createElement('img'),wheel=doc.createElement('img');
 layer.id='motorwayCockpit';layer.hidden=true;layer.setAttribute('aria-hidden','true');
 cabin.className='motorway-cabin';wheel.className='motorway-wheel';
 for(const img of [cabin,wheel]){img.alt='';img.draggable=false;img.decoding='async'}
 layer.append(cabin,wheel);doc.body.insertBefore(layer,doc.getElementById('hud'));
 // Only enable clipping in the real WebGL path; the fallback renderer stays
 // in its existing chase presentation.
 const bonnet=renderer.isCanvas?null:createCockpitBonnetView(THREE,renderer);
 let mode='chase',active=false,loaded=false,angle=0,lastAngle=NaN;
 let currentModel=null,currentId=null,view=null,buttonState='';
 function syncButton(available){
  const key=mode+':'+available;if(buttonState===key)return;buttonState=key;
  button.hidden=!available;
  button.setAttribute('aria-pressed',String(mode==='cockpit'&&available));
  const next=mode==='cockpit'?'chase':'cockpit';
  const label='Switch to '+next+' camera';
  button.title=label;button.setAttribute('aria-label',label);
 }
 function show(value){
  if(layer.hidden===value){layer.hidden=!value;doc.body.classList.toggle('motorway-cockpit-active',value)}
 }
 function setFov(camera,value){
  const fov=motorwayViewFov(camera.aspect,value);
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
 }
 function prepare(){
  if(loaded)return;loaded=true;
  cabin.src='menu-assets/cockpit/driver-cabin.webp?v=1';
  wheel.src='menu-assets/cockpit/wheel.webp?v=1';
 }
 function update({available,model,id,camera,steer=0,dt=0}){
  currentModel=model;currentId=id;view=camera;
  active=!!(available&&bonnet&&mode==='cockpit'&&model&&bonnet.attachCamera(model,id,null,camera));
  syncButton(!!(available&&bonnet));show(active);setFov(camera,active);
  if(active){
   // Portrait needs a slightly higher optical eye line: it leaves the
   // bonnet just below the windscreen instead of filling its narrow crop.
   if(camera.aspect<.9)camera.position.addScaledVector(camera.up,.34);
   prepare();angle=cockpitWheelAngle(angle,steer,dt);
   if(!Number.isFinite(lastAngle)||Math.abs(lastAngle-angle)>.12){
    wheel.style.transform='translate(-50%,-50%) rotate('+angle.toFixed(2)+'deg)';lastAngle=angle;
   }
  }else{angle=0;camera.up.set(0,1,0)}
  return active;
 }
 function toggle(available){
  if(!available||!bonnet)return false;
  mode=mode==='chase'?'cockpit':'chase';syncButton(true);return true;
 }
 function suspend(){active=false;currentModel=null;currentId=null;show(false);syncButton(false);angle=0}
 function draw(render){
  if(active&&currentModel&&view){
   // Portrait's optically cropped dashboard has no side pillar near the
   // bonnet. Landscape uses the existing right pillar clipping plane.
   bonnet.draw(currentModel,currentId,null,render,view.aspect<.9?null:view);
  }else render();
 }
 return {update,toggle,suspend,draw,get active(){return active},get mode(){return mode}};
}
