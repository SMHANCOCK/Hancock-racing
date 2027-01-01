import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {heathfieldFrame,heathfieldWidth,heathfieldAlleyWeight,heathfieldElevation,HEATHFIELD_JUNCTIONS,HEATHFIELD_SCENIC_SIDE_ROADS} from './heathfield-route.js';
import {planHeathfieldScenery} from './heathfield-scenery.js';
import {HEATHFIELD_CLOSURE_BRANCHES,planHeathfieldClosures,addHeathfieldClosures} from './heathfield-closures.js';
const scenery=planHeathfieldScenery(heathfieldFrame,heathfieldWidth,heathfieldAlleyWeight),plans=planHeathfieldClosures(scenery.samples);
test('every closed public arm has a pair of portable signs with no racing road intrusion',()=>{
 assert.equal(plans.length,HEATHFIELD_CLOSURE_BRANCHES.length);
 assert.ok(plans.length>=12);
 assert.ok(plans.every(p=>!p.name.toLowerCase().includes('connector')));
 for(const p of plans){
  assert.equal(p.boards.length,2);assert.ok(p.setback>=9&&p.setback<55);
  assert.ok(p.corners.every(c=>scenery.samples.every(s=>Math.hypot(c.x-s.x,c.z-s.z)>s.w/2+s.runoff+.44)),p.name+' closure clear of route');
  const dx=p.target.x-p.x,dz=p.target.z-p.z,side=(p.frontZ*dx-p.frontX*dz)/Math.hypot(dx,dz);
  const ahead=-(p.frontX*dx+p.frontZ*dz)/Math.hypot(dx,dz);
  assert.equal(p.arrow,Math.abs(side)<.30&&ahead>.5?'ahead':side<0?'left':'right',p.name+' diversion points toward race exit');
  assert.ok((p.approach.x-p.x)*p.frontX+(p.approach.z-p.z)*p.frontZ>0,p.name+' signs face approaching vehicles');
 }
 for(const name of ['A265 west','Burwash Road','Tower Street','Firwood Rise north','Ridgeway Close'])assert.equal(plans.find(p=>p.name===name).arrow,'right');
});
test('road closure signs use only one static draw batch and no physics objects',()=>{
 const scene=new THREE.Scene(),result=addHeathfieldClosures(THREE,scene,scenery.samples,heathfieldElevation);
 assert.equal(result.length,HEATHFIELD_CLOSURE_BRANCHES.length);
 assert.equal(scene.children.length,1);
 const mesh=scene.children[0];
 assert.ok(mesh.userData.heathfieldClosure&&!mesh.castShadow&&!mesh.receiveShadow);
 assert.ok(mesh.geometry.index.count/3<1300);
 assert.ok(mesh.geometry.attributes.uv.count>400);
});
