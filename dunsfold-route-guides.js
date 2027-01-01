// Client-only, NFS-inspired illuminated chevrons for the Dunsfold route.
// Signs are keyed to forward arc distance, not nearest world position. In a
// figure-eight, that prevents a marker for the other branch appearing at the
// crossover. No physics, collisions, network events, or per-frame geometry allocations.
export const DUNSFOLD_TURNS=Object.freeze([
 {name:'Crooner Curve',t:.080,dir:1},
 {name:'Wilson',t:.177,dir:-1},
 {name:'Chicago',t:.309,dir:1},
 {name:'Hammerhead',t:.536,dir:1},
 {name:'Follow Through',t:.683,dir:1},
 {name:'Bentley',t:.756,dir:-1},
 {name:'Bacharach',t:.915,dir:-1},
 {name:'Gambon',t:.966,dir:-1}
].map(Object.freeze));
const wrap=t=>((t%1)+1)%1;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
// The game's Catmull–Rom parameter is not uniform in metres. Build a single
// distance lookup at load time, so sign spacing and reveal range are even.
export function createGuideDistanceTable(frame,n=600){
 const samples=new Float64Array(n+1);
 let p=frame(0).p;
 for(let i=1;i<=n;i++){const q=frame(i/n).p;samples[i]=samples[i-1]+Math.hypot(q.x-p.x,q.z-p.z);p=q}
 const length=samples[n];
 function distance(t){const f=wrap(t)*n,i=Math.min(n-1,Math.floor(f));return samples[i]+(samples[i+1]-samples[i])*(f-i)}
 function progress(m){m=((m%length)+length)%length;let lo=0,hi=n;while(hi-lo>1){const mid=(lo+hi)>>1;if(samples[mid]<=m)lo=mid;else hi=mid}return (lo+(m-samples[lo])/Math.max(.001,samples[hi]-samples[lo]))/n}
 return {length,distance,progress};
}
const forward=(a,b,L)=>((b-a)%L+L)%L;
// 4 signs are staggered along the outside of each bend, and fade one after
// another after passing. A short previous-zone tail prevents abrupt jumps.
export function planGuideZones(table){
 return DUNSFOLD_TURNS.map(turn=>{
  const m=table.distance(turn.t);
  const signs=[-15,-5,5,15].map(d=>({distance:((m+d)%table.length+table.length)%table.length,t:table.progress(m+d)}));
  return {...turn,distance:m,signs};
 });
}
export function guideVisibility(zones,table,t,speed=0,active=true){
 if(!active)return null;
 const m=table.distance(t),L=table.length,look=clamp(115+Math.max(0,speed)*.9,115,178);
 let nearest=null,best=Infinity;
 for(const z of zones){
  let d=forward(m,z.signs[z.signs.length-1].distance,L);
  // Completed corner immediately yields to next corner; no world-distance
  // lookup can resurrect the arrow row from the crossing's other branch.
  if(d<best){best=d;nearest=z}
 }
 if(!nearest||best>look+30)return null;
 const fade=clamp((look+30-best)/18,0,1);
 return {zone:nearest,fade,remaining:best,position:m};
}
// The corner callout is deliberately closer than the long-range neon
// guidance. Read the same arc-distance table so names cannot jump onto the
// other leg of the figure-eight, and keep the name through the exit.
export function cornerNameAtProgress(zones,table,t,speed=0,active=true){
 if(!active)return null;
 const m=table.distance(t),L=table.length,lead=clamp(28+Math.max(0,speed)*.35,28,54);
 let nearest=null,best=Infinity;
 for(const z of zones){
  let meters=forward(m,z.distance,L);
  if(meters>L/2)meters-=L;
  const distance=Math.abs(meters);
  if(meters>=-30&&meters<=lead&&distance<best){nearest=z.name;best=distance}
 }
 return nearest;
}
export function createDunsfoldCornerHud(guides,container){
 const label=document.createElement('div');label.id='dunsfoldCornerName';label.hidden=true;
 label.setAttribute('role','status');label.setAttribute('aria-live','off');
 container.append(label);
 let current=null;
 function update(t,speed,active){
  const next=cornerNameAtProgress(guides.zones,guides.table,t,speed,active);
  // No per-frame DOM updates, animation, or layout measurement.
  if(next===current)return;current=next;
  if(next)label.textContent=next;
  label.hidden=!next;
 }
 return {update};
}
function arrowTexture(T,dir){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
 g.clearRect(0,0,256,256);g.translate(128,128);g.scale(dir,1);
 // An open neon arrow outline, closely matching the style of the supplied
 // street-racing sign. Stroke layers simulate bloom in a single texture.
 g.beginPath();g.moveTo(-55,-98);g.lineTo(46,0);g.lineTo(-55,98);g.lineTo(-94,98);g.lineTo(7,0);g.lineTo(-94,-98);g.closePath();
 g.lineJoin='round';g.lineCap='round';
 g.shadowColor='#ff1639';g.shadowBlur=28;g.strokeStyle='rgba(255,20,47,.45)';g.lineWidth=20;g.stroke();
 g.shadowBlur=15;g.strokeStyle='#ff183b';g.lineWidth=15;g.stroke();
 g.shadowBlur=0;g.fillStyle='rgba(255,28,51,.15)';g.fill();g.strokeStyle='#ff5e6c';g.lineWidth=9;g.stroke();
 g.strokeStyle='#fff8d9';g.lineWidth=4.5;g.stroke();
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function createDunsfoldRouteGuides(T,scene,frame,width){
 const table=createGuideDistanceTable(frame),zones=planGuideZones(table);
 const root=new T.Group();root.name='Dunsfold route chevrons';root.visible=false;scene.add(root);
 const sharedGeometry=new T.PlaneGeometry(4.75,5.7);
 const maps={[-1]:arrowTexture(T,-1),[1]:arrowTexture(T,1)};
 // Four reusable planes: only the current turn is ever drawn. Planes face
 // the incoming road, so the glyph points to the correct world-side even
 // as the camera rolls through a turn.
 const signs=Array.from({length:4},()=>{const material=new T.MeshBasicMaterial({map:maps[1],transparent:true,depthWrite:false,side:T.FrontSide,toneMapped:false,opacity:0});const mesh=new T.Mesh(sharedGeometry,material);mesh.visible=false;mesh.renderOrder=5;root.add(mesh);return mesh});
 // A single five-instance mesh paints the correct branch through the
 // awkward runway junctions and tight apexes. Unlike fixed kerbs these
 // arrows belong only to the current turn; the other branch cannot
 // advertise a false shortcut. Low profile, purely visual, no collisions.
 const surfaceGeometry=new T.BufferGeometry();
 surfaceGeometry.setAttribute('position',new T.Float32BufferAttribute([
  -.65,0,-2.1,.65,0,-2.1,.65,0,.35,1.75,0,.35,0,0,2.5,-1.75,0,.35,-.65,0,.35
 ],3));surfaceGeometry.setIndex([0,2,1,0,6,2,3,5,4,3,6,5,2,6,3]);
 const surfaceArrows=new T.InstancedMesh(surfaceGeometry,new T.MeshBasicMaterial({
  color:0xffda62,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
 }),5);
 surfaceArrows.name='Dunsfold active apex guidance';surfaceArrows.frustumCulled=false;surfaceArrows.renderOrder=4;root.add(surfaceArrows);
 const arrowPose=new T.Object3D(),surfaceOffsets=[-26,-13,0,13,26];
 let current=null;const roadOffset=width/2+1.3;
 function positionZone(z){
  for(let i=0;i<surfaceOffsets.length;i++){
   const f=frame(table.progress(z.distance+surfaceOffsets[i]));
   arrowPose.position.set(f.p.x,.055,f.p.z);
   arrowPose.rotation.set(0,Math.atan2(f.tan.x,f.tan.z),0);
   arrowPose.updateMatrix();surfaceArrows.setMatrixAt(i,arrowPose.matrix);
  }
  surfaceArrows.instanceMatrix.needsUpdate=true;
  for(let i=0;i<signs.length;i++){
   const marker=z.signs[i],f=frame(marker.t),incoming=frame(table.progress(marker.distance-12));
   const mesh=signs[i];mesh.position.set(f.p.x-f.normal.x*z.dir*roadOffset,3.25,f.p.z-f.normal.z*z.dir*roadOffset);
   // Plane's +Z faces the oncoming car; local +X is road-right.
   mesh.rotation.y=Math.atan2(-incoming.tan.x,-incoming.tan.z);mesh.material.map=maps[z.dir];
  }
 }
 function update(progress,speed,elapsed,active,reducedMotion=false){
  const state=guideVisibility(zones,table,progress,speed,active);
  if(!state){root.visible=false;current=null;return}
  root.visible=true;
  if(current!==state.zone){current=state.zone;positionZone(current)}
  for(let i=0;i<signs.length;i++){
   const mesh=signs[i],marker=current.signs[i];
   let meters=forward(state.position,marker.distance,table.length);
   if(meters>table.length/2)meters-=table.length;
   const fadeIn=clamp((meters+6)/8,0,1),chase=reducedMotion?1:.91+.09*Math.sin(elapsed*5.4-i*1.4);
   mesh.visible=meters>-6;mesh.material.opacity=state.fade*fadeIn*chase;
  }
 }
 return {update,root,zones,table};
}
