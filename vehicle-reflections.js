// Original, baked daylight probe. No live cube camera, scene environment or
// PMREM pass: all road-car panels sample the same small static texture.
// Octahedral mapping avoids atan/acos and gives both the sky and ground a
// believable reflection horizon. The CPU bake runs only once per THREE module.
const PROBE_SIZE=64,probes=new WeakMap(),profiles=new WeakMap();
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const mix=(a,b,t)=>a*(1-t)+b*t;
function decodeProbe(x,z){
 let y=1-Math.abs(x)-Math.abs(z);
 if(y<0){const ox=x;x=(1-Math.abs(z))*Math.sign(x||1);z=(1-Math.abs(ox))*Math.sign(z||1)}
 const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]
}
export function bakeVehicleLightProbe(size=PROBE_SIZE,profile='daylight'){
 const pixels=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const [x,y,z]=decodeProbe((i+.5)/size*2-1,(j+.5)/size*2-1);
  // Broad, pale sky dome with soft cloud banks, a low distant tree/building
  // line and a much darker ground. The neutral daylight probe is shared
  // by rural, city, football and motorway views (not actual scene geometry).
  const sky=smooth(-.075,.16,y),high=smooth(.05,.95,y);
  const cloud=smooth(.12,.86,.5+.22*Math.sin(x*7+z*3)+.19*Math.cos(z*10-x*2)+.13*Math.sin((x-z)*12))
       *smooth(.02,.35,y)*(1-.36*high);
  const sun=Math.max(0,x*-.324+y*.811+z*.486)**18;
  const horizon=.022+.030*Math.sin(x*8+z*5)+.018*Math.cos(z*14-x*7);
  const treeline=smooth(-.09,-.03,y)*(1-smooth(horizon,horizon+.04,y));
  const ground=smooth(-.88,-.035,y);
  const groundRGB=[.055+.035*ground,.063+.045*ground,.070+.048*ground];
  let rgb=[mix(.72,.27,high),mix(.79,.47,high),mix(.84,.72,high)];
  rgb=rgb.map((v,k)=>mix(v,[.96,.97,.98][k],cloud*.78)+sun*[.23,.20,.16][k]);
  const at=(j*size+i)*4;
  // Alpha stores the baked highlight ribbon and localized sun glint.
  // The gold finish can gleam without an extra fragment texture fetch.
  const ribbon=Math.max(0,1-Math.abs(y-.49+x*.23+z*.11)*8);
  let result=rgb.map((v,k)=>mix(groundRGB[k],v,sky)*(1-treeline*.53)),glint=sun*.95+ribbon*ribbon*.68;
  if(profile==='night'){
   // City skyline against a cool blue-black sky; a handful of warm distant
   // streetlights and window highlights rather than a daytime horizon.
   const city=smooth(-.12,-.025,y)*(1-smooth(.06,.20,y));
   const lamps=smooth(.55,.94,Math.sin(x*17+z*9)*Math.cos(z*10-x*8));
   const windows=smooth(.30,.82,Math.sin(x*11-z*14)*Math.cos(z*18+x*8));
   const light=city*(.68*lamps+.28*windows);
   const nightSky=[mix(.12,.023,high),mix(.17,.044,high),mix(.25,.10,high)];
   const nightGround=[.025+.025*ground,.030+.028*ground,.040+.032*ground];
   result=nightSky.map((v,k)=>mix(nightGround[k],v,sky)+light*[.78,.46,.14][k]);
   glint=light*.85;
  }
  for(let k=0;k<3;k++)pixels[at+k]=Math.round(clamp(result[k])*255);
  pixels[at+3]=Math.round(clamp(glint)*255);
 }
 return pixels
}
export function vehicleLightProbe(THREE){
 let tex=probes.get(THREE);if(tex)return tex;
 tex=new THREE.DataTexture(bakeVehicleLightProbe(PROBE_SIZE,profiles.get(THREE)),PROBE_SIZE,PROBE_SIZE,THREE.RGBAFormat);
 tex.name='Hancock shared baked daylight probe';tex.colorSpace=THREE.LinearSRGBColorSpace;
 tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearFilter;
 tex.generateMipmaps=false;tex.needsUpdate=true;probes.set(THREE,tex);return tex
}
// Each page chooses its probe once, before any vehicle is built. If the
// track changes without a reload, update the same shared texture in place.
export function setVehicleReflectionProfile(THREE,profile='daylight'){
 const selected=profile==='night'?'night':'daylight';
 if((profiles.get(THREE)||'daylight')===selected)return;
 profiles.set(THREE,selected);const existing=probes.get(THREE);
 if(existing){existing.image.data=bakeVehicleLightProbe(PROBE_SIZE,selected);existing.needsUpdate=true;}
}
// Explicit window colours used by the hand-built vehicle blueprints. Height
// filtering prevents the occasional similarly coloured lower bumper or duct
// from becoming glossy. Paint provenance takes priority if the user chooses
// one of these colours as their own body paint.
const WINDOW_COLOURS=new Set(('#344856 #263c49 #273b48 #304653 #304958 #344751 #354a59 #36515e #37494e #394d55 #394e59 #3b5059 #3c5362 #405662 #415663 #435968 #435b65 #445c69 #455d66 #455e69 #486775 #536b76 #536c72 #657e83 #283b45 #526b77 #263640 #273844 #303d48 #1d303b #546e7e #1f3340 #253b46 #26363e #263b49 #283c48 #30424e #324a56 #344b55 #35464d #384a53 #3c4f57 #3c505e #42575e #435963 #455b62 #63818e #597583 #65828d #6b8f9c #455a63 #566b73 #3c505a').split(' '));
// A single normalized byte per vertex: 0 matte/trim, 85 clearcoat,
// 170 glass, 255 unlocked metallic or gold. No additional material groups.
export function vehicleReflectionSurface(f,def,metallic){
 if(f.group||f.unlit||f.roundel||f.footballNumber||f.worldCupChampionGraphic==='star')return 0;
 if(metallic&&f.metallicPaint)return 255;
 if(f.hrcReflectPaint||f.footballPanel||f.worldCupChampionGraphic==='stripe')return 85;
 if(WINDOW_COLOURS.has(f.c?.toLowerCase())){
  let y=0;for(const p of f.p)y+=p[1];
  if(y/f.p.length>=def.h-.09)return 170;
 }
 return 0
}
export function configureVehicleReflection(THREE,material,finish='standard'){
 const probe=vehicleLightProbe(THREE),gold=finish==='gold',metallic=finish!=='standard';
 material.userData={...material.userData,paintFinish:finish,bakedReflectionProbe:true};
 material.customProgramCacheKey=()=>`hancock-baked-reflection-v1-${finish}`;
 material.onBeforeCompile=shader=>{
  shader.uniforms.hrcLightProbe={value:probe};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute float hrcReflectionSurface;
${metallic?'attribute float metallicPaint;':''}
varying float vHrcReflectionSurface;
`).replace('#include <begin_vertex>',`#include <begin_vertex>
 vHrcReflectionSurface=hrcReflectionSurface;
 ${metallic?'vHrcReflectionSurface=max(vHrcReflectionSurface,metallicPaint);':''}
`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D hrcLightProbe;
varying float vHrcReflectionSurface;
vec2 hrcProbeUV(vec3 d){
 d/=abs(d.x)+abs(d.y)+abs(d.z);
 vec2 uv=d.xz;
 if(d.y<0.0) uv=(1.0-abs(uv.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),uv));
 return uv*.5+.5;
}
`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
float hrcPaint=step(.16,vHrcReflectionSurface)*(1.0-step(.5,vHrcReflectionSurface));
float hrcGlass=step(.5,vHrcReflectionSurface)*(1.0-step(.84,vHrcReflectionSurface));
float hrcMetal=step(.84,vHrcReflectionSurface);
roughnessFactor=mix(roughnessFactor,.46,hrcPaint);
roughnessFactor=mix(roughnessFactor,.29,hrcGlass);
roughnessFactor=mix(roughnessFactor,${gold?'0.095':'0.22'},hrcMetal);
`).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
metalnessFactor=mix(metalnessFactor,.12,hrcGlass);
metalnessFactor=mix(metalnessFactor,${gold?'0.87':'0.68'},hrcMetal);
`).replace('#include <opaque_fragment>',`// Sample fixed world-space surroundings, not a camera-tracking fake shine.
if(vHrcReflectionSurface>.15){
 vec3 hrcView=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
 vec3 hrcWorld=inverseTransformDirection(reflect(-hrcView,normal),viewMatrix);
 vec4 hrcSample=texture2D(hrcLightProbe,hrcProbeUV(hrcWorld));
 vec3 hrcEnv=hrcSample.rgb;
 float hrcGrazing=1.-clamp(dot(normal,hrcView),0.,1.);
 float hrcFresnel=hrcGrazing*hrcGrazing;
 vec3 hrcTint=diffuseColor.rgb;
 outgoingLight+=hrcPaint*hrcEnv*(.025+.125*hrcFresnel);
 outgoingLight=mix(outgoingLight,hrcEnv*vec3(.77,.87,.98),hrcGlass*(.16+.32*hrcFresnel));
 ${gold?`vec3 goldGlint=hrcEnv*vec3(1.,.83,.46)*(.54+.34*hrcFresnel)+hrcSample.a*vec3(1.,.86,.52)*.52;
 outgoingLight+=hrcMetal*(hrcTint*.42+goldGlint);`:`vec3 metalReflect=hrcEnv*mix(hrcTint,vec3(1.),.37);
 outgoingLight+=hrcMetal*(hrcTint*.19+metalReflect*(.38+.25*hrcFresnel));`}
}
#include <opaque_fragment>`);
 };
 material.needsUpdate=true;return material
}
