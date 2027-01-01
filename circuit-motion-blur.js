// A small peripheral radial motion blur after the normal WebGL race draw.
// No second world render, no render target replacing scene AA, no network data.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function speedBlurStrength(speed,boost=false,steer=0){
 const t=clamp((Math.max(0,speed)-24)/36,0,1);
 // Small peripheral streaks, especially restrained through tight turns.
 const turn=clamp(Math.abs(Number.isFinite(steer)?steer:0),0,1);
 return Math.min(.022,t*t*(3-2*t)*.018+(boost&&speed>30?.004:0))*(1-.55*turn);
}
export function createBlurGovernor(){
 let stable=0,cooldown=0,active=false,last=0,strikes=0,avg=16.67,failures=0;
 return {update(now,eligible){
  if(!eligible||!Number.isFinite(now)){stable=0;active=false;last=0;strikes=0;avg=16.67;return false}
  if(!last){last=now;return false}
  const ms=now-last;last=now;
  if(ms<=0)return active;
  avg=avg*.90+Math.min(ms,100)*.10;
  if(active){
   strikes=ms>21?strikes+1:Math.max(0,strikes-1);
   if(ms>28||strikes>=3||avg>18.4){
    active=false;stable=0;strikes=0;cooldown=now+Math.min(30000,6000*++failures);return false;
   }
  }else if(now>=cooldown){
   stable=ms<=19&&avg<17.6?stable+1:0;
   if(stable>=90)active=true;
  }
  return active;
 },reset(){stable=0;active=false;last=0;strikes=0;avg=16.67;cooldown=0;failures=0}};
}
export const BLUR_FRAGMENT=`
 precision mediump float;
 uniform sampler2D sourceFrame;
 uniform float strength;
 uniform float cockpit;
 varying vec2 vUv;
 void main(){
   // Do not process the driver's car, instruments or distant vanishing point.
   float edge=smoothstep(.18,.46,abs(vUv.x-.5))*smoothstep(mix(.26,.42,cockpit),mix(.48,.54,cockpit),vUv.y);
   if(edge<.015) discard;
   vec2 ray=vUv-vec2(.5,.59);
   vec2 delta=ray*strength*edge;
   vec4 c=texture2D(sourceFrame,vUv)*.40;
   c+=texture2D(sourceFrame,clamp(vUv-delta*.5,0.,1.))*.24;
   c+=texture2D(sourceFrame,clamp(vUv-delta,0.,1.))*.16;
   c+=texture2D(sourceFrame,clamp(vUv+delta*.5,0.,1.))*.20;
   gl_FragColor=c;
 }`;
export function createCircuitMotionBlur(THREE,renderer,{maxPixels=2500000}={}){
 let texture=null,scene=null,material=null,mesh=null,failed=false;
 const governor=createBlurGovernor(),size=new THREE.Vector2(),origin=new THREE.Vector2(0,0);
 function release(){texture?.dispose();texture=null;if(material)material.uniforms.sourceFrame.value=null}
 function prepare(w,h){
  if(!scene){
   material=new THREE.RawShaderMaterial({uniforms:{sourceFrame:{value:null},strength:{value:0},cockpit:{value:0}},vertexShader:`
    precision mediump float;
    attribute vec3 position;attribute vec2 uv;varying vec2 vUv;
    void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
   `,fragmentShader:BLUR_FRAGMENT,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false});
   // Two strips, so the untouched centre never incurs even a texture fetch.
   const geom=new THREE.BufferGeometry();
   const pos=[],uv=[];
   function strip(a,b){
    for(const [x,y] of [[a,0],[b,0],[b,1],[a,0],[b,1],[a,1]]){pos.push(x*2-1,y*2-1,0);uv.push(x,y)}
   }
   strip(0,.32);strip(.68,1);
   geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
   geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
   mesh=new THREE.Mesh(geom,material);mesh.frustumCulled=false;scene=new THREE.Scene();scene.add(mesh);
  }
  if(!texture||texture.image.width!==w||texture.image.height!==h){release();texture=new THREE.FramebufferTexture(w,h);texture.minFilter=texture.magFilter=THREE.LinearFilter;material.uniforms.sourceFrame.value=texture}
 }
 const camera=new THREE.Camera();
 function update(now,eligible){return governor.update(now,eligible&&!failed)}
 function render(strength,cockpit=false){
  if(failed||strength<.001||renderer.getRenderTarget()||renderer.getContext().isContextLost())return false;
  renderer.getDrawingBufferSize(size);const w=size.x|0,h=size.y|0;
  if(w<1||h<1||w*h>maxPixels)return false;
  const clear=renderer.autoClear,reset=renderer.info.autoReset;
  try{
   prepare(w,h);material.uniforms.strength.value=strength;material.uniforms.cockpit.value=cockpit?1:0;
   renderer.copyFramebufferToTexture(origin,texture);
   renderer.autoClear=false;renderer.info.autoReset=false;
   renderer.render(scene,camera);
   return true;
  }catch(_){failed=true;release();return false}
  finally{renderer.autoClear=clear;renderer.info.autoReset=reset}
 }
 return {update,render,reset:()=>governor.reset(),dispose(){release();mesh?.geometry.dispose();material?.dispose();governor.reset()}};
}
