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
