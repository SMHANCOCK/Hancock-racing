// Only the actual selected car's forward body is drawn in cockpit mode.
// Render-time local clipping preserves the original mesh, paint, decals,
// metallic shader, wheel animation and shadows without adding a render pass.
const CUT=Object.freeze({original:.65,mx5:.60,mini:.74,clio:.74,zx:.74,sport:.72,mr2:.74,estate:.74,fiesta:.76,focus:.74,p406:.73,synergy:.81,galaxy:.80,tiguan:.75,midget:.57,a1:.74,f40:.69,modely:.80,skyline:.73,mclarenf1:.76,etype:.57,countach:.73,porsche911:.68,veyron:.79,db9:.66,shelbygt500:.66,gt40:.70,enzo:.70,chiron:.77,aygo:.78,impreza:.71});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function bonnetCutFraction(id){return CUT[id]??.73}
// Standard cockpit optics are calibrated to the circuit car visual scale.
// Local eye coordinates are unchanged by a mode's physical world scale.
export const COCKPIT_REFERENCE_SCALE=1.155;
export function cockpitBonnetPose(bounds,hoodY,id,scale=COCKPIT_REFERENCE_SCALE){
 const {min,max}=bounds,length=max.z-min.z,width=max.x-min.x;
 const nominal=bonnetCutFraction(id),lowSports=['mclarenf1','enzo','gt40','countach','f40','veyron','chiron'].includes(id),eyeZ=min.z+length*Math.min(nominal-(lowSports?.10:.12),nominal<.64?.45:lowSports?.68:.60);
 const cutZ=min.z+length*nominal;
 // Negative local X is the vehicle's right (the renderer maps blueprint Z
 // to negative X); the centred wheel overlay is seen from this right seat.
 const eyeX=(min.x+max.x)*.5-width*.21;
 const eyeY=Math.max(hoodY+.38/scale,max.y*.84);
 const dist=Math.max(.55,max.z-length*.06-eyeZ);
 // Project the near end of the bonnet around 49–52% screen height so
 // the photographic dashboard masks its clipped rear edge, not the road.
 const down=clamp(Math.atan2(eyeY-hoodY,dist)+Math.atan(.045*Math.tan(76*Math.PI/360)),.025,.30);
 return {cutZ,eyeX,eyeY,eyeZ,lookY:eyeY-Math.tan(down)*24/scale,lookZ:eyeZ+24/scale,hoodY};
}
export function measureCockpitCar(THREE,group,id,excluded=null){
 group.updateWorldMatrix(true,true);
 const inverse=new THREE.Matrix4().copy(group.matrixWorld).invert(),parts=[],bounds=new THREE.Box3(),local=new THREE.Matrix4(),point=new THREE.Vector3();
 group.traverse(m=>{
  if(!m.isMesh||m===excluded||!m.geometry?.attributes?.position)return;
  if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
  const transform=local.multiplyMatrices(inverse,m.matrixWorld).clone(),box=m.geometry.boundingBox.clone().applyMatrix4(transform);
  bounds.union(box);parts.push({m,transform});
 });
 if(bounds.isEmpty())return null;
 const l=bounds.max.z-bounds.min.z,w=bounds.max.x-bounds.min.x;
 let hoodY=-Infinity;
 for(const {m,transform} of parts){
  const a=m.geometry.attributes.position;
  for(let i=0;i<a.count;i++){
   point.fromBufferAttribute(a,i).applyMatrix4(transform);
   const f=(point.z-bounds.min.z)/l;
   if(f>=.83&&f<=.965&&Math.abs(point.x-(bounds.min.x+bounds.max.x)*.5)<w*.37)hoodY=Math.max(hoodY,point.y);
  }
 }
 if(!Number.isFinite(hoodY))hoodY=bounds.max.y*.62;
 const pose=cockpitBonnetPose(bounds,hoodY,id,COCKPIT_REFERENCE_SCALE);
 const materials=[...new Set(parts.flatMap(({m})=>Array.isArray(m.material)?m.material:[m.material]).filter(Boolean))];
 return {bounds,pose,materials,previousPlanes:new Array(materials.length)};
}
export function createCockpitBonnetView(THREE,renderer){
 const cache=new WeakMap(),plane=new THREE.Plane(),rightWindow=new THREE.Plane(),rayA=new THREE.Vector3(),rayB=new THREE.Vector3(),viewMiddle=new THREE.Vector3(),normal=new THREE.Vector3(),cutPoint=new THREE.Vector3(),localEye=new THREE.Vector3(),localLook=new THREE.Vector3(),savedPosition=new THREE.Vector3(),savedScale=new THREE.Vector3(),lateral=new THREE.Vector3(),savedQuaternion=new THREE.Quaternion(),headTurn=new THREE.Quaternion(),planes=[plane],windowPlanes=[plane,rightWindow];
 // Enable plane clipping once; all other materials still have zero planes.
 renderer.localClippingEnabled=true;
 function get(group,id,excluded){
  let entry=cache.get(group);
  if(!entry){entry=measureCockpitCar(THREE,group,id,excluded);if(entry)cache.set(group,entry)}
  return entry;
 }
 function camera(group,id,excluded,target,look){
  const data=get(group,id,excluded);if(!data)return false;
  const p=data.pose;group.updateWorldMatrix(true,false);
  target.copy(localEye.set(p.eyeX,p.eyeY,p.eyeZ).applyMatrix4(group.matrixWorld));
  look.copy(localLook.set(p.eyeX,p.lookY,p.lookZ).applyMatrix4(group.matrixWorld));
  return true;
 }
 function attachCamera(group,id,excluded,view,yawOffset=0){
  if(!camera(group,id,excluded,view.position,localLook))return false;
  // The view and bonnet share the same body transform, including pitch and roll.
  view.up.set(0,1,0).transformDirection(group.matrixWorld);
  if(yawOffset)localLook.sub(view.position).applyAxisAngle(view.up,yawOffset).add(view.position);
  view.lookAt(localLook);
  return true;
 }
 function draw(group,id,excluded,render,camera=null,yawOffset=0){
  const data=get(group,id,excluded);if(!data){render();return}
  group.updateWorldMatrix(true,false);
  // The photo windshield is much wider than the mobile chase projection.
  // Widen only the visible bonnet horizontally about the right-seat viewpoint.
  // Its scale, pose and surfaces are restored before any physics/network tick.
  const canvas=renderer.domElement,aspect=canvas?.height?canvas.width/canvas.height:2.16;
  const widen=clamp(1.23*aspect/2.16,1.00,1.58);
  savedPosition.copy(group.position);savedScale.copy(group.scale);savedQuaternion.copy(group.quaternion);
  lateral.set(data.pose.eyeX*savedScale.x*.52,0,0).applyQuaternion(group.quaternion);
  group.position.add(lateral);group.scale.x*=widen;
  // Ball-look cockpit uses the same framing as circuit. Move only the visible
  // render-time bonnet with the optical yaw around the driver eye, so the
  // dashboard/wheel stay solid and the physical car heading is untouched.
  if(camera&&yawOffset){
   headTurn.setFromAxisAngle(camera.up,yawOffset);
   group.position.sub(camera.position).applyQuaternion(headTurn).add(camera.position);
   group.quaternion.premultiply(headTurn);
  }
  group.updateWorldMatrix(true,true);
  normal.set(0,0,1).transformDirection(group.matrixWorld);
  cutPoint.set(0,0,data.pose.cutZ).applyMatrix4(group.matrixWorld);
  plane.setFromNormalAndCoplanarPoint(normal,cutPoint);
  // Match the inward edge of the photo's right A-pillar. That opaque
  // pillar masks the clip cleanly and no bonnet leaks into the side glass.
  if(camera){
   camera.updateMatrixWorld(true);
   rayA.set(.82,-.10,0).unproject(camera);rayB.set(.72,-.36,0).unproject(camera);
   rightWindow.setFromCoplanarPoints(camera.position,rayA,rayB);
   viewMiddle.set(0,0,0).unproject(camera);
   if(rightWindow.distanceToPoint(viewMiddle)<0)rightWindow.negate();
  }
  const old=data.previousPlanes;for(let i=0;i<data.materials.length;i++)old[i]=data.materials[i].clippingPlanes;
  try{for(const m of data.materials)m.clippingPlanes=camera?windowPlanes:planes;render()}
  finally{
   for(let i=0;i<data.materials.length;i++)data.materials[i].clippingPlanes=old[i];
   group.position.copy(savedPosition);group.scale.copy(savedScale);group.quaternion.copy(savedQuaternion);group.updateWorldMatrix(true,true);
  }
 }
 return {camera,attachCamera,draw,get};
}
