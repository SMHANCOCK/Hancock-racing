import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {VEHICLE_ROSTER,vehicleInfo,miniLivery,vehicleLiveryKey,rawVehicleFaces,createVehicleVisual} from './vehicle-roster.js';
import {Room as LAN} from './garage-transport.js';
import {Room as ONLINE} from './online-relay/room-state.js';
import {sampleSharedTraffic} from './motorway-shared.js';
const THREE=await import(process.env.THREE_MODULE||'./three.module.js');
const white={roofColor:'#ffffff',stripeColor:'#ffffff'},custom={roofColor:'#112233',stripeColor:'#ddbb44'},red='#cc2222';
assert.deepEqual(miniLivery('mini'),white);
assert.deepEqual(miniLivery('mini',{roofColor:'invalid',stripeColor:3}),white);
assert.deepEqual(miniLivery('mx5',custom),{});
assert.notEqual(vehicleLiveryKey('mini',custom),vehicleLiveryKey('mini',white));
const plain=rawVehicleFaces('mini',red),changed=rawVehicleFaces('mini',red,custom);
assert.equal(plain.length,changed.length);
const roof=[],stripes=[];
for(let i=0;i<plain.length;i++){
 assert.deepEqual(plain[i].p,changed[i].p);
 if(plain[i].c===white.roofColor&&changed[i].c===custom.roofColor){roof.push(changed[i]);assert.ok(changed[i].p.every(p=>p[1]>1.15))}
 else if(plain[i].c===white.stripeColor&&changed[i].c===custom.stripeColor){stripes.push(changed[i]);assert.ok(changed[i].p.every(p=>p[0]>.80&&p[1]>.55&&p[1]<.86))}
 else assert.equal(plain[i].c,changed[i].c);
}
assert.ok(roof.length>30);assert.ok(stripes.length>10);
// The green reference has eight thick rounded Minilite spokes, four
// polished wheel nuts and an inset barrel. Wheel face stays inside tire.
const miniGroups=[...new Set(plain.filter(f=>f.group).map(f=>JSON.stringify(f.group)))];
assert.equal(miniGroups.length,4);
for(const g of miniGroups){
 const f=plain.filter(q=>q.group&&JSON.stringify(q.group)===g),z=Math.abs(f[0].group.center[2]);
 assert.equal(f.filter(q=>q.c==='#d5d9d3').length,48);
 assert.equal(f.filter(q=>q.c==='#b4bfbe').length,32);
 assert.equal(f.filter(q=>q.c==='#dce2df').length,4);
 assert.ok(f.every(q=>q.p.every(p=>Math.abs(p[2])<=z+1e-9)));
}
assert.deepEqual([...new Set(plain.filter(q=>q.c==='#b7c8cc').map(q=>Math.round(q.p[0][2]*1000)))].sort((a,b)=>a-b),[-276,-92,92,276]);

// Front and rear windscreen pillars must repaint with the body, not roof/chrome.
const upper=plain.filter(f=>f.p.every(([x,y,z])=>y>.91&&Math.abs(z)>.34&&Math.abs(x)>.43));
assert.ok(upper.some(f=>f.c===red));
assert.ok(!upper.some(f=>['#b9c3c5','#d5dddc'].includes(f.c)));
const charcoal=rawVehicleFaces('mini','#262f39',custom);
for(let i=0;i<plain.length;i++)if(plain[i].c===red&&plain[i].p.every(([x,y,z])=>y>.91&&Math.abs(z)>.34&&Math.abs(x)>.43))assert.equal(charcoal[i].c,'#262f39');

const separate=rawVehicleFaces('mini',red,{roofColor:custom.roofColor,stripeColor:white.stripeColor});
assert.ok(separate.some(f=>f.c===custom.roofColor));assert.ok(!separate.some(f=>f.c===custom.stripeColor));
const mr2=rawVehicleFaces('mr2'),bounds=createVehicleVisual(THREE,'mr2').geometry.boundingBox;
assert.equal(vehicleInfo('mr2').length,4.17);assert.equal(vehicleInfo('mr2').color,'#cc2929');
assert.ok(mr2.length>2500&&mr2.length<4500);assert.ok(mr2.every(f=>f.p.flat().every(Number.isFinite)));
for(const c of ['#c42c3e','#df8f43','#080d11','#15242c','#b5bfc2','#bfc8ca'])assert.ok(mr2.some(f=>f.c===c),c);
assert.ok(bounds.max.z-bounds.min.z>3.55&&bounds.max.y>1.05&&bounds.max.y<1.18);
// SW20 recessed back glass and visible engine-deck slats.
assert.ok(mr2.filter(f=>f.c==='#344b55'&&f.p.every(([x,y,z])=>x<-.50&&x>-.88&&y>.82)).length>=8);
assert.ok(mr2.filter(f=>f.c==='#202b31'&&f.p.every(([x,y,z])=>x<-0.80&&x>-1.48&&y>.78&&y<.90)).length>=20);
assert.ok(createVehicleVisual(THREE,'mr2').userData.triangleCount<8300);

assert.equal(new Set(mr2.filter(f=>f.group).map(f=>JSON.stringify(f.group.center))).size,4);
const model=createVehicleVisual(THREE,'mini',red,custom);assert.ok(model.userData.triangleCount<8500);
for(const Room of [LAN,ONLINE]){
 const room=new Room('ABCD2345',()=>1000,{track:'sunset',laps:1,mode:Room===ONLINE?'online':'lan',maxPlayers:4});
 room.register('host',{name:'Host',car:'mini',color:red,...custom},true);
 const joined=room.register('guest',{name:'Guest',car:'mr2',color:'#246bb4'});
 assert.equal(joined.players[0].roofColor,custom.roofColor);assert.equal(joined.players[0].stripeColor,custom.stripeColor);
 const loaded=room.act('guest','loadout',{car:'mini',color:'#184d35',roofColor:'#101010',stripeColor:'#cccccc'});
 assert.equal(loaded.players.find(p=>p.id===loaded.you).roofColor,'#101010');
 assert.equal(loaded.players.find(p=>p.id===loaded.you).stripeColor,'#cccccc');
 room.act('guest','loadout',{car:'mr2',color:'#246bb4'});
 assert.equal(room.snapshot('host').players[1].roofColor,undefined);
 for(const key of ['host','guest'])room.act(key,'ready',{ready:true,track:'sunset',laps:1});
 const race=room.act('host','start');assert.equal(race.players[0].roofColor,custom.roofColor);assert.equal(race.players[1].car,'mr2');
}
let total=0;for(let seed=1;seed<20;seed++)for(let i=1;i<30;i++)total+=sampleSharedTraffic(seed,i*10,i*320,95,470,true).filter(v=>v.modelId==='mr2').length;assert.ok(total>10);
for(const file of ['index.html','motorway-mayhem.html']){
 const page=readFileSync(file,'utf8');for(const id of ['garageRoofPaint','garageStripePaint'])assert.ok(page.includes(id));assert.match(page,/vehicleLiveryKey\(draft.id,draft\)/);assert.ok(page.includes('vehicle-roster.js?v=31'));
}
console.log('Mini independent paints, local/LAN/online loadout compatibility, MR2 geometry and traffic all pass.',{roofFaces:roof.length,stripeFaces:stripes.length,mr2Triangles:createVehicleVisual(THREE,'mr2').userData.triangleCount});
