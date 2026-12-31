import {GOLD_PAINT_FINISH,GOLD_PAINT_COLOUR,WORLD_CUP_GOLD_UNLOCK} from './world-cup-rewards.js?v=1';
export {GOLD_PAINT_FINISH,GOLD_PAINT_COLOUR,WORLD_CUP_GOLD_UNLOCK};
// Cosmetic paint finish: account ownership is checked by UI/server; this
// module only renders the already validated selection.
export const METALLIC_PAINT_UNLOCK='metallic-paint';
export const validPaintFinish=value=>value===GOLD_PAINT_FINISH?GOLD_PAINT_FINISH:value==='metallic'?'metallic':'standard';
// Called only while constructing a metallic mesh. Track paint provenance,
// rather than guessing that a silver wheel or blue window is a body panel.
export function trackPaintColour(tracker,result,a,b,t=0){
 if(tracker&&(tracker.has(a)&&t<=.75||tracker.has(b)&&t>=.25))tracker.add(result);
 return result;
}
export function paintedFace(tracker,def,poly,color,unlit,group){
 if(!tracker?.has(color)||unlit||group||!poly?.length)return false;
 const y=poly.reduce((s,p)=>s+p[1],0)/poly.length;if(y<.18)return false;
 // Exclude tyre tread even if the user happens to choose the same black.
 const x=poly.reduce((s,p)=>s+p[0],0)/poly.length,z=poly.reduce((s,p)=>s+p[2],0)/poly.length;
 if(y<.58&&Math.abs(Math.abs(x)-def.wb*.5)<.31&&Math.abs(z)>def.w*.41&&['#171b1f','#171b20','#202329','#25292d','#24292b'].includes(color))return false;
 return true;
}
export function configureMetallicMaterial(material,paintMask=true,finish='metallic'){
 const gold=finish===GOLD_PAINT_FINISH;
 material.userData={...material.userData,paintFinish:gold?GOLD_PAINT_FINISH:'metallic'};
 material.customProgramCacheKey=()=>gold?(paintMask?'hancock-gold-mask-v1':'hancock-gold-body-v1'):(paintMask?'hancock-metallic-mask-v1':'hancock-metallic-body-v1');
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+(paintMask?'attribute float metallicPaint;':'')+'\nvarying float vMetallicPaint;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvMetallicPaint = '+(paintMask?'metallicPaint':'1.0')+';');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vMetallicPaint;')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,'+(gold?'0.095':'0.22')+',clamp(vMetallicPaint,0.0,1.0));')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,'+(gold?'0.87':'0.68')+',clamp(vMetallicPaint,0.0,1.0));')
   .replace('#include <opaque_fragment>',`// Soft procedural studio/sky reflection for scenes without an environment map.
    vec3 vPaint=normalize(vViewPosition), reflectedPaint=reflect(-vPaint,normal);
    float paintFresnel=pow(1.0-clamp(dot(normal,vPaint),0.0,1.0),2.2);
    float paintSky=smoothstep(-0.30,0.72,reflectedPaint.y);
    float paintStrip=exp(-pow((reflectedPaint.y-0.40+0.22*reflectedPaint.x)*4.4,2.0));
    float paintSpec=pow(max(0.0,dot(reflectedPaint,normalize(vec3(-0.35,0.65,0.55)))),30.0);
    vec3 paintTint=diffuseColor.rgb;
    vec3 tintedSky=paintTint*(0.35+0.30*paintSky)+vec3(0.06,0.085,0.11)*paintSky;
    vec3 polishedCoat=mix(paintTint,vec3(0.90,0.95,1.0),0.70)*(0.21*paintStrip+0.29*paintSpec+0.12*paintFresnel);
    ${gold?`// Narrow, moving highlight bands and a sharp bright glint are
    // view-dependent: the gold gleams as the camera, car and road turn.
    float goldRibbon=exp(-pow((reflectedPaint.y-0.52+0.36*reflectedPaint.x)*9.0,2.0));
    float goldFlash=pow(max(0.0,dot(reflectedPaint,normalize(vec3(0.62,0.72,-0.28)))),72.0);
    vec3 goldReflection=paintTint*(0.27+0.52*paintSky)+vec3(0.12,0.07,0.025)*paintSky;
    vec3 goldGlint=vec3(1.0,0.86,0.52)*(0.42*paintStrip+0.51*goldRibbon+0.70*goldFlash+0.24*paintFresnel);
    outgoingLight += clamp(vMetallicPaint,0.0,1.0)*(goldReflection+goldGlint);`:'outgoingLight += clamp(vMetallicPaint,0.0,1.0)*(tintedSky+polishedCoat);'}
    #include <opaque_fragment>`);
 };
 material.needsUpdate=true;return material;
}
// Tasteful software approximation of the same light response. The body
// silhouette and original paint remain; only the reflected highlight changes.
export function metallicShade(nx,ny,nz,yaw=0){
 const l=Math.hypot(nx,ny,nz)||1,x=(nx*Math.cos(yaw)-nz*Math.sin(yaw))/l,y=ny/l;
 return Math.min(1.33,.70+.45*Math.abs(y)+.18*Math.exp(-Math.pow((y-.35+.22*x)*4.0,2)));
}
