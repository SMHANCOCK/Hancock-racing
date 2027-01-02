// Bowling-only white reversing lamps. Find the actual clear rear lens
// clusters in the selected vehicle's own unpainted mesh; classic cars
// without a clear lens get a compact reversing insert by a rear lamp.
const rigs=new WeakMap(),textures=new WeakMap();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function reverseLampPositions(geometry){
 const g=geometry,a=g.attributes.position,c=g.attributes.color,n=g.attributes.normal,r=g.attributes.hrcReflectionSurface;
 if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox,w=b.max.x-b.min.x,l=b.max.z-b.min.z,h=b.max.y;
 const clear=[[],[]],red=[[],[]];
 for(let i=0;i<a.count;i+=3){
  const x=(a.getX(i)+a.getX(i+1)+a.getX(i+2))/3,y=(a.getY(i)+a.getY(i+1)+a.getY(i+2))/3,z=(a.getZ(i)+a.getZ(i+1)+a.getZ(i+2))/3;
  if(z>b.min.z+l*.18||y<Math.max(.20,h*.16)||y>h*.87||Math.abs(x)<w*.18||Math.abs(n?.getZ(i)??1)<.32||r&&r.getX(i)>0)continue;
  const R=c?.getX(i)??0,G=c?.getY(i)??0,B=c?.getZ(i)??0,side=x>0?1:0;
  const triangle={x,y,z,i};
  if(Math.min(R,G,B)>.40&&Math.max(R,G,B)-Math.min(R,G,B)<.28)clear[side].push(triangle);
  else if(R>.18&&R>G*2&&R>B*1.6)red[side].push(triangle);
 }
 const choose=(points)=>{
  if(!points.length)return null;
  // Find the compact local cluster (rather than a number plate or wide
  // chrome bumper), with priority to far rear-facing surface patches.
  let best=null,bestScore=-Infinity;
  for(const p of points){
   const near=points.filter(q=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.11);
   const score=near.length+6*(1-(p.z-b.min.z)/(l*.18))-.7*Math.abs(p.y-h*.48);
   if(score>bestScore){bestScore=score;best={x:near.reduce((s,q)=>s+q.x,0)/near.length,y:near.reduce((s,q)=>s+q.y,0)/near.length,z:Math.min(...near.map(q=>q.z))-.019}}
  }
  return best;
 };
 const out=[];
 for(let side=0;side<2;side++){
  const selected=choose(clear[side])||choose(red[side]);
  if(selected)out.push(selected);
  else out.push({x:(side===0?-1:1)*w*.34,y:clamp(h*.40,.22,.60),z:b.min.z-.015});
 }
 return out;
}
function glowTexture(THREE){
 let tex=textures.get(THREE);if(tex)return tex;
 const size=48,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const radius=Math.hypot((x+.5-size/2)/(size/2),(y+.5-size/2)/(size/2)),i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(255*Math.max(0,1-radius)**2.8)}
 tex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);tex.needsUpdate=true;tex.magFilter=THREE.LinearFilter;textures.set(THREE,tex);return tex;
}
export function installReverseLights(THREE,mesh){
 if(!mesh?.geometry||rigs.has(mesh))return rigs.get(mesh);
 const points=reverseLampPositions(mesh.geometry),group=new THREE.Group();group.name='BowlingReverseLights';
 const glowMat=new THREE.SpriteMaterial({map:glowTexture(THREE),color:0xfff7e5,opacity:.95,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
 const lensMat=new THREE.MeshBasicMaterial({color:0xfffcee,side:THREE.DoubleSide,toneMapped:false});
 const lensGeo=new THREE.PlaneGeometry(.126,.075);
 for(const p of points){
  const lens=new THREE.Mesh(lensGeo,lensMat);lens.rotation.y=Math.PI;lens.position.set(p.x,p.y,p.z);group.add(lens);
  const glow=new THREE.Sprite(glowMat);glow.position.set(p.x,p.y,p.z-.025);glow.scale.set(.36,.25,1);group.add(glow);
 }
 group.visible=false;mesh.add(group);rigs.set(mesh,group);return group;
}
export function setReverseLights(mesh,on){
 const group=rigs.get(mesh);if(group)group.visible=!!on;
}
