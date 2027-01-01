import test from 'node:test';
import assert from 'node:assert/strict';
import {fillDraftRailPositions,draftRailHalfWidth,DRAFT_RAIL_SEGMENTS,DRAFT_RAIL_VERTICES,createCircuitDraftVisual} from './circuit-draft-visual.js';
import {circuitWakeRails} from './circuit-assists.js';
import * as THREE from './three.module.js';
const rails=circuitWakeRails({leader:{x:5,z:20,y:8,yaw:0,width:2,length:4},gap:17});
test('only two rails follow the actual leader endpoints, narrowing at the tail and following local terrain',()=>{
 const buf=new Float32Array(DRAFT_RAIL_VERTICES*3),height=(x,z)=>z*.25+Math.sin(z*.23)*.5;
 fillDraftRailPositions(buf,rails,height);
 assert.ok(draftRailHalfWidth(.3)>draftRailHalfWidth(1)*2);
 for(let i=0;i<2;i++)for(let j=0;j<=DRAFT_RAIL_SEGMENTS;j++){
  const k=(i*2*(DRAFT_RAIL_SEGMENTS+1)+j*2)*3,u=j/DRAFT_RAIL_SEGMENTS,r=rails[i],x=r.x+(r.endX-r.x)*u,z=r.z+(r.endZ-r.z)*u;
  assert.ok(Math.abs((buf[k]+buf[k+3])/2-x)<1e-5);assert.ok(Math.abs((buf[k+2]+buf[k+5])/2-z)<1e-5);
  assert.ok(Math.abs(buf[k+1]-height(x,z)-.135)<1e-5);
 }
});
test('local wake is one shader mesh, hides with invalid or absent link and changes uniform not geometry allocation',()=>{
 const scene=new THREE.Scene(),v=createCircuitDraftVisual(THREE,scene),geo=v.mesh.geometry;
 assert.equal(scene.children.length,1);assert.equal(v.mesh.visible,false);
 v.show(rails,3.0,.6,null);assert.equal(v.mesh.visible,true);assert.equal(v.mesh.material.uniforms.wakeTime.value,3);
 v.show(rails,3.1,.8,null);assert.equal(v.mesh.geometry,geo);assert.equal(v.mesh.geometry.index.count,2*DRAFT_RAIL_SEGMENTS*6);
 v.show([],4,.2,null);assert.equal(v.mesh.visible,false);
 assert.equal(v.mesh.material.depthWrite,false);assert.equal(v.mesh.material.transparent,true);
});
