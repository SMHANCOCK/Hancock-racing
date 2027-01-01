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
 function show(rails,seconds,power,elevation){
  if(rails?.length!==2){mesh.visible=false;return}
  fillDraftRailPositions(position.array,rails,elevation);position.needsUpdate=true;
  mat.uniforms.wakeTime.value=seconds;mat.uniforms.wakePower.value=clamp(power??1,0,1);mesh.visible=true;
 }
 return {mesh,show,hide(){mesh.visible=false}};
}
