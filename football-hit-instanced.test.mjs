import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from './three.module.js';
import {createFootballHitCloud} from './football-hit-instanced.js';
import {snowHitParticles} from './football-snow-hit.js';
test('up to 64 existing snow particles become one draw mesh with identical positions, size and opacity',()=>{
 const scene=new THREE.Scene(),texture=new THREE.Texture(),camera=new THREE.PerspectiveCamera();camera.position.set(1,5,10);
 const cloud=createFootballHitCloud(THREE,scene,texture),s={tick:100,phase:'play',ballHits:Array.from({length:8},(_,i)=>[90,i*.6,3,0,1,.8])};
 const expected=[];snowHitParticles(s,'ball',(...v)=>expected.push(v));assert.equal(expected.length,64);
 cloud.draw(s,'ball',camera);assert.equal(scene.children.length,1);assert.equal(cloud.mesh.geometry.instanceCount,64);assert.ok(cloud.mesh.visible);assert.ok(cloud.mesh.geometry.isInstancedBufferGeometry);
 const g=cloud.mesh.geometry,pos=g.getAttribute('hitCentre').array,style=g.getAttribute('hitStyle').array;
 const actual=Array.from({length:64},(_,i)=>[pos[i*3],pos[i*3+1],pos[i*3+2],style[i*2],style[i*2+1]]);
 const key=a=>a.map(v=>Math.round(v*10000)).join(',');
 assert.deepEqual(actual.map(key).sort(),expected.map(key).sort());
 cloud.draw({...s,tick:180},'ball',camera);assert.equal(cloud.mesh.geometry.instanceCount,0);assert.equal(cloud.mesh.visible,false);
});
