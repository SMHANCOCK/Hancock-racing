import test from 'node:test';
import assert from 'node:assert/strict';
import {HEATHFIELD_GUIDE_TURNS,heathfieldElevation,heathfieldFrame as frame,heathfieldWidth as widthAt} from './heathfield-route.js';
import {createGuideDistanceTable} from './dunsfold-route-guides.js';
import {planHeathfieldGuideZones,heathfieldGuideIndex,buildHeathfieldRoadArrows} from './heathfield-guides.js';
const table=createGuideDistanceTable(frame),zones=planHeathfieldGuideZones(table,frame);
test('active Heathfield neon signs follow actual junction turns and ordered route progress',()=>{
 assert.equal(zones.length,HEATHFIELD_GUIDE_TURNS.length);
 for(let i=0;i<zones.length;i++){
  const z=zones[i];
  assert.equal(heathfieldGuideIndex(zones,table,table.progress(z.distance-30),50),i,z.name);
  assert.equal(heathfieldGuideIndex(zones,table,z.t,50),i,z.name);
  const before=frame(table.progress(z.distance-12*z.scale)).tan,after=frame(table.progress(z.distance+12*z.scale)).tan;
  const dir=Math.sign(before.x*after.z-before.z*after.x);
  assert.equal(dir,z.dir,z.name);
  assert.notEqual(heathfieldGuideIndex(zones,table,table.progress(z.distance+z.end+1),50),i,z.name);
 }
 assert.equal(heathfieldGuideIndex(zones,table,zones[0].t,50,false),-1);
 assert.ok(Array.from({length:100},(_,i)=>heathfieldGuideIndex(zones,table,i/100,0)).includes(-1),'long straights have no active guidance');
});
test('all gold arrow vertices follow real road height inside the locally narrowed road',()=>{
 const offs=[-24,-12,0,12,24],shape=[[-.65,-2.1],[.65,-2.1],[.65,.35],[1.75,.35],[0,2.5],[-1.75,.35],[-.65,.35]];
 let minWidth=Infinity,gradeRange=[];
 for(const z of zones){
  const {vertices,indices}=buildHeathfieldRoadArrows(z,table,frame,widthAt);
  assert.equal(vertices.length,5*7*3);assert.equal(indices.length,5*15);
  let at=0;
  for(const offset of offs)for(const [side,ahead] of shape){
   const t=table.progress(z.distance+offset*z.scale+ahead*Math.max(.52,z.scale)),f=frame(t),w=widthAt(t);
   minWidth=Math.min(minWidth,w);gradeRange.push(f.p.y);
   const x=vertices[at++],y=vertices[at++],p=vertices[at++];
   assert.ok(Math.abs(y-(heathfieldElevation(x,p)-.02))<.00001,z.name+' vertical surface');
   assert.ok(Math.hypot(x-f.p.x,p-f.p.z)<w/2-.1,z.name+' paved clearance');
   assert.ok(y>heathfieldElevation(x,p)-.105,z.name+' clears asphalt');
  }
 }
 assert.ok(minWidth<6.1,'wooded alley arrows actually tested at widened narrow width');
 assert.ok(Math.max(...gradeRange)-Math.min(...gradeRange)>10,'positions follow uphill/downhill grades');
});
test('gold-arrow triangle centres remain above the tessellated sloping road ribbon',()=>{
 // Match the racing renderer's 600 longitudinal strips. Sample triangle
 // centres instead of only vertices to catch a plane clipping into a crest.
 const road=[];
 for(let i=0;i<=600;i++){
  const t=i/600,f=frame(t),half=widthAt(t)*.5;
  const aX=f.p.x-f.normal.x*half,aZ=f.p.z-f.normal.z*half,bX=f.p.x+f.normal.x*half,bZ=f.p.z+f.normal.z*half;
  road.push([aX,heathfieldElevation(aX,aZ)-.105,aZ],[bX,heathfieldElevation(bX,bZ)-.105,bZ]);
 }
 function surfaceY(x,z){
  let highest=-Infinity;
  for(let i=0;i<600;i++)for(const ii of [[2*i,2*i+1,2*i+2],[2*i+1,2*i+3,2*i+2]]){
   const [a,b,c]=ii.map(n=>road[n]),ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],dx=x-a[0],dz=z-a[2],det=ux*vz-uz*vx;
   if(Math.abs(det)<1e-9)continue;
   const u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;
   if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)highest=Math.max(highest,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
  }
  return highest;
 }
 let minClear=Infinity;
 for(const zone of zones){
  const {vertices,indices}=buildHeathfieldRoadArrows(zone,table,frame,widthAt);
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
   const x=(vertices[a]+vertices[b]+vertices[c])/3,y=(vertices[a+1]+vertices[b+1]+vertices[c+1])/3,z=(vertices[a+2]+vertices[b+2]+vertices[c+2])/3;
   const roadY=surfaceY(x,z);
   assert.ok(Number.isFinite(roadY),zone.name+' arrow centre lies on road');
   minClear=Math.min(minClear,y-roadY);
   assert.ok(y>=roadY-.005,zone.name+' arrow clips asphalt by '+(roadY-y));
  }
 }
 assert.ok(minClear<.2,'arrows stay close to pavement');
});
