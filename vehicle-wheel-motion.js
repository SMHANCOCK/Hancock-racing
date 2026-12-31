// Cosmetic wheel animation only. A road car keeps its single mesh/material
// and its existing shadow pass; no wheel pose goes onto the network.
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
const gpu=new WeakMap(),rigid=new WeakMap(),roots=new WeakMap();
const DEFAULT_OPTS=Object.freeze({});
// Grouped blueprints are in longitudinal-X coordinates, +X at the bonnet.
// The tire midpoint is the steering pivot; the original group centre is
// on its outer rim, so use the full tyre width when centring the rotation.
export function wheelBlueprintGroups(faces,scale=.89){
 const groups=new Map();
 for(const f of faces){const g=f.group;if(!g?.center||!f.p?.length)continue;let info=groups.get(g);if(!info){info={i:groups.size+1,g,min:Infinity,max:-Infinity};groups.set(g,info)}for(const p of f.p){info.min=Math.min(info.min,p[2]);info.max=Math.max(info.max,p[2])}}
 if(groups.size!==4)return null;
 const wheels=[...groups.values()].map(({i,g,min,max})=>({i,center:[-(min+max)*scale*.5,g.center[1]*scale,g.center[0]*scale,g.center[0]>0?1:0],radius:g.center[1]*scale}));
 return {groups,wheels,radius:wheels.reduce((s,w)=>s+w.radius,0)/4};
}
const shaderDecl=`
 attribute float hrcWheelIndex;
 uniform vec4 hrcWheelCentres[4];
 uniform vec4 hrcWheelRotation;
 vec4 hrcCentre(float idx){
   if(idx<1.5)return hrcWheelCentres[0];
   if(idx<2.5)return hrcWheelCentres[1];
   if(idx<3.5)return hrcWheelCentres[2];
   return hrcWheelCentres[3];
 }
 vec3 hrcRotateWheel(vec3 v,float front){
   float cr=hrcWheelRotation.x,sr=hrcWheelRotation.y;
   vec3 rolled=vec3(v.x,cr*v.y-sr*v.z,sr*v.y+cr*v.z);
   if(front>.5){
     float cs=hrcWheelRotation.z,ss=hrcWheelRotation.w;
     rolled=vec3(cs*rolled.x+ss*rolled.z,rolled.y,-ss*rolled.x+cs*rolled.z);
   }
   return rolled;
 }
`;
function configureWheelShader(material,centres,rotation){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  before?.call(this,shader,renderer);
  shader.uniforms.hrcWheelCentres=centres;shader.uniforms.hrcWheelRotation=rotation;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+shaderDecl)
   .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nif(hrcWheelIndex>.5){objectNormal=hrcRotateWheel(objectNormal,hrcCentre(hrcWheelIndex).w);}')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nif(hrcWheelIndex>.5){vec4 wheelCentre=hrcCentre(hrcWheelIndex);transformed=wheelCentre.xyz+hrcRotateWheel(transformed-wheelCentre.xyz,wheelCentre.w);}');
 };
 material.customProgramCacheKey=()=>key+'|hrc-wheel-motion-v1';material.needsUpdate=true;
}
export function enableWheelAnimation(THREE,model,blueprint,indices){
 if(!blueprint||!indices.length)return;
 // One byte per vertex, no extra triangles, groups or mesh draws.
 model.geometry.setAttribute('hrcWheelIndex',new THREE.Uint8BufferAttribute(indices,1));
 const centres={value:blueprint.wheels.map(w=>new THREE.Vector4(...w.center))},rotation={value:new THREE.Vector4(1,0,1,0)};
 const data={radius:Math.max(.1,blueprint.radius),rotation,phase:0,steering:0};
 gpu.set(model,data);
 configureWheelShader(model.material,centres,rotation);
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
 configureWheelShader(depth,centres,rotation);model.customDepthMaterial=depth;
 model.material.addEventListener('dispose',()=>depth.dispose());
}
// Primitive cylinder wheels use local -Y for forward rolling because the
// original cylinders are turned by +pi/2 about Z to face the car's sides.
export function registerRigidWheels(root,entries){
 if(!root||!entries?.length)return;
 rigid.set(root,entries.map(({mesh,front,radius})=>({mesh,front:!!front,radius:Math.max(.1,radius),base:mesh.quaternion.clone(),roll:mesh.quaternion.clone(),yaw:mesh.quaternion.clone(),phase:0})));
 roots.delete(root);
}
function cache(root){
 let hit=roots.get(root);if(hit)return hit;
 const direct=rigid.get(root),parts=[];let first=null;
 function scan(node,scale){
  if(!node)return;
  scale*=Math.abs(node.scale?.x??1);
  const m=gpu.get(node);if(m){parts.push({data:m,scale});if(!first)first=m;return}
  if(node!==root&&rigid.has(node)){parts.push({rigid:rigid.get(node),scale});return}
  for(const child of node.children??[])scan(child,scale);
 }
 if(direct)parts.push({rigid:direct,scale:Math.abs(root.scale?.x??1)});else scan(root,1);
 hit={parts,first,valid:false,x:0,z:0,yaw:0,steer:0};roots.set(root,hit);return hit;
}
function apply(c,distance,steer){
 for(const part of c.parts){
  const scale=Math.max(.05,part.scale);
  if(part.data){
   const d=part.data;d.phase=(d.phase+distance/(d.radius*scale))%TAU;d.steering=steer;
   d.rotation.value.set(Math.cos(d.phase),Math.sin(d.phase),Math.cos(steer),Math.sin(steer));
  }else for(const w of part.rigid){
   w.phase=(w.phase+distance/(w.radius*scale))%TAU;
   const half=-w.phase*.5;w.roll.set(0,Math.sin(half),0,Math.cos(half));
   w.mesh.quaternion.copy(w.base).multiply(w.roll);
   if(w.front){w.yaw.set(0,Math.sin(steer*.5),0,Math.cos(steer*.5));w.mesh.quaternion.premultiply(w.yaw)}
  }
 }
}
export function resetVehicleWheels(root){
 if(!root)return;const c=cache(root);c.valid=false;c.steer=0;
 for(const p of c.parts){if(p.data)p.data.phase=0;else for(const w of p.rigid)w.phase=0}
 apply(c,0,0);
}
// dt is seconds; optional speed is signed world-unit/s and steer positive is
// positive world yaw. Remote wheels can use only the existing rendered pose.
export function updateVehicleWheels(root,dt,options=DEFAULT_OPTS){
 if(!root)return;const c=cache(root);if(!c.parts.length)return;
 const x=root.position.x,z=root.position.z,yaw=root.rotation.y,step=clamp(Number(dt)||0,0,.1);
 const dx=x-c.x,dz=z-c.z,delta=wrap(yaw-c.yaw),far=!c.valid||Math.hypot(dx,dz)>Math.max(3,step*100+1.5);
 c.x=x;c.z=z;c.yaw=yaw;c.valid=true;
 const explicitSpeed=Number.isFinite(options.speed),signedDistance=explicitSpeed?clamp(options.speed,-100,100)*step:far?0:clamp(dx*Math.sin(yaw)+dz*Math.cos(yaw),-step*100,step*100);
 // Use small front-lock angles to preserve the existing fitted wheel arches.
 const inferred=far||step<=0?0:clamp(delta/(step*1.75),-1,1),target=clamp(Number.isFinite(options.steer)?options.steer:inferred,-1,1)*.30;
 c.steer+=(target-c.steer)*(1-Math.exp(-step*14));
 apply(c,signedDistance,c.steer);
}
// Diagnostic only; tests can inspect a single car without rendering or
// allocating new scene objects.
export function readVehicleWheelMotion(root){const c=cache(root);return c.parts.map(p=>p.data?{phase:p.data.phase,steer:p.data.steering,radius:p.data.radius}:{rigid:p.rigid.map(w=>({phase:w.phase,front:w.front}))})}
