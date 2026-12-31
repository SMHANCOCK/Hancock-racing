// Exact instancing of decorative roadside objects. The caller still owns
// placement/visibility logic and the Canvas fallback uses those same records.
// Static local tessellation/materials stay untouched; only instance matrices
// change as the motorway scrolls. No scene-node traversal per frame.
export function createMotorwaySceneryBatch(THREE,scene,prototype,count){
 prototype.updateMatrixWorld(true);
 const parts=[];
 prototype.traverse(node=>{
  if(!node.isMesh)return;
  const mesh=new THREE.InstancedMesh(node.geometry,node.material,count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false; // road window moves every frame; GPU clips offscreen instances
  mesh.count=0;mesh.visible=false;
  scene.add(mesh);parts.push({mesh,local:node.matrixWorld.clone()});
 });
 const records=Array.from({length:count},()=>new THREE.Object3D()),matrix=new THREE.Matrix4();
 return {records,parts,
  sync(){
   let index=0;
   for(const obj of records){
    if(!obj.visible)continue;
    obj.updateMatrix();
    for(const part of parts)part.mesh.setMatrixAt(index,matrix.multiplyMatrices(obj.matrix,part.local));
    index++;
   }
   for(const {mesh} of parts){mesh.count=index;mesh.visible=index>0;mesh.instanceMatrix.needsUpdate=true}
  }
 };
}
