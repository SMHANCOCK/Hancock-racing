import {ROAD_WORLD_SCALE,vehicleWorldScale} from './vehicle-scale.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {vehicleInfo,rawVehicleFaces,createVehicleVisual,VEHICLE_ROSTER,MOTORWAY_VEHICLES} from './vehicle-roster.js';
import {CHAMPION_SKIN,ONLINE_CHAMPION_SKIN,ONLINE_CHAMPION_BODY} from './champion-livery.js';
import {readFileSync} from 'node:fs';
test('2002 Ferrari Enzo original owner-manual geometry and 3D budget',()=>{
 const v=vehicleInfo('enzo');assert.equal(v.name,'Ferrari Enzo (2002)');assert.equal(v.color,'#d5222c');assert.ok(VEHICLE_ROSTER.includes(v));assert.ok(MOTORWAY_VEHICLES.includes(v));assert.ok(v.thumb.startsWith('data:image/svg+xml,'));
 const f=rawVehicleFaces('enzo');const groups=[...new Set(f.flatMap(p=>p.group?[p.group]:[]))];assert.equal(groups.length,4);
 const ax=[...new Set(groups.map(p=>p.center[0]))].sort((a,b)=>a-b);
 assert.ok(Math.abs(ax[1]-ax[0]-2.650)<.0001);const y=Math.max(...f.flatMap(p=>p.p.map(q=>q[1])));assert.ok(Math.abs(y-1.147)<.0001);
 const m=createVehicleVisual(THREE,'enzo',undefined,{}, {animateWheels:true});assert.ok(m.userData.triangleCount>=8000&&m.userData.triangleCount<=8500);
 const b=m.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(ROAD_WORLD_SCALE/vehicleWorldScale('enzo')).toArray();assert.ok(Math.abs(b[0]-1.81026)<.002);assert.ok(Math.abs(b[2]-4.27645)<.002);
 assert.ok(Object.keys(m.geometry.attributes).some(k=>/wheel/i.test(k)));
});
test('Enzo repaint, sculpted grilles, wheels and reward/team liveries retain native details',()=>{
 const f=rawVehicleFaces('enzo','#328ca6');assert.ok(f.filter(a=>a.c==='#328ca6').length>1000);
 for(const c of ['#405662','#384a53','#10161b','#a6192d','#c2cbd1','#d5bb49'])assert.ok(f.some(a=>a.c===c),c);
 const base=rawVehicleFaces('enzo'),gold=rawVehicleFaces('enzo',undefined,{skin:ONLINE_CHAMPION_SKIN,paintFinish:'gold'});
 assert.ok(gold.some(f=>f.c===ONLINE_CHAMPION_BODY));assert.ok(gold.some(f=>f.worldCupChampionGraphic==='star'));
 const team={teamLivery:true,teamKitId:'england',number:1};
 assert.deepEqual(rawVehicleFaces('enzo','#ffffff',{...team,skin:ONLINE_CHAMPION_SKIN}),rawVehicleFaces('enzo','#ffffff',team));
 assert.ok(rawVehicleFaces('enzo',undefined,{skin:CHAMPION_SKIN}).length>=base.length);
 assert.ok(readFileSync(new URL('./garage-ferrari-badge.svg',import.meta.url),'utf-8').includes('<svg'));
});
