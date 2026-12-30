import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {MOTORWAY_VEHICLES,rawVehicleFaces,createVehicleVisual,miniLivery,vehicleLiveryKey,motorwaySelection,factorySilverFinish} from './vehicle-roster.js';
import {validPaintFinish} from './metallic-paint.js';
assert.equal(validPaintFinish('fake'),'standard');assert.equal(miniLivery('fiesta',{paintFinish:'metallic'}).paintFinish,'metallic');assert.deepEqual(miniLivery('fiesta',{paintFinish:'standard'}),{});
assert.equal(motorwaySelection('original','#ffffff',{paintFinish:'metallic'}).paintFinish,'metallic');assert.notEqual(vehicleLiveryKey('fiesta',{}),vehicleLiveryKey('fiesta',{paintFinish:'metallic'}));
const strip=f=>{const {metallicPaint,...rest}=f;return rest};
for(const v of MOTORWAY_VEHICLES)for(const color of [v.color,'#ffffff','#171b1f','#266ac8']){
 const original=rawVehicleFaces(v.id,color),finish=rawVehicleFaces(v.id,color,{paintFinish:'metallic'});
 assert.deepEqual(finish.map(strip),original.map(strip),v.id);const n=finish.filter(f=>f.metallicPaint).length;assert(n>100&&n<finish.length*.82,v.id+' paint mask '+n);
 assert(!finish.some(f=>f.metallicPaint&&(f.group||f.unlit)),v.id+' wheel/lighting excluded');
 const metallic=createVehicleVisual(THREE,v.id,color,{paintFinish:'metallic'}),standard=createVehicleVisual(THREE,v.id,color);
 assert.equal(metallic.geometry.attributes.position.count,standard.geometry.attributes.position.count);
 assert(metallic.geometry.boundingBox.equals(standard.geometry.boundingBox));
 assert.equal(metallic.geometry.attributes.metallicPaint.count,metallic.geometry.attributes.position.count);
 assert.equal(!!standard.geometry.attributes.metallicPaint,factorySilverFinish(v.id,color),v.id+' factory finish');
 assert.equal(metallic.material.userData.paintFinish,'metallic');
 metallic.geometry.dispose();metallic.material.dispose();standard.geometry.dispose();standard.material.dispose();
}
const skin=rawVehicleFaces('fiesta','#246ab5',{skin:'football-10',paintFinish:'metallic'});assert(skin.some(f=>f.metallicPaint));assert(!skin.some(f=>f.roundel&&f.metallicPaint));
const team=createVehicleVisual(THREE,'fiesta','#e82032',{teamLivery:true,number:1,paintFinish:'metallic'});assert.equal(team.userData.paintFinish,'standard');assert(!team.geometry.attributes.metallicPaint);
console.log('PASS metallic paint all fourteen models and 4 base colours, exact geometry/bounds, wheel/glass provenance, reward decal compatibility, football standard kit, selection/cache.');
