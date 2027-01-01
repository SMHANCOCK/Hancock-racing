import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {createCircuitContactShadows,makeContactShadowTexture} from './circuit-contact-shadows.js';
import {readFileSync} from 'node:fs';
test('baked penumbra has opaque core and fully transparent feathered edge',()=>{
 const t=makeContactShadowTexture(THREE),p=t.image.data;
 assert.equal(t.image.width,64);assert.equal(p.byteLength,16384);
 assert.ok(p[(32*64+32)*4+3]>150);
 for(let x=0;x<64;x++){assert.equal(p[x*4+3],0);assert.equal(p[((63*64+x)*4)+3],0);assert.equal(p[((x*64+63)*4)+3],0);}
 assert.ok(p[(32*64+10)*4+3]>0);t.dispose();
});
test('one reusable vehicle contact mesh follows road position and terrain; falls and removed cars are skipped',()=>{
 const s=new THREE.Scene(),e=(x,z)=>.1*x+.15*z;
 const f=createCircuitContactShadows(THREE,s,{elevation:e,roadGround:(x,z)=>e(x,z)-.02});
 const cars=Array.from({length:4},(_,i)=>{const g=new THREE.Group();g.position.set(i*3,e(i*3,0),0);s.add(g);f.track(g,2,4);return g});
 const arr=f.mesh.geometry.attributes.position.array;
 assert.equal(f.update(),4);assert.equal(f.mesh.geometry.drawRange.count,4*24);
 assert.equal(f.mesh.castShadow,false);assert.equal(f.mesh.receiveShadow,false);
 for(let i=0;i<4*9*3;i+=3)assert.ok(Math.abs(arr[i+1]-(e(arr[i],arr[i+2])-.02))<1e-6);
 cars[0].position.set(20,e(20,5),5);cars[0].rotation.y=.6;cars[1].visible=false;cars[2].position.y=-25;s.remove(cars[3]);
 assert.equal(f.update(),1);assert.equal(f.tracked,3);assert.equal(f.mesh.geometry.attributes.position.array,arr);assert.equal(f.mesh.geometry.drawRange.count,24);
 assert.equal(s.children.filter(o=>o.name==='Circuit vehicle contact shadows').length,1);f.dispose();
 assert.equal(s.children.filter(o=>o.name==='Circuit vehicle contact shadows').length,0)
});
test('static scenery is submitted as one bounded baked draw with no shadow render-pass',()=>{
 const s=new THREE.Scene(),f=createCircuitContactShadows(THREE,s,{sceneryGround:(x,z)=>.25*x+.05*z});
 const rows=Array.from({length:620},(_,i)=>[i%20,Math.floor(i/20),2,3,.2]);
 const m=f.addScenery(rows);
 assert.equal(m.geometry.index.count,512*24);assert.equal(s.children.filter(o=>o.name==='Circuit scenery contact shadows').length,1);
 assert.equal(m.castShadow,false);assert.equal(m.receiveShadow,false);assert.equal(m.material.depthWrite,false);assert.equal(m.material.side,THREE.FrontSide);
 assert.equal(m.material.map,f.mesh.material.map,'one shared 16k texture, no per-shadow material');
 const pos=m.geometry.attributes.position.array;
 for(let i=0;i<pos.length;i+=3)assert.ok(Math.abs(pos[i+1]-(.25*pos[i]+.05*pos[i+2]))<1e-5);
 f.dispose();
});
test('circuit entry uses one update before existing render and no other shadow pass',()=>{
 const h=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 assert.match(h,/circuit-contact-shadows\.js\?v=1/);
 assert.match(h,/circuitContactShadows\.update\(camera\);refreshCircuitShadow\(performance\.now\(\)\);if\(cabin\)/);
 assert.match(h,/circuitContactShadows\.track\(v\.group/);
 assert.match(h,/circuitContactShadows\.track\(model/);
 assert.equal((h.match(/circuitContactShadows\.update\(camera\)/g)||[]).length,1);
});
