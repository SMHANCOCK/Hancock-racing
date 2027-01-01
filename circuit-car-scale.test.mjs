import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('index.html','utf8'),part=source.slice(source.indexOf('const CIRCUIT_VISUAL_CAR_SCALE='),source.indexOf('function refreshGarageButton()'));
const make=()=>({group:{scale:{value:1,setScalar(n){this.value=n}}},vfxAxle:{half:1,rear:2}});
const fakeGroup=function(){this.add=()=>{};this.scale={value:1,setScalar(n){this.value=n}}};
const tracked=[];const ctx={circuitContactShadows:{track:(g,w,d)=>tracked.push({g,w,d})},THREE:{Group:fakeGroup,Mesh:function(){this.rotation={};this.position={set(){}}},ConeGeometry:function(){}},scene:{add(){}},originalKart:make,createVehicleVisual:(T,id)=>id==='invalid'?null:{geometry:{boundingBox:{min:{x:-1,z:-2},max:{x:1,z:2}}}},mat(){},vehicleInfo:()=>({length:4})};
vm.createContext(ctx);vm.runInContext(part,ctx);
for(const id of ['original','fiesta','invalid']){
 const race=ctx.kart('#fff',id,{},true),garage=ctx.kart('#fff',id,{},false);
 assert.equal(race.group.scale.value,1.155);assert.equal(garage.group.scale.value,1);
 assert.ok(Math.abs(race.vfxAxle.half/garage.vfxAxle.half-1.155)<1e-12);
 assert.ok(Math.abs(race.vfxAxle.rear/garage.vfxAxle.rear-1.155)<1e-12);
}
assert.equal(tracked.length,3);assert.ok(tracked.every(v=>v.w>0&&v.d>0));
assert.match(source,/const player=\{\.\.\.kart\(/);assert.match(source,/ais\.push\(\{\.\.\.kart\(/);assert.match(source,/spawn:\(p,slot\)=>\{const v=kart\(/);
assert.match(source,/preview=kart\(draft.color,draft.id,draft,false\)/);assert.match(source,/const car=kart\(color,v.id,livery,false\)/);
