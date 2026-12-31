import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DUNSFOLD_POINTS,DUNSFOLD_SECTORS,TOP_GEAR_WIDTH} from './topgear-track.js';
test('Dunsfold graphics use locally baked textures, a static sky and instanced foliage with no expensive render passes',()=>{
 const src=readFileSync(new URL('./topgear-track.js',import.meta.url),'utf8');
 assert.match(src,/scene\.background=dunsfoldSky\(THREE\)/);
 assert.match(src,/map,alphaTest:\.45/);
 assert.match(src,/forest=new THREE\.InstancedMesh\(/);
 assert.match(src,/Dunsfold baked contact shadows/);
 assert.match(src,/Dunsfold distant rolling Surrey farmland/);
 assert.doesNotMatch(src,/new THREE\.(?:WebGLRenderer|WebGLRenderTarget|PointLight|SpotLight)|\bfetch\(/);
 assert.equal(DUNSFOLD_POINTS.length,57);assert.equal(TOP_GEAR_WIDTH,24);
 assert.deepEqual(DUNSFOLD_SECTORS,[.12,.24,.36,.48,.60,.72,.84,.94]);
});
test('flat hillside envelope encloses the complete airport pavement and grass runoff',async()=>{
 const {dunsfoldHillXZ,dunsfoldWorld}=await import('./topgear-track.js');
 // Entire bounding box of the actual runway/apron + course runoff fits
 // inside the tessellated inner perimeter with a substantial safety margin.
 const points=[[-350,-205],[-350,205],[350,-205],[350,205]];
 const polygon=Array.from({length:96},(_,i)=>dunsfoldHillXZ(0,i*Math.PI*2/96));
 for(const [x,z] of points){
  for(let i=0;i<polygon.length;i++){
   const [a,b]=polygon[i],[c,d]=polygon[(i+1)%polygon.length];
   assert.ok((c-a)*(z-b)-(d-b)*(x-a)>=0,'pavement envelope must remain flat');
  }
 }
 for(const [x,z] of DUNSFOLD_POINTS)assert.ok((Math.abs(x)+22)/350<1&&(Math.abs(z)+22)/205<1);
});
