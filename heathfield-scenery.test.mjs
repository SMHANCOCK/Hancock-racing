import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight,HEATHFIELD_JUNCTIONS} from './heathfield-route.js';
import {planHeathfieldScenery,addHeathfieldScenery,heathfieldRoadMarkingPolicy,heathfieldRoadSurfaceSampler} from './heathfield-scenery.js';
const plan=()=>planHeathfieldScenery(heathfieldFrame,heathfieldWidth,heathfieldAlleyWeight);
test('Heathfield props stay outside every paved route and wooded trees follow the alley',()=>{
 const p=plan(),check=(o,radius)=>Math.min(...p.samples.map(s=>Math.hypot(o.x-s.x,o.z-s.z)-s.w*.5-radius));
 assert.ok(p.houses.length>=122);assert.ok(p.houses.every(h=>h.mapped));assert.ok(p.trees.filter(o=>o.inside).length+p.woodlandApproachTrees.filter(g=>p.samples.some(s=>s.wood>.17&&Math.hypot(s.x-g.x,s.z-g.z)<15)).length>22,'generic trees plus new tall entry grove retain wooded coverage');assert.ok(p.hedges.length+[...p.firwoodHedges,...p.muttonHedges].flat().length>100,'continuous tall hedge runs replace random shrubs');
 const boxDistance=(o,x,z)=>{const dx=x-o.x,dz=z-o.z,c=Math.cos(o.yaw),s=Math.sin(o.yaw);return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-o.width*.5),Math.max(0,Math.abs(dx*s+dz*c)-o.depth*.5));};
 for(const o of p.houses){for(const s of p.samples)assert.ok(boxDistance(o,s.x,s.z)>s.w*.5+.9);if(heathfieldAlleyWeight(o.t)>.15){assert.ok(boxDistance(o,p.samples[Math.round(o.t*p.samples.length)%p.samples.length].x,p.samples[Math.round(o.t*p.samples.length)%p.samples.length].z)>3);}}
 const hks=HEATHFIELD_JUNCTIONS.find(j=>j.id==='hks');
 assert.ok(p.showroom.x<hks.point[0]&&p.showroom.z>hks.point[1], 'public HKS southwest corner');
 assert.ok(p.townSign.x>hks.point[0]&&p.townSign.z>hks.point[1], 'welcome sign opposite shop in southeast corner');
 assert.ok(Math.cos(p.townSign.yaw-Math.atan2(p.showroom.x-p.townSign.x,p.showroom.z-p.townSign.z))>.99,'sign faces HKS');

 assert.ok(check(p.showroom,p.showroom.radius)>.1);
 assert.ok(check(p.townSign,.65)>.1,'welcome sign outside roadway');
 assert.equal(p.furniture.filter(o=>o.kind==='signal').length,4);
 for(const o of p.furniture.filter(o=>o.kind==='signal')){assert.ok(check(o,.22)>.1);assert.ok(Math.abs(o.t-hks.t)<.025);}
 for(const o of p.houses)for(const b of p.branches){const n=Math.ceil(b.length/2.6);for(let i=0;i<=n;i++){const d=b.length*i/n;assert.ok(boxDistance(o,b.x+b.tx*d,b.z+b.tz*d)>b.w/2+.79);}}
 assert.deepEqual(new Set(p.branches.map(b=>b.junction)),new Set(['firwood','estate','alley','hks']));

});
test('terrain, both alley fences, four phased signals and original landmarks render with bounded geometry',()=>{
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const o=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 assert.ok(o.triangles<132000);assert.ok(scene.children.length<270);assert.ok(o.fencePanels>120);
 const terrain=scene.getObjectByName('Heathfield undulating terrain'),a=terrain.geometry.attributes.position;
 for(let i=0;i<a.count;i+=9){assert.ok(Math.abs(a.getY(i)-(heathfieldElevation(a.getX(i),a.getZ(i))-.58))<1e-4);}
 for(const side of [-1,1]){const fence=scene.getObjectByName('Heathfield wooded alley timber fence '+side);assert.ok(fence&&fence.geometry.index.count>400);const pos=fence.geometry.attributes.position;for(let i=0;i<pos.count;i+=2){assert.ok(pos.getY(i+1)-pos.getY(i)>1.8);}}
 const lamps=scene.children.filter(m=>m.name==='Heathfield traffic signal lamp');assert.equal(lamps.length,12);
 function materialIds(){return lamps.map(x=>x.material.uuid).join('|')}
 o.tick(.4);const ready=materialIds();o.tick(.5);assert.equal(materialIds(),ready);
 o.tick(2);const green=materialIds();assert.notEqual(green,ready);o.tick(9.4);const amber=materialIds();assert.notEqual(amber,green);
 o.tick(11);const red=materialIds();assert.notEqual(red,amber);o.tick(14);assert.notEqual(materialIds(),red);
 assert.ok(o.parkedCarSlots.length>4&&o.parkedCarSlots.length<=12);for(const car of o.parkedCarSlots){assert.ok(['fiesta','focus','mini','galaxy','tiguan','a1'].includes(car.car));assert.ok(plan().samples.every(s=>Math.hypot(car.x-s.x,car.z-s.z)>s.w*.5+2.4));}
 assert.ok(scene.children.some(m=>m.isInstancedMesh&&m.name.includes('townSign')));assert.ok(scene.children.some(m=>m.isInstancedMesh&&m.name.includes('hks')));assert.ok(scene.children.some(m=>m.name==='Heathfield scenery road extension'));
});
test('mapped homes retain varied setbacks and connected driveway mouths with clear gardens',()=>{
 const p=plan(),drives=p.frontages.filter(a=>a.drive),paths=p.frontages.filter(a=>!a.drive);
 assert.ok(p.houses.filter(h=>!h.tower).length>=124);assert.ok(p.houses.filter(h=>h.tower).length>=45);assert.ok(drives.length>=30&&paths.length>=85);
 assert.ok(drives.some(a=>a.length>20));assert.ok(drives.some(a=>a.length<7));
 for(const a of p.frontages){
  assert.ok(p.houses.includes(a.h));assert.ok(a.length>1&&a.length<35);
  assert.equal(a.width,a.drive?2.65:a.width);
  const dx=a.ex-a.sx,dz=a.ez-a.sz;
  const edge=Math.min(...p.samples.map(s=>Math.hypot(a.ex-s.x,a.ez-s.z)-s.w/2),...p.branches.map(b=>{const t=Math.max(0,Math.min(b.length,(a.ex-b.x)*b.tx+(a.ez-b.z)*b.tz));return Math.hypot(a.ex-b.x-t*b.tx,a.ez-b.z-t*b.tz)-b.w/2}));
  assert.ok(edge>=-.13&&edge<.6,'drive connects to curb without invading racing lane');
  for(const h of p.hedges){const u=Math.max(0,Math.min(1,((h.x-a.sx)*dx+(h.z-a.sz)*dz)/(a.length*a.length)));assert.ok(Math.hypot(h.x-a.sx-u*dx,h.z-a.sz-u*dz)>a.width/2+h.radius+.6)}
 }
});
test('scenery pins the route module version so cached previous builds cannot break main menu startup',async()=>{
 const {readFile}=await import('node:fs/promises');
 const index=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const scene=await readFile(new URL('./heathfield-scenery.js',import.meta.url),'utf8');
 const pinned=index.match(/heathfield-route\.js\?v=(\d+)/)?.[1];
 assert.ok(pinned);assert.ok(scene.includes("from './heathfield-route.js?v="+pinned+"'"));
});
test('Fiveways wedge cottage, street furniture and bus stops preserve the road clearance',()=>{
 const p=plan(),j=HEATHFIELD_JUNCTIONS.find(x=>x.id==='hks');
 const count=k=>p.landmarks.filter(o=>o.kind===k).length;
 assert.ok(count('bench')>=3);assert.ok(count('busFlag')>=3);assert.ok(count('streetName')>=4);assert.equal(count('busShelter'),1);
 assert.equal(count('directionsEast'),1);assert.equal(count('directionsSouth'),1);assert.equal(count('deadEnd'),1);
 assert.ok(count('curvedLamp')>=3);assert.ok(count('cabinet')>=2);assert.ok(count('hedgeBank')>=6);
 const east=p.landmarks.find(o=>o.stop==='Tower Street'),west=p.landmarks.find(o=>o.stop==='St Catherine’s Court');
 assert.ok(east.x>j.point[0]+35&&east.z<j.point[1]-10);assert.ok(west.x<j.point[0]-90&&west.z>-10);
 const clear=(x,z)=>Math.min(...p.samples.map(s=>Math.hypot(x-s.x,z-s.z)-s.w/2),...p.branches.map(b=>{const d=Math.max(0,Math.min(b.length,(x-b.x)*b.tx+(z-b.z)*b.tz));return Math.hypot(x-b.x-b.tx*d,z-b.z-b.tz*d)-b.w/2}));
 for(const o of p.landmarks)assert.ok(clear(o.x,o.z)>o.radius+.10,'prop remains off all streets');
 assert.ok(p.cottage.x<j.point[0]&&p.cottage.z<j.point[1]);
 for(let dx=-p.cottage.width/2;dx<=p.cottage.width/2;dx+=.25)for(let dz=-p.cottage.depth/2;dz<=p.cottage.depth/2;dz+=.25)assert.ok(clear(p.cottage.x+dx,p.cottage.z+dz)>.6,'compact cottage avoids driving envelope');
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const scenery=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 assert.equal(scenery.junctionLandmarks,p.landmarks.length);assert.ok(scenery.triangles<132000);
 for(const name of ['Heathfield HKS paved forecourt','Heathfield Burwash yellow kerb and bus markings'])assert.ok(scene.getObjectByName(name));
 for(const sign of ['directionsEast','directionsSouth','deadEnd','busFlag','marklye','tower','burwash','mutton','downsview'])assert.ok(scene.children.some(o=>o.isInstancedMesh&&o.name.endsWith(' '+sign)));
 // Distant canopy batches must never put a trunk/crown centre in a branch.
 const matrix=new THREE.Matrix4(),point=new THREE.Vector3(),scale=new THREE.Vector3(),rotation=new THREE.Quaternion();
 for(const o of scene.children)if(o.isInstancedMesh&&o.name==='Heathfield leaf foliage')for(let i=0;i<o.count;i++){
  o.getMatrixAt(i,matrix);matrix.decompose(point,rotation,scale);if(scale.x>=4)for(const b of p.branches){const d=Math.max(0,Math.min(b.length,(point.x-b.x)*b.tx+(point.z-b.z)*b.tz));assert.ok(Math.hypot(point.x-b.x-b.tx*d,point.z-b.z-b.tz*d)>b.w/2)}
 }

});

test('Tower Street scenery extends down the real B2203 and provides public corner clearance',async()=>{
 const {HEATHFIELD_SCENIC_SIDE_ROADS,heathfieldCornerRunoff,heathfieldCenterLimit,HEATHFIELD_SECTIONS}=await import('./heathfield-route.js');
 const p=plan(),tower=HEATHFIELD_JUNCTIONS.find(j=>j.id==='hks').arms.find(a=>a.name==='Tower Street');
 assert.ok(tower.points.at(-1)[1]-tower.points[0][1]>280);
 assert.deepEqual(HEATHFIELD_SCENIC_SIDE_ROADS.map(r=>r.name),['Downsview','Beeches Close','Stonegate Way','Windmill Close','Ridgeway Close','Willow Close','A265 Firwood east connector','Firwood mouth connector']);
 assert.ok(p.houses.filter(h=>h.tower).length>=45);
 assert.ok(p.landmarks.some(o=>o.kind==='busShelter'));
 assert.ok(p.landmarks.some(o=>o.kind==='towerFence'));
 for(const u of [HEATHFIELD_SECTIONS.firwood,HEATHFIELD_SECTIONS.hks]){
  assert.ok(heathfieldCornerRunoff(u)>1.3);
  assert.ok(heathfieldCenterLimit(u)>heathfieldWidth(u)/2-.05);
  assert.equal(heathfieldCornerRunoff(u+.04),0);
 }
 assert.equal(heathfieldCornerRunoff(.45),0);
 const lamps=[...p.landmarks.filter(o=>o.kind==='curvedLamp'),...p.furniture.filter(o=>o.kind==='lamp'||o.kind==='pole'||o.kind==='signal')];
 for(const l of lamps)for(const s of p.samples)if(s.runoff>0)assert.ok(Math.hypot(l.x-s.x,l.z-s.z)>s.w/2+s.runoff+.35,'post is beyond the corner cutting envelope');
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const result=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 for(const name of ['Heathfield rounded junction road','Heathfield rounded junction kerb','Heathfield rounded junction walk'])assert.ok(scene.getObjectByName(name));
 for(const name of ['Heathfield rounded junction kerb','Heathfield rounded junction walk']){
  const a=scene.getObjectByName(name).geometry.attributes.position;
  for(let i=0;i<a.count;i++)assert.ok(p.samples.every(v=>Math.hypot(a.getX(i)-v.x,a.getZ(i)-v.z)>v.w/2-.04),'rounded pavement stays outside the real racing surface');
 }

 assert.ok(result.towerBuildings>=45);
});

test('Firwood entrance retains the real crossroads and clear leafy lane',async()=>{
 const {HEATHFIELD_SECTIONS,HEATHFIELD_SCENIC_SIDE_ROADS,heathfieldFirwoodWeight,heathfieldCenterLimit,HEATHFIELD_LENGTH}=await import('./heathfield-route.js');
 const j=HEATHFIELD_JUNCTIONS.find(q=>q.id==='firwood'),p=plan(),d=35/HEATHFIELD_LENGTH;
 assert.ok(heathfieldFirwoodWeight(j.t+d)>.99);assert.ok(heathfieldWidth(j.t+d)<9);
 assert.ok(heathfieldWidth(j.t+d)>8);assert.ok(heathfieldWidth(.34)>=10.4);
 assert.ok(heathfieldCenterLimit(j.t)>heathfieldWidth(j.t)/2-.05);
 assert.equal(heathfieldFirwoodWeight(.45),0);
 const add=HEATHFIELD_SCENIC_SIDE_ROADS.filter(a=>a.name.includes('Firwood'));
 assert.equal(add.length,2);for(const a of add)assert.deepEqual(a.points[0],j.point);
 assert.ok(p.landmarks.filter(h=>h.kind==='firwoodHedge').length>=30);
 assert.ok(p.landmarks.filter(h=>h.kind==='firwoodOverhang').length>=3);
 for(const label of ['firwood','marshlands'])assert.ok(p.landmarks.some(h=>h.label===label));
 assert.equal(p.landmarks.filter(h=>h.stop?.includes('Marshlands Lane')).length,2);
 assert.equal(p.houses.filter(h=>h.firwoodSignature).length,1);
 for(const o of p.landmarks.filter(h=>h.side==='firwood'||h.side==='marshlands'))for(const q of p.samples)assert.ok(Math.hypot(o.x-q.x,o.z-q.z)>q.w/2+o.radius+.10);
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const result=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 for(const name of ['Heathfield Firwood continuous retaining boards','Heathfield Firwood junction paint','Heathfield Firwood junction drains'])assert.ok(scene.getObjectByName(name),name);
 assert.ok(result.firwoodLandmarks>=75&&result.triangles<132000);
});

test('classified UK road markings stay on paved roads, preserve narrow branches and include four signal stops',()=>{
 const p=plan(),policy=heathfieldRoadMarkingPolicy;
 for(const n of ['A265 west','Burwash Road','Tower Street'])assert.ok(policy(n).centre,n);
 for(const n of ['Firwood mouth connector','Marshlands Lane','Firwood estate','Downsview','Beeches Close','Stonegate Way','Windmill Close','Ridgeway Close','Willow Close']){assert.ok(policy(n).giveWay,n);assert.ok(!policy(n).centre,n);}
 assert.ok(!policy('Firwood Rise north').centre&&!policy('Firwood Rise north').giveWay,'the real footpath is not a public junction marking');
 assert.equal(['A265 west connector','Burwash Road','Tower Street','Marklye Lane'].filter(n=>policy(n).signal).length,4);
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const stats=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 const main=scene.getObjectByName('Heathfield A265 measured centre markings'),branches=scene.getObjectByName('Heathfield side street junction and centre markings');
 assert.ok(main.geometry.index.count>1000);assert.ok(branches.geometry.index.count>250);
 const centreDistance=(x,z)=>Math.min(...p.samples.map(s=>Math.hypot(x-s.x,z-s.z)-s.w/2),...p.branches.map(b=>{const d=Math.max(0,Math.min(b.length,(x-b.x)*b.tx+(z-b.z)*b.tz));return Math.hypot(x-b.x-b.tx*d,z-b.z-b.tz*d)-b.w/2;}));
 const surface=heathfieldRoadSurfaceSampler(scene.children);let projected=0;
 for(const o of [main,branches]){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){
  const x=a.getX(i),z=a.getZ(i);assert.ok(centreDistance(x,z)<.13,'paint must remain on tarmac');const y=surface(x,z);if(Number.isFinite(y)){assert.ok(Math.abs(a.getY(i)-y-.035)<.003,'paint follows actual tessellated road surface');projected++;}else assert.ok(Math.abs(a.getY(i)-heathfieldElevation(x,z)+.066)<.004,'paint follows terrain when playable surface not in isolated scene');
  if(o===main){let q=p.samples.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<Math.hypot(x-b.x,z-b.z)?a:b);assert.ok(q.w>14&&q.wood===0,'centreline only on main road');}
 }}
 assert.ok(projected>500);
 const positions=branches.geometry.attributes.position;
 const hks=HEATHFIELD_JUNCTIONS.find(j=>j.id==='hks');
 for(const arm of hks.arms){const [x,z]=arm.points[0],dx=arm.points[1][0]-x,dz=arm.points[1][1]-z,l=Math.hypot(dx,dz),tx=dx/l,tz=dz/l;
  let stop=0;for(let i=0;i<positions.count;i++){const a=positions.getX(i)-x,b=positions.getZ(i)-z,d=a*tx+b*tz,side=-a*tz+b*tx;if(Math.abs(d-12.2)<1.5&&side>0&&side<arm.width/2)stop++;}
  assert.ok(stop>=4,arm.name+' signal stop line');
 }
 assert.ok(stats.triangles<132000);
});

test('HKS frontage and three Mutton Hall Lane side openings use original geometry without changing the lap',async()=>{
 const {HEATHFIELD_SCENIC_SIDE_ROADS,HEATHFIELD_LENGTH}=await import('./heathfield-route.js');
 const p=plan(),h=p.hksNeighbour;
 assert.ok(h&&h.mapped&&h.floors===2&&h.style==='brick'&&h.x<p.showroom.x+8&&h.z>p.showroom.z+15);
 assert.ok(p.hksDrive.length>=4&&Math.hypot(p.hksDrive[0][0]-p.hksDrive.at(-1)[0],p.hksDrive[0][1]-p.hksDrive.at(-1)[1])>40);
 assert.ok(p.houses.some(h=>h.hksAnnex)&&p.houses.some(h=>h.windmillEnd)&&p.houses.filter(h=>h.laneBungalow).length>=3);
 const branches=HEATHFIELD_SCENIC_SIDE_ROADS.filter(b=>['Stonegate Way','Windmill Close','Ridgeway Close'].includes(b.name));
 assert.equal(branches.length,3);assert.ok(HEATHFIELD_LENGTH>1228&&HEATHFIELD_LENGTH<1230);
 assert.ok(p.laneFences.length>=115&&p.laneTrees.length>=18&&p.laneFences.some(f=>f.lowWall)&&p.laneFences.some(f=>f.brick&&!f.lowWall));
 assert.ok(p.landmarks.some(o=>o.label==='ridgeway')&&p.landmarks.some(o=>o.label==='windmill')&&p.landmarks.some(o=>o.label==='stonegate'));
 assert.equal(p.landmarks.filter(o=>o.kind==='stonegatePier').length,2);
 for(const f of p.laneFences)for(const q of [f.a,f.m,f.b]){
  assert.ok(p.samples.every(s=>Math.hypot(q.x-s.x,q.z-s.z)>s.w/2+.10));
  for(const b of p.branches){const d=Math.max(0,Math.min(b.length,(q.x-b.x)*b.tx+(q.z-b.z)*b.tz));assert.ok(Math.hypot(q.x-b.x-b.tx*d,q.z-b.z-b.tz*d)>b.w/2+.10,'fence does not block side road');}
 }
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const stats=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 for(const n of ['Heathfield HKS neighbour long service driveway','Heathfield HKS neighbour gravel forecourt','Heathfield Mutton Hall Lane wood boundaries','Heathfield Mutton Hall Lane brick boundaries'])assert.ok(scene.getObjectByName(n),n);
 assert.ok(stats.triangles<132000&&stats.draws<270);
});

test('wooded Mutton Hall Lane mouth has a continuous tall privet and planted bungalow front gardens',()=>{
 const p=plan(),runs=p.alleyHedgeRuns;
 assert.ok(runs.length>=2);
 const lengths=runs.map(run=>run.slice(1).reduce((d,q,i)=>d+Math.hypot(q.x-run[i].x,q.z-run[i].z),0));
 // The moved double garage now interrupts the formerly 28m continuous hedge.
 assert.ok(Math.max(...lengths)>12&&lengths.reduce((a,b)=>a+b,0)>35,'long hedge segments with turning end and new driveway opening');
 assert.ok(runs.flat().every(q=>Math.abs(q.x-p.exitGarage.x)>4.6),'no tall roadside hedge across the corrected garage entrance');
 assert.ok(runs.flat().every(q=>q.height>2&&q.height<3.4&&q.half>.7));
 for(const q of runs.flat())for(const side of [-1,1]){
  const x=q.x+q.nx*q.half*side,z=q.z+q.nz*q.half*side;
  assert.ok(p.samples.every(v=>Math.hypot(x-v.x,z-v.z)>v.w/2+.10),'hedge never invades paved driving surface');
 }
 assert.ok(p.houses.filter(h=>h.laneBungalow).length===3);
 assert.ok(p.bungalowGardens.length>=12&&p.bungalowWalls.length>=5);
 assert.ok(p.mouthProps.some(q=>q.kind==='mouthTree')&&p.mouthProps.some(q=>q.kind==='mouthScreen'));
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const stats=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 const hedge=scene.getObjectByName('Heathfield Mutton Hall Lane continuous tall hedge');
 assert.ok(hedge.geometry.index.count>500&&hedge.geometry.attributes.uv.count===hedge.geometry.attributes.position.count);
 assert.ok(stats.triangles<132000&&stats.draws<270);
});

test('Firwood estate driveways and tall high hedges follow the imagery while the garage opens by the woodland exit',()=>{
 const p=plan();
 assert.ok(p.houses.filter(h=>h.firwoodEstate&&h.driveway).length>=10);
 assert.ok(p.frontages.some(a=>a.h.firwoodEstate&&a.visualWidth>a.width&&a.length>5));
 assert.ok(p.firwoodGroves.length>=10&&p.firwoodHedges.flat().length>60);
 assert.ok(p.muttonHedges.flat().length>35&&p.muttonHedges.flat().every(h=>h.height>2.2));
 assert.ok(p.houses.filter(h=>h.laneBungalow).every(h=>h.z<-84));
 assert.ok(p.bungalowGardens.length>=18&&p.bungalowWalls.length>=5);
 assert.ok(p.exitGarage.width>6&&p.exitGarage.depth>5);
 for(const run of [...p.firwoodHedges,...p.muttonHedges])for(const q of run)for(const side of [-1,1]){
  const x=q.x+q.nx*q.half*side,z=q.z+q.nz*q.half*side;
  assert.ok(p.samples.every(v=>Math.hypot(x-v.x,z-v.z)>v.w/2+.06),'tall hedge never invades racing road');
 }
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const stats=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 assert.ok(stats.parkedCarSlots.some(s=>s.exitGarage&&s.car==='tiguan'));
 assert.ok(stats.triangles<132000&&stats.draws<270);
});

test('Mutton Hall Hill uses original architecture and public Willow Close connection',()=>{
 const p=plan(), styles=p.houses.map(h=>h.hillStyle);
 assert.equal(styles.filter(s=>s==='mansard').length,3);
 for(const s of ['redDormer','crossGable','willow','hipFlats'])assert.ok(styles.includes(s));
 assert.ok(p.hillAprons.length>80);assert.ok(p.hillParking.length>=3);assert.ok(p.hillTrees.length>=2);assert.ok(p.hillFences.length>=12);
 assert.ok(p.branches.some(b=>b.name==='Willow Close'));
 for(const q of p.hillAprons.flat())assert.ok(p.samples.every(s=>Math.hypot(s.x-q.x,s.z-q.z)>s.w/2+.15));
});

test('A265 continues far beyond its diversion, with mapped frontages and a leafy verged extension',()=>{
 const p=plan(),west=p.branches.filter(b=>b.name==='A265 west');
 assert.ok(west.reduce((n,b)=>n+b.length,0)>430);
 assert.ok(p.westHomes.length>=40&&p.westTrees.length>=10&&p.westHedges.flat().length>=40&&p.westLamps.length>=8);
 assert.ok(p.westDrives.length>=4&&p.westGates.length>=2);
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const stats=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight),surface=heathfieldRoadSurfaceSampler(scene.children);
 for(const b of west)for(let d=5;d<b.length-5;d+=7){const x=b.x+b.tx*d,z=b.z+b.tz*d;assert.ok(Number.isFinite(surface(x,z)),'continued road surface');assert.ok(Math.abs(surface(x,z)-heathfieldElevation(x,z))<.4,'continuous scenic grade');}
 assert.equal(stats.closures,13);
 assert.ok(stats.triangles<132000&&stats.draws<270);
});

test('Firwood woodland approach retains mapped white villa, gated drive and open scenic fork',()=>{
 const p=plan();
 assert.ok(p.villa?.villa&&p.villa.style==='render'&&p.villa.walkway.drive);
 assert.ok(p.villa.x>-241&&p.villa.z<-98,'villa sits between northern road and right woodland path');
 assert.ok(p.woodlandApproachTrees.length>=15&&p.woodlandApproachTrees.every(g=>g.size>1.4));
 assert.ok(p.villaGate&&p.villaGate.width>=3.4&&p.villaWalls.length>=6);
 const clearance=q=>Math.min(...p.samples.map(s=>Math.hypot(s.x-q.x,s.z-q.z)-s.w/2),...p.branches.map(b=>{const d=Math.max(0,Math.min(b.length,(q.x-b.x)*b.tx+(q.z-b.z)*b.tz));return Math.hypot(q.x-b.x-b.tx*d,q.z-b.z-b.tz*d)-b.w/2}));
 for(const w of p.villaWalls)for(const q of [w.a,w.m,w.b])assert.ok(clearance(q)>.15);
 for(const side of [-1,1])assert.ok(clearance({x:p.villaGate.x+side*p.villaGate.tx*1.98,z:p.villaGate.z+side*p.villaGate.tz*1.98})>.15);
 const scene=new THREE.Scene(),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o};
 const stats=addHeathfieldScenery(THREE,scene,mesh,heathfieldFrame,heathfieldWidth,heathfieldElevation,heathfieldAlleyWeight);
 for(const side of [-1,1]){const fence=scene.getObjectByName('Heathfield wooded alley timber fence '+side),v=fence.geometry.attributes.position;for(let i=0;i<v.count;i+=2){const x=v.getX(i),z=v.getZ(i);for(const b of p.branches.filter(a=>a.junction==='alley')){const d=Math.max(0,Math.min(b.length,(x-b.x)*b.tx+(z-b.z)*b.tz));assert.ok(Math.hypot(x-b.x-b.tx*d,z-b.z-b.tz*d)>b.w/2+.10,'no fence across scenic fork');}}}
 assert.ok(stats.triangles<132000&&stats.draws<270);
});

test('Burwash Road east continues towards Old Heathfield beyond the closure without adding a lap route',()=>{
 const p=plan(),road=p.branches.filter(b=>b.name==='Burwash Road');assert.ok(p.eastLength>249);
 assert.ok(p.eastHomes.length>=5);assert.ok(p.eastTrees.length>=10);assert.ok(p.eastHedges.flat().length>=13);
 assert.ok(p.eastDrives.length>=2);assert.ok(p.eastLamps.length>=4);
 for(const h of p.eastHomes)for(const b of road){const u=Math.max(0,Math.min(b.length,(h.x-b.x)*b.tx+(h.z-b.z)*b.tz));const dx=h.x-b.x-b.tx*u,dz=h.z-b.z-b.tz*u;
 const c=Math.cos(h.yaw),s=Math.sin(h.yaw),gap=Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-h.width/2),Math.max(0,Math.abs(dx*s+dz*c)-h.depth/2));assert.ok(gap>b.w/2+.65)}
});

test('Mutton Hall Hill apartments have a deep landscaped setback and nose-out parked game cars',()=>{
 const p=plan(),blocks=p.houses.filter(h=>h.hillStyle==='mansard');
 assert.equal(blocks.length,3);assert.ok(blocks.every(h=>h.hillSetback>=1));
 assert.ok(p.hillVerge.length>=45);
 assert.equal(p.hillParking.filter(c=>c.hillApartment).length,4);
 const h=blocks.find(h=>h.x>25),park=p.hillParking.filter(c=>c.hillApartment&&Math.hypot(c.x-h.x,c.z-h.z)<14);
 assert.equal(park.length,3);
 assert.deepEqual(park.map(c=>c.color),['#414951','#b9bfc0','#a83e39']);
 for(const c of park){
  assert.ok(Math.cos(c.yaw-h.yaw)<-.99,'cars face the road, away from the apartment');
  assert.ok(p.hillAprons.some(a=>{const x=a.reduce((v,q)=>v+q.x,0)/4,z=a.reduce((v,q)=>v+q.z,0)/4;return Math.hypot(x-c.x,z-c.z)<1.1}),'each car parks on actual asphalt');
  assert.ok(p.samples.every(s=>Math.hypot(c.x-s.x,c.z-s.z)>s.w/2+2.6));
 }
 for(const q of p.hillVerge.flat())assert.ok(p.samples.every(s=>Math.hypot(s.x-q.x,s.z-q.z)>s.w/2+.75));
});

test('woodland garage is beyond the path exit, on the right opposite the homes',async()=>{
 const {HEATHFIELD_SECTIONS}=await import('./heathfield-route.js'),p=plan(),exit=heathfieldFrame(HEATHFIELD_SECTIONS.alleyExit);
 assert.ok(p.exitGarage.x>exit.p.x+5&&p.exitGarage.x<exit.p.x+20);
 assert.ok(p.exitGarage.z>exit.p.z+10);
 assert.ok(p.houses.some(h=>h.z<exit.p.z-8&&Math.abs(h.x-p.exitGarage.x)<6),'houses opposite the frontage');
});
