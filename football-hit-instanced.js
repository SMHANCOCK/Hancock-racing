// Draw all snow-hit billboards as one sorted instanced mesh. Particle
// coordinates, size, life and texture are unchanged; only GPU submission
// differs from the old pool of one Sprite/material per particle.
import {SNOW_HIT_PARTICLES,SNOW_HIT_MAX,snowHitParticles} from './football-snow-hit.js?v=1';
const MAX=SNOW_HIT_PARTICLES*SNOW_HIT_MAX;
export function createFootballHitCloud(T,scene,texture){
 const base=new T.PlaneGeometry(1,1),geometry=new T.InstancedBufferGeometry();
 geometry.setIndex(base.index.clone());for(const k of ['position','uv'])geometry.setAttribute(k,base.attributes[k].clone());base.dispose();
 const centres=new Float32Array(MAX*3),sizes=new Float32Array(MAX*2);
 const cAttr=new T.InstancedBufferAttribute(centres,3).setUsage(T.DynamicDrawUsage),sAttr=new T.InstancedBufferAttribute(sizes,2).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('hitCentre',cAttr);geometry.setAttribute('hitStyle',sAttr);geometry.instanceCount=0;
 const material=new T.ShaderMaterial({uniforms:{snowMap:{value:texture}},transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
 vertexShader:`attribute vec3 hitCentre; attribute vec2 hitStyle; varying vec2 vUV; varying float vOpacity;
 void main(){vUV=uv;vOpacity=hitStyle.y;vec4 view=modelViewMatrix*vec4(hitCentre,1.0);view.xy+=position.xy*hitStyle.x;gl_Position=projectionMatrix*view;}`,
 fragmentShader:`uniform sampler2D snowMap; varying vec2 vUV; varying float vOpacity;
 void main(){vec4 texel=texture2D(snowMap,vUV);gl_FragColor=vec4(texel.rgb,texel.a*vOpacity);
 #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(geometry,material);mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);
 const raw=new Float32Array(MAX*5),dist=new Float32Array(MAX),order=new Uint8Array(MAX);
 let count=0;
 function write(x,y,z,size,opacity){if(count>=MAX)return;let o=count*5;raw[o]=x;raw[o+1]=y;raw[o+2]=z;raw[o+3]=size;raw[o+4]=opacity;count++}
 function draw(state,mode,camera){
  count=0;snowHitParticles(state,mode,write);mesh.visible=count>0;geometry.instanceCount=count;if(!count)return;
  // The legacy transparent sprites were sorted back-to-front. Preserve
  // the blending order without allocating per-hit objects or sort arrays.
  const x=camera.position.x,y=camera.position.y,z=camera.position.z;
  for(let i=0;i<count;i++){const o=i*5,dx=raw[o]-x,dy=raw[o+1]-y,dz=raw[o+2]-z;dist[i]=dx*dx+dy*dy+dz*dz;let j=i;while(j>0&&dist[order[j-1]]<dist[i]){order[j]=order[j-1];j--}order[j]=i}
  for(let i=0;i<count;i++){const o=order[i]*5;centres[i*3]=raw[o];centres[i*3+1]=raw[o+1];centres[i*3+2]=raw[o+2];sizes[i*2]=raw[o+3];sizes[i*2+1]=raw[o+4]}
  cAttr.needsUpdate=sAttr.needsUpdate=true;
 }
 return {draw,mesh};
}
