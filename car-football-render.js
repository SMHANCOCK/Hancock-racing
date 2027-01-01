import {vehicleWorldScale,ROAD_WORLD_SCALE,roadCollisionDims} from './vehicle-scale.js?v=2';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {updateVehicleWheels,resetVehicleWheels} from './vehicle-wheel-motion.js?v=1';
import {createVehicleVisual,rawVehicleFaces} from './vehicle-roster.js?v=43';
import {FIELD,TEAM_COLOURS,teamColour} from './online-relay/football-engine.js?v=25';
import {FOOTBALL_WHITE,FOOTBALL_INK,validTeamPaint,footballNumber} from './football-team-livery.js?v=3';
import {FootballCameraHeading,FootballCockpitFocus,FrameQuality} from './football-view.js?v=5';
import {createCockpitBonnetView} from './circuit-bonnet.js?v=4';
import {createFootballHitCloud} from './football-hit-instanced.js?v=1';
import {snowHitParticles,createSnowHitTexture} from './football-snow-hit.js?v=1';
const {halfWidth:W,halfLength:L,goalHalf:G,goalDepth:D,ballRadius:R}=FIELD;
const TAU=2*Math.PI,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function material(color,roughness=1){return new THREE.MeshStandardMaterial({color,roughness,flatShading:true})}
function mesh(parent,geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m}
function box(parent,mat,x,y,z,w,h,d){return mesh(parent,new THREE.BoxGeometry(w,h,d),mat,x,y,z)}
function plane(parent,mat,x,z,w,d,y=.012){const m=mesh(parent,new THREE.PlaneGeometry(w,d),mat,x,y,z);m.rotation.x=-Math.PI/2;return m}
function cylindrical(parent,mat,a,b,r=.16,segments=10){const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),diff=vb.clone().sub(va);const m=mesh(parent,new THREE.CylinderGeometry(r,r,diff.length(),segments),mat);m.position.copy(va.add(vb).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),diff.normalize());return m}
function snowTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const c=canvas.getContext('2d'),r=rng(482);
 c.fillStyle='#e9f0f4';c.fillRect(0,0,512,512);
 for(let i=0;i<18000;i++){const v=210+Math.floor(r()*39);c.fillStyle='rgba('+v+','+(v+3)+','+Math.min(255,v+10)+','+(.09+r()*.30)+')';c.fillRect(r()*512,r()*512,1+r()*4,1+r()*4)}
 for(let i=0;i<180;i++){const x=r()*512,y=r()*512;const g=c.createRadialGradient(x,y,0,x,y,8+r()*38);g.addColorStop(0,'#a8becb20');g.addColorStop(1,'#a8becb00');c.fillStyle=g;c.fillRect(x-50,y-50,100,100)}
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(8,12);t.anisotropy=4;return t;
}
// The same two branded image banners are used on the snow-topped WebGL
// walls and on the overhead Canvas fallback. Slots follow the perimeter
// clockwise, alternating from one continuous segment to the next.
export const FOOTBALL_BOARD_ADS=Object.freeze([
 {src:'menu-assets/football-board-hancock.webp',label:'HANCOCK RACING CO.',bg:'#171e28',accent:'#e82032'},
 {src:'menu-assets/football-board-sunset-cup.webp',label:'SUNSET CUP',bg:'#302321',accent:'#e7b33e'}
]);
const boardImages=new Map();
function boardImage(kind){
 if(!boardImages.has(kind)){const img=new Image();img.src=FOOTBALL_BOARD_ADS[kind].src;boardImages.set(kind,img)}
 return boardImages.get(kind);
}
function boardFallback(c,kind,w,h){
 const ad=FOOTBALL_BOARD_ADS[kind];c.fillStyle=ad.bg;c.fillRect(0,0,w,h);
 c.fillStyle=ad.accent;c.fillRect(0,0,w,h*.05);c.fillRect(0,h*.95,w,h*.05);
 c.fillStyle='#fffaf0';c.textAlign='center';c.textBaseline='middle';c.font='italic 900 '+Math.max(4,h*.64)+'px Arial';c.fillText(ad.label,w*.5,h*.5,w*.96);
}
function boardTexture(kind){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const c=canvas.getContext('2d');
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
 const img=boardImage(kind),paint=()=>{if(img.complete&&img.naturalWidth)c.drawImage(img,0,0,canvas.width,canvas.height);else boardFallback(c,kind,canvas.width,canvas.height);t.needsUpdate=true};
 paint();if(!img.complete)img.addEventListener('load',paint,{once:true});return t;
}
export function footballBoardSlots(){
 const list=[],sideSteps=[],endSteps=[];
 for(let z=-L+4;z<L;z+=8)sideSteps.push(z);
 for(let x=G+4;x<W;x+=8)endSteps.push(x);
 const add=(x,z,yaw)=>list.push({x,z,yaw,kind:list.length%FOOTBALL_BOARD_ADS.length});
 // left side, far goal wing boards, right side, near goal wing boards.
 for(const z of sideSteps)add(-W+.03,z,Math.PI/2);
 for(const x of [...endSteps].reverse())add(-x,L-.04,Math.PI);
 for(const x of endSteps)add(x,L-.04,Math.PI);
 for(const z of [...sideSteps].reverse())add(W-.03,z,-Math.PI/2);
 for(const x of [...endSteps].reverse())add(x,-L+.04,0);
 for(const x of endSteps)add(-x,-L+.04,0);
 return list;
}
function drawCanvasBoards(ctx,X,Z,scale){
 for(const slot of footballBoardSlots()){
  const x=X(slot.x-.88*Math.sin(slot.yaw)),z=Z(slot.z-.88*Math.cos(slot.yaw)),w=7.7*scale,h=1.68*scale,img=boardImage(slot.kind);
  ctx.save();ctx.translate(x,z);ctx.rotate(-slot.yaw);ctx.translate(-w/2,-h/2);
  if(img.complete&&img.naturalWidth)ctx.drawImage(img,0,0,w,h);else boardFallback(ctx,slot.kind,w,h);ctx.restore();
 }
}
// A real truncated-icosahedron soccer pattern, gently projected to a sphere.
function ballGeometry(){
 const ico=new THREE.IcosahedronGeometry(1,0),pa=ico.attributes.position,verts=[],tris=[],keys=new Map();
 for(let i=0;i<pa.count;i+=3){const tri=[];for(let j=0;j<3;j++){const p=new THREE.Vector3().fromBufferAttribute(pa,i+j),key=p.toArray().map(v=>v.toFixed(5)).join(',');if(!keys.has(key)){keys.set(key,verts.length);verts.push(p)}tri.push(keys.get(key))}tris.push(tri)}
 ico.dispose();const near=verts.map(()=>new Set()),panels=[];
 const edge=(a,b)=>verts[a].clone().lerp(verts[b],1/3).normalize();
 for(const [a,b,c] of tris){near[a].add(b).add(c);near[b].add(a).add(c);near[c].add(a).add(b);panels.push({colour:0xf3f5f7,v:[edge(a,b),edge(b,a),edge(b,c),edge(c,b),edge(c,a),edge(a,c)]})}
 for(let i=0;i<verts.length;i++){
  const n=verts[i].clone().normalize(),a=Array.from(near[i],j=>edge(i,j)),u=a[0].clone().sub(n.clone().multiplyScalar(a[0].dot(n))).normalize(),v=new THREE.Vector3().crossVectors(n,u);
  a.sort((a,b)=>Math.atan2(a.dot(v),a.dot(u))-Math.atan2(b.dot(v),b.dot(u)));panels.push({colour:0x18212b,v:a});
 }
 const ps=[],norms=[],cs=[];
 for(const p of panels){
  const center=p.v.reduce((s,v)=>s.add(v),new THREE.Vector3()).normalize(),col=new THREE.Color(p.colour);
  const points=p.v.map(v=>v.clone().lerp(center,.014).normalize());
  function tri(a,b,c){if(b.clone().sub(a).cross(c.clone().sub(a)).dot(a)<0)[b,c]=[c,b];for(const x of [a,b,c]){const n=x.clone().normalize();ps.push(n.x*R,n.y*R,n.z*R);norms.push(n.x,n.y,n.z);cs.push(col.r,col.g,col.b)}}
  for(let i=0;i<points.length;i++){
   const a=center,b=points[i],c=points[(i+1)%points.length];
   const ab=a.clone().lerp(b,.5).normalize(),bc=b.clone().lerp(c,.5).normalize(),ca=c.clone().lerp(a,.5).normalize();
   tri(a,ab,ca);tri(ab,b,bc);tri(ca,bc,c);tri(ab,bc,ca);
  }
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(norms,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));return geo;
}
function shadowTexture(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,3,32,32,32);g.addColorStop(0,'rgba(25,39,62,.40)');g.addColorStop(.55,'rgba(25,39,62,.23)');g.addColorStop(1,'rgba(25,39,62,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)}
// Match the circuit's LAN/online name tag: white Arial on a dark rounded
// bordered plate, always facing the active camera and attached to the car.
function nameTagText(name){return String(name??'Racer').trim().slice(0,24)||'Racer'}
function paintNameTag(canvas,name){
 const ctx=canvas.getContext('2d');ctx.font='bold 40px Arial, sans-serif';
 const width=Math.ceil(ctx.measureText(name).width)+34;canvas.width=Math.min(660,Math.max(90,width));canvas.height=66;
 ctx.font='bold 40px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='rgba(12,17,23,.84)';ctx.beginPath();
 if(ctx.roundRect)ctx.roundRect(2,3,canvas.width-4,60,15);else ctx.rect(2,3,canvas.width-4,60);
 ctx.fill();ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#fff';ctx.fillText(name,canvas.width/2,34,canvas.width-16);return canvas;
}
export function footballNameTagsVisible(state,mode){return mode!=='replay'&&(state?.phase==='play'||state?.phase==='countdown')}
function createNameTag(name){
 const canvas=paintNameTag(document.createElement('canvas'),nameTagText(name)),tex=new THREE.CanvasTexture(canvas);
 tex.colorSpace=THREE.SRGBColorSpace;
 const label=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:true,depthWrite:false}));
 label.position.set(0,2.5,0);label.scale.set(Math.min(7,canvas.width/66*.82),.82,1);
 return label;
}
function disposeNameTag(label){if(!label)return;label.parent?.remove(label);label.material.map.dispose();label.material.dispose()}
export function createArena(container){
 let renderer;
 try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0xa5cee7);renderer.domElement.setAttribute('aria-label','3D car football pitch');container.append(renderer.domElement)}
 catch(e){return createCanvasArena(container)}
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xa7cbe0);scene.fog=new THREE.Fog(0xafcddd,82,220);
 const camera=new THREE.PerspectiveCamera(53,1,.1,280),cockpitBonnet=createCockpitBonnetView(THREE,renderer);
 const sun=new THREE.DirectionalLight(0xffefd4,2.1);sun.position.set(-48,65,-22);scene.add(sun,new THREE.HemisphereLight(0xe5f5ff,0x6d91ad,2.3));
 const snow=material(0xe3edf5),fieldMat=new THREE.MeshStandardMaterial({map:snowTexture(),color:0xffffff,roughness:.98});plane(scene,snow,0,0,450,450,-.11);plane(scene,fieldMat,0,0,2*W+3,2*L+2*D+.8,0);
 const lines=new THREE.MeshBasicMaterial({color:0x789eb5,transparent:true,opacity:.83});
 const seg=(x1,z1,x2,z2,w=.18,col=lines)=>{
  const len=Math.hypot(x2-x1,z2-z1),m=plane(scene,col,(x1+x2)/2,(z1+z2)/2,w,len,.025);m.rotation.z=Math.atan2(x2-x1,z2-z1);return m;
 };
 for(const x of [-W+.2,W-.2])seg(x,-L,x,L,.26);
 for(const z of [-L,L])seg(-W,z,W,z,.28);
 seg(-W,0,W,0,.22);
 const circle=(x,z,r,n=56)=>{for(let i=0;i<n;i++){let a=i*TAU/n,b=(i+1)*TAU/n;seg(x+r*Math.cos(a),z+r*Math.sin(a),x+r*Math.cos(b),z+r*Math.sin(b),.17)}};
 circle(0,0,8);const dot=mesh(scene,new THREE.CircleGeometry(.4,20),lines,0,.035,0);dot.rotation.x=-Math.PI/2;
 const nets=[];let goalColourKey='';
 function syncGoalColours(choices){const a=teamColour('red',choices),b=teamColour('blue',choices),key=a+'|'+b;if(key===goalColourKey)return;goalColourKey=key;for(const n of nets){const col=n.sign>0?b:a;n.netMat.color.set(col);n.postMat.color.set(col);n.goalMat.color.set(col)}}
 for(const sign of [-1,1]){
  const z=sign*L,inner=z-sign*12;
  seg(-16,z,-16,inner);seg(16,z,16,inner);seg(-16,inner,16,inner);
  const netMat=new THREE.LineBasicMaterial({color:sign>0?TEAM_COLOURS.blue:TEAM_COLOURS.red,transparent:true,opacity:.82});
  const postMat=material(sign>0?0x246ee3:0xe82032,.65),frameMat=material(0xf4f7ff,.6);
  const back=z+sign*D,h=4.5;
  for(const x of [-G,G]){cylindrical(scene,postMat,[x,0,z],[x,h,z],.31);cylindrical(scene,frameMat,[x,h,z],[x,2.9,back],.12);cylindrical(scene,frameMat,[x,0,back],[x,2.9,back],.12)}
  cylindrical(scene,postMat,[-G,h,z],[G,h,z],.23);cylindrical(scene,frameMat,[-G,2.9,back],[G,2.9,back],.12);
  const pts=[],panels=[];
  function grid(nu,nv,point,panel){
   const add=(u,v)=>{pts.push(...point(u,v));panels.push(panel)};
   for(let i=0;i<=nu;i++)for(let j=0;j<nv;j++){add(i/nu,j/nv);add(i/nu,(j+1)/nv)}
   for(let j=0;j<=nv;j++)for(let i=0;i<nu;i++){add(i/nu,j/nv);add((i+1)/nu,j/nv)}
  }
  grid(30,6,(u,v)=>[-G+2*G*u,2.9*v,back],0);
  for(const side of [-1,1])grid(10,8,(u,v)=>[side*G,(h+(2.9-h)*u)*v,z+sign*D*u],side);
  grid(30,10,(u,v)=>[-G+2*G*u,h+(2.9-h)*v,z+sign*D*v],2);
  const attr=new THREE.Float32BufferAttribute(pts,3).setUsage(THREE.DynamicDrawUsage);
  const ng=new THREE.BufferGeometry().setAttribute('position',attr),net=new THREE.LineSegments(ng,netMat);
  net.frustumCulled=false;scene.add(net);const goalMat=new THREE.MeshBasicMaterial({color:sign>0?TEAM_COLOURS.blue:TEAM_COLOURS.red,transparent:true,opacity:.19});nets.push({sign,attr,base:Float32Array.from(pts),panels,active:false,netMat,postMat,goalMat});
  plane(scene,goalMat,0,z+sign*D*.5,2*G,D,.014);
 }
 // Continuous low snow-topped perimeter boards, open at each goal mouth.
 // Shared materials and one shared geometry, no added draw calls per slot.
 const boardMats=FOOTBALL_BOARD_ADS.map((_,kind)=>new THREE.MeshBasicMaterial({map:boardTexture(kind)}));
 const boardGeometry=new THREE.PlaneGeometry(7.7,1.02);
 const boardBase=material(0x354453),cap=material(0xf3f7fc);
 for(const x of [-W-.32,W+.32]){
  box(scene,boardBase,x,.62,0,.66,1.24,L*2+.3);box(scene,cap,x,1.27,0,.75,.22,L*2+.7);
 }
 for(const z of [-L-.3,L+.3])for(const side of [-1,1]){const w=W-G;box(scene,boardBase,side*(G+w*.5),.62,z,w,1.24,.65);box(scene,cap,side*(G+w*.5),1.27,z,w+.1,.22,.75)}
 for(const slot of footballBoardSlots()){const board=mesh(scene,boardGeometry,boardMats[slot.kind],slot.x,.64,slot.z);board.rotation.y=slot.yaw}
 const rand=rng(999),pine1=material(0x385e66),pine2=material(0x477b78),trunk=material(0x594b46),mountMats=[material(0x7395af),material(0x8faec2),material(0x597e9b)],snowCap=material(0xe6eff4);
 // Snowy mountain ridge and scattered conifers beyond the arena.
 for(let i=0;i<17;i++){
  const a=i*TAU/17,rad=105+rand()*26,x=Math.cos(a)*rad,z=Math.sin(a)*rad,h=25+rand()*33,w=25+rand()*35;
  const m=mesh(scene,new THREE.ConeGeometry(w,h,5+Math.floor(rand()*3)),mountMats[i%3],x,h*.5-1,z);m.scale.z=.8+rand()*.3;m.rotation.y=rand()*TAU;
  const top=mesh(scene,new THREE.ConeGeometry(w*.41,h*.42,5+Math.floor(rand()*3)),snowCap,x,h*.79-1,z);top.rotation.y=m.rotation.y;top.scale.z=m.scale.z;
 }
 for(let i=0;i<58;i++){
  let a=rand()*TAU,x=Math.cos(a)*(50+rand()*30),z=Math.sin(a)*(54+rand()*33);
  if(Math.abs(x)<W+6&&Math.abs(z)<L+D+6)continue;
  const h=4+rand()*5,w=1.6+rand()*1.6;
  box(scene,trunk,x,.8,z,.38,1.6,.38);
  for(let k=0;k<3;k++){const y=h*(.35+k*.23);mesh(scene,new THREE.ConeGeometry(w*(1-.19*k),h*.53,7),k%2?pine2:pine1,x,y,z);mesh(scene,new THREE.ConeGeometry(w*(1-.19*k)*.68,h*.34,7),cap,x,y+h*.13,z)}
 }
 const steel=material(0x546574),lightMat=new THREE.MeshBasicMaterial({color:0xfff4cd});
 for(const x of [-W-5,W+5])for(const z of [-L+5,L-5]){
  cylindrical(scene,steel,[x,0,z],[x,11,z],.24);box(scene,steel,x,11,z,3,.9,.46);for(let i=-1;i<=1;i++){const m=box(scene,lightMat,x+i*.85,11,z-(z>0?.27:-.27),.72,.63,.09);m.rotation.y=z>0?0:Math.PI}
 }
 // Merge static scenery by shared material to cut hundreds of draw calls.
 scene.updateMatrixWorld(true);
 const batches=new Map();
 for(const obj of scene.children){
  if(!obj.isMesh||Array.isArray(obj.material))continue;
  const list=batches.get(obj.material)||[];list.push(obj);batches.set(obj.material,list);
 }
 for(const [mat,list] of batches){
  if(list.length<3)continue;
  const pos=[],norm=[],uv=[];
  for(const obj of list){
   const g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();g.applyMatrix4(obj.matrixWorld);
   for(const [name,target] of [['position',pos],['normal',norm],['uv',uv]]){const att=g.getAttribute(name);if(att)for(const v of att.array)target.push(v)}
   g.dispose();scene.remove(obj);obj.geometry.dispose();
  }
  const geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  if(norm.length===pos.length)geo.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
  if(uv.length===pos.length/3*2)geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  scene.add(new THREE.Mesh(geo,mat));
 }
 function updateNets(b){
  for(const n of nets){
   const back=b&&n.sign*b.z>L?b.netBack||0:0,side=b&&n.sign*b.z>L?b.netSide||0:0;
   const active=Math.abs(back)+Math.abs(side)>.008;if(!active&&!n.active)continue;n.active=active;
   const a=n.attr.array,p=n.base;
   for(let i=0,j=0;i<a.length;i+=3,j++){
    const x=p[i],y=p[i+1],z=p[i+2],panel=n.panels[j];a[i]=x;a[i+1]=y;a[i+2]=z;
    if(!active)continue;
    if(panel===0){const pin=Math.sin(Math.PI*(x+G)/(2*G))*Math.sin(Math.PI*y/2.9);
     a[i+2]+=n.sign*back*pin*Math.exp(-((x-b.netX)**2/13+(y-R)**2/2.8));}
    else if(panel===Math.sign(side)&&panel!==0){const u=(n.sign*z-L)/D,ht=4.5-1.6*u;
     const pin=Math.sin(Math.PI*u)*Math.sin(Math.PI*y/ht);
     a[i]+=side*pin*Math.exp(-((z-b.netZ)**2/4+(y-R)**2/2.8));}
   }
   n.attr.needsUpdate=true;
  }
 }
 const sm=new THREE.MeshBasicMaterial({map:shadowTexture(),transparent:true,depthWrite:false});
 const ballGroup=new THREE.Group();scene.add(ballGroup);
 const ball=mesh(ballGroup,ballGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.03}));mesh(ballGroup,new THREE.SphereGeometry(R*.981,24,16),material(0x59616b));
 const bshadow=plane(scene,sm,0,0,R*2.9,R*2.5,.038);
 const cars=new Map(),renderPos=new THREE.Vector3(),look=new THREE.Vector3(),camPos=new THREE.Vector3();
 const trackGeo=new THREE.PlaneGeometry(.21,.55),trackMat=new THREE.MeshBasicMaterial({color:0x516f87,transparent:true,opacity:.20,depthWrite:false}),tracks=new THREE.InstancedMesh(trackGeo,trackMat,360);
 tracks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);tracks.count=0;tracks.frustumCulled=false;scene.add(tracks);let trackIndex=0,trackCount=0;const dummy=new THREE.Object3D(),wheelPos=new Map();
 const boostFX=new THREE.InstancedMesh(new THREE.BoxGeometry(.11,.10,.8),new THREE.MeshBasicMaterial({color:0x68e1ff,transparent:true,opacity:.88,depthWrite:false}),48);
 const snowFX=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.12,0),new THREE.MeshBasicMaterial({color:0xeaf7ff,transparent:true,opacity:.68,depthWrite:false}),64);
 for(const fx of [boostFX,snowFX]){fx.count=0;fx.frustumCulled=false;fx.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(fx)}
 const hitTexture=new THREE.CanvasTexture(createSnowHitTexture());
 hitTexture.colorSpace=THREE.SRGBColorSpace;
 const hitCloud=createFootballHitCloud(THREE,scene,hitTexture);
 function drawBallHits(state,mode){hitCloud.draw(state,mode,camera)}
 function effects(state){
  let nb=0,ns=0;const tick=state.tick||0;
  for(const c of state.cars){
   if(c.boost>0){for(const side of [-1,1])for(let i=0;i<5;i++){
    const t=((tick*.12+i*.2)%1),trail=1.65+t*3;
    dummy.position.set(c.x+Math.cos(c.yaw)*side*(.67+t*.1)-Math.sin(c.yaw)*trail,.25+.08*Math.sin(i+tick*.09),c.z-Math.sin(c.yaw)*side*(.67+t*.1)-Math.cos(c.yaw)*trail);
    dummy.rotation.set(0,c.yaw,0);dummy.scale.set(1-t*.65,1,1.4-t);dummy.updateMatrix();boostFX.setMatrixAt(nb++,dummy.matrix);
   }}
   if(c.drifting||Math.abs(c.skid||0)>.20){for(const side of [-1,1])for(let i=0;i<5;i++){
    const t=(tick*.07+i*.2)%1,trail=1.1+t*2.25;
    dummy.position.set(c.x+Math.cos(c.yaw)*side*(.75+t*.5)-Math.sin(c.yaw)*trail,.12+t*.65,c.z-Math.sin(c.yaw)*side*(.75+t*.5)-Math.cos(c.yaw)*trail);
    dummy.rotation.set(t*3,c.yaw,0);dummy.scale.setScalar(.9+t*1.5);dummy.updateMatrix();snowFX.setMatrixAt(ns++,dummy.matrix);
   }}
  }
  boostFX.count=nb;snowFX.count=ns;if(nb)boostFX.instanceMatrix.needsUpdate=true;if(ns)snowFX.instanceMatrix.needsUpdate=true;
 }

 function disposeCar(c){disposeNameTag(c.nameTag);scene.remove(c.group,c.shadow,c.marker);c.group.traverse(x=>{if(x.isMesh){x.geometry.dispose();x.material.dispose()}});c.shadow.geometry.dispose();c.marker.geometry.dispose();c.marker.material.dispose()}
 function sync(state,you){
  for(const [id,c] of cars)if(!state.cars.some(p=>p.id===id)){disposeCar(c);cars.delete(id)}
  for(const c of state.cars){
   const color=validTeamPaint(c.color,teamColour(c.team,state.teamColours)),number=footballNumber(c.number,c.captain?1:2),teamKitId=state.teamColours?.[c.team],key=c.car+'|'+c.team+'|'+color+'|'+number+'|'+teamKitId,name=nameTagText(c.name);let old=cars.get(c.id);
   if(old?.key===key){if(old.name!==name){disposeNameTag(old.nameTag);old.nameTag=createNameTag(name);old.group.add(old.nameTag);old.name=name}continue}if(old)disposeCar(old);
   const group=new THREE.Group();let visual=createVehicleVisual(THREE,c.car,color,{teamLivery:true,number,teamKitId},{animateWheels:true});
   if(!visual)visual=box(group,material(color),0,.6,0,1.7,1.1,3.6);else group.add(visual);
   scene.add(group);const bb=visual.geometry?.boundingBox;const shadow=plane(scene,sm,0,0,bb?(bb.max.x-bb.min.x)*1.7:3.5,bb?(bb.max.z-bb.min.z)*1.28:5.3,.04);
   const marker=mesh(scene,new THREE.RingGeometry(1.1,1.22,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.88,side:THREE.DoubleSide}),0,.057,0);marker.rotation.x=-Math.PI/2;
   const nameTag=createNameTag(name);group.add(nameTag);cars.set(c.id,{group,shadow,marker,key,name,nameTag});
  }
 }
 const wheelOptions={speed:0,steer:null};let previousId='',previousMode='',previousPhase='',initialized=false,prevTick=0,previousNow=0;const camTmp=new THREE.Vector3(),lookTmp=new THREE.Vector3(),heading=new FootballCameraHeading(),cockpitFocus=new FootballCockpitFocus(),quality=new FrameQuality(Math.min(window.devicePixelRatio||1,1.5));
 function resize(){const w=container.clientWidth||innerWidth,h=container.clientHeight||innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
 window.addEventListener('resize',resize);resize();
 const coarsePointer=matchMedia('(pointer: coarse)');
 function draw(state,you,mode,now,online=false){
  const frameDt=previousNow?(now-previousNow)/1000:1/60,dt=clamp(frameDt,0,.1);previousNow=now;
  // Four visible cars cost the same to draw whether two are bots or humans.
  const cap=quality.setCrowded(!!state&&online&&state.cars.length>=3&&coarsePointer.matches);
  const ratio=quality.update(frameDt,!!state&&state.phase==='play'&&!document.hidden);if(ratio!==null||cap!==null)renderer.setPixelRatio(ratio??cap);
  syncGoalColours(state?.teamColours);
  if(!state){
   if(camera.fov!==53){camera.fov=53;camera.updateProjectionMatrix()}camera.up.set(0,1,0);initialized=false;previousMode='';cockpitFocus.clear();
   for(const v of cars.values())v.nameTag.visible=false;
   updateNets(null);boostFX.count=snowFX.count=0;drawBallHits(null,mode);
   const a=now*.000065;camera.position.set(54*Math.sin(a+.7),30,54*Math.cos(a+.7));camera.lookAt(0,0,0);
   ballGroup.position.set(0,R,0);bshadow.position.set(0,.038,0);renderer.render(scene,camera);return;
  }
  sync(state,you);
  const wheelReset=(state.phase==='countdown'&&previousPhase!=='countdown')||state.tick<prevTick&&mode!=='replay'||mode!==previousMode;
  if((state.phase==='countdown'&&previousPhase!=='countdown')||state.tick<prevTick&&mode!=='replay'){trackCount=0;trackIndex=0;tracks.count=0;wheelPos.clear();initialized=false}prevTick=state.tick;previousPhase=state.phase;
  updateNets(state.ball);effects(state);
  ballGroup.position.set(state.ball.x,R,state.ball.z);ballGroup.rotation.set(state.ball.rollX||0,0,state.ball.rollZ||0);bshadow.position.set(state.ball.x,.038,state.ball.z);
  const showNames=footballNameTagsVisible(state,mode);
  for(const c of state.cars){const v=cars.get(c.id);v.nameTag.visible=showNames&&c.id!==you;v.group.position.set(c.x,.05,c.z);v.group.rotation.y=c.yaw;if(wheelReset)resetVehicleWheels(v.group);wheelOptions.speed=state.phase==='countdown'?0:(c.vx||0)*Math.sin(c.yaw)+(c.vz||0)*Math.cos(c.yaw);wheelOptions.steer=state.phase==='countdown'?0:null;updateVehicleWheels(v.group,dt,wheelOptions);v.shadow.position.set(c.x,.04,c.z);v.shadow.rotation.z=-c.yaw;v.marker.position.set(c.x,.057,c.z);v.marker.visible=c.id===you&&mode!=='replay'}
  if(state.phase==='play'&&mode!=='replay'){
   let changed=false;
   for(const c of state.cars)for(const side of [-1,1]){
    const x=c.x+Math.cos(c.yaw)*.68*side-Math.sin(c.yaw)*1.1,z=c.z-Math.sin(c.yaw)*.68*side-Math.cos(c.yaw)*1.1,key=c.id+'|'+side,p=wheelPos.get(key);
    if(!p){wheelPos.set(key,{x,z});continue}
    const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz);if(len<.48)continue;
    wheelPos.set(key,{x,z});if(len>3||Math.hypot(c.vx,c.vz)<2)continue;
    dummy.position.set((x+p.x)*.5,.032,(z+p.z)*.5);dummy.rotation.set(-Math.PI/2,0,-Math.atan2(dx,dz));dummy.scale.set(c.drifting?1.45:1,len/.55,1);dummy.updateMatrix();tracks.setMatrixAt(trackIndex,dummy.matrix);trackIndex=(trackIndex+1)%360;trackCount=Math.min(360,trackCount+1);changed=true;
   }
   if(changed){tracks.count=trackCount;tracks.instanceMatrix.needsUpdate=true}
  }
  const local=state.cars.find(c=>c.id===you),me=local||state.cars[0];
  const own=mode==='cockpit'&&local?cars.get(local.id):null;
  // One normal world draw, using the real car's forward body. Driver-eye
  // and rendered bonnet share exactly the same transform on each frame.
  if(own){
   if(camera.fov!==76){camera.fov=76;camera.updateProjectionMatrix()}
   const focusYaw=cockpitFocus.update(local,state.ball,dt,previousMode!=='cockpit'||previousId!==you);
   if(cockpitBonnet.attachCamera(own.group,local.car,null,camera,focusYaw)){
    own.marker.visible=false;previousMode='cockpit';previousId=you;initialized=false;
    drawBallHits(state,mode);cockpitBonnet.draw(own.group,local.car,null,()=>renderer.render(scene,camera),camera,focusYaw);
    return true;
   }
  }
  cockpitFocus.clear();if(mode==='cockpit')mode='chase';
  if(camera.fov!==53){camera.fov=53;camera.updateProjectionMatrix()}camera.up.set(0,1,0);
  if(me){
   const reset=!initialized||previousId!==you||(previousMode==='replay')!==(mode==='replay')||previousMode==='cockpit';
   const yaw=mode==='replay'?me.yaw:heading.update(mode,me,state.ball,dt,reset);
   const narrow=camera.aspect<1.05,d=narrow?10.9:9.5;
   if(mode==='replay'){
    // Broadcast-style tracking shot. Look across the action toward the
    // scored-in net; dolly along with the real, replayed ball path.
    const b=state.ball,dir=state.goal?.team==='red'?1:-1;
    const side=state.goal?.scorerTeam==='blue'?-1:1;
    const p=state.replayProgress||0,zoom=1-.16*p;
    camTmp.set(b.x+side*(15*zoom),8.3-1.2*p,b.z-dir*(10*zoom));
    lookTmp.set(b.x,1.35,b.z+dir*4.8);
    }else{
    camTmp.set(me.x-Math.sin(yaw)*d,5.9+(narrow?2:0),me.z-Math.cos(yaw)*d);
    lookTmp.set(me.x+Math.sin(yaw)*5.8,1.15,me.z+Math.cos(yaw)*5.8);
    if(mode==='ball'){lookTmp.x=me.x*.58+state.ball.x*.42;lookTmp.z=me.z*.58+state.ball.z*.42}
   }
   if(reset){camera.position.copy(camTmp);look.copy(lookTmp);initialized=true;previousId=you}
   else{camera.position.lerp(camTmp,1-Math.exp(-dt*13));look.lerp(lookTmp,1-Math.exp(-dt*14))}
   previousMode=mode;camera.lookAt(look);
  }
  drawBallHits(state,mode);renderer.render(scene,camera);
 }
 // Same mesh and warm studio lighting used by the circuit garage. Render
 // to the existing WebGL context, copy to the preview, then draw the arena.
 let garageScene=null,garageCamera=null,garageModel=null,garageKey='';
 function clearGaragePreview(){
  if(garageModel){garageScene.remove(garageModel);garageModel.geometry.dispose();garageModel.material.dispose();garageModel=null;garageKey=''}
 }
 function garagePreview(canvas,id,paint,yaw,livery){
  if(!garageScene){
   garageScene=new THREE.Scene();garageScene.background=null;
   garageCamera=new THREE.OrthographicCamera(-3,3,1.5,-1.5,.1,40);
   const fill=new THREE.HemisphereLight(0xffe0bc,0x55596e,2.5),sun=new THREE.DirectionalLight(0xffd2a0,2.8),rim=new THREE.DirectionalLight(0xb8d9ff,1.35);sun.position.set(-4,6,5);rim.position.set(4,3,-5);garageScene.add(fill,sun,rim);
   const shade=mesh(garageScene,new THREE.CircleGeometry(1,36),new THREE.MeshBasicMaterial({color:0x15151a,transparent:true,opacity:.43,depthWrite:false}),0,-.025,0);
   shade.rotation.x=-Math.PI/2;shade.scale.set(1.05,2.2,1);
  }
  const kit=!!livery?.teamLivery,teamPaint=kit?validTeamPaint(livery?.color,paint):paint,number=footballNumber(livery?.number),teamKitId=livery?.teamKitId,key=id+'|'+teamPaint+'|'+(kit?'team:'+number+':'+teamKitId:livery?.skin||'');
  if(key!==garageKey){clearGaragePreview();garageModel=createVehicleVisual(THREE,id,teamPaint,kit?{teamLivery:true,number,teamKitId}:livery);if(!garageModel)return false;garageScene.add(garageModel);garageKey=key}
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return false;
  const sz=renderer.getSize(new THREE.Vector2()),aspect=sz.x/Math.max(1,sz.y),desired=w/h,viewAspect=Math.min(aspect,desired);
  const bounds=new THREE.Box3().setFromObject(garageModel),dim=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const depth=9,rise=3.1;
  garageCamera.position.set(center.x+Math.sin(yaw)*depth,center.y+rise,center.z+Math.cos(yaw)*depth);garageCamera.lookAt(center);garageCamera.updateMatrixWorld(true);
  // Project each visible mesh vertex to find the silhouette, not the larger
  // world-aligned bounding box (which is especially wasteful on wide phones).
  garageModel.updateMatrixWorld(true);
  const viewMatrix=new THREE.Matrix4();let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  garageModel.traverseVisible(o=>{
   const pos=o.isMesh&&o.geometry?.attributes?.position;if(!pos)return;
   const m=viewMatrix.multiplyMatrices(garageCamera.matrixWorldInverse,o.matrixWorld).elements;
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
    minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);
   }
  });
  const cropHeight=Math.min(1,aspect/desired),halfY=1.22*Math.max((maxX-minX)*.5/viewAspect,(maxY-minY)*.5/cropHeight,.1);
  garageCamera.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(garageCamera.matrixWorld,0),(minX+maxX)*.5);
  garageCamera.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(garageCamera.matrixWorld,1),(minY+maxY)*.5);garageCamera.updateMatrixWorld(true);
  Object.assign(garageCamera,{left:-halfY*aspect,right:halfY*aspect,top:halfY,bottom:-halfY});garageCamera.updateProjectionMatrix();
  
  const previousAlpha=renderer.getClearAlpha();
  try{
   renderer.setClearAlpha(0);renderer.render(garageScene,garageCamera);
   const src=renderer.domElement,cw=Math.min(src.width,src.height*desired),ch=Math.min(src.height,src.width/desired);
   canvas.width=Math.max(1,Math.round(w*1.25));canvas.height=Math.max(1,Math.round(h*1.25));
   canvas.getContext('2d').drawImage(src,(src.width-cw)/2,(src.height-ch)/2,cw,ch,0,0,canvas.width,canvas.height);return true;
  }catch(e){return false}finally{renderer.setClearAlpha(previousAlpha)}
 }
 return {draw,resize,garagePreview,clearGaragePreview,get ratio(){return renderer.getPixelRatio()},clear(){for(const c of cars.values())disposeCar(c);cars.clear();tracks.count=0;trackIndex=trackCount=0;wheelPos.clear();previousPhase='';updateNets(null);drawBallHits(null);initialized=false},kind:'3D'};
}
// Functional overhead fallback if a phone/browser cannot initialise WebGL.
function createCanvasArena(container){
 const canvas=document.createElement('canvas');container.append(canvas);const ctx=canvas.getContext('2d'),labels=new Map(),hitTexture=createSnowHitTexture();
 function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=container.clientWidth*d;canvas.height=container.clientHeight*d}
 window.addEventListener('resize',resize);resize();
 function draw(s,you,mode,now){
  const w=canvas.width,h=canvas.height,base=Math.min(w/(2*W+12),h/(2*L+2*D+9)),me=s?.cars.find(c=>c.id===you);
  let cx=0,cz=0,scale=base;
  if(me&&mode!=='replay'){if(mode==='ball'){cx=me.x*.55+s.ball.x*.45;cz=me.z*.55+s.ball.z*.45;const dx=Math.abs(me.x-s.ball.x),dz=Math.abs(me.z-s.ball.z);scale=Math.min(base*1.5,w/(dx+14),h/(dz+15))}
   else{cx=me.x;cz=me.z;scale=base*1.5}
   cx=clamp(cx,-W*.55,W*.55);cz=clamp(cz,-L*.55,L*.55)}
  const X=x=>w/2+(x-cx)*scale,Z=z=>h/2+(z-cz)*scale;
  ctx.fillStyle='#94b2c9';ctx.fillRect(0,0,w,h);ctx.fillStyle='#e6f0f6';ctx.fillRect(X(-W),Z(-L),W*2*scale,L*2*scale);
  ctx.lineWidth=Math.max(1,scale*.18);ctx.strokeStyle='#7596ad';ctx.strokeRect(X(-W),Z(-L),W*2*scale,L*2*scale);ctx.beginPath();ctx.moveTo(X(-W),Z(0));ctx.lineTo(X(W),Z(0));ctx.stroke();ctx.beginPath();ctx.arc(X(0),Z(0),8*scale,0,TAU);ctx.stroke();
  for(const d of [-1,1]){const col=teamColour(d===1?'blue':'red',s?.teamColours);ctx.fillStyle=col+'40';ctx.fillRect(X(-G),Z(d*L),G*2*scale,d*D*scale);ctx.strokeStyle=col;ctx.strokeRect(X(-G),Z(d*L),G*2*scale,d*D*scale);ctx.strokeStyle='#7596ad';ctx.strokeRect(X(-16),Z(d*L),32*scale,-d*12*scale)}
  drawCanvasBoards(ctx,X,Z,scale);
  const b=s?.ball||{x:0,z:0};if(b.netBack>.01){const d=Math.sign(b.z);ctx.strokeStyle=teamColour(d>0?'blue':'red',s?.teamColours);ctx.lineWidth=Math.max(1,scale*.18);ctx.beginPath();ctx.moveTo(X(-G),Z(d*(L+D)));ctx.quadraticCurveTo(X(b.netX),Z(d*(L+D+2*b.netBack)),X(G),Z(d*(L+D)));ctx.stroke()}ctx.fillStyle='#17263766';ctx.beginPath();ctx.ellipse(X(b.x)+2,Z(b.z)+3,R*scale,R*scale*.78,0,0,TAU);ctx.fill();ctx.fillStyle='#f7f7fa';ctx.beginPath();ctx.arc(X(b.x),Z(b.z),R*scale,0,TAU);ctx.fill();ctx.strokeStyle='#18212b';ctx.stroke();ctx.fillStyle='#18212b';ctx.beginPath();for(let i=0;i<5;i++){const a=i*TAU/5-.5;ctx.lineTo(X(b.x)+Math.cos(a)*R*scale*.49,Z(b.z)+Math.sin(a)*R*scale*.49)}ctx.closePath();ctx.fill();
  for(const c of s?.cars||[]){ctx.save();ctx.translate(X(c.x),Z(c.z));ctx.rotate(-c.yaw);const [carWidth,carLength]=roadCollisionDims(c.car);ctx.scale(carWidth/1.72,carLength/3.8);if(c.boost>0){ctx.fillStyle='#66e4ff';ctx.fillRect(-.77*scale,-4*scale,.18*scale,2*scale);ctx.fillRect(.59*scale,-4*scale,.18*scale,2*scale)}ctx.fillStyle='#17253655';ctx.fillRect(-.9*scale,-1.8*scale,2*scale,4*scale);const color=validTeamPaint(c.color,teamColour(c.team,s?.teamColours)),number=footballNumber(c.number,c.captain?1:2);ctx.fillStyle=color;ctx.fillRect(-.86*scale,-1.9*scale,1.72*scale,3.8*scale);ctx.fillStyle=FOOTBALL_WHITE;ctx.fillRect(-.34*scale,-1.9*scale,.68*scale,3.8*scale);ctx.fillRect(-.86*scale,-1.9*scale,1.72*scale,.38*scale);ctx.fillStyle='#283947';ctx.fillRect(-.7*scale,-.65*scale,1.4*scale,1.4*scale);ctx.fillStyle=FOOTBALL_WHITE;ctx.beginPath();ctx.arc(0,.03*scale,.47*scale,0,TAU);ctx.fill();ctx.fillStyle=FOOTBALL_INK;ctx.font='900 '+Math.max(5,.65*scale)+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(number),0,.03*scale);ctx.fillStyle='#ffffcf';ctx.fillRect(-.68*scale,1.62*scale,.48*scale,.22*scale);ctx.fillRect(.2*scale,1.62*scale,.48*scale,.22*scale);if(c.id===you){ctx.strokeStyle='white';ctx.lineWidth=2;ctx.strokeRect(-1.02*scale,-2.08*scale,2.04*scale,4.16*scale)}ctx.restore()}
  snowHitParticles(s,mode,(x,y,z,size,opacity)=>{
   ctx.globalAlpha=opacity;const d=size*scale;
   ctx.drawImage(hitTexture,X(x)-d/2,Z(z)-d/2,d,d);
  });ctx.globalAlpha=1;
  if(footballNameTagsVisible(s,mode)){
   const ids=new Set(s.cars.map(c=>c.id));for(const id of labels.keys())if(!ids.has(id))labels.delete(id);
   const dp=canvas.width/Math.max(1,container.clientWidth),labelH=clamp(scale*1.0,13*dp,25*dp);
   for(const c of s.cars){
    if(c.id===you)continue;
    const name=nameTagText(c.name);let label=labels.get(c.id);
    if(!label||label.name!==name){label={name,canvas:paintNameTag(document.createElement('canvas'),name)};labels.set(c.id,label)}
    const x=X(c.x),z=Z(c.z),rw=labelH*label.canvas.width/66;
    const [width,length]=roadCollisionDims(c.car);const y=z-Math.abs(Math.cos(c.yaw))*length*.5*scale-Math.abs(Math.sin(c.yaw))*width*.5*scale-labelH-4*dp;
    if(x+rw/2<0||x-rw/2>w||y+labelH<0||y>h)continue;
    ctx.drawImage(label.canvas,x-rw/2,y,rw,labelH);
   }
  }else if(!s||s.phase==='finished')labels.clear();
 }
 return {draw,resize,clear(){labels.clear()},kind:'overhead fallback'};
}


// Tiny transparent 3/4-view of the actual roster mesh, with team paint.
export function drawScorerCar(canvas,id,team,defaultPaint=null,yaw=-.99,zoom=1,livery={}){
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);
 if(!id||!defaultPaint&&!TEAM_COLOURS[team]&&!livery?.color)return false;
 const kit=!!TEAM_COLOURS[team]||!!livery?.teamLivery,paint=kit?validTeamPaint(livery?.color,defaultPaint||teamColour(team,livery?.teamColours)):defaultPaint,faces=rawVehicleFaces(id,paint,kit?{teamLivery:true,number:footballNumber(livery?.number,team==='blue'?2:1),teamKitId:livery?.teamKitId||livery?.teamColours?.[team]}:livery);
 if(!faces?.length)return false;
 const sy=Math.sin(yaw),cy=Math.cos(yaw),se=.31,ce=Math.sqrt(1-se*se),comparison=livery.relativeScale===true,calibration=comparison?vehicleWorldScale(id)/ROAD_WORLD_SCALE:1;
 const rows=[];let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 const shadeCache=new Map(),col=new THREE.Color();
 for(const f of faces){
  if(!f.p||f.p.length<3||typeof f.c!=='string')continue;
  const decal=(kit&&f.footballSurface)||f.worldCupChampionSurface;
  // The fallback icon renderer is a painter's algorithm: drawn late on the
  // visible panel only, a decal remains legible without the far-side number
  // bleeding through or a large body triangle obscuring the little glyph.
  if(decal==='left'&&sy>=-.08||decal==='right'&&sy<=.08||decal==='bonnet'&&cy<=.08)continue;
  const pts=f.p.map(p=>{
   const x=-p[2]*calibration,y=p[1]*calibration,z=p[0]*calibration,r=x*sy+z*cy;
   const u=x*cy-z*sy,v=y*ce-r*se,d=y*se+r*ce;
   minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);
   return [u,v,d];
  });
  // Preserve the baked-in material colours and depth-sort each polygon.
  let color=shadeCache.get(f.c);if(!color){col.set(f.c);color='#'+col.getHexString();shadeCache.set(f.c,color)}
  rows.push({pts,depth:pts.reduce((n,p)=>n+p[2],0)/pts.length,color,layer:decal?(f.c===FOOTBALL_INK?2:1):0});
 }
 if(!rows.length)return false;
 const w=canvas.width,h=canvas.height,scale=zoom*(comparison?Math.min(w*.92/5.35,h*.88/2.65):Math.min(w*.92/Math.max(.01,maxX-minX),h*.88/Math.max(.01,maxY-minY)));
 const mx=(minX+maxX)/2,my=(minY+maxY)/2;
 rows.sort((a,b)=>a.layer-b.layer||a.depth-b.depth);
 for(const r of rows){
  ctx.beginPath();r.pts.forEach((p,i)=>{const x=w/2+(p[0]-mx)*scale,y=comparison?h*.89-(p[1]-minY)*scale:h/2-(p[1]-my)*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
  ctx.closePath();ctx.fillStyle=r.color;ctx.fill();ctx.strokeStyle=r.color;ctx.lineWidth=.42;ctx.stroke();
 }
 return true;
}
