import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {DUNSFOLD_POINTS,TOP_GEAR_WIDTH,DUNSFOLD_TYRE_LAYOUT,planDunsfoldTyreWalls} from './topgear-track.js';
const curve=new T.CatmullRomCurve3(DUNSFOLD_POINTS.map(([x,z])=>new T.Vector3(x,0,z)),true,'catmullrom',.5);
function frame(t){const p=curve.getPoint(t),tan=curve.getTangent(t);return {p,tan,normal:new T.Vector3(-tan.z,0,tan.x)}}
test('authentic tyre rows are present at Chicago, Follow Through, Bentley and braking corners',()=>{
 const walls=planDunsfoldTyreWalls(frame),counts=Object.fromEntries(DUNSFOLD_TYRE_LAYOUT.map(z=>[z.name,walls.filter(w=>w.name===z.name).length]));
 assert.ok(walls.length>=55&&walls.length<=100);assert.ok(counts['Chicago outer']>=10&&counts['Chicago exit']>=4);
 assert.ok(counts['Follow Through outer']>=10&&counts['Follow Through inner']>=6&&counts.Bentley>=8);
 assert.ok(counts['Hammerhead approach']>=4&&counts.Bacharach>=4&&counts.Gambon>=3);
 assert.ok(walls.every(w=>w.height===2||w.height===3));
});
test('both branches and normal driving lanes remain clear of every tyre obstacle',()=>{
 const walls=planDunsfoldTyreWalls(frame),samples=Array.from({length:600},(_,i)=>frame(i/600).p);
 for(const [i,w] of walls.entries()){
  assert.ok(samples.every(p=>Math.hypot(p.x-w.x,p.z-w.z)>=TOP_GEAR_WIDTH/2+2.7-1e-8),w.name);
  assert.ok(walls.slice(0,i).every(p=>Math.hypot(p.x-w.x,p.z-w.z)>=2.45-1e-8),w.name);
 }
 assert.deepEqual(walls,planDunsfoldTyreWalls(frame));
});
test('figure-eight kerbs never guide drivers into the other branch',async()=>{
 const {planDunsfoldKerbs,dunsfoldBoundaryClearance}=await import('./topgear-track.js');
 const rows=planDunsfoldKerbs(frame),clear=dunsfoldBoundaryClearance(frame);
 for(const r of rows)assert.ok(r.points.every(p=>clear(r.t,p.x,p.z)));
 assert.ok(rows.filter(r=>r.center===.317&&r.side===-1).length>=8);
 assert.ok(rows.filter(r=>r.center===.756&&r.side===1).length>=8);
 assert.ok(rows.filter(r=>r.center===.532).length>=8);
 assert.ok(rows.length>55);
});
