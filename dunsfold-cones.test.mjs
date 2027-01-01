import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {DUNSFOLD_POINTS,TOP_GEAR_WIDTH,planDunsfoldCones,sweptDunsfoldCone,createDunsfoldConeField} from './topgear-track.js';
const curve=new T.CatmullRomCurve3(DUNSFOLD_POINTS.map(([x,z])=>new T.Vector3(x,0,z)),true,'catmullrom',.5);
function frame(t){const p=curve.getPoint(t),tan=curve.getTangent(t);return {p,tan,normal:new T.Vector3(-tan.z,0,tan.x)}}
test('cone positions remain the established safe markers and clear both branches',()=>{
 const cones=planDunsfoldCones(frame),samples=Array.from({length:420},(_,i)=>frame(i/420).p);
 assert.ok(cones.length>=20&&cones.length<=48);
 assert.deepEqual(cones,planDunsfoldCones(frame));
 for(const c of cones)assert.ok(samples.every(p=>Math.hypot(c.x-p.x,c.z-p.z)>TOP_GEAR_WIDTH/2+.25));
});
test('swept footprint catches a fast clip without hitting a clearly missed cone',()=>{
 const c={x:0,z:0};
 assert.equal(sweptDunsfoldCone(-5,1.49,5,1.49,c),true);
 assert.equal(sweptDunsfoldCone(-5,1.51,5,1.51,c),false);
 assert.equal(sweptDunsfoldCone(1.5,0,1.5,0,c),true);
});
test('cone flies, tumbles, slows driver modestly once and rests as nonblocking debris; reset restores marker',()=>{
 const scene=new T.Scene(),field=createDunsfoldConeField(T,scene,frame),c=field.cones[0],x=c.x,z=c.z;
 assert.equal(scene.children.length,2);assert.ok(scene.children.every(o=>o.isInstancedMesh));
 assert.equal(field.strike(x-3,z-3,x-2,z-2,40),0);
 const loss=field.strike(x-c.nx*2,z-c.nz*2,x+c.nx*2,z+c.nz*2,55);
 assert.ok(loss>=.06&&loss<=.130001);assert.equal(c.hit,true);
 field.tick(.18);assert.ok(c.y>.5);assert.ok(Math.hypot(c.x-x,c.z-z)>.7);assert.ok(c.angle>.5);
 assert.equal(field.strike(x-3,z,x+3,z,55),0);
 for(let i=0;i<140;i++)field.tick(1/60);
 assert.equal(c.vx,0);assert.equal(c.vy,0);assert.equal(c.vz,0);assert.equal(c.angle,Math.PI/2);
 assert.equal(field.strike(c.x-2,c.z,c.x+2,c.z,55),0);
 field.reset();assert.equal(c.hit,false);assert.equal(c.x,x);assert.equal(c.z,z);assert.equal(c.y,0);
 assert.ok(field.strike(x-c.nx*2,z-c.nz*2,x+c.nx*2,z+c.nz*2,20)>0);
});
