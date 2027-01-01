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

import {createDraftPathHistory,fillCurvedDraftRailPositions} from './circuit-draft-visual.js';
const midpoint=(buf,i,j)=>{const k=(i*2*(DRAFT_RAIL_SEGMENTS+1)+j*2)*3;return [(buf[k]+buf[k+3])/2,buf[k+1],(buf[k+2]+buf[k+5])/2]};
test('paired wake traces follow a real curved lead-car path while staying attached at rear',()=>{
 const history=createDraftPathHistory(),id={},R=34;
 for(let i=0;i<=40;i++){const t=(i-40)*.032;history.record(id,R*(1-Math.cos(t)),R*Math.sin(t),t,i/30)}
 const leader={id,x:0,y:0,z:0,yaw:0,width:2,length:4};
 const rails=circuitWakeRails({leader,gap:24}),buf=new Float32Array(DRAFT_RAIL_VERTICES*3),height=(x,z)=>.05*x+.08*z;
 fillCurvedDraftRailPositions(buf,rails,leader,history,height);
 for(let i=0;i<2;i++){const p=midpoint(buf,i,0);assert.ok(Math.abs(p[0]-rails[i].x)<1e-5);assert.ok(Math.abs(p[2]-rails[i].z)<1e-5)}
 const a=midpoint(buf,0,18),b=midpoint(buf,1,18);
 assert.ok((a[0]+b[0])/2>9,'wake follows actual bend, not straight backwards');
 assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[2]-b[2])-2.78)<1e-5,'rails remain parallel around bend');
 for(let i=0;i<2;i++)for(let j=0;j<=18;j++){const [x,y,z]=midpoint(buf,i,j);assert.ok(Math.abs(y-height(x,z)-.135)<1e-5)}
});
test('straight and empty paths preserve rail endpoints; teleports and pauses clear history',()=>{
 const h=createDraftPathHistory(),id={},leader={id,x:5,z:20,yaw:0,y:0,width:2,length:4},rails=circuitWakeRails({leader,gap:17}),a=new Float32Array(DRAFT_RAIL_VERTICES*3),b=a.slice();
 for(let z=-20;z<=20;z++)h.record(id,5,z,0,(20+z)/45);
 fillDraftRailPositions(a,rails);fillCurvedDraftRailPositions(b,rails,leader,h);
 for(let i=0;i<2;i++)for(let j=0;j<=18;j++){const p=midpoint(a,i,j),q=midpoint(b,i,j);assert.ok(Math.hypot(p[0]-q[0],p[2]-q[2])<1e-5)}
 h.record(id,100,100,0,1);let q={};h.sample(id,{x:100,z:100,yaw:0},20,q);assert.deepEqual(q,{x:100,z:80,yaw:0});
 h.record(id,101,102,1,3);h.sample(id,{x:101,z:102,yaw:1},8,q);assert.ok(Math.abs(q.x-(101-8*Math.sin(1)))<1e-8);
 h.remove(id);h.sample(id,leader,15,q);assert.deepEqual(q,{x:5,z:5,yaw:0});
});
