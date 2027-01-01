// The existing slipstream link remains authoritative for gameplay. These two
// purely cosmetic ribbons are the local following driver's view only.
export const DRAFT_RAIL_SEGMENTS=18;
export const DRAFT_RAIL_VERTICES=4*(DRAFT_RAIL_SEGMENTS+1);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
export function draftRailHalfWidth(u){
 // A bright airflow core, gently tapered at the origin and fading tip.
 return (.15-.11*smooth(u))*(.58+.42*smooth(u/.12));
}
// A short, bounded history of rendered poses, not network packets. Sample every
// metre so a curved wake is available even before the player enters it.
export function createDraftPathHistory(){
 const paths=new Map();
 function record(id,x,z,yaw,time){
  if(![x,z,yaw,time].every(Number.isFinite))return;
  let a=paths.get(id);
  if(!a){a={points:[],time};paths.set(id,a)}
  const p=a.points,last=p[p.length-1],d=last?Math.hypot(x-last.x,z-last.z):0;
  // Never connect a respawn, teleport or long pause to an old trail.
  if(time-a.time>.7||d>12)p.length=0;
  a.time=time;
  if(!p.length||d>=.95){p.push({x,z,yaw});if(p.length>48)p.shift()}
 }
 function sample(id,pose,back,out){
  const p=paths.get(id)?.points;let x=pose.x,z=pose.z,yaw=pose.yaw;
  if(p)for(let i=p.length-1;i>=0;i--){
   const q=p[i],d=Math.hypot(q.x-x,q.z-z);
   if(d>12)break;
   if(d>1e-5){
    if(back<=d){const t=back/d;out.x=x+(q.x-x)*t;out.z=z+(q.z-z)*t;out.yaw=yaw+Math.atan2(Math.sin(q.yaw-yaw),Math.cos(q.yaw-yaw))*t;return out}
    back-=d;
   }
   x=q.x;z=q.z;yaw=q.yaw;
  }
  out.x=x-Math.sin(yaw)*back;out.z=z-Math.cos(yaw)*back;out.yaw=yaw;return out;
 }
 return {record,sample,remove:id=>paths.delete(id),reset:()=>paths.clear()};
}
// Each rail follows the same sampled centreline and rotates its cross section
// with the car's travel. The rear attachment stays exactly on the car.
export function fillCurvedDraftRailPositions(out,rails,leader,history,elevation=null){
 const n=DRAFT_RAIL_SEGMENTS,s=Math.sin(leader.yaw),c=Math.cos(leader.yaw),r=rails[1];
 const z0=(leader.x-r.x)*s+(leader.z-r.z)*c,z1=(leader.x-r.endX)*s+(leader.z-r.endZ)*c;
 const half=(r.x-leader.x)*c-(r.z-leader.z)*s,endHalf=(r.endX-leader.x)*c-(r.endZ-leader.z)*s;
 const sample={x:0,z:0,yaw:0};
 for(let j=0;j<=n;j++){
  const u=j/n,back=z0+(z1-z0)*u,w=draftRailHalfWidth(u),spread=half+(endHalf-half)*u;
  history.sample(leader.id,leader,back,sample);
  const blend=smooth((back-z0)/5);
  const x=leader.x-s*back+(sample.x-(leader.x-s*back))*blend;
  const z=leader.z-c*back+(sample.z-(leader.z-c*back))*blend;
  const yaw=leader.yaw+Math.atan2(Math.sin(sample.yaw-leader.yaw),Math.cos(sample.yaw-leader.yaw))*blend;
  const nx=Math.cos(yaw),nz=-Math.sin(yaw);
  for(let i=0;i<2;i++){
   const side=i===0?-1:1,rx=x+nx*spread*side,rz=z+nz*spread*side;
   const y=(elevation?elevation(rx,rz):leader.y||0)+.135;
   let k=(i*2*(n+1)+j*2)*3;
   out[k++]=rx+nx*w;out[k++]=y;out[k++]=rz+nz*w;
   out[k++]=rx-nx*w;out[k++]=y;out[k]=rz-nz*w;
  }
 }
 return out;
}
export function fillDraftRailPositions(out,rails,elevation=null){
 const n=DRAFT_RAIL_SEGMENTS;
 for(let i=0;i<2;i++){
  const rail=rails[i],dx=rail.endX-rail.x,dz=rail.endZ-rail.z,length=Math.hypot(dx,dz)||1,nx=-dz/length,nz=dx/length;
  for(let j=0;j<=n;j++){
   const u=j/n,w=draftRailHalfWidth(u),x=rail.x+dx*u,z=rail.z+dz*u;
   // Follow sloping road between endpoints, not a floating planar chord.
   const y=(elevation?elevation(x,z):rail.y)+.135;
   let k=(i*2*(n+1)+j*2)*3;
   out[k++]=x+nx*w;out[k++]=y;out[k++]=z+nz*w;
   out[k++]=x-nx*w;out[k++]=y;out[k]=z-nz*w;
  }
 }
 return out;
}
export function createCircuitDraftVisual(THREE,scene){
 const geo=new THREE.BufferGeometry(),position=new THREE.BufferAttribute(new Float32Array(DRAFT_RAIL_VERTICES*3),3),uv=new Float32Array(DRAFT_RAIL_VERTICES*2),indices=[];
 position.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('position',position);
 const n=DRAFT_RAIL_SEGMENTS;
 for(let r=0;r<2;r++){
  const base=r*2*(n+1);
  for(let j=0;j<=n;j++){const k=base+j*2,u=j/n;uv.set([-1,u,1,u],k*2);if(j<n)indices.push(k,k+1,k+2,k+1,k+3,k+2);}
 }
 geo.setAttribute('aWakeUv',new THREE.BufferAttribute(uv,2));geo.setIndex(indices);
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,
  uniforms:{wakeTime:{value:0},wakePower:{value:1}},
  vertexShader:`attribute vec2 aWakeUv;varying vec2 vWake;void main(){vWake=aWakeUv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float wakeTime;uniform float wakePower;varying vec2 vWake;
   void main(){float u=vWake.y,x=abs(vWake.x);
    float edge=1.-smoothstep(.52,1.,x);
    float core=1.-smoothstep(.12,.46,x);
    float ends=smoothstep(0.,.055,u)*(1.-smoothstep(.72,1.,u));
    float pulse=pow(max(0.,.5+.5*sin(23.*u-11.*wakeTime)),6.);
    vec3 cyan=vec3(.06,.68,1.);vec3 white=vec3(.85,.98,1.);
    vec3 colour=mix(cyan,white,clamp(core*.88+pulse*.18,0.,1.));
    float alpha=ends*edge*(.46+.39*core+.12*pulse)*(.75+.25*wakePower);
    if(alpha<.008)discard;gl_FragColor=vec4(colour,alpha);
   }`});
 const mesh=new THREE.Mesh(geo,mat);mesh.name='Circuit local slipstream rails';mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);
 const history=createDraftPathHistory();
 function show(rails,seconds,power,elevation,leader=null){
  if(rails?.length!==2){mesh.visible=false;return}
  if(leader)fillCurvedDraftRailPositions(position.array,rails,leader,history,elevation);
  else fillDraftRailPositions(position.array,rails,elevation);
  position.needsUpdate=true;
  mat.uniforms.wakeTime.value=seconds;mat.uniforms.wakePower.value=clamp(power??1,0,1);mesh.visible=true;
 }
 return {mesh,show,history,hide(){mesh.visible=false}};
}
