// Lightweight fictional arcade effects: two billboard batches and one shared
// scorched body material. Everything is sampled from the existing match clock.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function bombEffectPlan(cars,event,t){
 const fire=[],smoke=[],wrecks=[];
 const add=(a,x,y,z,size,height,alpha,color)=>a.push({x,y,z,size,height,alpha,color});
 for(const c of cars||[]){
  if(c.alive||c.outKind!=='out')continue;
  const age=Math.max(0,(t-c.outAt)/1000);wrecks.push(c);
  if(age<.13)continue;
  const phase=age*3+c.slot*1.7;
  for(let i=0;i<4;i++){
   const a=i*2.39+phase*.13,b=.5+.5*Math.sin(phase*2+i*2.2),side=Math.sin(a)*.47,along=(i%2?1:-1)*.82+Math.cos(a)*.22,yaw=c.yaw||0;
   add(fire,c.x+side*Math.cos(yaw)+along*Math.sin(yaw),1.38+b*.49,c.z+along*Math.cos(yaw)-side*Math.sin(yaw),.95+b*.43,1.65+b*1.15,.78+b*.20,i%2?0xffa52b:0xff4a12);
  }
  for(let i=0;i<5;i++){
   const q=(age*.48+i/5)%1,spin=i*2.39;
   add(smoke,c.x+Math.sin(spin+q)*q*.8,2.0+q*4.0,c.z+Math.cos(spin+q)*q*.8,1.2+q*2,1.3+q*2.4,(1-q)*.65,0x656067);
  }
 }
 const age=event?.kind==='out'?(t-event.at)/1000:99;
 if(age>=0&&age<1.35){
  const {x,z}=event,q=clamp(age/1.35,0,1),exp=1-Math.exp(-age*5.5);
  for(let i=0;i<18;i++){
   const a=i*2.399963,rad=exp*(1.4+(i%5)*.62),height=.8+exp*(1.8+(i%4)*.48);
   const scale=.95+exp*(1.65+(i%3)*.28);
   add(fire,x+Math.sin(a)*rad,height,z+Math.cos(a)*rad,scale,scale*1.08,(1-q)**1.55,i%3===0?0xffe16a:i%3===1?0xff9219:0xff4612);
  }
  if(age<.38){const u=age/.38;add(fire,x,1.55+age*4,z,3.5+u*4,3.5+u*4,(1-u)*.9,0xfff7d0)}
  for(let i=0;i<14;i++){
   const a=i*2.399963,r=.65+exp*(2.5+(i%3)*.6);
   add(smoke,x+Math.sin(a)*r,.55+exp*(1.7+(i%4)*.7),z+Math.cos(a)*r,1.35+exp*2.1,1.3+exp*2.4,Math.sin(Math.PI*q)*.75,0x473c3b);
  }
 }
 return {fire,smoke,wrecks,age};
}
export function createBombEffects(T,scene,glowTexture){
 const capacity=48,dummy=new T.Object3D(),color=new T.Color(),wreckMeshes=new Map();
 const scorched=new T.MeshStandardMaterial({color:0x252427,vertexColors:false,roughness:.95,metalness:.15,flatShading:true,side:T.DoubleSide});
 function batch(additive){
  const g=new T.PlaneGeometry(1,1),opacity=new T.InstancedBufferAttribute(new Float32Array(capacity),1);g.setAttribute('particleAlpha',opacity);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,uniforms:{smoke:{value:additive?0:1}},vertexShader:`
   attribute float particleAlpha;varying vec2 vUV;varying float vAlpha;varying vec3 vColor;
   void main(){vUV=uv;vAlpha=particleAlpha;vColor=instanceColor;
    vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    c.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
    gl_Position=projectionMatrix*c;}`,fragmentShader:`
    varying vec2 vUV;varying float vAlpha;varying vec3 vColor;uniform float smoke;
    void main(){vec2 p=vUV*2.-1.;float shape=length(p);float w=sin(p.x*11.+p.y*8.)*sin(p.y*13.-p.x*5.)*.09;
     float a=1.-smoothstep(.12,1.,shape+w);
     vec3 tint=mix(vColor,vec3(1.,.82,.34), (1.-smoke)*pow(max(0.,1.-shape),3.)*.65);
     gl_FragColor=vec4(tint,pow(a,smoke>.5?1.3:1.9)*vAlpha);
     #include <colorspace_fragment>
    }`});
  const mesh=new T.InstancedMesh(g,m,capacity);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=additive?5:4;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for(let i=0;i<capacity;i++)mesh.setColorAt(i,color.set(0xffffff));scene.add(mesh);return {mesh,opacity};
 }
 const fire=batch(true),smoke=batch(false);
 const glowMat=new T.MeshBasicMaterial({map:glowTexture,color:0xff5917,transparent:true,opacity:.40,depthWrite:false,blending:T.AdditiveBlending});
 const glowGeo=new T.PlaneGeometry(6.5,6.5);
 const flash=new T.Mesh(glowGeo,glowMat.clone());flash.rotation.x=-Math.PI/2;flash.visible=false;scene.add(flash);
 function updateBatch(b,items){
  b.mesh.visible=items.length>0;b.mesh.count=Math.min(capacity,items.length);
  for(let i=0;i<b.mesh.count;i++){const p=items[i];dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.size,p.height,1);dummy.updateMatrix();b.mesh.setMatrixAt(i,dummy.matrix);b.mesh.setColorAt(i,color.set(p.color));b.opacity.setX(i,p.alpha)}
  if(b.mesh.count){b.mesh.instanceMatrix.needsUpdate=true;b.mesh.instanceColor.needsUpdate=true;b.opacity.needsUpdate=true}
 }
 function reset(){for(const item of wreckMeshes.values()){scene.remove(item.body,item.glow)}wreckMeshes.clear();fire.mesh.visible=smoke.mesh.visible=flash.visible=false}
 return {reset,update(match,t,carMeshes){
  const p=bombEffectPlan(match.cars,match.event,t);
  for(const c of p.wrecks){
   const car=carMeshes.get(c.id);if(!car)continue;let item=wreckMeshes.get(c.id);
   if(!item){const body=new T.Mesh(car.geometry,scorched),glow=new T.Mesh(glowGeo,glowMat);glow.rotation.x=-Math.PI/2;scene.add(body,glow);item={body,glow};wreckMeshes.set(c.id,item)}
   item.body.position.set(c.x,0,c.z);item.body.rotation.y=c.yaw;
   item.glow.position.set(c.x,.052,c.z);item.glow.visible=t-c.outAt>130;
  }
  // Alpha-blended smoke is drawn back-to-front by its stable vertical order;
  // fire uses additive blending, so no particle sorting or shadow pass.
  updateBatch(smoke,p.smoke);updateBatch(fire,p.fire);
  flash.visible=p.age>=0&&p.age<.75;
  if(flash.visible){flash.position.set(match.event.x,.06,match.event.z);flash.scale.setScalar(1+p.age*1.5);flash.material.opacity=(1-p.age/.75)*.85}
 }};
}
