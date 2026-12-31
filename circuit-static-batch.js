// Bake only explicitly registered static scenery; keep collision data, car
// meshes, animated props, transparent planes and lighting unchanged.
export function batchCircuitScenery(THREE,scene,meshes,{cellSize=72,minBatch=3}={}){
 const groups=new Map(),stats={source:meshes.length,removed:0,batches:0,triangles:0};
 for(const m of meshes){
  const g=m.geometry,p=g?.attributes.position,n=g?.attributes.normal,uv=g?.attributes.uv,mat=m.material;
  if(m.parent!==scene||!m.visible||!p||!n||!uv||p.count!==n.count||p.count!==uv.count||Array.isArray(mat)||!mat||mat.transparent||mat.isShaderMaterial||g.morphAttributes?.position?.length||g.drawRange.start!==0||g.drawRange.count!==Infinity||Object.keys(g.attributes).some(k=>!['position','normal','uv'].includes(k)))continue;
  m.updateMatrixWorld(true);if(m.matrixWorld.determinant()<=0)continue;
  const key=[mat.uuid,m.castShadow,m.receiveShadow,m.renderOrder,m.layers.mask,Math.floor(m.position.x/cellSize),Math.floor(m.position.z/cellSize)].join('|');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(m);
 }
 const point=new THREE.Vector3(),normal=new THREE.Vector3(),normalMatrix=new THREE.Matrix3();
 function build(list){
  if(list.length<minBatch)return;
  const vertices=list.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0);
  const indexCount=list.reduce((sum,m)=>sum+(m.geometry.index?.count??m.geometry.attributes.position.count),0);
  const position=new Float32Array(vertices*3),normals=new Float32Array(vertices*3),uvs=new Float32Array(vertices*2),indices=vertices>65535?new Uint32Array(indexCount):new Uint16Array(indexCount);
  let base=0,k=0;
  for(const m of list){
   const g=m.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
   normalMatrix.getNormalMatrix(m.matrixWorld);
   for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);normal.fromBufferAttribute(n,i).applyNormalMatrix(normalMatrix);
    const offset=(base+i)*3;position[offset]=point.x;position[offset+1]=point.y;position[offset+2]=point.z;normals[offset]=normal.x;normals[offset+1]=normal.y;normals[offset+2]=normal.z;
    uvs[(base+i)*2]=uv.getX(i);uvs[(base+i)*2+1]=uv.getY(i);
   }
   if(g.index){for(let i=0;i<g.index.count;i++)indices[k++]=base+g.index.getX(i)}
   else for(let i=0;i<p.count;i++)indices[k++]=base+i;
   base+=p.count;
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(position,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));geometry.setIndex(new THREE.BufferAttribute(indices,1));geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const first=list[0],batch=new THREE.Mesh(geometry,first.material);batch.name='Static circuit scenery batch';batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;batch.renderOrder=first.renderOrder;batch.layers.mask=first.layers.mask;batch.matrixAutoUpdate=false;batch.updateMatrix();batch.updateMatrixWorld(true);batch.matrixWorldAutoUpdate=false;
  for(const object of list)scene.remove(object);scene.add(batch);
  stats.removed+=list.length;stats.batches++;stats.triangles+=indexCount/3;
 }
 for(const group of groups.values()){
  // Spatial batching keeps off-camera chunks culled and avoids huge combined buffers.
  let chunk=[],count=0;for(const m of group){const n=m.geometry.attributes.position.count;if(count+n>60000&&chunk.length){build(chunk);chunk=[];count=0}chunk.push(m);count+=n}build(chunk);
 }
 // Unbatched entries also represent frozen scenery. Bake their world
 // matrices once; camera, vehicles and animated props are not registered.
 for(const m of meshes)if(m.parent===scene){
  m.updateMatrixWorld(true);m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false;
 }
 return stats;
}
