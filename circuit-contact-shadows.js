// Soft baked ground occlusion: one static batch and one dynamic batch. No
// shadow render, shader sampling loop, extra lights or per-frame allocations.
// All coordinates are visual only; scene collisions and vehicle poses stay unchanged.
const SIZE=64,subdivisions=2,verticesPerStamp=(subdivisions+1)**2,indicesPerStamp=subdivisions**2*6;
export function makeContactShadowTexture(THREE){
 const pixels=new Uint8Array(SIZE*SIZE*4);
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  // A gently rounded rectangular core and feathered penumbra. Exactly
  // transparent texture edges prevent visible seams around a projected stamp.
  const u=Math.abs((x/(SIZE-1))*2-1),v=Math.abs((y/(SIZE-1))*2-1);
  const r=Math.sqrt(u*u+v*v),core=Math.max(u,v)*.55+r*.45;
  const t=Math.min(1,Math.max(0,(core-.14)/.84)),a=(1-t*t*(3-2*t))*.74;
  const i=(y*SIZE+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=255;pixels[i+3]=Math.round(a*255);
 }
 const texture=new THREE.DataTexture(pixels,SIZE,SIZE,THREE.RGBAFormat);
 texture.name='Baked soft ground occlusion';texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
 texture.generateMipmaps=false;texture.needsUpdate=true;return texture;
}
function material(THREE,texture,opacity){
 return new THREE.MeshBasicMaterial({map:texture,color:0x262932,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,fog:true,side:THREE.FrontSide});
}
function layout(THREE,capacity,dynamic){
 const positions=new Float32Array(capacity*verticesPerStamp*3),uv=new Float32Array(capacity*verticesPerStamp*2),indices=new Uint16Array(capacity*indicesPerStamp),steps=subdivisions+1;
 for(let k=0;k<capacity;k++){
  const start=k*verticesPerStamp;let vi=start*2,ii=k*indicesPerStamp;
  for(let z=0;z<steps;z++)for(let x=0;x<steps;x++){uv[vi++]=x/subdivisions;uv[vi++]=z/subdivisions}
  for(let z=0;z<subdivisions;z++)for(let x=0;x<subdivisions;x++){
   const a=start+z*steps+x,b=a+1,c=a+steps,d=c+1;indices[ii++]=a;indices[ii++]=c;indices[ii++]=b;indices[ii++]=b;indices[ii++]=c;indices[ii++]=d;
  }
 }
 const geometry=new THREE.BufferGeometry(),attribute=new THREE.BufferAttribute(positions,3);
 if(dynamic)attribute.setUsage(THREE.DynamicDrawUsage);
 geometry.setAttribute('position',attribute);geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.setIndex(new THREE.BufferAttribute(indices,1));
 return {positions,attribute,geometry};
}
function writeStamp(out,index,x,z,width,depth,yaw,height){
 let i=index*verticesPerStamp*3;const c=Math.cos(yaw),s=Math.sin(yaw);
 for(let j=0;j<=subdivisions;j++)for(let k=0;k<=subdivisions;k++){
  const u=(k/subdivisions-.5)*width,v=(j/subdivisions-.5)*depth;
  const wx=x+u*c+v*s,wz=z-u*s+v*c;
  out[i++]=wx;out[i++]=height(wx,wz);out[i++]=wz;
 }
}
export function createCircuitContactShadows(THREE,scene,{elevation=()=>0,roadGround=(x,z)=>elevation(x,z)-.025,sceneryGround=(x,z)=>elevation(x,z)-.40,maxVehicles=16}={}){
 const texture=makeContactShadowTexture(THREE),entries=new Map();
 const data=layout(THREE,maxVehicles,true),mesh=new THREE.Mesh(data.geometry,material(THREE,texture,.86));
 mesh.name='Circuit vehicle contact shadows';mesh.castShadow=false;mesh.receiveShadow=false;
 mesh.frustumCulled=false;mesh.renderOrder=1;mesh.visible=false;data.geometry.setDrawRange(0,0);scene.add(mesh);
 let scenery=null;
 function addScenery(rows){
  if(scenery){scene.remove(scenery);scenery.geometry.dispose();scenery.material.dispose();scenery=null}
  // One frozen combined mesh; projected vertices follow the local terrain.
  const clean=rows.filter(r=>r.length>=4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0).slice(0,512);
  if(!clean.length)return null;
  const staticData=layout(THREE,clean.length,false);
  for(let i=0;i<clean.length;i++){const [x,z,w,d,yaw=0]=clean[i];writeStamp(staticData.positions,i,x,z,w,d,yaw,sceneryGround)}
  scenery=new THREE.Mesh(staticData.geometry,material(THREE,texture,.43));scenery.name='Circuit scenery contact shadows';scenery.castShadow=false;scenery.receiveShadow=false;scenery.renderOrder=0;
  scenery.geometry.computeBoundingSphere();scenery.updateMatrixWorld(true);scenery.matrixAutoUpdate=false;scenery.matrixWorldAutoUpdate=false;scene.add(scenery);return scenery;
 }
 function track(group,width,depth){
  if(!group||!(width>0)||!(depth>0))return;
  // Dimensions are frozen from the actual scaled model at creation, never
  // traversing meshes or recomputing bounds in the gameplay loop.
  entries.set(group,{width:width*1.24,depth:depth*1.12});
 }
 function update(camera){
  let n=0;
  for(const [group,dims] of entries){
   if(!group.parent){entries.delete(group);continue}
   if(!group.visible||n>=maxVehicles)continue;
   const {x,y,z}=group.position;
   if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||Math.abs(y-elevation(x,z))>1.3)continue; // falling cars don't cast a shadow over open water
   if(camera?.position&&group.position.distanceToSquared(camera.position)>150*150)continue;
   writeStamp(data.positions,n++,x,z,dims.width,dims.depth,group.rotation.y,roadGround);
  }
  data.geometry.setDrawRange(0,n*indicesPerStamp);mesh.visible=n>0;if(n)data.attribute.needsUpdate=true;
  return n;
 }
 return {texture,mesh,track,update,addScenery,get tracked(){return entries.size},dispose(){scene.remove(mesh);data.geometry.dispose();mesh.material.dispose();if(scenery){scene.remove(scenery);scenery.geometry.dispose();scenery.material.dispose()}texture.dispose();entries.clear()}};
}
