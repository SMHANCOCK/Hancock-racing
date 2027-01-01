// Dunsfold Aerodrome (UK) test circuit, original procedural recreation.
// Registered to Steve's supplied UK aerial plan: start/finish, Crooner,
// Wilson, Chicago, Hammerhead, Follow Through, Bentley, Bacharach, Gambon.
// Static scenery only; no external textures, models or network requests.
export const TOP_GEAR_WIDTH=24;
export const DUNSFOLD_PLAN=Object.freeze([
 [700,148],[659,162],[620,175],[579,187],[539,195],[499,200],[459,201],[420,203],[391,209],[370,219],[359,235],[363,254],[380,278],[405,299],[435,310],[465,312],[495,310],[513,321],[518,337],[503,350],[475,360],[431,373],[384,387],[339,402],[293,416],[249,431],[205,447],[160,467],[127,487],[109,501],[96,493],[87,470],[90,448],[109,423],[159,381],[204,341],[248,304],[285,278],[314,263],[340,259],[365,268],[390,282],[417,298],[447,316],[479,319],[517,315],[556,306],[600,290],[645,271],[689,252],[733,234],[762,220],[777,202],[773,179],[751,158],[737,143],[718,144]
]);
const SCALE=.72;
export const dunsfoldWorld=(x,y)=>[(x-455)*SCALE,(y-310)*SCALE];
export const DUNSFOLD_POINTS=Object.freeze(DUNSFOLD_PLAN.map(([x,y])=>Object.freeze(dunsfoldWorld(x,y))));
// A figure-eight cannot use global nearest-point projection: a car at the
// crossing would teleport its lap fraction to the other branch. Restrict
// tracking to a cyclic, physically reachable window around prior progress.
// If the car wanders away, the normal off-road recovery resets it to this
// same branch, not the other half of the course.
export function nearestDunsfoldProgress(pos,guess,samples,window=17){
 const n=samples.length,center=Math.round(((guess%1+1)%1)*n)%n;let best=Infinity,index=center;
 for(let delta=-window;delta<=window;delta++){
  const i=(center+delta+n)%n,q=samples[i],dx=q.x-pos.x,dz=q.z-pos.z;
  const score=dx*dx+dz*dz+.0025*delta*delta;
  if(score<best){best=score;index=i}
 }
 return index/n;
}
export const DUNSFOLD_SECTORS=Object.freeze([.12,.24,.36,.48,.60,.72,.84,.94]);
// The exact stack count is a game-scaled interpretation of the historic
// obstacles. For the figure-eight, the inside of Chicago overlaps the
// Bentley corridor, so the long wall is placed at its safe outer edge and
// the exit gets a short inside wall, rather than blocking the other lap.
export const DUNSFOLD_TYRE_LAYOUT=Object.freeze([
 {name:'Wilson',t:.160,side:1,count:6,height:3},
 {name:'Wilson exit',t:.200,side:-1,count:5,height:3},
 {name:'Chicago outer',t:.325,side:-1,count:13,height:3},
 {name:'Chicago exit',t:.352,side:1,count:9,height:3},
 {name:'Hammerhead approach',t:.49,side:1,count:7,height:3},
 {name:'Hammerhead',t:.536,side:-1,count:9,height:3},
 {name:'Follow Through outer',t:.659,side:-1,count:13,height:3},
 {name:'Follow Through inner',t:.659,side:1,count:11,height:3},
 {name:'Bentley',t:.756,side:1,count:12,height:3},
 {name:'Bacharach',t:.915,side:1,count:7,height:3},
 {name:'Gambon',t:.966,side:1,count:5,height:2}
].map(Object.freeze));
export function planDunsfoldTyreWalls(frame,width=TOP_GEAR_WIDTH){
 const samples=Array.from({length:600},(_,i)=>frame(i/600).p),result=[];
 const clearance=width/2+2.7;
 for(const wall of DUNSFOLD_TYRE_LAYOUT){
  const f=frame(wall.t);
  for(let i=0;i<wall.count;i++){
   const d=(i-(wall.count-1)/2)*2.7;
   const x=f.p.x+f.normal.x*wall.side*(width/2+3.05)+f.tan.x*d,z=f.p.z+f.normal.z*wall.side*(width/2+3.05)+f.tan.z*d;
   if(samples.some(p=>(p.x-x)**2+(p.z-z)**2<clearance**2)||result.some(p=>(p.x-x)**2+(p.z-z)**2<2.45**2))continue;
   result.push({x,z,height:wall.height,name:wall.name});
  }
 }
 return result;
}
// A kerb or painted edge must never run through the other leg of the
// figure-eight. Use a load-time centreline sample test for visible markings,
// not a runtime collision wall (the open crossover must remain driveable).
export function dunsfoldBoundaryClearance(frame,width=TOP_GEAR_WIDTH){
 const samples=Array.from({length:1200},(_,i)=>({t:i/1200,p:frame(i/1200).p}));
 return (t,x,z)=>!samples.some(s=>{
  const d2=(s.p.x-x)**2+(s.p.z-z)**2;
  // A curve's inside offset can fold over the adjacent approach even
  // when it isn't a separate leg. Never draw a stripe in the driving lane.
  return d2<(width/2-1.6)**2||
    (Math.abs(((s.t-t+1.5)%1)-.5)>.065&&d2<(width/2+.35)**2);
 });
}
export const DUNSFOLD_KERB_LAYOUT=Object.freeze([
 [.176,-1,13],[.317,-1,20],[.532,1,16],[.683,1,16],
 [.756,1,20],[.915,-1,12],[.966,-1,12]
].map(Object.freeze));
// Chicago and Bentley share their inside pavement with a different route
// leg. Move their red/white visual kerbs to the clear OUTER boundary and
// omit every section that would falsely mark the crossing branch.
export function planDunsfoldKerbs(frame,width=TOP_GEAR_WIDTH){
 const clear=dunsfoldBoundaryClearance(frame,width),result=[];
 for(const [center,side,count] of DUNSFOLD_KERB_LAYOUT)for(let i=0;i<count;i++){
  const t=center+(i-(count-1)/2)*.0021,a=frame(t-.00105),b=frame(t+.00105),f=frame(t);
  const qa=a.p.clone().addScaledVector(a.normal,side*(width/2-.65)),qb=b.p.clone().addScaledVector(b.normal,side*(width/2-.65));
  if(qb.clone().sub(qa).dot(f.tan)<.35)continue;
  const points=[];
  for(const v of [a,b])for(const off of [width/2-1.15,width/2-.12]){
   const q=v.p.clone().addScaledVector(v.normal,side*off);points.push(q);
  }
  if(!points.every(q=>clear(t,q.x,q.z))||!clear(t,(qa.x+qb.x)/2,(qa.z+qb.z)/2))continue;
  result.push({center,t,side,index:i,points,p:f.p});
 }
 return result;
}
// The flat inner terrain envelope encloses the entire airport, including
// diagonal runway ends and wide apron. The fourth-power superellipse
// preserves the same mesh density while raising hills only outside it.
export function dunsfoldHillXZ(r,a){
 const axis=v=>Math.sign(v)*Math.sqrt(Math.abs(v));
 return [axis(Math.cos(a))*(400+245*r),axis(Math.sin(a))*(270+207*r)];
}
// Dunsfold-specific static material treatment. Each noise field is generated
// once, with wraparound interpolation so repeating texture tiles do not seam.
let dunsfoldTextureCache;
const dunsfoldRand=seed=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
function dunsfoldNoise(size,cells,random){
 const grid=Float32Array.from({length:cells*cells},random),out=new Float32Array(size*size);
 for(let y=0;y<size;y++){let ty=y*cells/size,iy=Math.floor(ty),v=ty-iy;v=v*v*(3-2*v);
  for(let x=0;x<size;x++){let tx=x*cells/size,ix=Math.floor(tx),u=tx-ix;u=u*u*(3-2*u);
   const a=grid[iy*cells+ix],b=grid[iy*cells+(ix+1)%cells],c=grid[((iy+1)%cells)*cells+ix],d=grid[((iy+1)%cells)*cells+(ix+1)%cells];
   out[y*size+x]=(a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
  }
 }return out;
}
function dunsfoldCanvas(size){const c=document.createElement('canvas');c.width=c.height=size;return c}
function dunsfoldTile(THREE,c,repeatX=1,repeatY=1){
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeatX,repeatY);t.anisotropy=2;return t;
}
// Original warm-toned weathered tarmac texture, no runtime post-processing,
// extra light passes, or expensive per-pixel procedural shader.
export function dunsfoldAsphaltTexture(THREE){
 if(dunsfoldTextureCache?.asphalt)return dunsfoldTextureCache.asphalt;
 const size=512,c=dunsfoldCanvas(size),ctx=c.getContext('2d'),im=ctx.createImageData(size,size),random=dunsfoldRand(1973),coarse=dunsfoldNoise(size,5,random),medium=dunsfoldNoise(size,22,random),fine=dunsfoldNoise(size,94,random);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,k=i*4,grain=(random()-.5)*47,streak=7*Math.sin(y*.026+6*coarse[i]),v=199+47*coarse[i]+20*(medium[i]-.5)+24*(fine[i]-.5)+grain+streak;
  const brown=(medium[i]-.5)*8;im.data[k]=v+brown+5;im.data[k+1]=v+1;im.data[k+2]=v-brown-6;im.data[k+3]=255;
 }
 ctx.putImageData(im,0,0);
 // Long contraction seams and short cracks, with soft pale edges.
 for(let i=0;i<9;i++){
  let x=random()*size,y=random()*size;const pts=[[x,y]],n=4+Math.floor(random()*7);
  for(let j=0;j<n;j++){x+=9+random()*27;y+=(random()-.5)*13;pts.push([x,y])}
  for(const shift of [0,-size,size]){ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(pts[0][0]+shift,pts[0][1]);for(const p of pts.slice(1))ctx.lineTo(p[0]+shift,p[1]);ctx.strokeStyle='rgba(39,38,36,.24)';ctx.lineWidth=.6+random()*1.0;ctx.stroke()}
 }
 const tex=dunsfoldTile(THREE,c);(dunsfoldTextureCache??={}).asphalt=tex;return tex;
}
function dunsfoldGrassTexture(THREE){
 if(dunsfoldTextureCache?.grass)return dunsfoldTextureCache.grass;
 const size=256,c=dunsfoldCanvas(size),ctx=c.getContext('2d'),im=ctx.createImageData(size,size),random=dunsfoldRand(727),coarse=dunsfoldNoise(size,5,random),fine=dunsfoldNoise(size,36,random);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,k=i*4,band=9*Math.cos(2*Math.PI*x/size),fleck=(random()-.5)*31,v=211+26*coarse[i]+15*(fine[i]-.5)+band+fleck;
  im.data[k]=v+5*coarse[i];im.data[k+1]=v+6;im.data[k+2]=v-18-12*coarse[i];im.data[k+3]=255;
 }
 ctx.putImageData(im,0,0);const tex=dunsfoldTile(THREE,c,38,34);(dunsfoldTextureCache??={}).grass=tex;return tex;
}
function dunsfoldMarkingTexture(THREE){
 if(dunsfoldTextureCache?.paint)return dunsfoldTextureCache.paint;
 const size=128,c=dunsfoldCanvas(size),ctx=c.getContext('2d'),im=ctx.createImageData(size,size),random=dunsfoldRand(473),grain=dunsfoldNoise(size,19,random);
 for(let i=0;i<size*size;i++){let v=235+14*random(),wear=random();if(wear<.075||grain[i]<.18)v=129+75*random();im.data[i*4]=v;im.data[i*4+1]=v;im.data[i*4+2]=v-3;im.data[i*4+3]=255}
 ctx.putImageData(im,0,0);const tex=dunsfoldTile(THREE,c,2,6);(dunsfoldTextureCache??={}).paint=tex;return tex;
}
function dunsfoldSheetTexture(THREE){
 const c=dunsfoldCanvas(128),ctx=c.getContext('2d'),random=dunsfoldRand(472);
 ctx.fillStyle='#d9d8cf';ctx.fillRect(0,0,128,128);
 for(let i=0;i<128;i+=8){ctx.fillStyle='rgba(49,54,54,.15)';ctx.fillRect(i,0,2,128);ctx.fillStyle='rgba(255,255,255,.20)';ctx.fillRect(i+2,0,1,128)}
 for(let y=0;y<128;y+=32){ctx.fillStyle='rgba(66,67,62,.10)';ctx.fillRect(0,y,128,1)}
 for(let i=0;i<80;i++){ctx.fillStyle='rgba(77,74,62,.07)';ctx.fillRect(random()*128,random()*128,1+random()*2,1+random()*5)}
 return dunsfoldTile(THREE,c,5,2);
}
// A single baked equirectangular sky, shaded cumulus rather than flat solid
// cloud geometry. Generated once on a small canvas; the renderer's ordinary
// background pass displays it, with no extra scene draw calls.
function dunsfoldSky(THREE){
 const w=1024,h=512,c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
 const gr=ctx.createLinearGradient(0,0,0,h);for(const [t,col] of [[0,'#2c6bac'],[.23,'#5f97d1'],[.36,'#88b6e5'],[.50,'#b6d0e0'],[.62,'#c5d3d5'],[1,'#a7b3af']])gr.addColorStop(t,col);ctx.fillStyle=gr;ctx.fillRect(0,0,w,h);
 const rand=dunsfoldRand(164);
 // Individual puffy cloud banks share their physically inspired shaded
 // underside/toplight gradient; small noisy alpha edges soften all lobes.
 function puffBank(seed){
  const cw=256,ch=96,b=document.createElement('canvas');b.width=cw;b.height=ch;const bc=b.getContext('2d'),im=bc.createImageData(cw,ch),r=dunsfoldRand(seed),fine=dunsfoldNoise(256,23,r),medium=dunsfoldNoise(256,8,r),lobes=[];
  for(let i=0;i<12;i++){const t=i/11,x=43+t*170+(r()-.5)*8,y=57-12*Math.sin(t*Math.PI)+(r()-.5)*8;lobes.push([x,y,19+r()*17,13+r()*14,1])}
  for(let i=0;i<4;i++){let t=.21+r()*.57;lobes.push([t*256,33+r()*12,16+r()*15,14+r()*14,.88])}
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){
   let den=0,top=0;for(const [cx,cy,rx,ry,a] of lobes){const dx=(x-cx)/rx,dy=(y-cy)/ry,d=Math.max(0,1-dx*dx-dy*dy)*a;if(d>den){den=d;top=Math.max(0,-dy)}}
   const n=fine[y*cw+x],m=medium[y*cw+x],q=Math.max(0,Math.min(1,(den+(n-.5)*.19+(m-.5)*.24-.04)/.28)),edge=Math.min(1,Math.min(x,cw-1-x,y,ch-1-y)/8),alpha=q*q*(3-2*q)*edge*edge*(3-2*edge),light=Math.max(0,Math.min(1,(.88-y/ch)*1.30+top*.23+(n-.5)*.14));
   const k=(y*cw+x)*4;im.data[k]=174+80*light;im.data[k+1]=187+64*light;im.data[k+2]=204+44*light;im.data[k+3]=Math.round(alpha*244)
  }
  bc.putImageData(im,0,0);return b;
 }
 const banks=[[26,174,178,54],[210,132,210,70],[455,172,172,53],[660,142,235,69],[882,191,195,48],[365,210,110,31],[110,215,90,26],[755,211,112,29]];
 for(let i=0;i<banks.length;i++){const [x,y,ww,hh]=banks[i],cloud=puffBank(1009+i*719);for(const shift of [0,-w,w])ctx.drawImage(cloud,x+shift,y,ww,hh)}
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.mapping=THREE.EquirectangularReflectionMapping;return texture;
}
function dunsfoldContactShadows(THREE,scene,rows){
 if(!rows.length)return;
 const c=dunsfoldCanvas(128),ctx=c.getContext('2d'),gr=ctx.createRadialGradient(64,64,4,64,64,64);
 for(const [x,a] of [[0,.52],[.30,.44],[.58,.27],[.80,.08],[1,0]])gr.addColorStop(x,'rgba(24,29,26,'+a+')');
 ctx.fillStyle=gr;ctx.fillRect(0,0,128,128);
 const mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,opacity:.63,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const result=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),mat,rows.length),o=new THREE.Object3D();
 for(let i=0;i<rows.length;i++){const [x,y,z,w,d,a]=rows[i];o.position.set(x,y,z);o.rotation.set(-Math.PI/2,0,a);o.scale.set(w,d,1);o.updateMatrix();result.setMatrixAt(i,o.matrix)}
 result.instanceMatrix.needsUpdate=true;result.name='Dunsfold baked contact shadows';scene.add(result);
}
// The existing orange cone markers, outside the legal line of both branches.
export function planDunsfoldCones(frame,width=TOP_GEAR_WIDTH){
 const samples=Array.from({length:420},(_,i)=>frame(i/420).p),cones=[];
 for(const t of [.18,.26,.37,.48,.53,.66,.74,.95]){
  const f=frame(t);
  for(const side of [-1,1])for(const d of [-5,0,5]){
   const nx=f.normal.x*side,nz=f.normal.z*side;
   const x=f.p.x+nx*(width/2+.9)+f.tan.x*d,z=f.p.z+nz*(width/2+.9)+f.tan.z*d;
   if(samples.some(p=>(p.x-x)**2+(p.z-z)**2<=(width/2+.25)**2))continue;
   cones.push({x,z,nx,nz,t});
  }
 }
 return cones;
}
// Relay and client share the same Catmull-Rom reference and cone ordering.
export function dunsfoldConeReferenceFrame(t){
 const n=DUNSFOLD_POINTS.length;
 function sample(t){const f=((t%1+1)%1)*n,i=Math.floor(f),u=f-i,a=DUNSFOLD_POINTS[(i-1+n)%n],b=DUNSFOLD_POINTS[i],c=DUNSFOLD_POINTS[(i+1)%n],d=DUNSFOLD_POINTS[(i+2)%n];
  const v=[0,1].map(k=>.5*(2*b[k]+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u));return {x:v[0],z:v[1]}}
 const p=sample(t),a=sample(t-.0002),b=sample(t+.0002),l=Math.hypot(b.x-a.x,b.z-a.z)||1,tan={x:(b.x-a.x)/l,z:(b.z-a.z)/l};
 return {p,tan,normal:{x:-tan.z,z:tan.x}}
}
export const DUNSFOLD_CONE_ANGLE_STEPS=256;
export const DUNSFOLD_CONE_STEP=1/60;
// Sweep the car centre against the cone's visible base plus the car's
// modest contact radius. A single long substep cannot tunnel through it.
export function sweptDunsfoldCone(x0,z0,x1,z1,cone,radius=1.5){
 const dx=x1-x0,dz=z1-z0,length2=dx*dx+dz*dz;
 const t=length2>1e-8?Math.max(0,Math.min(1,((cone.x-x0)*dx+(cone.z-z0)*dz)/length2)):0;
 return (x0+t*dx-cone.x)**2+(z0+t*dz-cone.z)**2<=radius*radius;
}
// Lightweight local visual/physics field: two draws for all cones and their
// bases. Knocked cones are cosmetic debris, never additional road blockers.
export function createDunsfoldConeField(THREE,scene,frame,width=TOP_GEAR_WIDTH){
 return createCircuitConeField(THREE,scene,planDunsfoldCones(frame,width));
}
// Shared deterministic strike/flight/replay engine. The sloping street
// circuit simply provides a terrain sampler and an orange/white cone mesh.
function stripedRoadConeGeometry(THREE){
 const positions=[],colors=[],color=new THREE.Color();
 function triangle(a,b,c,tint){color.set(tint);for(const p of [a,b,c]){positions.push(...p);colors.push(color.r,color.g,color.b)}}
 const n=5,rings=[[.31,.04],[.20,.34],[.12,.56],[.026,.87]],tints=[0xf47728,0xfaf7e9,0xf47728];
 function point(ring,i){const a=i/n*Math.PI*2;return [Math.cos(a)*ring[0],ring[1],Math.sin(a)*ring[0]]}
 for(let i=0;i<n;i++)for(let band=0;band<3;band++){
  const a=point(rings[band],i),b=point(rings[band],i+1),c=point(rings[band+1],i+1),d=point(rings[band+1],i);
  triangle(a,c,b,tints[band]);triangle(a,d,c,tints[band]);
 }
 // Flat dark rubber foot: only two triangles, no hidden undersides needed.
 triangle([-.36,.04,-.36],[-.36,.04,.36],[.36,.04,.36],0x303435);
 triangle([-.36,.04,-.36],[.36,.04,.36],[.36,.04,-.36],0x303435);
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();return geometry;
}
export function createCircuitConeField(THREE,scene,positions,{ground=()=>0,street=false}={}){
 const cones=positions.map(c=>({...c,hit:false,age:0,accumulator:0,impactAngle:-1,impactPace:0,y:0,vx:0,vy:0,vz:0,angle:0,spin:0,axisX:1,axisZ:0}));
 const body=new THREE.InstancedMesh(street?stripedRoadConeGeometry(THREE):new THREE.ConeGeometry(.55,1.35,7),new THREE.MeshStandardMaterial({color:street?0xffffff:0xdb7435,vertexColors:street,roughness:1,flatShading:true,side:street?THREE.DoubleSide:THREE.FrontSide}),cones.length);
 const base=street?null:new THREE.InstancedMesh(new THREE.BoxGeometry(1.2,.16,1.2),new THREE.MeshStandardMaterial({color:0x25282a,roughness:1}),cones.length);
 body.name=street?'Heathfield moving striped cones':'Dunsfold moving cone bodies';if(base)base.name='Dunsfold moving cone bases';
 for(const mesh of [body,base])if(mesh){mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh)}
 const moving=new Set(),matrix=new THREE.Matrix4(),translated=new THREE.Matrix4(),result=new THREE.Matrix4(),q=new THREE.Quaternion(),axis=new THREE.Vector3(),p=new THREE.Vector3(),unit=new THREE.Vector3(1,1,1);
 function draw(i){
  const c=cones[i];axis.set(c.axisX,0,c.axisZ);q.setFromAxisAngle(axis,c.angle);p.set(c.x,ground(c.x,c.z)+c.y,c.z);
  matrix.compose(p,q,unit);if(street){body.setMatrixAt(i,matrix);return}translated.makeTranslation(0,.35,0);body.setMatrixAt(i,result.copy(matrix).multiply(translated));translated.makeTranslation(0,-.08,0);base.setMatrixAt(i,matrix.multiply(translated));
 }
 function upload(){body.instanceMatrix.needsUpdate=true;if(base)base.instanceMatrix.needsUpdate=true}
 function reset(){
  moving.clear();for(let i=0;i<cones.length;i++){Object.assign(cones[i],positions[i],{hit:false,age:0,accumulator:0,impactAngle:-1,impactPace:0,y:0,vx:0,vy:0,vz:0,angle:0,spin:0,axisX:1,axisZ:0});draw(i)}upload()
 }
 function step(c,dt){
  c.age+=dt;c.x+=c.vx*dt;c.z+=c.vz*dt;c.y+=c.vy*dt;c.vy-=17*dt;c.angle+=c.spin*dt;
  const drag=Math.exp(-dt*(c.y>.12?1.5:5));c.vx*=drag;c.vz*=drag;
  if(c.y<.12&&c.vy<0){c.y=.12;if(c.vy<-.75)c.vy=-c.vy*.25;else{c.vy=0;c.spin*=Math.exp(-dt*7)}}
  if(c.age>=1.7-1e-8){c.age=1.7;c.y=.18;c.angle=Math.PI/2;c.vx=c.vy=c.vz=c.spin=0}
 }
 function launch(i,angle,pace,age=0,canonical=false){
  if(!Number.isInteger(i)||!cones[i]||!Number.isInteger(angle)||angle<0||angle>=DUNSFOLD_CONE_ANGLE_STEPS||!Number.isInteger(pace)||pace<1||pace>55)return false;
  const c=cones[i],strength=pace/55,a=angle*2*Math.PI/DUNSFOLD_CONE_ANGLE_STEPS;
  if(c.hit&&(!canonical||c.impactAngle===angle&&c.impactPace===pace))return false;
  Object.assign(c,positions[i],{hit:true,age:0,accumulator:0,impactAngle:angle,impactPace:pace,y:0,angle:0});
  const forward=3+5*strength,side=3.7+3.8*strength;
  c.vx=Math.cos(a)*forward+c.nx*side;c.vz=Math.sin(a)*forward+c.nz*side;c.vy=2.8+3.4*strength;
  // An unlucky approach opposing the closure arm must still visibly flick
  // the lighter street cone away, rather than cancelling lateral motion.
  if(street){const drift=Math.hypot(c.vx,c.vz);if(drift<3.3){if(drift>.05){c.vx*=3.3/drift;c.vz*=3.3/drift}else{c.vx=c.nx*3.3;c.vz=c.nz*3.3}}}
  const l=Math.hypot(c.vx,c.vz)||1;c.axisX=c.vz/l;c.axisZ=-c.vx/l;c.spin=5+5*strength;moving.add(i);
  if(age>0){const count=Math.min(102,Math.floor(age/DUNSFOLD_CONE_STEP+1e-8));for(let j=0;j<count;j++)step(c,DUNSFOLD_CONE_STEP);if(c.age>=1.7)moving.delete(i);draw(i);upload()}
  return true
 }
 function strike(x0,z0,x1,z1,speed,onHit){
  const dx=x1-x0,dz=z1-z0,d=Math.hypot(dx,dz),pace=Math.abs(speed);
  if(!Number.isFinite(pace)||pace<1||d<.001||d>18)return 0;
  const angle=(Math.round(Math.atan2(dz,dx)/(2*Math.PI)*DUNSFOLD_CONE_ANGLE_STEPS)+DUNSFOLD_CONE_ANGLE_STEPS)%DUNSFOLD_CONE_ANGLE_STEPS,qPace=Math.min(55,Math.max(1,Math.round(pace)));
  let loss=0;
  for(let i=0;i<cones.length;i++){
   const c=cones[i];if(c.hit||!sweptDunsfoldCone(x0,z0,x1,z1,c))continue;
   launch(i,angle,qPace);onHit?.([i,angle,qPace]);
   // No rigid barrier separation, heading change or drift/boost wipe.
   loss=Math.max(loss,.06+.07*Math.min(1,pace/55));
  }
  return loss;
 }
 function applyHit(event,age){if(!Array.isArray(event))return false;return launch(event[0],event[1],event[2],Math.max(0,Math.min(1.7,Number(age)||0)),true)}
 function tick(dt){
  if(!moving.size)return;
  let changed=false;
  for(const i of moving){
   const c=cones[i];c.accumulator+=dt;
   const count=Math.min(102,Math.floor(c.accumulator/DUNSFOLD_CONE_STEP+1e-8));c.accumulator-=count*DUNSFOLD_CONE_STEP;
   if(!count)continue;
   for(let j=0;j<count&&c.age<1.7;j++)step(c,DUNSFOLD_CONE_STEP);
   if(c.age>=1.7)moving.delete(i);draw(i);changed=true;
  }
  if(changed)upload();
 }
 reset();
 return {reset,strike,applyHit,tick,cones};
}
export function addDunsfoldScenery(THREE,scene,mesh,frame,width=TOP_GEAR_WIDTH){
 const M=(color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness,flatShading:true});
 const runway=M(0x77736e),apron=M(0x99958a),darkPatch=M(0x4c4945),pale=M(0xe8e5db),yellow=M(0xd7b83e),rubber=M(0x242525),concrete=M(0xaaa79d),roof=M(0x747c72),cream=M(0xc3c5b9),glass=M(0x33474e),black=M(0x21282c),red=M(0xb33b37),blue=M(0x233c62),silver=M(0xaab1b4);
 const airfieldTexture=dunsfoldAsphaltTexture(THREE);runway.map=airfieldTexture.clone();runway.map.repeat.set(4,32);runway.map.needsUpdate=true;apron.map=airfieldTexture.clone();apron.map.repeat.set(4,7);apron.map.needsUpdate=true;
 const marking=dunsfoldMarkingTexture(THREE),markWhite=M(0xf0ede4),markYellow=M(0xe1bc3d);markWhite.map=marking;markYellow.map=marking;
 const grassTex=dunsfoldGrassTexture(THREE),fieldTex=grassTex.clone();fieldTex.repeat.set(2,2);fieldTex.needsUpdate=true;
 const baseBox=new THREE.BoxGeometry(1,1,1),planeGeo=new THREE.PlaneGeometry(1,1),cyl=new THREE.CylinderGeometry(1,1,1,10),obstacles=[],shadowRows=[];
 const shadow=(x,z,w,d,a=0,y=-.315)=>shadowRows.push([x,y,z,w,d,a]);
 // Only Dunsfold calls this function. Keep the engine's normal renderer,
 // adaptive resolution and existing lights. A baked sky is the background.
 scene.background=dunsfoldSky(THREE);
 if(scene.fog){scene.fog.color.set(0xc2d2db);scene.fog.near=245;scene.fog.far=740}
 for(const o of scene.children){
  if(o.isHemisphereLight){o.color.set(0xdce8f4);o.groundColor.set(0x8a835c);o.intensity=1.48}
  if(o.isDirectionalLight){o.color.set(0xffe6bb);o.intensity=2.58;o.position.set(-125,105,62)}
  if(o.isMesh&&o.material){
   const hex=o.material.color?.getHex?.();
   if(o.geometry?.type==='PlaneGeometry'&&o.geometry.parameters?.width===1000){o.material.color.set(0x78944b);o.material.map=grassTex;o.material.needsUpdate=true}
   if(hex===0x5e6261){o.material.color.set(0x706b68);o.material.map=airfieldTexture;o.material.needsUpdate=true}
   if(hex===0xfff2d5){o.material.color.set(0xf0ede4);o.material.map=marking;o.material.needsUpdate=true}
  }
 }
 const rnd=i=>{const x=Math.sin(i*127.1+33.7)*43758.5453;return x-Math.floor(x)};
 const safeSamples=Array.from({length:420},(_,i)=>frame(i/420).p);
 const safe=(x,z,r)=>safeSamples.every(p=>(p.x-x)**2+(p.z-z)**2>(width/2+r)**2);
 function box(x,y,z,w,h,d,m,yaw=0){const o=mesh(baseBox,m,x,y,z);o.scale.set(w,h,d);o.rotation.y=yaw;return o}
 function plane(x,z,w,d,m,yaw=0,y=-.14){const surface=m===pale?markWhite:m===yellow?markYellow:m;const o=mesh(planeGeo,surface,x,y,z);o.scale.set(w,d,1);o.rotation.x=-Math.PI/2;o.rotation.z=yaw;return o}
 function strip(a,b,w,m,y=-.19){
  const [x,z]=dunsfoldWorld(...a),[X,Z]=dunsfoldWorld(...b),len=Math.hypot(X-x,Z-z),ang=Math.atan2(X-x,Z-z);
  return plane((x+X)/2,(z+Z)/2,w,len,m,ang,y);
 }
 // Real airfield runway intersections: additional tarmac is visual terrain,
 // the narrow painted test route remains the game's checkpoint corridor.
 const rA=[45,526],rB=[884,177],sA=[295,222],sB=[883,494];
 strip(rA,rB,49,runway,-.25);strip(sA,sB,38,runway,-.24);
 strip([345,260],[850,487],43,apron,-.27);
 strip([79,495],[151,424],30,apron,-.23);
 strip([688,150],[805,118],24,apron,-.23);
 strip([715,145],[851,127],21,apron,-.23);
 // Runway centerline and edge markings, threshold bars, weathered skid marks.
 function axis(a,b){const [x,z]=dunsfoldWorld(...a),[X,Z]=dunsfoldWorld(...b),L=Math.hypot(X-x,Z-z),dx=(X-x)/L,dz=(Z-z)/L;return {x,z,L,dx,dz,nx:-dz,nz:dx,ang:Math.atan2(dx,dz)}}
 function at(a,d,l=0){return [a.x+a.dx*d+a.nx*l,a.z+a.dz*d+a.nz*l]}
 const r=axis(rA,rB),s=axis(sA,sB);
 for(const [a,w] of [[r,49],[s,38]]){
  for(let d=18;d<a.L-15;d+=25){const [x,z]=at(a,d);plane(x,z,.65,11,pale,a.ang,-.045)}
  for(const off of [-w/2+1.1,w/2-1.1]){const [x,z]=at(a,a.L/2,off);plane(x,z,.48,a.L-6,pale,a.ang,-.08)}
  for(let i=0;i<24;i++){const [x,z]=at(a,18+rnd(i*13+7)*(a.L-36),(rnd(i*11+9)-.5)*(w-7));plane(x,z,1.2+rnd(i+17)*2,8+rnd(i+3)*14,darkPatch,a.ang+(rnd(i+9)-.5)*.025,-.09)}
 }
 for(const end of [r, {x:r.x+r.dx*r.L,z:r.z+r.dz*r.L,L:r.L,dx:-r.dx,dz:-r.dz,nx:-r.nx,nz:-r.nz,ang:r.ang+Math.PI}]){
  for(let i=-5;i<=5;i++){if(i===0)continue;const [x,z]=at(end,17,i*3.2);plane(x,z,1.2,11,pale,end.ang,-.035)}
 }
 function lettering(text,x,z,w,d,yaw=0,bg=null,color='#f0eddd'){
  const c=document.createElement('canvas');c.width=256;c.height=128;const ctx=c.getContext('2d');if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,256,128)}else ctx.clearRect(0,0,256,128);
  ctx.font='bold 90px Arial';ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,66,240);ctx.globalCompositeOperation='destination-out';ctx.fillStyle='rgba(0,0,0,.28)';for(let i=0;i<340;i++){const r=dunsfoldRand(i+201);ctx.fillRect(r()*256,r()*128,.5+r()*1.8,.5+r()*2)}ctx.globalCompositeOperation='source-over';
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
  const o=new THREE.Mesh(planeGeo,mat);o.position.set(x,.015,z);o.rotation.x=-Math.PI/2;o.rotation.z=yaw;o.scale.set(w,d,1);scene.add(o);return o
 }
 let [tx,tz]=at(r,38);lettering('07',tx,tz,16,10,r.ang);[tx,tz]=at(r,r.L-37);lettering('25',tx,tz,16,10,r.ang+Math.PI);
 // Airline taxiway yellow broken guidance lines outside the route.
 for(let i=0;i<10;i++){const [x,z]=at(s,s.L*.59+i*9,10);plane(x,z,.3,7,yellow,s.ang,-.035)}
 // Green English grass and broad mown strips, rather than the default desert
 // cacti, coastal rocks or city. Subtle bands follow airfield orientation.
 const grassTones=[M(0x789447),M(0x739047),M(0x79934a),M(0x7c954a)];for(const m of grassTones)m.map=fieldTex;
 for(let ix=-6;ix<=6;ix++)for(let iz=-4;iz<=4;iz++){
  const x=ix*58,z=iz*54;
  if(!safe(x,z,32))continue;
  plane(x,z,56,52,grassTones[(ix+iz+32)%4],.035,-.39);
 }
 // Painted course arrows and racing route cues on the airport pavement,
 // especially important at the Chicago / Follow Through crossing.
 for(const t of [.14,.24,.39,.56,.68,.78,.89]){
  const f=frame(t),ang=Math.atan2(f.tan.x,f.tan.z),p=f.p;const o=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:0xe8dfb1,side:THREE.DoubleSide}));
  const marks=[[-1.0,-2.5],[1.0,-2.5],[1.0,.3],[2.1,.3],[0,3.0],[-2.1,.3],[-1.0,.3]];
  const vs=[],indices=[0,1,2,0,2,6,3,4,5,3,5,6,2,3,6];
  for(const [u,v] of marks){vs.push(p.x+f.normal.x*u+f.tan.x*v,.03,p.z+f.normal.z*u+f.tan.z*v)}
  o.geometry.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));o.geometry.setIndex(indices);scene.add(o);
 }
 // The programme's distinctive long, bundled tyre walls are concentrated
 // at Chicago, the fast Follow Through / Bentley crossover and the braking
 // corners. They are solid, but remain outside BOTH legal branches.
 const tyreGeo=new THREE.TorusGeometry(1.05,.38,5,12);
 const tyreDark=[rubber,M(0x272d30),M(0x33383b)];
 for(const [i,stack] of planDunsfoldTyreWalls(frame,width).entries()){
  const {x,z,height}=stack;
  for(let j=0;j<height;j++){
   const rowColour=DUNSFOLD_TYRE_LAYOUT.findIndex(w=>w.name===stack.name)%tyreDark.length;
   const o=mesh(tyreGeo,tyreDark[rowColour],x,.30+j*.62,z);o.rotation.x=Math.PI/2;
  }
  obstacles.push({x,z,radius:1.45});shadow(x+.45,z-.25,4.4,3.8,0,-.024);
 }
 // Period photographs show narrow red-and-white painted/low kerbs, not
 // continuous F1-style guardrails. Mark the important corner apexes only.
 const kerbRed=M(0xb94b42),kerbWhite=M(0xe5e0cf);
 // Curved edge ribbons follow the actual usable boundary. No stripe
 // crossing the other leg, no folded inside offset at a hairpin.
 for(const {side,index:i,points,p} of planDunsfoldKerbs(frame,width)){
  const positions=points.flatMap(q=>[q.x-p.x,.018,q.z-p.z]);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(side>0?[0,1,2,1,3,2]:[0,2,1,1,2,3]);geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));geo.computeVertexNormals();
  mesh(geo,i%2?kerbRed:kerbWhite,p.x,0,p.z);
 }
 // Two historic steel-covered Harrier tethering pads beside the Hammerhead
 // approach. Flush with the apron: these are visual landmarks, not hazards.
 for(const [px,py] of [[164,453],[178,446]]){
  const [x,z]=dunsfoldWorld(px,py);
  plane(x,z,6.8,6.8,darkPatch,0,-.015);
  for(let i=-2;i<=2;i++)plane(x+i*1.16,z,.12,6.5,concrete,0,-.009);
  for(let i=-2;i<=2;i++)plane(x,z+i*1.16,6.5,.12,concrete,0,-.008);
 }
 // Three clusters of original broadleaf trees around the actual wooded margins.
 const trunkGeo=new THREE.CylinderGeometry(.45,.65,5,6),leafGeo=new THREE.IcosahedronGeometry(1,1),leafMats=[new THREE.MeshStandardMaterial({color:0x446e35,roughness:1,flatShading:false}),new THREE.MeshStandardMaterial({color:0x577b39,roughness:1,flatShading:false}),new THREE.MeshStandardMaterial({color:0x6e8948,roughness:1,flatShading:false})],trunkMat=M(0x655643);
 const clusters=[[111,142,76,48,110],[274,140,52,30,53],[520,122,70,35,60],[532,550,66,34,75],[748,545,80,34,90],[74,369,18,80,65]];
 let seed=0;
 for(const [px,py,rx,rz,count] of clusters)for(let i=0;i<count;i++){
  let a=rnd(++seed)*Math.PI*2,radius=Math.sqrt(rnd(seed+101)),[x,z]=dunsfoldWorld(px+Math.cos(a)*radius*rx,py+Math.sin(a)*radius*rz),sc=.72+rnd(seed+13)*.65;if(!safe(x,z,5*sc))continue;
  const trunk=mesh(trunkGeo,trunkMat,x,2.1*sc-.4,z);trunk.scale.set(sc,sc,sc);
  for(let layer=0;layer<2;layer++){const o=mesh(leafGeo,leafMats[(seed+layer)%3],x+(rnd(seed+layer+41)-.5)*1.5,4.4*sc+layer*2.2*sc,z);o.scale.set((3.45-layer*.7)*sc,(3.35-layer*.65)*sc,(3.25-layer*.4)*sc);o.rotation.y=2*Math.PI*rnd(seed+layer+314)}
  obstacles.push({x,z,radius:.65*sc});shadow(x+1.8*sc,z-.8*sc,7.5*sc,6.0*sc,.2,-.31);
 }
 // Layered gentle Surrey hills with mown fields and wooded hedgerows.
 // The inner flat airfield is untouched. This whole terrain is visual,
 // beyond the collision corridor, one fixed mesh and one forest instance.
 {
  const N=96,levels=[0,.22,.46,.70,1.0,1.4],pos=[],col=[],uv=[],idx=[];
  const H=(r,a)=>{const amp=Math.min(1,r*2.4);return -.46+amp*(7+11*(.5+.5*Math.sin(a*3+.7))+9*(.5+.5*Math.cos(a*5-1.4)))*(1.1+r*.65)+8*r*Math.sin(a*2+2.4)**2};
  // Rounded rectangle rather than an ellipse: the runway's extreme
  // diagonal ends and Hammerhead are inside the flat airfield envelope.
  const X=(r,a)=>dunsfoldHillXZ(r,a)[0],Z=(r,a)=>dunsfoldHillXZ(r,a)[1];
  const palette=[0x718d46,0x8d9b51,0x839a56,0x6f8e47,0x92a25b].map(c=>new THREE.Color(c)),field=new THREE.Color(),nearColor=new THREE.Color(0x78944b);
  for(let k=0;k<levels.length;k++)for(let i=0;i<=N;i++){const a=i/N*Math.PI*2,r=levels[k],x=X(r,a),z=Z(r,a),y=k===0?-.46:H(r,a);
   pos.push(x,y,z);uv.push(x/40,z/40);const patch=Math.floor(i/7)+k*3;field.copy(palette[(patch+5)%palette.length]);if(k===0)field.copy(nearColor);else field.lerp(nearColor,.2);col.push(field.r,field.g,field.b);
  }
  for(let k=0;k<levels.length-1;k++)for(let i=0;i<N;i++){let a=k*(N+1)+i,b=a+1,c=a+N+1,d=c+1;idx.push(a,c,b,b,c,d)}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(idx);geometry.computeVertexNormals();
  const hillMap=grassTex.clone();hillMap.repeat.set(1,1);hillMap.needsUpdate=true;
  const hills=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,map:hillMap,roughness:1,side:THREE.DoubleSide}));hills.name='Dunsfold distant rolling Surrey farmland';scene.add(hills);
  // A baked woodland cluster silhouette on inward-facing and crossed
  // distant quads. Irregular overlapping leaf crowns, shaded trunks and
  // sunlit foliage read as trees rather than large polygon rocks; one batch.
  const foliage=document.createElement('canvas');foliage.width=256;foliage.height=128;
  const ctx=foliage.getContext('2d'),random=dunsfoldRand(1963);
  function crown(x,y,rx,ry){
   for(let i=0;i<34;i++){
    const a=random()*Math.PI*2,r=Math.sqrt(random())*.8,xx=x+Math.cos(a)*r*rx,yy=y+Math.sin(a)*r*ry,l=9+random()*10;
    const gr=ctx.createRadialGradient(xx-l*.28,yy-l*.35,1,xx,yy,l);
    gr.addColorStop(0,'#839759');gr.addColorStop(.46,'#576f39');gr.addColorStop(1,'#344c2b');
    ctx.fillStyle=gr;ctx.beginPath();ctx.ellipse(xx,yy,l,l*(.80+random()*.25),0,0,Math.PI*2);ctx.fill();
   }
  }
  for(const [x,y,r,hh] of [[41,51,35,46],[96,38,47,57],[157,49,41,51],[216,53,33,41]]){
   ctx.fillStyle='#544a32';ctx.fillRect(x-2,y+9,5,117-y-9);
   const gr=ctx.createRadialGradient(x-r*.27,y-hh*.27,1,x,y,hh*1.18);
   gr.addColorStop(0,'#7e9450');gr.addColorStop(.50,'#536c38');gr.addColorStop(1,'#33472b');
   ctx.fillStyle=gr;ctx.beginPath();ctx.ellipse(x,y,r,hh*.70,0,0,Math.PI*2);ctx.fill();crown(x,y,r,hh*.72);
  }
  const map=new THREE.CanvasTexture(foliage);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=2;
  const geo=new THREE.PlaneGeometry(1,1),mat=new THREE.MeshStandardMaterial({map,alphaTest:.45,roughness:1,side:THREE.DoubleSide}),forest=new THREE.InstancedMesh(geo,mat,280),o=new THREE.Object3D();let count=0;
  const colors=[0xd4dfb4,0xf5ebc6,0xc2d0b5,0xe3e6c9,0xd0dfbd];
  for(const [r,n] of [[.28,64],[.58,46],[.93,30]])for(let i=0;i<n;i++){
   const a=(i+.23*rnd(i+77*n))/n*Math.PI*2,rr=r+(rnd(count+531)-.5)*.05,hh=11+3*rnd(count+350),ww=33+9*rnd(count+781),x=X(rr,a),z=Z(rr,a);
   for(const offset of [0,.7]){
    o.position.set(x,H(rr,a)+hh*.42,z);o.rotation.y=Math.atan2(-x,-z)+offset;
    o.scale.set(ww,hh,1);o.updateMatrix();forest.setMatrixAt(count,o.matrix);forest.setColorAt(count,new THREE.Color(colors[Math.floor(count/2)%colors.length]));count++;
   }
  }
  forest.count=count;forest.instanceMatrix.needsUpdate=true;if(forest.instanceColor)forest.instanceColor.needsUpdate=true;forest.name='Dunsfold layered woodland hedges';scene.add(forest);
 }
 // Airfield hangars and the low Top Gear studio/pit precinct behind Gambon.
 const sheet=dunsfoldSheetTexture(THREE),hangarWall=M(0xc1c2b3),hangarRoof=M(0x7a8273);hangarWall.map=sheet;hangarRoof.map=sheet;
 function pitchedRoof(w,d,h){
  const x=w/2+.6,z=d/2+.6,b=h-.4,r=b+1.75;
  const vertices=[[-x,b,-z],[0,r,-z],[x,b,-z],[-x,b,z],[0,r,z],[x,b,z]],faces=[[0,3,4,1],[1,4,5,2],[0,1,2],[3,5,4]];
  const pos=[],uv=[];for(const f of faces)for(let i=1;i<f.length-1;i++){for(const j of [f[0],f[i],f[i+1]]){const q=vertices[j];pos.push(...q);uv.push((q[0]+x)/(2*x),(q[2]+z)/(2*z))}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
 }
 function hangar(px,py,w,d,h,yaw=0){
  const [x,z]=dunsfoldWorld(px,py);
  if(!safe(x,z,Math.hypot(w,d)*.43))return;
  box(x,h/2-.4,z,w,h,d,hangarWall,yaw);
  const ridge=mesh(pitchedRoof(w,d,h),hangarRoof,x,0,z);ridge.rotation.y=yaw;shadow(x+2,z-1,w+7,d+7,yaw,-.30);
  const nx=Math.sin(yaw),nz=Math.cos(yaw);
  box(x+nx*(d/2+.06),h*.43-.4,z+nz*(d/2+.06),w*.78,h*.82,.12,glass,yaw);
  for(let i=-3;i<=3;i++){const lx=Math.cos(yaw)*i*w*.105,lz=-Math.sin(yaw)*i*w*.105;box(x+nx*(d/2+.14)+lx,h*.43-.4,z+nz*(d/2+.14)+lz,.28,h*.83,.14,silver,yaw)}
  obstacles.push({x,z,radius:Math.min(w,d)*.43});
 }
 for(const [px,py,w,d,h,ang] of [[657,105,22,15,7,.08],[704,92,25,16,7,.08],[751,99,28,17,8,.12],[801,103,29,17,8,.12],[602,132,25,14,7,.10],[560,146,17,13,6,.10],[447,152,20,14,6,.06]])hangar(px,py,w,d,h,ang);
 // An unmistakable glazed air traffic control tower, parked service units,
 // concrete apron and barriers on the industrial side of the airfield.
 {const [x,z]=dunsfoldWorld(688,78);box(x,5.2,z,5,11,5,cream);box(x,11.0,z,8,3,8,glass);box(x,12.8,z,9,.7,9,roof);box(x,10,z,8,.5,8,cream);box(x,14.4,z,.18,3.2,.18,silver);
 for(const [k,col] of [[0,red],[1,blue],[2,cream]]){const [X,Z]=dunsfoldWorld(635+k*15,128);if(!safe(X,Z,4))continue;box(X,1.1,Z,2.8,2.6,5,col);box(X,2.55,Z,2.9,.3,5.1,whiteMaterial());}}
 function whiteMaterial(){return pale}
 // Bake each static aircraft's local parts into one buffer per material.
 // Window/rim/landing-gear details remain real meshes visually but do
 // not create dozens of draw calls on each phone frame.
 function compactAircraft(g){
  const parts=new Map();
  for(const o of [...g.children])if(o.isMesh){if(!parts.has(o.material))parts.set(o.material,[]);parts.get(o.material).push(o)}
  const v=new THREE.Vector3(),normal=new THREE.Vector3(),nm=new THREE.Matrix3();
  for(const [mat,list] of parts){
   if(list.length<2)continue;let count=0,ni=0;for(const o of list){count+=o.geometry.attributes.position.count;ni+=o.geometry.index?.count??o.geometry.attributes.position.count}
   const pos=new Float32Array(count*3),norm=new Float32Array(count*3),idx=count>65535?new Uint32Array(ni):new Uint16Array(ni);let base=0,k=0;
   for(const o of list){o.updateMatrix();nm.getNormalMatrix(o.matrix);const p=o.geometry.attributes.position,n=o.geometry.attributes.normal;
    for(let j=0;j<p.count;j++){v.fromBufferAttribute(p,j).applyMatrix4(o.matrix);normal.fromBufferAttribute(n,j).applyMatrix3(nm).normalize();pos.set([v.x,v.y,v.z],(base+j)*3);norm.set([normal.x,normal.y,normal.z],(base+j)*3)}
    if(o.geometry.index)for(let j=0;j<o.geometry.index.count;j++)idx[k++]=base+o.geometry.index.getX(j);else for(let j=0;j<p.count;j++)idx[k++]=base+j;
    base+=p.count;g.remove(o);
   }
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.BufferAttribute(norm,3));geo.setIndex(new THREE.BufferAttribute(idx,1));geo.computeBoundingSphere();g.add(new THREE.Mesh(geo,mat));
  }
 }
 // Procedurally model the iconic retired white four-engined jumbo,
 // complete with cockpit glazing, upper-deck hump, swept wings, tail,
 // engine nacelles and landing gear. Park it on subsidiary taxiway, not on racing line.
 const aircraftBody=new THREE.MeshStandardMaterial({color:0xf2efe7,roughness:.55,metalness:.04,flatShading:false}),aircraftMetal=new THREE.MeshStandardMaterial({color:0xb7bbc0,roughness:.39,metalness:.12,flatShading:false}),aircraftGlass=new THREE.MeshStandardMaterial({color:0x354c61,roughness:.31,metalness:.05,flatShading:false});
 function jet(px,py,heading,scale=1){
  const [x,z]=dunsfoldWorld(px,py),g=new THREE.Group();g.position.set(x,-.36,z);g.rotation.y=heading;g.scale.setScalar(scale);scene.add(g);shadow(x+1.6,z-.8,11*scale,55*scale,heading,-.205);shadow(x+1.4,z-.8,43*scale,15*scale,heading,-.204);
  const own=(geo,m,X,Y,Z,rx=0,rz=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(X,Y,Z);o.rotation.set(rx,0,rz);g.add(o);return o};
  const ringData=[[-25,.06,4.6],[-23,.75,4.55],[-18,2.0,4.2],[-11,2.65,4.1],[2,2.67,4.1],[10,2.79,4.15],[15,2.68,4.35],[20,2.36,4.4],[23,1.62,4.45],[25,.5,4.45],[25.5,.02,4.45]];
  let v=[],ids=[],N=20;
  for(const [Z,R,Y] of ringData)for(let i=0;i<N;i++){const a=i*Math.PI*2/N,hump=Z>1&&Z<22&&Math.sin(a)>0?1.0*Math.sin(Math.PI*(Z-1)/21)*Math.sin(a)**2:0;v.push(R*Math.cos(a),Y+R*Math.sin(a)+hump,Z)}
  for(let j=0;j<ringData.length-1;j++)for(let i=0;i<N;i++){const a=j*N+i,b=j*N+(i+1)%N,c=a+N,d=b+N;ids.push(a,b,c,b,d,c)}
  let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setIndex(ids);geo.computeVertexNormals();own(geo,aircraftBody,0,0,0);
  function wing(points,col,dy=.18){let verts=[],ind=[];for(const h of [-dy,dy])for(const [X,Y,Z] of points)verts.push(X,Y+h,Z);let n=points.length;for(let i=1;i<n-1;i++){ind.push(0,i+1,i,n,n+i,n+i+1)}for(let i=0;i<n;i++){let j=(i+1)%n;ind.push(i,j,n+i,j,n+j,n+i)}const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));o.setIndex(ind);o.computeVertexNormals();own(o,col,0,0,0)}
  for(const side of [-1,1]){
   wing([[side*2.3,3.5,6],[side*19.7,4.7,-8],[side*21,4.8,-13],[side*7,3.5,-8],[side*2.3,3.5,-4]],aircraftBody,.32);
   wing([[side*.9,5.0,-15],[side*7.8,5.8,-20],[side*8.5,5.8,-23],[side*1,5.0,-22]],aircraftBody,.21);
   for(const [X,Z] of [[side*7.2,0],[side*13.4,-5]]){own(new THREE.CylinderGeometry(1.15,1.12,4.3,12),aircraftMetal,X,2.6,Z,Math.PI/2);own(new THREE.CylinderGeometry(.92,.92,.16,14),black,X,2.6,Z+2.19,Math.PI/2);own(new THREE.CylinderGeometry(.25,.24,.18,8),aircraftMetal,X,2.6,Z+2.3,Math.PI/2);own(baseBox,cream,X,3.5,Z,0).scale.set(.55,1.2,2.0)}
   for(let i=0;i<36;i++){const Z=-14+i*1.0;let X=side*(Math.abs(Z)>18?1.9:2.61);own(baseBox,aircraftGlass,X,5.15,Z).scale.set(.10,.38,.55)}
   for(let i=0;i<9;i++)own(baseBox,aircraftGlass,side*1.99,6.45,7+i*1.23).scale.set(.09,.31,.56);
   for(let k=0;k<4;k++){let o=own(baseBox,aircraftGlass,side*(.25+k*.44),5.53,23.0-k*.19);o.scale.set(.52,.57,.13);o.rotation.y=side*.3}
   // Historic dark blue cheatline along the lower cabin and wheel bogies.
   own(baseBox,blue,side*2.58,3.05,-1).scale.set(.08,.35,37);
   for(const X of [side*2.3,side*5.7])for(const Z of [-5,-8]){own(new THREE.CylinderGeometry(.82,.82,.47,9),rubber,X,.87,Z,0,Math.PI/2);own(baseBox,silver,X,1.7,Z).scale.set(.25,1.8,.25)}
  }
  wing([[0,5.4,-16],[0,13.0,-20],[0,13.4,-24],[0,5.4,-23]],blue,.25);
  wing([[0,9.1,-18],[0,12.8,-20],[0,13.0,-22],[0,11,-22]],red,.27);
  own(new THREE.CylinderGeometry(.64,.64,.45,10),rubber,0,.68,19,0,Math.PI/2);own(baseBox,silver,0,1.55,19).scale.set(.22,1.8,.22);
  compactAircraft(g);g.updateMatrixWorld(true);
  for(const dz of [-20,-10,0,10,20])obstacles.push({x:x+Math.sin(heading)*dz*scale,z:z+Math.cos(heading)*dz*scale,radius:2.7*scale});
  return g;
 }
 {const [x,z]=dunsfoldWorld(730,357);plane(x,z,58,73,apron,-1.10,-.235);
 for(let i=0;i<8;i++){const X=x+(rnd(i+401)-.5)*45,Z=z+(rnd(i+499)-.5)*55;plane(X,Z,2+3*rnd(i+13),5+7*rnd(i+4),darkPatch,-1.10,-.215)}
 }
 jet(728,350,-1.10,1.02);
 jet(842,452,-1.07,.64);
 // Additional taxiway service props on concrete dispersal pads.
 for(let i=0;i<7;i++){const [x,z]=dunsfoldWorld(710+i*13,397+i*5);if(!safe(x,z,3))continue;box(x,.35,z,2.1,1.4,3.0,i%3?concrete:yellow,-1.1);box(x,1.0,z,1.9,.22,2.8,black,-1.1)}
 // Keep the start/finish area sparse and authentic, with a small flag post.
 {const f=frame(0);for(let side of [-1,1]){const p=f.p.clone().addScaledVector(f.normal,side*(width/2+3));if(!safe(p.x,p.z,2))continue;box(p.x,1.6,p.z,.18,3.9,.18,cream);box(p.x,2.9,p.z,1.25,.78,.08,red,Math.atan2(f.tan.x,f.tan.z))}}
 dunsfoldContactShadows(THREE,scene,shadowRows);
 return obstacles;
}
