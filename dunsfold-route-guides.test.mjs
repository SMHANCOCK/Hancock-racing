import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {DUNSFOLD_POINTS} from './topgear-track.js';
import {DUNSFOLD_TURNS,createGuideDistanceTable,planGuideZones,guideVisibility} from './dunsfold-route-guides.js';
const curve=new T.CatmullRomCurve3(DUNSFOLD_POINTS.map(([x,z])=>new T.Vector3(x,0,z)),true,'catmullrom',.5);
const frame=t=>{t=((t%1)+1)%1;return {p:curve.getPoint(t),tan:curve.getTangent(t)}};
const table=createGuideDistanceTable(frame),zones=planGuideZones(table);
test('turn direction follows the real registered Dunsfold spline and signs are uniformly spaced',()=>{
 assert.equal(zones.length,8);
 for (const z of zones){
  const d=z.distance;
  const before=frame(table.progress(d-20)).tan,after=frame(table.progress(d+20)).tan;
  const direction=Math.sign(before.x*after.z-before.z*after.x);
  assert.equal(direction,z.dir,z.name);
  for(let i=1;i<z.signs.length;i++)assert.ok(Math.abs(z.signs[i].distance-z.signs[i-1].distance-10)<1e-8);
 }
});
test('only upcoming route branch is active throughout a lap; passing all signs selects the next corner',()=>{
 for(let i=0;i<zones.length;i++){
  const z=zones[i],next=zones[(i+1)%zones.length];
  const approaching=table.progress(z.distance-28),passed=table.progress(z.signs.at(-1).distance+1);
  assert.equal(guideVisibility(zones,table,approaching,55).zone.name,z.name);
  const after=guideVisibility(zones,table,passed,55);
  if(after)assert.equal(after.zone.name,next.name);
 }
 // Geometrically near the same crossover, but very different legal route positions.
 assert.equal(guideVisibility(zones,table,.252,55).zone.name,'Chicago');
 assert.equal(guideVisibility(zones,table,.743,55).zone.name,'Bentley');
 assert.equal(guideVisibility(zones,table,.98,55).zone.name,'Gambon');
 assert.equal(guideVisibility(zones,table,.001,55).zone.name,'Crooner Curve');
});
test('guides hide outside active driving and in long straight gaps',()=>{
 assert.equal(guideVisibility(zones,table,.18,60,false),null);
 assert.equal(guideVisibility(zones,table,.37,0,true),null);
});
