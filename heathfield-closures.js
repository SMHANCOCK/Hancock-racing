// Lightweight temporary UK-style road-closure pairs. Local scenery only:
// no physics, progression, collision or synchronisation state.
import {HEATHFIELD_JUNCTIONS,HEATHFIELD_SCENIC_SIDE_ROADS,heathfieldFrame,heathfieldWidth,heathfieldCornerRunoff} from './heathfield-route.js?v=11';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const CONNECTORS=new Set(['A265 west connector','A265 Firwood east connector','Firwood mouth connector']);
const ROAD_NAMES=Object.freeze([...HEATHFIELD_JUNCTIONS.flatMap(j=>j.arms),...HEATHFIELD_SCENIC_SIDE_ROADS].filter(a=>!CONNECTORS.has(a.name)));
const WIDTH=2.18,HEIGHT=1.16,SPAN=2.38,DEPTH=.62;
function pathDistance(x,z,points){
 let best=Infinity;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
  best=Math.min(best,Math.hypot(x-a[0]-dx*u,z-a[1]-dz*u));
 }return best;
}
function pathAt(points,d){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  if(d<=l)return {x:a[0]+dx*d/l,z:a[1]+dz*d/l,tx:dx/l,tz:dz/l};
  d-=l;
 }return null;
}
function tangent(samples,index,step){
 const a=samples[(index+step+samples.length)%samples.length];
 return {x:a.x,z:a.z,tx:a.tx,tz:a.tz};
}
function nearestSample(samples,p){
 let best=Infinity,index=0;
 for(let i=0;i<samples.length;i++){const d=Math.hypot(samples[i].x-p[0],samples[i].z-p[1]);if(d<best){best=d;index=i}}
 return {index,distance:best};
}
function dirFor(raw,frontX,frontZ,target){
 const dx=target.x-raw.x,dz=target.z-raw.z,n=Math.hypot(dx,dz)||1,right=(frontZ*dx-frontX*dz)/n;
 const ahead=-(frontX*dx+frontZ*dz)/n;
 return Math.abs(right)<.30&&ahead>.5?'ahead':right<0?'left':'right';
}
export const HEATHFIELD_CLOSURE_BRANCHES=Object.freeze(ROAD_NAMES.map(a=>a.name));
export function planHeathfieldClosures(samples){
 const plans=[];
 for(const arm of ROAD_NAMES){
  const near=nearestSample(samples,arm.points[0]),direct=near.distance<24;
  // Pick a viewing point 14m/approximately 12 samples before the junction.
  // Remote estate roads off Tower Street point back along the scenic parent
  // road towards the race, rather than inventing an alternative lap.
  const approach=direct?tangent(samples,near.index,-12):{x:arm.points[0][0],z:arm.points[0][1]};
  const target=direct?tangent(samples,near.index,21):tangent(samples,near.index,7);
  for(let setback=12;setback<55;setback+=1){
   const p=pathAt(arm.points,setback);if(!p)break;
   const fx=approach.x-p.x,fz=approach.z-p.z,len=Math.hypot(fx,fz)||1;
   const frontX=fx/len,frontZ=fz/len,rightX=frontZ,rightZ=-frontX,yaw=Math.atan2(frontX,frontZ);
   const boards=[-1,1].map(side=>({kind:side<0?'closed':'diversion',x:p.x+rightX*side*SPAN/2,z:p.z+rightZ*side*SPAN/2,yaw}));
   // Test both board edge/feet corners against the entire race strip and
   // the existing branch road, not merely its first straight segment.
   const corners=boards.flatMap(b=>[-1,1].flatMap(side=>[-1,1].map(end=>({x:b.x+rightX*side*(WIDTH/2+.10)+frontX*end*DEPTH,z:b.z+rightZ*side*(WIDTH/2+.10)+frontZ*end*DEPTH}))));
   if(!corners.every(c=>pathDistance(c.x,c.z,arm.points)<arm.width/2-.12&&samples.every(s=>Math.hypot(c.x-s.x,c.z-s.z)>s.w/2+(s.runoff||0)+.45)))continue;
   plans.push({name:arm.name,setback,x:p.x,z:p.z,yaw,frontX,frontZ,rightX,rightZ,boards,corners,arrow:dirFor(p,frontX,frontZ,target),approach,target});
   break;
  }
 }
 return plans;
}
// Generate exactly the same cone IDs from the route on relay and browser,
// independently of scenery batches, terrain textures and GPU characteristics.
export function planHeathfieldClosureCones(){
 const samples=Array.from({length:1100},(_,i)=>{
  const t=i/1100,f=heathfieldFrame(t);return {t,x:f.p.x,z:f.p.z,w:heathfieldWidth(t),runoff:heathfieldCornerRunoff(t),tx:f.tan.x,tz:f.tan.z};
 });
 const closures=planHeathfieldClosures(samples),positions=[];
 const edge=(x,z)=>Math.min(...samples.map(s=>Math.hypot(x-s.x,z-s.z)-s.w/2-s.runoff));
 for(const board of closures){
  const arm=ROAD_NAMES.find(p=>p.name===board.name),row=[];
  // Behind the edge of the legal racing line but close enough to clip the
  // first cones if turning too wide. Other cones complete the closure row.
  for(const lateral of [-.28,0,.28]){
   let best=null,score=Infinity;
   for(let depth=.5;depth<=board.setback-2.2;depth+=.5){
    const p=pathAt(arm.points,depth);if(!p)break;
    const x=p.x-p.tz*arm.width*lateral,z=p.z+p.tx*arm.width*lateral;
    const clearance=edge(x,z),desired=board.setback-4.5;
    if(clearance<-.18||pathDistance(x,z,arm.points)>arm.width/2-.50||row.some(c=>Math.hypot(c.x-x,c.z-z)<1.10)||positions.some(c=>Math.hypot(c.x-x,c.z-z)<1.10))continue;
    // A cone near the lip of the closed road can be reached from the
    // race's outer lane. Others naturally sit closer to the signs.
    const reachable=clearance<=.25,rank=(reachable?0:7)+Math.abs(depth-desired)*.16+Math.max(0,clearance-.3)*.07;
    if(rank<score){best={x,z,nx:p.tx,nz:p.tz,depth,clearance,name:board.name};score=rank;}
   }
   if(best){row.push(best);positions.push(best)}
  }
 }
 return positions;
}
const ATLAS_KINDS=['closed','left','right','ahead'],TILE_W=768,TILE_H=416,ATLAS_H=4*TILE_H+32;
function closureAtlas(T){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=TILE_W;c.height=ATLAS_H;const g=c.getContext('2d');
 g.fillStyle='#ffffff';g.fillRect(0,0,c.width,c.height);
 for(let i=0;i<ATLAS_KINDS.length;i++){
  const kind=ATLAS_KINDS[i],closed=kind==='closed';g.save();g.translate(0,i*TILE_H);
  g.fillStyle=closed?'#b91d24':'#ffcb21';g.fillRect(0,0,TILE_W,TILE_H);
  g.strokeStyle=closed?'#fffbed':'#222019';g.lineWidth=15;g.strokeRect(17,17,TILE_W-34,TILE_H-34);
  g.fillStyle=closed?'#fffbed':'#141613';g.textAlign='center';g.textBaseline='middle';
  if(closed){
   g.font='900 114px Arial, sans-serif';g.fillText('ROAD',384,85);g.fillText('AHEAD',384,209);g.fillText('CLOSED',384,331);
  }else{
   g.font='bold 88px Arial, sans-serif';g.fillText('Diversion',384,99);
   g.save();g.translate(384,256);if(kind==='left')g.rotate(Math.PI);if(kind==='ahead')g.rotate(-Math.PI/2);
   g.beginPath();g.moveTo(-145,-34);g.lineTo(27,-34);g.lineTo(27,-84);g.lineTo(160,0);g.lineTo(27,84);g.lineTo(27,34);g.lineTo(-145,34);g.closePath();g.fill();g.restore();
  }
  g.fillStyle=closed?'#d9d2c6':'#a99847';for(const x of [35,733])for(const y of [35,381]){g.beginPath();g.arc(x,y,5,0,Math.PI*2);g.fill()}g.restore();
 }
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;
}
export function addHeathfieldClosures(T,scene,samples,elevation){
 const plans=planHeathfieldClosures(samples),pos=[],uv=[],colors=[],idx=[],texture=closureAtlas(T),color=new T.Color();
 // A single immutable world-space batch avoids spending five new draw
 // calls on tiny A-frames. Each plate uses one part of the texture atlas.
 function quad(points,kind=null,tint=0xffffff){
  const k=pos.length/3,i=ATLAS_KINDS.indexOf(kind),vTop=i>=0?1-(i*TILE_H+.5)/ATLAS_H:16/ATLAS_H,vBottom=i>=0?1-((i+1)*TILE_H-.5)/ATLAS_H:16/ATLAS_H;
  const uLeft=i>=0?.5/TILE_W:.5,uRight=i>=0?1-.5/TILE_W:.5;
  color.set(tint);
  for(const p of points){pos.push(p[0],p[1],p[2]);colors.push(color.r,color.g,color.b)}
  uv.push(uLeft,vBottom,uRight,vBottom,uRight,vTop,uLeft,vTop);idx.push(k,k+1,k+2,k,k+2,k+3);
 }
 for(const plan of plans)for(const board of plan.boards){
  const {x,z,yaw}=board,c=Math.cos(yaw),s=Math.sin(yaw),base=elevation(x,z)-.13,height=1.02,kind=board.kind==='closed'?'closed':plan.arrow;
  const world=(lx,y,lz)=>[x+c*lx+s*lz,base+y,z-s*lx+c*lz];
  const ground=(lx,lz)=>{const p=world(lx,0,lz);return elevation(p[0],p[2])-.12-base};
  const plate=(w,h,d,k,tint)=>quad([world(-w/2,height-h/2,d),world(w/2,height-h/2,d),world(w/2,height+h/2,d),world(-w/2,height+h/2,d)],k,tint);
  // Metal folding support legs with four narrow sides each; omit the end
  // caps entirely because they touch the plate or pavement.
  function beam(lx,y0,z0,y1,z1,width=.055,tint=0x858984){
   const a=[world(lx-width/2,y0,z0-width/2),world(lx+width/2,y0,z0-width/2),world(lx+width/2,y0,z0+width/2),world(lx-width/2,y0,z0+width/2)];
   const b=[world(lx-width/2,y1,z1-width/2),world(lx+width/2,y1,z1-width/2),world(lx+width/2,y1,z1+width/2),world(lx-width/2,y1,z1+width/2)];
   for(let j=0;j<4;j++)quad([a[j],a[(j+1)%4],b[(j+1)%4],b[j]],null,j%2?tint:0x636967);
  }
  for(const side of [-1,1]){
   const lx=side*(WIDTH/2-.16);
   beam(lx,ground(lx,.18),.18,1.57,-.045);
   beam(lx,ground(lx,-.60),-.60,1.57,-.045);
   // A small rectangular foot, flat on the local pavement.
   const gy=ground(lx,-.2)+.04;
   quad([world(lx-.08,gy,-.62),world(lx+.08,gy,-.62),world(lx+.08,gy,.26),world(lx-.08,gy,.26)],null,0x626761);
  }
  quad([world(-WIDTH/2+.16,.40,-.28),world(WIDTH/2-.16,.40,-.28),world(WIDTH/2-.16,.455,-.28),world(-WIDTH/2+.16,.455,-.28)],null,0x747b75);
  plate(WIDTH+.05,HEIGHT+.05,0,null,0x646c69);
  plate(WIDTH,HEIGHT,.045,kind,texture?0xffffff:(kind==='closed'?0xb91d24:0xffcb21));
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeBoundingSphere();
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,map:texture,side:T.DoubleSide,toneMapped:false}));
 mesh.name='Heathfield temporary closure A-frame pairs';mesh.userData.heathfieldClosure=true;mesh.castShadow=false;mesh.receiveShadow=false;scene.add(mesh);return plans;
}
