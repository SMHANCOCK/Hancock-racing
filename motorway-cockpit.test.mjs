import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {createVehicleVisual} from './vehicle-roster.js';
import {createMotorwayCockpit,motorwayViewAvailable,motorwayViewFov} from './motorway-cockpit.js';
import {readFileSync} from 'node:fs';

test('motorway cockpit is available only while local player is actively driving and WebGL is available',()=>{
 for(const s of ['run','countdown'])assert.equal(motorwayViewAvailable(s,null,false,false),true);
 for(const s of ['spectate','result','paused','menu'])assert.equal(motorwayViewAvailable(s,null,false,false),false);
 for(const args of [['run','paused',false,false],['run',null,true,false],['run',null,false,true]])assert.equal(motorwayViewAvailable(...args),false);
 assert.equal(motorwayViewFov(.5,false),67);assert.equal(motorwayViewFov(2,false),56);
 for(const a of [.42,.46,.5,.59]){
  const horizontal=2*Math.atan(a*Math.tan(motorwayViewFov(a,true)*Math.PI/360))*180/Math.PI;
  assert.ok(horizontal>=54&&horizontal<59,'portrait road visibility is maintained');
 }
 assert.equal(motorwayViewFov(2,true),76);
});

function element(){return {hidden:false,style:{},attrs:{},children:[],setAttribute(k,v){this.attrs[k]=v},append(...els){this.children.push(...els)}}}
function fakeDoc(){
 const button=element(),hud=element(),body={insertBefore(layer){this.layer=layer},classList:{toggle(){}}};
 return {button,hud,body,createElement:element,getElementById(id){return id==='motorwayCameraToggle'?button:hud}};
}

test('actual selected bonnet and rigid view follow lateral shifts/yaw, one draw, original transform and materials restored',()=>{
 const doc=fakeDoc(),renderer={domElement:{width:393,height:760}};
 const cockpit=createMotorwayCockpit(THREE,renderer,doc);
 const parent=new THREE.Group(),model=createVehicleVisual(THREE,'fiesta','#f8ce25',{}, {animateWheels:true});parent.add(model);
 const camera=new THREE.PerspectiveCamera(67,393/760,.1,500);
 const args={available:true,model,id:'fiesta',camera,dt:1/60,steer:0};
 assert.equal(cockpit.update(args),false);assert.equal(cockpit.mode,'chase');
 assert.equal(cockpit.toggle(true),true);assert.equal(cockpit.update(args),true);
 assert.equal(doc.button.attrs['aria-pressed'],'true');assert.equal(doc.body.layer.hidden,false);
 let first;const initial=model.position.clone(),scale=model.scale.clone(),q=model.quaternion.clone();
 for(let i=0;i<20;i++){
  parent.position.set(i*.12,.015,0);parent.rotation.y=i*.012;
  cockpit.update({...args,steer:i/20});
  let projected;
  cockpit.draw(()=>{
   parent.updateWorldMatrix(true,true);camera.updateMatrixWorld(true);
   projected=model.localToWorld(new THREE.Vector3(0,.67,1.3)).project(camera);
   assert.equal(model.material.clippingPlanes.length,1);
  });
  if(!first)first=projected;
  assert.ok(projected.distanceTo(first)<1e-6,'bonnet cannot slide independently of camera');
  assert.ok(model.position.equals(initial)&&model.scale.equals(scale)&&model.quaternion.equals(q),'draw restores live player object');
  assert.equal(model.material.clippingPlanes,null);
 }
 cockpit.suspend();let draws=0;cockpit.draw(()=>draws++);assert.equal(draws,1);assert.equal(doc.body.layer.hidden,true);assert.equal(doc.button.hidden,true);
 assert.equal(cockpit.update({...args,available:false}),false);
 assert.equal(cockpit.toggle(false),false);
 const fallback=createMotorwayCockpit(THREE,{isCanvas:true},fakeDoc());assert.equal(fallback.toggle(true),false);
});

test('portrait photo is cropped at native ratio and icon-only, camera routing preserves one world render',()=>{
 const html=readFileSync(new URL('./motorway-mayhem.html',import.meta.url),'utf8');
 const css=readFileSync(new URL('./motorway-cockpit.css',import.meta.url),'utf8');
 const inner=html.match(/<button id="motorwayCameraToggle"[^>]+>(.*?)<\/button>/s)?.[1];
 assert.ok(inner?.startsWith('<svg'));assert.match(inner,/M2 4h5l2-3h6l2 3h5v12H2Z/);
 assert.match(html,/onCamera:toggleMotorwayView/);
 assert.match(html,/steer:clamp\(steerVel\/6,-1,1\)/);
 assert.match(html,/motorwayCockpit\.draw\(\(\)=>renderer\.render\(scene,camera\)\)/);
 assert.match(html,/function screen\(name\)\{if\(name\)\{motorwayCockpit\?\.suspend\(\)/);
 assert.match(css,/width:auto;height:82%;bottom:0;top:auto/);
 assert.doesNotMatch(css,/object-fit:fill/);
});
