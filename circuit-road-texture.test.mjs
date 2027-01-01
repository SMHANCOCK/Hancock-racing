import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {roadSurfacePixels,circuitRoadTexture,circuitRoadUVs} from './circuit-road-texture.js';
import {readFileSync} from 'node:fs';

test('all five circuits have deterministic bounded subtly textured asphalt with opaque texels',()=>{
 for(const [track,target] of [['sunset',91],['london',72],['cliff',94],['topgear',85],['heathfield',125]]){
  const a=roadSurfacePixels(track),b=roadSurfacePixels(track);
  assert.equal(a.byteLength,512*512*4);assert.deepEqual(a,b);
  let sum=0,lo=255,hi=0,seam=0,near=0;
  for(let i=0;i<a.length;i+=4){assert.equal(a[i+3],255);sum+=a[i];lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i])}
  // Noise, repairs, scuffs and cracks retain variation without wildly
  // brightening the established road palette.
  const average=sum/(512*512);assert.ok(Math.abs(average-target)<3,track+' palette');
  assert.ok(hi-lo>36&&hi-lo<100,track+' suitable visual variation');
  for(let x=0;x<512;x++){
   seam+=Math.abs(a[x*4]-a[(511*512+x)*4]);
   near+=Math.abs(a[x*4]-a[(512+x)*4]);
  }
  // The procedural noise & scattered repairs wrap, so the final line does
  // not create a repeated hard band between atlas tiles.
  assert.ok(seam<=near*1.5+512,track+' seam contrast');
 }
});
test('ribbon UVs are distance-correct, end on an integral phase, and preserve lateral width',()=>{
 const positions=[-2,0,0,2,0,0,-2,0,10,2,0,10,-2,0,30,2,0,30];
 const uv=circuitRoadUVs(positions,14);
 assert.equal(uv.length,12);
 assert.deepEqual(Array.from(uv.slice(0,4)),[0,0,1,0]);
 assert.deepEqual(Array.from(uv.slice(-4)),[0,2,1,2]);
 assert.ok(Math.abs(uv[5]-2/3)<.0001);
 assert.equal(uv[5],uv[7]);assert.equal(uv[6],1);
});
test('single cached mipmapped albedo texture adds no mesh, renderer, or render target',()=>{
 const map=circuitRoadTexture(THREE,'sunset');
 assert.equal(map,circuitRoadTexture(THREE,'sunset'));
 assert.equal(map.image.width,512);assert.equal(map.image.height,512);
 assert.equal(map.colorSpace,THREE.SRGBColorSpace);
 assert.equal(map.wrapT,THREE.RepeatWrapping);assert.equal(map.wrapS,THREE.ClampToEdgeWrapping);
 assert.equal(map.minFilter,THREE.LinearMipmapLinearFilter);assert.equal(map.magFilter,THREE.LinearFilter);
 assert.equal(map.generateMipmaps,true);
 assert.ok(map.image.data.byteLength<=1024*1024); // 1 MiB base, 1.33 MiB incl. mipmaps
 const source=readFileSync(new URL('./circuit-road-texture.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/new THREE\.(?:Mesh|WebGLRenderer|WebGLRenderTarget)|\.render\(|requestAnimationFrame|setInterval/);
 const circuit=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 assert.match(circuit,/if\(material===road\)\{g\.setAttribute\('uv',new THREE\.BufferAttribute\(circuitRoadUVs\(v\),2\)\)\}/);
 assert.equal((circuit.match(/road\.map=circuitRoadTexture\(THREE,ACTIVE_TRACK\);ribbon\(/g)||[]).length,2);
 const hf=readFileSync(new URL('./heathfield-scenery.js',import.meta.url),'utf8');
 assert.match(hf,/im\.data\.set\(roadSurfacePixels\('heathfield',n\)\)/);
 assert.match(circuit,/asphalt\.map=heathfieldAsphaltTexture\(THREE\);installHeathfieldMudMaterial\(THREE,asphalt\)/);
});
