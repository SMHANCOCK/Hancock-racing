import assert from 'node:assert/strict';
import {PRESETS,preset,normalize,generate,recolor,pack,toGameGeometry,createVisual,toOBJ,silhouette,fitReference} from './model.mjs';
const THREE=await import(process.env.THREE_MODULE||'../three.module.js');
for(const key of Object.keys(PRESETS)){
 const d=preset(key),m=generate(d),g=toGameGeometry(m.faces);
 assert.ok(g.triangles>1200&&g.triangles<6000,key+' low-poly budget '+g.triangles);
 assert.ok(m.faces.every(f=>f.p.flat().every(Number.isFinite)&&/^#[a-f0-9]{6}$/i.test(f.c)));
 const p=pack(d,m.faces),other=recolor(m.faces,'#ff2244');
 assert.equal(p.schema,'hancock.vehicle.v1');assert.equal(p.triangles,g.triangles);
 assert.ok(other.some((f,i)=>f.c!==m.faces[i].c));
 assert.ok(other.every((f,i)=>JSON.stringify(f.p)===JSON.stringify(m.faces[i].p)&&(!f.paint?f.c===m.faces[i].c:true)));
 const vis=createVisual(THREE,m.faces);assert.ok(vis.geometry.boundingBox.min.y>-.01);assert.ok(vis.geometry.boundingBox.max.z>0);assert.equal(vis.userData.triangleCount,g.triangles);assert.ok(vis.geometry.boundingSphere.radius<3.5);
 const mirrored=m.faces.filter(f=>f.group?.startsWith('wheel'));assert.equal(new Set(mirrored.map(f=>f.group)).size,4);
 assert.ok(toOBJ(m.faces).includes('\nf '));
 console.log(key+': '+g.triangles+' triangles; paint, dimensions and mesh conversion passed');
}
// Synthetic orthographic photo: a taller cabin and front/rear tyres on plain white.
const w=300,h=140,data=new Uint8ClampedArray(w*h*4).fill(255);
function paintPixel(x,y){if(x>=0&&x<w&&y>=0&&y<h){const i=(y*w+x)*4;data[i]=72;data[i+1]=90;data[i+2]=115;data[i+3]=255}}
for(let y=67;y<=103;y++)for(let x=24;x<=276;x++)paintPixel(x,y);
for(let y=35;y<=67;y++)for(let x=75;x<=203;x++)if(y>=35+Math.abs(x-139)*.12)paintPixel(x,y);
for(const cx of [70,228])for(let y=78;y<125;y++)for(let x=cx-20;x<=cx+20;x++)if((x-cx)**2+(y-102)**2<400)paintPixel(x,y);
const side=silhouette(data,w,h);assert.ok(side&&side.aspect>2&&side.aspect<4);
assert.ok(side.profile[4]>side.profile[0]);assert.ok(side.wheels&&side.wheels.base>.5);
const flipped=silhouette(data,w,h,{flip:true});assert.deepEqual(flipped.profile,[...side.profile].reverse());
const fit=fitReference(preset('suv'),side,null);assert.ok(Math.abs(fit.height-fit.length/side.aspect)<.01);assert.equal(fit.wheelbase,side.wheels.base);
assert.equal(silhouette(new Uint8ClampedArray(w*h*4).fill(255),w,h),null);
assert.equal(normalize({preset:'not-a-car'}).preset,'hatch');
console.log('Photo silhouette, wheelbase, orientation, and blank-image rejection passed');
