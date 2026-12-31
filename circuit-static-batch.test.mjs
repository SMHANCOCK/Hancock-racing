import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {batchCircuitScenery} from './circuit-static-batch.js';
test('batch keeps exact indexed triangles, geometry world positions, materials, shadows and spatial culling',()=>{
 const scene=new THREE.Scene(),mat=new THREE.MeshStandardMaterial(),sources=[];
 for(let i=0;i<6;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(1+i*.25,2,3),mat);m.position.set(i*2,1,4);m.rotation.y=.12*i;m.scale.set(1,1.2,.8);m.castShadow=true;m.receiveShadow=true;scene.add(m);sources.push(m)}
 const original=sources.reduce((n,m)=>n+m.geometry.index.count/3,0);
 sources[0].updateMatrixWorld(true);
 const expected=new THREE.Vector3().fromBufferAttribute(sources[0].geometry.attributes.position,0).applyMatrix4(sources[0].matrixWorld);
 const animated=new THREE.Mesh(new THREE.BoxGeometry(),mat);scene.add(animated);
 const transparent=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({transparent:true}));scene.add(transparent);
 const res=batchCircuitScenery(THREE,scene,[...sources,transparent]);
 assert.equal(res.removed,6);assert.equal(res.batches,1);assert.equal(res.triangles,original);assert.ok(scene.children.includes(animated)&&scene.children.includes(transparent));
 const batch=scene.children.find(m=>m.name==='Static circuit scenery batch');assert.equal(batch.material,mat);assert.ok(batch.castShadow&&batch.receiveShadow&&batch.geometry.boundingSphere&&batch.frustumCulled);
 assert.equal(batch.geometry.index.count/3,original);
 const got=new THREE.Vector3().fromBufferAttribute(batch.geometry.attributes.position,0);assert.ok(got.distanceTo(expected)<1e-6);
});
test('spatial chunks and different shadow flags do not merge into one giant batch',()=>{
 const scene=new THREE.Scene(),mat=new THREE.MeshStandardMaterial(),sources=[];
 for(let group=0;group<3;group++)for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(),mat);m.position.x=group===2?150+i:i;m.castShadow=group===1;scene.add(m);sources.push(m)}
 const out=batchCircuitScenery(THREE,scene,sources);assert.equal(out.batches,3);assert.equal(out.removed,9);assert.equal(scene.children.length,3);
});
test('static matrices no longer update on frames but moving vehicles and props retain dynamic transforms',()=>{
 const scene=new THREE.Scene();scene.matrixAutoUpdate=false;scene.updateMatrix();scene.updateMatrixWorld(true);
 const mat=new THREE.MeshStandardMaterial(),sources=[];
 for(let i=0;i<5;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(),mat);m.position.set(i,2,3);scene.add(m);sources.push(m)}
 const single=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());single.position.set(17,3,-2);scene.add(single);
 const moving=new THREE.Group(),wheel=new THREE.Mesh(new THREE.BoxGeometry(),mat);moving.add(wheel);scene.add(moving);
 batchCircuitScenery(THREE,scene,[...sources,single]);
 const batch=scene.children.find(m=>m.name==='Static circuit scenery batch');
 const frozen=[batch,single],expected=frozen.map(o=>o.matrixWorld.clone());
 let visits=0;for(const m of frozen){const orig=m.updateMatrixWorld;m.updateMatrixWorld=function(force){visits++;return orig.call(this,force)}}
 for(let i=0;i<8;i++){moving.position.x=i;wheel.rotation.y=i*.2;scene.updateMatrixWorld()}
 assert.equal(visits,0);assert.ok(moving.matrixWorld.elements[12]===7);assert.ok(Math.abs(wheel.matrixWorld.elements[0]-Math.cos(1.4))<1e-6);
 frozen.forEach((o,i)=>assert.ok(o.matrixWorld.equals(expected[i])));
});
