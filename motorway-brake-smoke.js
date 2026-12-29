// Lightweight road-space tyre smoke, independent of vehicle physics/network transport.
export const HUMAN_BRAKE_DECEL=19;
export const COAST_DECEL=12;
export const BRAKE_SPEED=24;
export const SMOKE_MAX=112;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export function brakingDeceleration(brake){return brake?HUMAN_BRAKE_DECEL:COAST_DECEL}
// New clients transmit actual brake intent. Older peers only infer a hard
// deceleration from newer samples; duplicate snapshots never manufacture one.
export function remoteBrakeState(prev,next,prior=false){
 if(typeof next?.braking==='boolean')return next.braking;
 if(!prev||!next||!Number.isFinite(prev.speed)||!Number.isFinite(next.speed))return false;
 const dt=(next.elapsed-prev.elapsed)/1000;
 if(dt===0)return prior;
 return dt>0&&dt<=1.0&&next.speed>8&&(prev.speed-next.speed)/dt>14;
}
export function makeTyreSmoke(capacity=SMOKE_MAX){
 const p=[],emit=new Map();let rng=0x38bc417d;
 const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 function reset(){p.length=0;emit.clear()}
 function step(dt,drivers){
  dt=clamp(dt,0,.08);
  for(let i=p.length-1;i>=0;i--){
   const v=p[i]; v.age+=dt;
   if(v.age>=v.life){p.splice(i,1);continue}
   v.s+=v.drift*dt;v.x+=v.sideDrift*dt;v.y+=dt*.44;
   const t=v.age/v.life;v.size=v.baseSize*(1+t*1.8);v.alpha=v.strength*(1-t)*(1-t*.42);
  }
  const seen=new Set();
  for(const d of drivers){
   if(!d.braking||!Number.isFinite(d.speed)||d.speed<=8)continue;
   seen.add(d.id);
   const rate=17;
   let n=(emit.get(d.id)??1)+dt*rate;
   while(n>=1){
    n--;
    const half=clamp(d.width*.44,.31,1.0),rear=clamp(d.length*.32,.65,3.0);
    for(const side of [-1,1]){
     if(p.length>=capacity)p.shift();
     const jitter=(rand()-.5)*.13;
     // Road coordinates relative to the rear axle rather than the bumper.
     const yaw=d.yaw||0;
     const s=d.s-rear*Math.cos(yaw)+side*half*Math.sin(yaw);
     const x=d.x+side*half*Math.cos(yaw)+rear*Math.sin(yaw)+jitter;
     const baseSize=.44+rand()*.20, strength=.84*(0.86+rand()*.14);
     p.push({id:d.id,s,x,y:.16+rand()*.08,age:0,life:.52+rand()*.20,
      drift:d.speed*(.68+rand()*.11),sideDrift:side*(.14+rand()*.25),
      baseSize,size:baseSize,strength,alpha:strength});
    }
   }
   emit.set(d.id,n);
  }
  for(const id of emit.keys())if(!seen.has(id))emit.delete(id);
  return p;
 }
 return {particles:p,capacity,step,reset};
}
// Shared soft opacity texture; used by the same particle data in both renderers.
export function smokeTextureCanvas(){
 const c=document.createElement('canvas');c.width=c.height=96;const ctx=c.getContext('2d');
 const puffs=[[48,48,43,.85],[30,35,27,.47],[65,36,26,.43],[35,64,25,.44],[61,62,28,.42]];
 for(const [x,y,r,a] of puffs){const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba(226,229,231,'+a+')');g.addColorStop(.35,'rgba(214,218,220,'+(a*.76)+')');
  g.addColorStop(.75,'rgba(182,190,194,'+(a*.26)+')');g.addColorStop(1,'rgba(182,190,194,0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
 }
 return c;
}
export function createWebGLTyreSmoke(THREE,scene,capacity=SMOKE_MAX){
 const geo=new THREE.BufferGeometry(),pos=new THREE.BufferAttribute(new Float32Array(capacity*3),3),
    size=new THREE.BufferAttribute(new Float32Array(capacity),1),alpha=new THREE.BufferAttribute(new Float32Array(capacity),1);
 for(const [name,attr] of [['position',pos],['puffSize',size],['puffAlpha',alpha]]){attr.setUsage(THREE.DynamicDrawUsage);geo.setAttribute(name,attr)}
 const map=new THREE.CanvasTexture(smokeTextureCanvas());
 const material=new THREE.ShaderMaterial({transparent:true,depthTest:true,depthWrite:false,uniforms:{smoke:{value:map},pointScale:{value:300}},
  vertexShader:`attribute float puffSize; attribute float puffAlpha; uniform float pointScale; varying float opacity;
  void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(puffSize*pointScale/max(.1,-mv.z),1.,160.);opacity=puffAlpha;}`,
  fragmentShader:`uniform sampler2D smoke; varying float opacity; void main(){vec4 c=texture2D(smoke,gl_PointCoord);
    float a=c.a*opacity;if(a<.008)discard;gl_FragColor=vec4(c.rgb,a);}`});
 const points=new THREE.Points(geo,material);points.name='MotorwayTyreSmoke';points.frustumCulled=false;points.visible=false;scene.add(points);
 function sync(particles,worldX,distance,camera,renderer){
  let n=0;
  // Sort back to front for normal alpha blending; no geometry allocated per frame.
  const sorted=particles.slice().sort((a,b)=>b.s-a.s);
  for(const v of sorted){const z=v.s-distance;if(z<-11||z>160)continue;pos.setXYZ(n,worldX(v.s,v.x),v.y,z);size.setX(n,v.size);alpha.setX(n,v.alpha);n++}
  geo.setDrawRange(0,n);points.visible=n>0;
  if(n){pos.needsUpdate=size.needsUpdate=alpha.needsUpdate=true;
   material.uniforms.pointScale.value=renderer.domElement.height*.5*camera.projectionMatrix.elements[5]}
 }
 function reset(){geo.setDrawRange(0,0);points.visible=false}
 return {points,sync,reset};
}
