import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {bowlingHudLanes,bowlingHudTotal,paintBowlingHudCar} from './bowling-hud.js';
import {attachRetroLaneReflection} from './bowling-retro-art.js';
test('roster follows visible lane order from every local perspective, not score ranking',()=>{
 const ids=['a','b','c','d'];
 for(const you of ids){const rows=bowlingHudLanes(ids,you);assert.equal(rows[1].id,you);assert.deepEqual(rows.map(x=>x.lane),[1,2,3,4]);assert.deepEqual(rows.filter(x=>x.id!==you).map(x=>x.id),ids.filter(x=>x!==you))}
 assert.equal(bowlingHudTotal({a:[[10],[7,3],[8,1]]},'a'),47);
});
test('single lane-ordered top row uses real car previews and shows own scoreboard rather than pin deck',()=>{
 const html=fs.readFileSync(new URL('./car-bowling.html',import.meta.url),'utf8'),src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8'),css=fs.readFileSync(new URL('./car-bowling.css',import.meta.url),'utf8');
 assert.doesNotMatch(html,/PIN DECK|frameRack|frameGrid|miniBoard/);assert.doesNotMatch(src,/tacticalBoard|miniBoard|frameGrid/);
 assert.match(src,/paintBowlingHudCar\(car,p\)/);assert.match(src,/bowlingHudLanes\(match.order,you\)/);assert.match(src,/LANE_X=\[BOARD.spacing,0,-BOARD.spacing,-BOARD.spacing\*2\]/);assert.match(src,/paintBowlingScoreboard\(hud.getContext\('2d'\),ownRow.model\)/);assert.match(src,/paintBowlingSharedScoreboard\(/);
 assert.match(css,/grid-template-rows:auto minmax\(0,1fr\)/);assert.match(src,/screen'\?36:topView\?48:playing\?54:59/);
 const calls=[],canvas={width:184,height:98,getContext:()=>new Proxy({fill:()=>calls.push('face')},{get:(o,k)=>o[k]||(()=>{})}),setAttribute:()=>{}};
 paintBowlingHudCar(canvas,{car:'fiesta',color:'#cf2931'});assert.ok(calls.length>100);
});
test('mural floor reflection uses the varnished wood shader and never overlapping geometry',()=>{
 const mat={},texture={},bounds={x:1,y:2,z:3,w:4};
 attachRetroLaneReflection(mat,texture,bounds);const shader={uniforms:{},vertexShader:'#include <common>\n#include <worldpos_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>\n#include <colorspace_fragment>'};mat.onBeforeCompile(shader);
 assert.equal(shader.uniforms.retroMuralMap.value,texture);assert.match(shader.vertexShader,/modelMatrix \* vec4\(transformed,1.0\)/);assert.match(shader.fragmentShader,/gl_FragColor.rgb=mix\(/);assert.match(shader.fragmentShader,/smoothstep\(0.0,0.045,muralV\)/);
 const src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');assert.doesNotMatch(src,/reflectionGeo|muralReflection=new THREE.Mesh/);assert.match(src,/attachRetroLaneReflection\(laneMaterial,refTex/);
});
