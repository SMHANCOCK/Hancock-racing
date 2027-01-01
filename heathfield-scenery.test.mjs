import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight,HEATHFIELD_GUIDE_TURNS} from './heathfield-route.js';
import {planHeathfieldScenery,addHeathfieldScenery} from './heathfield-scenery.js';
const plan=()=>planHeathfieldScenery(heathfieldFrame,heathfieldWidth,heathfieldAlleyWeight);
test('Heathfield props stay outside every paved route and wooded trees follow the alley',()=>{
 const p=plan(),check=(o,radius)=>Math.min(...p.samples.map(s=>Math.hypot(o.x-s.x,o.z-s.z)-s.w*.5-radius));
 assert.ok(p.houses.length>70);assert.ok(p.trees.filter(o=>o.inside).length>35);assert.ok(p.hedges.length>100);
 for(const o of p.houses){assert.ok(check(o,o.radius)>1.1);assert.ok(heathfieldAlleyWeight(o.t)<.021);}
 assert.ok(check(p.showroom,p.showroom.radius)>.1);
 assert.ok(check(p.townSign,.65)>.1,'welcome sign outside roadway');
 assert.equal(p.furniture.filter(o=>o.kind==='signal').length,4);
 for(const o of p.furniture.filter(o=>o.kind==='signal')){assert.ok(check(o,.22)>.1);assert.ok(Math.abs(o.t-HEATHFIELD_GUIDE_TURNS[0].t)<.025);}
 for(const o of p.houses)for(const b of p.branches){const u=Math.max(0,Math.min(b.length,(o.x-b.x)*b.tx+(o.z-b.z)*b.tz));assert.ok(Math.hypot(o.x-b.x-u*b.tx,o.z-b.z-u*b.tz)>b.w/2+o.radius+1.1);}
});
test('terrain, both alley fences, four phased signals and original landmarks render with bounded geometry',()=>{
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const o=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 assert.ok(o.triangles<115000);assert.ok(scene.children.length<250);assert.ok(o.fencePanels>170);
 const terrain=scene.getObjectByName('Heathfield undulating terrain'),a=terrain.geometry.attributes.position;
 for(let i=0;i<a.count;i+=9){assert.ok(Math.abs(a.getY(i)-(heathfieldElevation(a.getX(i),a.getZ(i))-.58))<1e-4);}
 for(const side of [-1,1]){const fence=scene.getObjectByName('Heathfield wooded alley timber fence '+side);assert.ok(fence&&fence.geometry.index.count>400);const pos=fence.geometry.attributes.position;for(let i=0;i<pos.count;i+=2){assert.ok(pos.getY(i+1)-pos.getY(i)>2);}}
 const lamps=scene.children.filter(m=>m.name==='Heathfield traffic signal lamp');assert.equal(lamps.length,12);
 function materialIds(){return lamps.map(x=>x.material.uuid).join('|')}
 o.tick(.4);const ready=materialIds();o.tick(.5);assert.equal(materialIds(),ready);
 o.tick(2);const green=materialIds();assert.notEqual(green,ready);o.tick(9.4);const amber=materialIds();assert.notEqual(amber,green);
 o.tick(11);const red=materialIds();assert.notEqual(red,amber);o.tick(14);assert.notEqual(materialIds(),red);
 assert.ok(scene.children.some(m=>m.isInstancedMesh&&m.name.includes('townSign')));assert.ok(scene.children.some(m=>m.isInstancedMesh&&m.name.includes('hks')));assert.ok(scene.children.some(m=>m.name==='Fiveways scenery road extension'));
});
