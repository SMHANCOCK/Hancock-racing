// Cosmetic twitten surface and kicked debris. No collision or network state.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
const LEAF_COLOURS=['#a67429','#9c512a','#bd843b','#7e592b','#756536','#d19c48','#6f452c'];
// One seamless original tile mixed into the existing road draw using a
// per-vertex section weight; no overlay geometry or additional static draw.
export function heathfieldMudTexture(THREE){
 const size=512,c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d'),r=random(0x4ca92a1);
 ctx.fillStyle='#655139';ctx.fillRect(0,0,size,size);
 const image=ctx.getImageData(0,0,size,size),p=image.data;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const k=(y*size+x)*4;
  const n=(r()-.5)*24+Math.sin(x/size*Math.PI*8)*Math.cos(y/size*Math.PI*6)*9;
  p[k]=101+n;p[k+1]=81+n*.8;p[k+2]=57+n*.65;
 }ctx.putImageData(image,0,0);
 function wrap(x,y,draw){for(const dx of [-size,0,size])for(const dy of [-size,0,size])draw(x+dx,y+dy)}
 // Damp patches and mottled mud, not a second tarmac texture.
 for(let i=0;i<115;i++){
  const x=r()*size,y=r()*size,radius=9+r()*36,alpha=.07+r()*.16;
  wrap(x,y,(x,y)=>{const g=ctx.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,'rgba(34,25,17,'+alpha+')');g.addColorStop(1,'rgba(34,25,17,0)');ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2)});
 }
 // Individually shaped fallen leaves, warm ochre/brown rather than dots.
 for(let i=0;i<420;i++){
  const x=r()*size,y=r()*size,w=1.8+r()*3.8,l=3.5+r()*5.9,a=r()*Math.PI*2,col=LEAF_COLOURS[Math.floor(r()*LEAF_COLOURS.length)];
  wrap(x,y,(x,y)=>{ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,-l);ctx.quadraticCurveTo(w*.94,-l*.35,w,l*.05);ctx.quadraticCurveTo(w*.63,l*.57,0,l);ctx.quadraticCurveTo(-w,l*.34,-w,l*.02);ctx.quadraticCurveTo(-w*.72,-l*.6,0,-l);ctx.fill();ctx.strokeStyle='#62472eaa';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(0,-l*.8);ctx.lineTo(0,l*.85);ctx.stroke();ctx.restore()});
 }
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=2;return texture;
}
export function installHeathfieldMudMaterial(THREE,material){
 const mud=heathfieldMudTexture(THREE),prev=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){
  prev?.call(this,shader,renderer);shader.uniforms.heathfieldMudMap={value:mud};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float heathfieldMudWeight; varying float vHeathfieldMud;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHeathfieldMud=heathfieldMudWeight;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D heathfieldMudMap; varying float vHeathfieldMud;').replace('#include <map_fragment>','#include <map_fragment>\nif(vHeathfieldMud>0.001){vec4 mudColor=texture2D(heathfieldMudMap,vMapUv);diffuseColor.rgb=mix(diffuseColor.rgb,mudColor.rgb,clamp(vHeathfieldMud,0.0,1.0));}');
 };
 material.customProgramCacheKey=()=> 'heathfield-twitten-mud-v1';material.needsUpdate=true;
 return mud;
}
// Cache short section segments once. World-space rendered positions are
// queried identically for local, AI and remote cars; no pose/protocol additions.
export function createTwittenProbe(frame,width,weight,range,steps=72){
 const points=Array.from({length:steps+1},(_,i)=>{const t=range.approach+(range.clear-range.approach)*i/steps,p=frame(t).p;return {x:p.x,z:p.z,t}});
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z),minX=Math.min(...xs)-10,maxX=Math.max(...xs)+10,minZ=Math.min(...zs)-10,maxZ=Math.max(...zs)+10;
 return (x,z)=>{
  if(x<minX||x>maxX||z<minZ||z>maxZ)return 0;
  let d=Infinity,t=0;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz,u=clamp(((x-a.x)*dx+(z-a.z)*dz)/Math.max(.0001,l),0,1),dist=(x-a.x-dx*u)**2+(z-a.z-dz*u)**2;
   if(dist<d){d=dist;t=a.t+(b.t-a.t)*u}
  }
  const half=width(t)/2;return d<=half*half?weight(t):0;
 };
}
export const TWITTEN_PARTICLE_CAP=112;
export function createTwittenParticleState(probe){
 const r=random(0x87e33a),pool=Array.from({length:TWITTEN_PARTICLE_CAP},()=>({life:0})),drivers=new Map();
 function reset(){drivers.clear();for(const q of pool)q.life=0}
 function spawn(d,v,leaf){
  const q=pool.find(q=>q.life<=0);if(!q)return;
  const yaw=d.rotation.y,sin=Math.sin(yaw),cos=Math.cos(yaw),side=r()<.5?-1:1,half=v.half??.8,rear=v.rear??1.1,p=d.position;
  q.leaf=leaf;q.x=p.x+side*half*cos-rear*sin;q.z=p.z-side*half*sin-rear*cos;q.y=p.y+.1;
  const back=leaf?1.7+r()*2.5:.9+r()*1.2,spread=side*(leaf?1.1+r()*2:.2+r()*.6);
  q.vx=v.vx*.08-back*sin+spread*cos;q.vz=v.vz*.08-back*cos-spread*sin;
  q.vy=leaf?1.7+r()*2.4:.55+r()*.65;q.life=q.max=leaf?.42+r()*.48:.55+r()*.35;q.size=leaf?.13+r()*.13:.70+r()*.43;
  q.angle=r()*Math.PI*2;q.spin=leaf?(r()-.5)*12:0;q.colour=leaf?r():r()*.25;
 }
 function step(dt,cars){
  dt=clamp(dt,0,.065);if(!dt)return;
  for(const q of pool)if(q.life>0){q.life=Math.max(0,q.life-dt);q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt;q.vy-=dt*(q.leaf?6:.1);q.angle+=q.spin*dt}
  // Track just four rendered cars. Teleports and idle frames emit nothing.
  for(const car of cars){const d=car.group,p=d?.position;if(!d?.visible||!p)continue;
   let v=drivers.get(car);if(!v){drivers.set(car,{x:p.x,z:p.z,leaf:0,mud:0});continue}
   const dx=p.x-v.x,dz=p.z-v.z,dist=Math.hypot(dx,dz),speed=dist/dt;v.x=p.x;v.z=p.z;
   const w=probe(p.x,p.z);if(w<.13||dist>8||speed<3){v.leaf=v.mud=0;continue}
   v.vx=dx/dt;v.vz=dz/dt;v.half=car.vfxAxle?.half;v.rear=car.vfxAxle?.rear;
   v.leaf+=dt*w*clamp(speed*.62,5,17);v.mud+=dt*w*clamp(speed*.46,4,12);
   while(v.leaf>=1){v.leaf--;spawn(d,v,true)}while(v.mud>=1){v.mud--;spawn(d,v,false)}
  }
  for(const key of drivers.keys())if(!cars.includes(key))drivers.delete(key);
 }
 return {pool,drivers,step,reset};
}
export function createTwittenParticles(THREE,scene,renderer,camera,probe){
 const state=createTwittenParticleState(probe),geo=new THREE.BufferGeometry();
 const position=new THREE.BufferAttribute(new Float32Array(TWITTEN_PARTICLE_CAP*3),3),details=new THREE.BufferAttribute(new Float32Array(TWITTEN_PARTICLE_CAP*4),4),shade=new THREE.BufferAttribute(new Float32Array(TWITTEN_PARTICLE_CAP),1);
 for(const [name,a] of [['position',position],['debris',details],['shade',shade]]){a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute(name,a)}
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,uniforms:{pointScale:{value:300}},vertexShader:`attribute vec4 debris;attribute float shade;uniform float pointScale;varying vec4 vDebris;varying float vShade;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(debris.x*pointScale/max(.1,-mv.z),1.,110.);vDebris=debris;vShade=shade;}`,fragmentShader:`varying vec4 vDebris;varying float vShade;void main(){vec2 p=gl_PointCoord*2.-1.;float a;vec3 c;if(vDebris.z>.5){float co=cos(vDebris.w),si=sin(vDebris.w);p=mat2(co,-si,si,co)*p;float shape=abs(p.x)*1.7+abs(p.y);a=1.-smoothstep(.83,1.,shape);float vein=1.-smoothstep(.015,.08,abs(p.x));c=mix(vec3(.53,.24,.075),vec3(.91,.61,.18),vShade);c*=1.-vein*.34;}else{float rad=length(p);float lobes=sin(9.*p.x+5.*p.y)*sin(8.*p.y-p.x*6.);a=(1.-smoothstep(.03,1.,rad+lobes*.075))*.68;c=mix(vec3(.42,.30,.18),vec3(.62,.43,.24),vShade);}a*=vDebris.y;if(a<.015)discard;gl_FragColor=vec4(c,a);}`});
 const points=new THREE.Points(geo,mat);points.visible=false;points.frustumCulled=false;points.name='HeathfieldTwittenDebris';scene.add(points);
 function sync(dt,cars){
  state.step(dt,cars);let n=0;
  for(const q of state.pool)if(q.life>0){const k=q.life/q.max;position.setXYZ(n,q.x,q.y,q.z);details.setXYZW(n,q.size*(q.leaf?1:1.3-k*.3),q.leaf?Math.min(1,k*3):k*.93,q.leaf?1:0,q.angle);shade.setX(n,q.colour);n++}
  geo.setDrawRange(0,n);points.visible=n>0;
  if(n){position.needsUpdate=details.needsUpdate=shade.needsUpdate=true;mat.uniforms.pointScale.value=renderer.domElement.height*.5*camera.projectionMatrix.elements[5]}
 }
 function reset(){state.reset();geo.setDrawRange(0,0);points.visible=false}
 return {state,points,sync,reset};
}
