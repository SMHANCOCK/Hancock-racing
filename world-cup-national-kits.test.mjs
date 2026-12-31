import assert from 'node:assert/strict';
import test from 'node:test';
import {MOTORWAY_VEHICLES,rawVehicleFaces} from './vehicle-roster.js';
import {WORLD_CUP_NATIONAL_PAINTS,WORLD_CUP_KIT_GRAPHICS,ENGLAND_BUILD_PAINT,footballKitStyle,FOOTBALL_INK,FOOTBALL_WHITE} from './football-team-livery.js';
const bounds=faces=>{let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const f of faces)for(const p of f.p)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i])}return [...min,...max]};
const tris=faces=>faces.reduce((sum,f)=>sum+Math.max(0,f.p.length-2),0);
const signature=f=>JSON.stringify([f.c,f.p,f.group]);
test('seven national World Cup kits on every car, numbers and non-paint materials intact',()=>{
 assert.equal(Object.keys(WORLD_CUP_NATIONAL_PAINTS).length,7);
 for(const [id,paint] of Object.entries(WORLD_CUP_NATIONAL_PAINTS)){
  assert.equal(footballKitStyle(paint),id);assert.equal(footballKitStyle('#ffffff',id),id);
  for(const v of MOTORWAY_VEHICLES){
   const stock=rawVehicleFaces(v.id,paint,{roofColor:paint,stripeColor:paint,paintFinish:'metallic'}),a=bounds(stock);
   for(const number of [1,2]){
    const kit=rawVehicleFaces(v.id,paint,{teamLivery:true,teamKitId:id,number,skin:'sunset-cup'});
    const graphics=kit.filter(f=>f.footballKitStyle===id);
    for(const color of WORLD_CUP_KIT_GRAPHICS[id])assert.ok(graphics.some(f=>f.c===color),v.id+' '+id+' missing '+color);
    assert.ok(graphics.length>10,v.id+' '+id+' decorative body panels');
    assert.ok(kit.some(f=>f.footballNumber===number&&f.c===FOOTBALL_INK),v.id+' '+id+' readable number');
    assert.ok(kit.some(f=>f.footballNumber===number&&f.c===FOOTBALL_WHITE),'white number roundel');
    assert.ok(!kit.some(f=>f.c===ENGLAND_BUILD_PAINT),v.id+' no paint marker');
    const b=bounds(kit);for(const i of [0,2,3,5])assert.ok(Math.abs(b[i]-a[i])<.014,v.id+' bounds '+id);
    assert.ok(b[4]-a[4]<.014);
    assert.ok(tris(kit)<tris(stock)*1.85+850,v.id+' bounded decorative geometry '+id);
    const known=new Set(kit.map(signature));for(const f of stock)if(f.group)assert.ok(known.has(signature(f)),v.id+' '+id+' wheel retained');
   }
  }
 }
});
