// Active, local-only chevrons for Heathfield's street junctions. The current
// turn is selected by ordered arc distance, never world-space proximity.
// Every road arrow is draped onto the route's actual height profile.
import {HEATHFIELD_GUIDE_TURNS,heathfieldElevation} from './heathfield-route.js?v=11';
import {createGuideDistanceTable} from './dunsfold-route-guides.js?v=4';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const forward=(a,b,L)=>((b-a)%L+L)%L;
const signed=(a,b,L)=>{const d=forward(a,b,L);return d>L/2?d-L:d};
const ROAD_ARROW=Object.freeze([[-.65,-2.1],[.65,-2.1],[.65,.35],[1.75,.35],[0,2.5],[-1.75,.35],[-.65,.35]]);
const INDICES=Object.freeze([0,2,1,0,6,2,3,5,4,3,6,5,2,6,3]);
const ROAD_OFFSETS=Object.freeze([-24,-12,0,12,24]);
const SIGN_OFFSETS=Object.freeze([-15,-5,5,15]);

// Adapt marker spacing to adjacent corners; the previous turn's arrows never
// extend into the approach of the following turn, including across lap zero.
export function planHeathfieldGuideZones(table,frame,turns=HEATHFIELD_GUIDE_TURNS){
 const zones=turns.map(turn=>({...turn,distance:table.distance(turn.t)})).sort((a,b)=>a.distance-b.distance);
 return zones.map((z,i)=>{
  const prev=zones[(i+zones.length-1)%zones.length],next=zones[(i+1)%zones.length];
  const previousGap=forward(prev.distance,z.distance,table.length),nextGap=forward(z.distance,next.distance,table.length);
  const scale=clamp(Math.min(previousGap,nextGap)/70,.30,1);
  const before=frame(table.progress(z.distance-12*scale)).tan,after=frame(table.progress(z.distance+12*scale)).tan;
  // Match the Dunsfold arrow convention, using actual route tangents, not
  // a hand-entered compass direction.
  const dir=Math.sign(before.x*after.z-before.z*after.x)||z.direction||1;
  return {...z,dir,scale,end:24*scale+3,signs:SIGN_OFFSETS.map(d=>({distance:z.distance+d*scale,t:table.progress(z.distance+d*scale)}))};
 });
}
// Return index only: no transient state objects created in the render loop.
export function heathfieldGuideIndex(zones,table,t,speed=0,active=true){
 if(!active)return -1;
 const m=table.distance(t),L=table.length,look=clamp(74+Math.max(0,speed)*.72,74,132);
 let nearest=-1,best=Infinity;
 for(let i=0;i<zones.length;i++){
  const z=zones[i],distance=forward(m,z.distance+z.end,L);
  if(distance<best){best=distance;nearest=i}
 }
 return best<=look+(nearest<0?0:zones[nearest].end)?nearest:-1;
}
// A road-width aware, centre-line arrow. Sample each vertex longitudinally,
// not merely the centre pose, to follow climbs and descents without clipping.
export function buildHeathfieldRoadArrows(zone,table,frame,widthAt){
 const vertices=new Float32Array(ROAD_OFFSETS.length*ROAD_ARROW.length*3),indices=new Uint16Array(ROAD_OFFSETS.length*INDICES.length);
 let v=0,j=0;
 for(let i=0;i<ROAD_OFFSETS.length;i++){
  const centre=zone.distance+ROAD_OFFSETS[i]*zone.scale;
  for(const [side,ahead] of ROAD_ARROW){
   const t=table.progress(centre+ahead*Math.max(.52,zone.scale)),f=frame(t);
   const lateral=side*clamp(widthAt(t)/11,.4,1);
   // The road itself is constructed as a continuous ribbon along this
   // centreline. Use the normal's horizontal unit length on steep grades.
   const n=Math.hypot(f.normal.x,f.normal.z)||1;
   const x=f.p.x+f.normal.x/n*lateral,z=f.p.z+f.normal.z/n*lateral;
   vertices[v++]=x;
   vertices[v++]=heathfieldElevation(x,z)-.02;
   vertices[v++]=z;
  }
  for(const ix of INDICES)indices[j++]=ix+i*ROAD_ARROW.length;
 }
 return {vertices,indices};
}
function arrowTexture(T,dir){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
 g.clearRect(0,0,256,256);g.translate(128,128);g.scale(dir,1);
 g.beginPath();g.moveTo(-55,-98);g.lineTo(46,0);g.lineTo(-55,98);g.lineTo(-94,98);g.lineTo(7,0);g.lineTo(-94,-98);g.closePath();
 g.lineJoin='round';g.lineCap='round';
 g.shadowColor='#ff1639';g.shadowBlur=28;g.strokeStyle='rgba(255,20,47,.45)';g.lineWidth=20;g.stroke();
 g.shadowBlur=15;g.strokeStyle='#ff183b';g.lineWidth=15;g.stroke();
 g.shadowBlur=0;g.fillStyle='rgba(255,28,51,.15)';g.fill();g.strokeStyle='#ff5e6c';g.lineWidth=9;g.stroke();
 g.strokeStyle='#fff8d9';g.lineWidth=4.5;g.stroke();
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function createHeathfieldRouteGuides(T,scene,frame,widthAt){
 const table=createGuideDistanceTable(frame),zones=planHeathfieldGuideZones(table,frame),root=new T.Group();
 root.name='Heathfield route chevrons';root.visible=false;scene.add(root);
 const signGeometry=new T.PlaneGeometry(3.9,4.7);
 const maps={[-1]:arrowTexture(T,-1),[1]:arrowTexture(T,1)};
 const signs=Array.from({length:4},()=>{
  const mesh=new T.Mesh(signGeometry,new T.MeshBasicMaterial({map:maps[1],transparent:true,depthWrite:false,side:T.FrontSide,toneMapped:false,opacity:0}));
  mesh.visible=false;mesh.renderOrder=5;root.add(mesh);return mesh;
 });
 // One shared draw call for five road arrows. Their vertex positions are
 // generated once per corner at initialisation, not during racing.
 const geometry=new T.BufferGeometry(),baked=zones.map(z=>buildHeathfieldRoadArrows(z,table,frame,widthAt));
 const position=new T.BufferAttribute(new Float32Array(ROAD_OFFSETS.length*ROAD_ARROW.length*3),3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',position);geometry.setIndex(new T.BufferAttribute(baked[0]?.indices||new Uint16Array(0),1));
 const roadArrows=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0xffda62,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,toneMapped:false}));
 roadArrows.name='Heathfield active apex guidance';roadArrows.frustumCulled=false;roadArrows.renderOrder=4;root.add(roadArrows);
 const poses=zones.map(z=>z.signs.map(marker=>{
  const f=frame(marker.t),incoming=frame(table.progress(marker.distance-10)),width=widthAt(marker.t);
  const n=Math.hypot(f.normal.x,f.normal.z)||1;
  // Just inside the roadside kerb at narrow wooded sections so a sign
  // cannot disappear completely into a wall or hedge. Well above cars.
  const offset=(width/2-.45)*-z.dir,scale=clamp(width/15,.62,1);
  const x=f.p.x+f.normal.x/n*offset,pointZ=f.p.z+f.normal.z/n*offset;
  return {x,y:heathfieldElevation(x,pointZ)+(width<6?3.5:3.1),z:pointZ,
   yaw:Math.atan2(-incoming.tan.x,-incoming.tan.z),scale};
 }));
 let current=-1;
 function update(t,speed,elapsed,active,reducedMotion=false){
  const next=heathfieldGuideIndex(zones,table,t,speed,active);
  if(next<0){root.visible=false;return}
  root.visible=true;
  const zone=zones[next],m=table.distance(t),L=table.length;
  if(next!==current){
   current=next;position.array.set(baked[next].vertices);position.needsUpdate=true;
   for(let i=0;i<signs.length;i++){
    const mesh=signs[i],pose=poses[next][i];mesh.position.set(pose.x,pose.y,pose.z);mesh.rotation.y=pose.yaw;mesh.scale.set(pose.scale,pose.scale,1);mesh.material.map=maps[zone.dir];
   }
  }
  const look=clamp(74+Math.max(0,speed)*.72,74,132),fade=clamp((look-signed(m,zone.distance,L))/15,0,1);
  for(let i=0;i<signs.length;i++){
   const mesh=signs[i],distance=signed(m,zone.signs[i].distance,L);
   mesh.visible=distance>-6;mesh.material.opacity=fade*clamp((distance+6)/8,0,1)*(reducedMotion?1:.91+.09*Math.sin(elapsed*5.4-i*1.4));
  }
 }
 return {root,update,zones,table,roadArrows,signs};
}
