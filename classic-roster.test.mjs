import {ROAD_WORLD_SCALE,vehicleWorldScale} from './vehicle-scale.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const THREE=await import(process.env.THREE_MODULE||'./three.module.js');
import {VEHICLE_ROSTER,vehicleInfo,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
import {Room as LAN} from './garage-transport.js';
import {Room as ONLINE} from './online-relay/room-state.js';
import {sampleSharedTraffic} from './motorway-shared.js';
const specs={
 mx5:{color:'#c42128',length:3.98,width:1.68,wb:2.27,height:1.22,details:['#080c0e','#f0c579','#b32635','#bfc8ca','#435b65']},
 mini:{color:'#e5d9b9',length:3.05,width:1.41,wb:2.04,height:1.38,details:['#d2d6d0','#dce0db','#c88447','#d5d9d3','#a72c35']},
 clio:{color:'#1e3e63',length:3.712,width:1.64,wb:2.47,height:1.42,details:['#e5dbc0','#d5dddc','#b79b50','#dac16f','#a82732']}
};
const reflect=(p,m=false)=>p.map(([x,y,z])=>[x,y,m?-z:z].map(n=>Math.abs(n)<1e-8?'0.00000000':n.toFixed(8)).join(',')).sort().join(';');
assert.equal(VEHICLE_ROSTER.length,31);
for(const [id,d] of Object.entries(specs)){
 const car=vehicleInfo(id),repaint='#879dc2',f=rawVehicleFaces(id),r=rawVehicleFaces(id,repaint);
 assert.equal(car.color,d.color);assert.equal(car.length,d.length);assert.equal(VEHICLE_ROSTER.filter(v=>v.id===id).length,1);
 assert.ok(f.length>2500&&f.length<(id==='mini'||id==='clio'?4500:4100),id+' mesh budgets '+f.length);assert.equal(f.length,r.length);
 assert.ok(f.every(q=>q.p.flat().every(Number.isFinite)&&/^#[a-f0-9]{6}$/i.test(q.c)));
 assert.ok(f.filter(q=>q.c===d.color).length>400);
 for(let i=0;i<f.length;i++){assert.deepEqual(f[i].p,r[i].p);if(f[i].c===car.color)assert.equal(r[i].c,repaint)}
 for(const col of d.details)assert.ok(f.some(q=>q.c===col),id+' missing detail '+col);
 for(const [faces,color] of [[f,car.color],[r,repaint]]){
  const keys=new Set(faces.map(q=>q.c+'|'+reflect(q.p)));
  const body=faces.filter(q=>q.c===color&&q.p.every(([x,y,z])=>Math.abs(x)<d.length*.30&&y>.28&&y<.76&&Math.abs(z)>d.width*.30));
  assert.ok(body.length>40,id+' not enough checked painted faces');
  for(const q of body)assert.ok(keys.has(color+'|'+reflect(q.p,true)),id+' asymmetric side paint');
 }
 const centers=[...new Set(f.filter(q=>q.group).map(q=>q.group.center[0]))].sort((a,b)=>a-b);assert.deepEqual(centers,[-d.wb/2,d.wb/2]);
 assert.equal(new Set(f.filter(q=>q.group).map(q=>JSON.stringify(q.group.center))).size,4);
 const model=createVehicleVisual(THREE,id),s=model.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(ROAD_WORLD_SCALE/vehicleWorldScale(id));
 assert.ok(s.x>d.width*.80&&s.x<d.width*.89+.35,id+' width '+s.x);
 assert.ok(s.z>d.length*.86&&s.z<d.length*.89+.16,id+' length '+s.z);
 assert.ok(s.y>(d.height-.09)*.89&&s.y<(d.height+.10)*.89,id+' height '+s.y);
 assert.ok(model.userData.triangleCount<(id==='mini'||id==='clio'?8500:8200));
 for(const Room of [LAN,ONLINE]){
  const room=new Room('ABCD2345',()=>1000,{track:'sunset',laps:1,mode:Room===ONLINE?'online':'lan',maxPlayers:4});
  room.register('host',{name:'Host',car:id,color:car.color},true);
  room.register('guest',{name:'Guest',car:'focus',color:'#18242f'});
  const loadout=room.act('guest','loadout',{car:id,color:repaint});
  assert.equal(loadout.players.find(p=>p.id===loadout.you).car,id);
  for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
  assert.equal(room.act('host','start').players.filter(p=>p.car===id).length,2);
 }
 let samples=0;for(let seed=1;seed<=20;seed++)for(let i=1;i<=30;i++)samples+=sampleSharedTraffic(seed,i*10,i*320,95,470,true).filter(v=>v.modelId===id).length;
 assert.ok(samples>10,id+' not seen in shared motorway traffic');
 console.log('PASS',id,{triangles:model.userData.triangleCount,bounds:s.toArray()});
}
// Distinct inlaid Williams scoop: dark vent behind raised blue lip,
 // broad eight-spoke gold wheels, and large wraparound red rear lenses.
const clio=rawVehicleFaces('clio'),clioPaint=vehicleInfo('clio').color;
const hoodVent=clio.filter(q=>q.c==='#17232b'&&q.p.every(([x,y,z])=>x>=1.025&&x<=1.151&&y>.78&&y<.91&&Math.abs(z)<.2));
assert.ok(hoodVent.length>=2);
const lipPts=clio.filter(q=>q.c===clioPaint).flatMap(q=>q.p).filter(([x,y,z])=>x>1.14&&x<1.16&&Math.abs(z)<.16);
const ventTop=Math.max(...hoodVent.flatMap(q=>q.p.map(p=>p[1])));
assert.ok(Math.max(...lipPts.map(p=>p[1]))>ventTop+.025,'raised bonnet lip');
for(const ax of [-1.235,1.235])for(const side of [-1,1]){
 const gold=clio.filter(q=>q.group?.center[0]===ax&&q.group.s===side&&q.c==='#dac16f');
 assert.equal(gold.length,24,'three highlighted surfaces per eight Speedline spokes');
}
assert.ok(clio.filter(q=>q.c==='#a82732'&&q.p.every(([x,y,z])=>x< -1.65&&Math.abs(z)>.39)).length>=10);
// Side windows retain one colour per pane and an even upper seal across
// the B-pillar; no rounded opposing corners creating a body-colour notch.
for(const side of [-1,1]){
 const glassPts=clio.filter(q=>q.c==='#435b65'&&q.p.every(([x,y,z])=>x>=-.357&&x<.87&&z*side>.57)).flatMap(q=>q.p);
 assert.ok(glassPts.some(([x,y])=>x<-.32&&y>1.28),'front window reaches the B-pillar');
 const rearPts=clio.filter(q=>q.c==='#344b55'&&q.p.every(([x,y,z])=>x<-.42&&z*side>.55)).flatMap(q=>q.p);
 assert.ok(rearPts.some(([x,y])=>x>-.46&&y>1.28),'rear quarter glass reaches the B-pillar');
}
const road=readFileSync('motorway-mayhem.html','utf8');for(const id of Object.keys(specs))assert.match(road,new RegExp("const garageRoadModels=\\[[^\\]]*'"+id+"'"));
for(const page of ['index.html','motorway-mayhem.html'])assert.ok(readFileSync(page,'utf8').includes('vehicle-roster.js?v=43'));
console.log('All three revised models share the existing garage and traffic roster.');
