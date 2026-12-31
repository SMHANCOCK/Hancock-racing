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
// Mild mottled, weathered asphalt with faint seams: generated once on the
// device, repeated across runway pavement and the actual loop ribbon.
export function dunsfoldAsphaltTexture(THREE){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),im=ctx.createImageData(256,256);
 let seed=1973,rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){let k=(y*256+x)*4,v=Math.round(217+20*rand()+8*Math.sin(x*.11)*Math.cos(y*.09));im.data[k]=im.data[k+1]=im.data[k+2]=v;im.data[k+3]=255}
 ctx.putImageData(im,0,0);ctx.strokeStyle='rgba(55,57,57,.16)';ctx.lineWidth=1.3;
 for(let i=0;i<6;i++){let x=rand()*256,y=rand()*256;ctx.beginPath();ctx.moveTo(x,y);for(let j=0;j<5;j++){x+=12+rand()*21;y+=(rand()-.5)*9;ctx.lineTo(x,y)}ctx.stroke()}
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=2;return tex;
}
export function addDunsfoldScenery(THREE,scene,mesh,frame,width=TOP_GEAR_WIDTH){
 const M=(color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness,flatShading:true});
 const asphalt=M(0x53585a),runway=M(0x6b6e6d),apron=M(0x8b8d85),darkPatch=M(0x4e5354),pale=M(0xe5e3d4),yellow=M(0xd8c240),rubber=M(0x202525),concrete=M(0xb4b3a7),roof=M(0x777b73),cream=M(0xd1d2c6),glass=M(0x384c54),black=M(0x21282c),red=M(0xb33b37),blue=M(0x233c62),silver=M(0xaab1b4);
 const airfieldTexture=dunsfoldAsphaltTexture(THREE);runway.map=airfieldTexture.clone();runway.map.repeat.set(4,32);runway.map.needsUpdate=true;apron.map=airfieldTexture.clone();apron.map.repeat.set(4,7);apron.map.needsUpdate=true;
 const baseBox=new THREE.BoxGeometry(1,1,1),planeGeo=new THREE.PlaneGeometry(1,1),cyl=new THREE.CylinderGeometry(1,1,1,10),obstacles=[];
 // Soft British summer clouds: a single instanced static draw call.
 const cloudGeo=new THREE.SphereGeometry(1,12,8),cloudMat=new THREE.MeshBasicMaterial({color:0xe3e9e9});
 const cloud=new THREE.InstancedMesh(cloudGeo,cloudMat,32),pose=new THREE.Object3D();let cloudCount=0;
 for(const [X,Y,Z,S] of [[-245,75,-260,1.0],[-82,85,-310,1.1],[140,92,-325,.90],[310,72,-210,1.05],[-310,64,110,.85],[185,86,290,1.1],[-90,106,270,.85],[360,91,110,1.0]]){
  for(let j=0;j<4;j++){pose.position.set(X+(j-1.5)*15*S,Y+Math.sin(j*1.3)*2*S,Z+(j%2)*6*S);pose.scale.set(19*S,(3.8+Math.sin(j*2)*1.2)*S,10*S);pose.updateMatrix();cloud.setMatrixAt(cloudCount++,pose.matrix)}
 }
 cloud.count=cloudCount;cloud.instanceMatrix.needsUpdate=true;scene.add(cloud);

 const rnd=i=>{const x=Math.sin(i*127.1+33.7)*43758.5453;return x-Math.floor(x)};
 const safeSamples=Array.from({length:420},(_,i)=>frame(i/420).p);
 const safe=(x,z,r)=>safeSamples.every(p=>(p.x-x)**2+(p.z-z)**2>(width/2+r)**2);
 function box(x,y,z,w,h,d,m,yaw=0){const o=mesh(baseBox,m,x,y,z);o.scale.set(w,h,d);o.rotation.y=yaw;return o}
 function plane(x,z,w,d,m,yaw=0,y=-.14){const o=mesh(planeGeo,m,x,y,z);o.scale.set(w,d,1);o.rotation.x=-Math.PI/2;o.rotation.z=yaw;return o}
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
  ctx.font='bold 90px Arial';ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,66,240);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
  const o=new THREE.Mesh(planeGeo,mat);o.position.set(x,.015,z);o.rotation.x=-Math.PI/2;o.rotation.z=yaw;o.scale.set(w,d,1);scene.add(o);return o
 }
 let [tx,tz]=at(r,38);lettering('07',tx,tz,16,10,r.ang);[tx,tz]=at(r,r.L-37);lettering('25',tx,tz,16,10,r.ang+Math.PI);
 // Airline taxiway yellow broken guidance lines outside the route.
 for(let i=0;i<10;i++){const [x,z]=at(s,s.L*.59+i*9,10);plane(x,z,.3,7,yellow,s.ang,-.035)}
 // Green English grass and broad mown strips, rather than the default desert
 // cacti, coastal rocks or city. Subtle bands follow airfield orientation.
 const grassTones=[M(0x7c9a52),M(0x75964f),M(0x7b9850),M(0x7d9954)];
 for(let ix=-6;ix<=6;ix++)for(let iz=-4;iz<=4;iz++){
  const x=ix*58,z=iz*54;
  if(!safe(x,z,32))continue;
  plane(x,z,55,50,grassTones[(ix+iz+32)%4],.04,-.39);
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
  obstacles.push({x,z,radius:1.45});
 }
 // Period photographs show narrow red-and-white painted/low kerbs, not
 // continuous F1-style guardrails. Mark the important corner apexes only.
 const kerbRed=M(0xb94b42),kerbWhite=M(0xe5e0cf);
 // Build actual curved edge ribbons rather than overlapping rectangular
 // planes. Skip sections whose inside offset folds back on a tight corner.
 for(const [center,side,count] of [[.176,-1,13],[.317,1,16],[.532,1,16],[.683,1,16],[.756,-1,14],[.915,-1,12],[.966,-1,12]]){
  for(let i=0;i<count;i++){
   const t=center+(i-(count-1)/2)*.0021;
   const a=frame(t-.00105),b=frame(t+.00105),f=frame(t);
   const qa=a.p.clone().addScaledVector(a.normal,side*(width/2-.65)),qb=b.p.clone().addScaledVector(b.normal,side*(width/2-.65));
   if(qb.clone().sub(qa).dot(f.tan)<.35)continue;
   const points=[];
   for(const v of [a,b])for(const off of [width/2-1.15,width/2-.12]){
    const q=v.p.clone().addScaledVector(v.normal,side*off);points.push(q.x-f.p.x,.018,q.z-f.p.z);
   }
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
   geo.setIndex(side>0?[0,1,2,1,3,2]:[0,2,1,1,2,3]);geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));geo.computeVertexNormals();
   mesh(geo,i%2?kerbRed:kerbWhite,f.p.x,0,f.p.z);
  }
 }
 // Two historic steel-covered Harrier tethering pads beside the Hammerhead
 // approach. Flush with the apron: these are visual landmarks, not hazards.
 for(const [px,py] of [[164,453],[178,446]]){
  const [x,z]=dunsfoldWorld(px,py);
  plane(x,z,6.8,6.8,darkPatch,0,-.015);
  for(let i=-2;i<=2;i++)plane(x+i*1.16,z,.12,6.5,concrete,0,-.009);
  for(let i=-2;i<=2;i++)plane(x,z+i*1.16,6.5,.12,concrete,0,-.008);
 }
 // Corner cones guide the route without intruding into the racing corridor.
 const cone=M(0xdb7435),coneGeo=new THREE.ConeGeometry(.55,1.35,7);
 for(const t of [.18,.26,.37,.48,.53,.66,.74,.95]){
  const f=frame(t);
  for(const side of [-1,1])for(const d of [-5,0,5]){
   let x=f.p.x+f.normal.x*side*(width/2+.9)+f.tan.x*d,z=f.p.z+f.normal.z*side*(width/2+.9)+f.tan.z*d;if(!safe(x,z,.25))continue;
   mesh(coneGeo,cone,x,.35,z);box(x,-.08,z,1.2,.16,1.2,rubber);
  }
 }
 // Three clusters of original broadleaf trees around the actual wooded margins.
 const trunkGeo=new THREE.CylinderGeometry(.45,.65,5,6),leafGeo=new THREE.IcosahedronGeometry(1,1),leafMats=[M(0x3a633b),M(0x487444),M(0x5a8045)],trunkMat=M(0x655643);
 const clusters=[[111,142,76,48,110],[274,140,52,30,53],[520,122,70,35,60],[532,550,66,34,75],[748,545,80,34,90],[74,369,18,80,65]];
 let seed=0;
 for(const [px,py,rx,rz,count] of clusters)for(let i=0;i<count;i++){
  let a=rnd(++seed)*Math.PI*2,radius=Math.sqrt(rnd(seed+101)),[x,z]=dunsfoldWorld(px+Math.cos(a)*radius*rx,py+Math.sin(a)*radius*rz),sc=.72+rnd(seed+13)*.65;if(!safe(x,z,5*sc))continue;
  const trunk=mesh(trunkGeo,trunkMat,x,2.1*sc-.4,z);trunk.scale.set(sc,sc,sc);
  for(let layer=0;layer<2;layer++){const o=mesh(leafGeo,leafMats[(seed+layer)%3],x+(rnd(seed+layer+41)-.5)*1.5,4.4*sc+layer*2.2*sc,z);o.scale.set((3.45-layer*.7)*sc,(3.35-layer*.65)*sc,(3.25-layer*.4)*sc)}
  obstacles.push({x,z,radius:.65*sc});
 }
 // Continuous distant Surrey woodland silhouette. Flat terrain remains
 // open near the airfield itself; the perimeter trees are a single
 // instanced mesh with per-tree colour variation, not hundreds of draws.
 {
  const geo=new THREE.IcosahedronGeometry(1,0),mat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true}),forest=new THREE.InstancedMesh(geo,mat,240),o=new THREE.Object3D();let k=0;
  const colors=[0x3d6039,0x466d40,0x507447,0x527848,0x3e6740];
  for(const [a,b,step] of [[[-350,-238],[355,-238],12],[[349,-238],[349,238],12],[[350,238],[-350,238],12],[[-350,238],[-350,-238],12]]){
   const len=Math.hypot(b[0]-a[0],b[1]-a[1]),count=Math.ceil(len/step);
   for(let j=0;j<count&&k<240;j++){let t=j/count,x=a[0]+(b[0]-a[0])*t+(rnd(k+531)-.5)*15,z=a[1]+(b[1]-a[1])*t+(rnd(k+977)-.5)*15;
    const h=8+5*rnd(k+350),w=7+5*rnd(k+781);o.position.set(x,h*.61-.5,z);o.rotation.y=rnd(k+123)*Math.PI;o.scale.set(w,h,w*.86);o.updateMatrix();forest.setMatrixAt(k,o.matrix);forest.setColorAt(k,new THREE.Color(colors[k%colors.length]));k++;
   }
  }
  forest.count=k;forest.instanceMatrix.needsUpdate=true;if(forest.instanceColor)forest.instanceColor.needsUpdate=true;scene.add(forest);
 }
 // Airfield hangars and the low Top Gear studio/pit precinct behind Gambon.
 function hangar(px,py,w,d,h,yaw=0){
  const [x,z]=dunsfoldWorld(px,py);
  if(!safe(x,z,Math.hypot(w,d)*.43))return;
  box(x,h/2-.4,z,w,h,d,cream,yaw);
  const ridge=box(x,h+.05,z,w+1.2,1.15,d+1.1,roof,yaw);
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
 function jet(px,py,heading,scale=1){
  const [x,z]=dunsfoldWorld(px,py),g=new THREE.Group();g.position.set(x,-.36,z);g.rotation.y=heading;g.scale.setScalar(scale);scene.add(g);
  const own=(geo,m,X,Y,Z,rx=0,rz=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(X,Y,Z);o.rotation.set(rx,0,rz);g.add(o);return o};
  const ringData=[[-25,.06,4.6],[-23,.75,4.55],[-18,2.0,4.2],[-11,2.65,4.1],[2,2.67,4.1],[10,2.79,4.15],[15,2.68,4.35],[20,2.36,4.4],[23,1.62,4.45],[25,.5,4.45],[25.5,.02,4.45]];
  let v=[],ids=[],N=20;
  for(const [Z,R,Y] of ringData)for(let i=0;i<N;i++){const a=i*Math.PI*2/N,hump=Z>1&&Z<22&&Math.sin(a)>0?1.0*Math.sin(Math.PI*(Z-1)/21)*Math.sin(a)**2:0;v.push(R*Math.cos(a),Y+R*Math.sin(a)+hump,Z)}
  for(let j=0;j<ringData.length-1;j++)for(let i=0;i<N;i++){const a=j*N+i,b=j*N+(i+1)%N,c=a+N,d=b+N;ids.push(a,b,c,b,d,c)}
  let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setIndex(ids);geo.computeVertexNormals();own(geo,pale,0,0,0);
  function wing(points,col,dy=.18){let verts=[],ind=[];for(const h of [-dy,dy])for(const [X,Y,Z] of points)verts.push(X,Y+h,Z);let n=points.length;for(let i=1;i<n-1;i++){ind.push(0,i+1,i,n,n+i,n+i+1)}for(let i=0;i<n;i++){let j=(i+1)%n;ind.push(i,j,n+i,j,n+j,n+i)}const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));o.setIndex(ind);o.computeVertexNormals();own(o,col,0,0,0)}
  for(const side of [-1,1]){
   wing([[side*2.3,3.5,6],[side*19.7,4.7,-8],[side*21,4.8,-13],[side*7,3.5,-8],[side*2.3,3.5,-4]],cream,.32);
   wing([[side*.9,5.0,-15],[side*7.8,5.8,-20],[side*8.5,5.8,-23],[side*1,5.0,-22]],cream,.21);
   for(const [X,Z] of [[side*7.2,0],[side*13.4,-5]]){own(new THREE.CylinderGeometry(1.15,1.12,4.3,12),silver,X,2.6,Z,Math.PI/2);own(new THREE.CylinderGeometry(.92,.92,.16,14),black,X,2.6,Z+2.19,Math.PI/2);own(new THREE.CylinderGeometry(.25,.24,.18,8),silver,X,2.6,Z+2.3,Math.PI/2);own(baseBox,cream,X,3.5,Z,0).scale.set(.55,1.2,2.0)}
   for(let i=0;i<36;i++){const Z=-14+i*1.0;let X=side*(Math.abs(Z)>18?1.9:2.61);own(baseBox,glass,X,5.15,Z).scale.set(.10,.38,.55)}
   for(let i=0;i<9;i++)own(baseBox,glass,side*1.99,6.45,7+i*1.23).scale.set(.09,.31,.56);
   for(let k=0;k<4;k++){let o=own(baseBox,glass,side*(.25+k*.44),5.53,23.0-k*.19);o.scale.set(.52,.57,.13);o.rotation.y=side*.3}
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
 return obstacles;
}
