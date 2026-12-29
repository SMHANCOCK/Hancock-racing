// Circuit race visuals. Bounded and entirely independent of driving physics.
// Both renderables are single draw calls, with no dynamic Three object creation.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const MAX_SMOKE=120,MAX_DRIVERS=4,MAX_SECTIONS=14,TRAIL_LIFE=.28;
export function raceVfxFlags(p,finished=false){
 const active=!finished&&!p.cliffFalling&&p.speed>6;
 return {boost:!!(active&&p.vfxBoost),drifting:!!(active&&p.vfxDrifting),braking:!!(active&&p.vfxBraking)};
}
// Select state flags discretely rather than interpolating them or retaining a
// reused output object's previous flags. Old peers and stale packets are safe.
export function sampleRaceVfx(out,pose,latestTime,now){
 const fresh=Number.isFinite(latestTime)&&now-latestTime<=650;
 for(const key of ['boost','drifting','braking'])out[key]=!!(fresh&&pose?.[key]===true);
 return out;
}
function textureCanvas(){
 const c=document.createElement('canvas');c.width=c.height=96;const ctx=c.getContext('2d');
 for(const [x,y,r,a] of [[48,48,42,.80],[30,35,25,.46],[65,36,24,.44],[35,64,25,.40],[61,62,28,.42]]){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(230,232,234,'+a+')');g.addColorStop(.40,'rgba(215,219,222,'+(a*.77)+')');
  g.addColorStop(.78,'rgba(182,190,194,'+(a*.23)+')');g.addColorStop(1,'rgba(182,190,194,0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
 }return c;
}
function tyreOrigin(d,side){
 const c=Math.cos(d.yaw),s=Math.sin(d.yaw),half=d.half??.8,rear=d.rear??1.2;
 return {x:d.x+side*half*c-rear*s,z:d.z-side*half*s-rear*c,y:(d.y||0)+.15};
}
// Fixed-capacity simulation data; deterministic visual-only random source.
export function makeCircuitVfxState(){
 const smoke=[],drivers=new Map();let clock=0,seed=0x619f3ad5;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 function reset(){smoke.length=0;drivers.clear();clock=0}
 function remove(id){drivers.delete(id);for(let i=smoke.length-1;i>=0;i--)if(smoke[i].id===id)smoke.splice(i,1)}
 function step(dt,emitters){
  dt=clamp(dt,0,.06);clock+=dt;
  for(let i=smoke.length-1;i>=0;i--){
   const q=smoke[i];q.age+=dt;if(q.age>=q.life){smoke.splice(i,1);continue}
   q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=dt*.5;
   const t=q.age/q.life;q.size=q.base*(1+1.65*t);q.alpha=q.strength*(1-t)*(1-.35*t);
  }
  const seen=new Set();
  for(const d of emitters.slice(0,MAX_DRIVERS)){
   if(!d||!Number.isFinite(d.x)||!Number.isFinite(d.z)||!Number.isFinite(d.yaw)||d.y<-.5)continue;
   seen.add(d.id);
   let v=drivers.get(d.id);
   if(!v){v={last:null,boost:false,ribbon:[],smokeRate:1};drivers.set(d.id,v)}
   const distance=v.last?Math.hypot(d.x-v.last.x,d.z-v.last.z):0;
   if(distance>12){v.ribbon.length=0;v.smokeRate=1;for(let i=smoke.length-1;i>=0;i--)if(smoke[i].id===d.id)smoke.splice(i,1)}
   const vx=Number.isFinite(d.vx)?d.vx:v.last&&dt>0&&distance<12?clamp((d.x-v.last.x)/dt,-90,90):0;
   const vz=Number.isFinite(d.vz)?d.vz:v.last&&dt>0&&distance<12?clamp((d.z-v.last.z)/dt,-90,90):0;
   if(d.boost){
    // New boost starts a disconnected trail, never joins a past burst.
    if(!v.boost)v.ribbon.length=0;
    const last=v.ribbon.at(-1);
    if(!last||clock-last.at>=.019||Math.hypot(d.x-last.cx,d.z-last.cz)>.9){
     v.ribbon.push({at:clock,cx:d.x,cz:d.z,left:tyreOrigin(d,-1),right:tyreOrigin(d,1)});
     if(v.ribbon.length>MAX_SECTIONS)v.ribbon.shift();
    }
   }
   v.boost=!!d.boost;
   if(d.braking||d.drifting){
    v.smokeRate+=dt*(d.braking?19:15);
    while(v.smokeRate>=1){v.smokeRate--;
     for(const side of [-1,1]){
      if(smoke.length>=MAX_SMOKE)smoke.shift();
      const t=tyreOrigin(d,side),sideVelocity=side*(.2+rand()*.4),base=.48+rand()*.2,strength=(d.braking?.87:.76)*(.85+rand()*.15);
      smoke.push({id:d.id,kind:d.braking?'brake':'skid',x:t.x,z:t.z,y:t.y,age:0,life:.48+rand()*.21,
       vx:vx*.67+Math.cos(d.yaw)*sideVelocity,vz:vz*.67-Math.sin(d.yaw)*sideVelocity,base,size:base,strength,alpha:strength});
     }
    }
   }else v.smokeRate=1;
   while(v.ribbon.length&&clock-v.ribbon[0].at>TRAIL_LIFE)v.ribbon.shift();
   v.last={x:d.x,z:d.z,yaw:d.yaw};
  }
  for(const [id,v] of drivers)if(!seen.has(id)){remove(id)}
  return {smoke,drivers,clock};
 }
 return {smoke,drivers,step,reset,remove,get clock(){return clock}};
}
export function createCircuitVfx(THREE,scene,renderer,camera){
 const state=makeCircuitVfxState();
 const smokeGeo=new THREE.BufferGeometry(),sp=new THREE.BufferAttribute(new Float32Array(MAX_SMOKE*3),3),
   ss=new THREE.BufferAttribute(new Float32Array(MAX_SMOKE),1),sa=new THREE.BufferAttribute(new Float32Array(MAX_SMOKE),1);
 for(const [name,a] of [['position',sp],['puffSize',ss],['puffAlpha',sa]]){a.setUsage(THREE.DynamicDrawUsage);smokeGeo.setAttribute(name,a)}
 const tex=new THREE.CanvasTexture(textureCanvas());
 const smokeMat=new THREE.ShaderMaterial({transparent:true,depthTest:true,depthWrite:false,uniforms:{map:{value:tex},pointScale:{value:300}},
 vertexShader:`attribute float puffSize; attribute float puffAlpha; uniform float pointScale; varying float opacity;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(puffSize*pointScale/max(.1,-mv.z),1.,170.);opacity=puffAlpha;}`,
 fragmentShader:`uniform sampler2D map;varying float opacity;void main(){vec4 c=texture2D(map,gl_PointCoord);float a=c.a*opacity;if(a<.008)discard;gl_FragColor=vec4(c.rgb,a);}`});
 const smokePoints=new THREE.Points(smokeGeo,smokeMat);smokePoints.name='CircuitTyreSmoke';smokePoints.frustumCulled=false;smokePoints.visible=false;scene.add(smokePoints);
 const n=MAX_DRIVERS*2*MAX_SECTIONS*6,trailGeo=new THREE.BufferGeometry(),tp=new THREE.BufferAttribute(new Float32Array(n*3),3),
   te=new THREE.BufferAttribute(new Float32Array(n),1),ta=new THREE.BufferAttribute(new Float32Array(n),1);
 for(const [name,a] of [['position',tp],['edge',te],['strength',ta]]){a.setUsage(THREE.DynamicDrawUsage);trailGeo.setAttribute(name,a)}
 const trailMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
 vertexShader:`attribute float edge;attribute float strength;varying float u;varying float a;void main(){u=edge;a=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying float u;varying float a;void main(){float glow=pow(max(0.,1.-abs(u)),.6);float core=pow(glow,4.);gl_FragColor=vec4(mix(vec3(.02,.44,1.),vec3(.65,.95,1.),core),a*glow);}`});
 const trails=new THREE.Mesh(trailGeo,trailMat);trails.name='CircuitBlueTrails';trails.frustumCulled=false;trails.visible=false;scene.add(trails);
 function sync(dt,emitters){
  state.step(dt,emitters);let count=0;
  const p=state.smoke.slice().sort((a,b)=>((b.x-camera.position.x)**2+(b.z-camera.position.z)**2)-((a.x-camera.position.x)**2+(a.z-camera.position.z)**2));
  for(const q of p){sp.setXYZ(count,q.x,q.y,q.z);ss.setX(count,q.size);sa.setX(count++,q.alpha)}
  smokeGeo.setDrawRange(0,count);smokePoints.visible=count>0;
  if(count){sp.needsUpdate=ss.needsUpdate=sa.needsUpdate=true;smokeMat.uniforms.pointScale.value=renderer.domElement.height*.5*camera.projectionMatrix.elements[5]}
  let i=0;
  function vert(q,dx,dz,width,side,opacity){tp.setXYZ(i,q.x+dx*width*side,q.y+.025,q.z+dz*width*side);te.setX(i,side);ta.setX(i++,opacity)}
  for(const d of state.drivers.values())for(let j=1;j<d.ribbon.length;j++){
   const a=d.ribbon[j-1],b=d.ribbon[j],aa=clamp(1-(state.clock-a.at)/TRAIL_LIFE,0,1),ba=clamp(1-(state.clock-b.at)/TRAIL_LIFE,0,1);
   for(const key of ['left','right']){
    const x=a[key],y=b[key],sx=y.x-x.x,sz=y.z-x.z,l=Math.hypot(sx,sz);if(l<.015||l>12)continue;
    const nx=sz/l,nz=-sx/l,aw=.10+.20*aa,bw=.10+.20*ba;
    vert(x,nx,nz,aw,-1,aa);vert(x,nx,nz,aw,1,aa);vert(y,nx,nz,bw,-1,ba);
    vert(y,nx,nz,bw,-1,ba);vert(x,nx,nz,aw,1,aa);vert(y,nx,nz,bw,1,ba);
   }
  }
  trailGeo.setDrawRange(0,i);trails.visible=i>0;if(i)tp.needsUpdate=te.needsUpdate=ta.needsUpdate=true;
 }
 function reset(){state.reset();smokeGeo.setDrawRange(0,0);trailGeo.setDrawRange(0,0);smokePoints.visible=trails.visible=false}
 return {state,sync,reset,remove:id=>state.remove(id),smokePoints,trails};
}
