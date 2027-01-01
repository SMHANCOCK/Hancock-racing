import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {HEATHFIELD_CLOSURE_BRANCHES,planHeathfieldClosureCones,planHeathfieldClosures} from './heathfield-closures.js';
import {heathfieldFrame,heathfieldElevation,heathfieldWidth,heathfieldCornerRunoff} from './heathfield-route.js';
import {HEATHFIELD_CLOSURE_CONES} from './heathfield-cone-sites.js';
import {createHeathfieldConeField} from './heathfield-cones.js';
test('all closure cones have fixed identical relay/client IDs, set-back signs and reachable uncluttered edges',()=>{
 const actual=planHeathfieldClosureCones(),samples=Array.from({length:1100},(_,i)=>{const t=i/1100,f=heathfieldFrame(t);return {x:f.p.x,z:f.p.z,w:heathfieldWidth(t),runoff:heathfieldCornerRunoff(t),tx:f.tan.x,tz:f.tan.z}});
 const boards=planHeathfieldClosures(samples);
 assert.ok(boards.every(p=>p.setback>=12));assert.deepEqual(new Set(actual.map(c=>c.name)),new Set(HEATHFIELD_CLOSURE_BRANCHES));
 assert.deepEqual(actual.map(o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='number'?Math.round(v*1e6)/1e6:v]))),HEATHFIELD_CLOSURE_CONES,'regenerate cone-sites.js if public road geometry changes');
 assert.ok(HEATHFIELD_CLOSURE_CONES.every(c=>c.clearance>=-.180001&&c.depth<boards.find(p=>p.name===c.name).setback-2.19));
 for(const p of boards)assert.ok(actual.filter(c=>c.name===p.name).length>=2);
 assert.ok(actual.filter(c=>c.clearance<=.25).length>=18);
 assert.ok(actual.every(c=>actual.every(b=>b===c||Math.hypot(b.x-c.x,b.z-c.z)>=1.099999)));
});
test('sloping street cones use one lightweight batched mesh, fly/tumble, sync exactly and reset',()=>{
 const scene=new T.Scene(),a=createHeathfieldConeField(T,scene),b=createHeathfieldConeField(T,new T.Scene()),c=a.cones[0],events=[],old={...c};
 assert.equal(scene.children.length,1);const mesh=scene.children[0];assert.ok(mesh.isInstancedMesh);assert.equal(mesh.count,HEATHFIELD_CLOSURE_CONES.length);assert.ok(mesh.geometry.attributes.position.count/3*mesh.count<1300);
 const matrix=new T.Matrix4(),pos=new T.Vector3();mesh.getMatrixAt(0,matrix);pos.setFromMatrixPosition(matrix);assert.ok(Math.abs(pos.y-(heathfieldElevation(c.x,c.z)-.13))<1e-5);
 const loss=a.strike(c.x-2,c.z,c.x+2,c.z,40,e=>events.push(e));assert.ok(loss>.06&&loss<.14);assert.ok(events.length>=1&&c.hit);
 a.tick(.30);for(const event of events)b.applyHit(event,.30);
 for(const key of ['x','y','z','age','angle','vx','vy','vz'])assert.ok(Math.abs(a.cones[0][key]-b.cones[0][key])<1e-8,key);
 assert.ok(c.y>.4&&c.angle>.5&&Math.hypot(c.x-old.x,c.z-old.z)>.7);
 for(let i=0;i<102;i++)a.tick(1/60);assert.equal(c.age,1.7);assert.equal(c.angle,Math.PI/2);
 a.reset();assert.ok(a.cones.every(c=>!c.hit));assert.equal(c.x,old.x);assert.equal(c.z,old.z);assert.equal(c.y,0);
});
