import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {createMotorwaySceneryBatch} from './motorway-scenery.js?v=1';
import {readFileSync} from 'node:fs';
test('instances preserve exact local geometry, material, position, parent scale and yaw, and compact hidden records',()=>{
 const scene=new THREE.Scene(),root=new THREE.Group(),geometry=new THREE.BoxGeometry(),material=new THREE.MeshStandardMaterial();
 const a=new THREE.Mesh(geometry,material);a.position.set(.42,1.85,-.12);a.scale.set(.26,3.7,.26);a.rotation.z=.1;root.add(a);
 const b=new THREE.Mesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial());b.position.set(-.6,3.2,0);b.scale.set(2.2,2.3,2.2);root.add(b);
 const batch=createMotorwaySceneryBatch(THREE,scene,root,3),[x,y,z]=batch.records;
 x.position.set(4,0,12);x.scale.setScalar(.7);x.rotation.y=.4;y.visible=false;z.position.set(-7,-4,55);z.scale.set(2,3,4);
 batch.sync();assert.equal(scene.children.length,2);assert.equal(batch.parts[0].mesh.geometry,geometry);assert.equal(batch.parts[0].mesh.material,material);
 for(const [i,record] of [x,z].entries())for(const part of batch.parts){
  const actual=new THREE.Matrix4();part.mesh.getMatrixAt(i,actual);const expected=new THREE.Matrix4().multiplyMatrices(record.matrix,part.local);
  assert.ok(actual.elements.every((v,j)=>Math.abs(v-expected.elements[j])<1e-5));assert.equal(part.mesh.count,2);assert.equal(part.mesh.visible,true);
 }
 x.visible=z.visible=false;batch.sync();assert.ok(batch.parts.every(p=>!p.mesh.visible&&p.mesh.count===0));
});
test('roadside tree, hill, post use seven WebGL batches and preserve logical pose records for Canvas',()=>{
 const s=readFileSync(new URL('./motorway-mayhem.html',import.meta.url),'utf8');
 assert.match(s,/\['tree',36,tree\],\['hill',12,hill\],\['post',36,roadPost\]/);
 assert.match(s,/if\(renderer.isCanvas\)\{for\(let j=0;j<count;j\+\+\)scenery.push\(\{obj:new THREE.Object3D\(\),kind,i:j\}\)/);
 assert.match(s,/for\(const b of sceneryBatches\)b.sync\(\)/);
 assert.match(s,/for\(const e of scenery\)\{if\(!e.obj.visible\|\|e.kind==='hill'\)continue/);
});
