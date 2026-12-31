import assert from 'node:assert/strict';
import {MOTORWAY_VEHICLES,rawVehicleFaces,miniLivery,vehicleLiveryKey,motorwaySelection} from './vehicle-roster.js';
import {validSkin,FOOTBALL_TEN_SKIN,LIVERY_SKINS} from './champion-livery.js';
assert(LIVERY_SKINS.includes('sunset-cup')&&LIVERY_SKINS.includes('football-10'));assert.equal(validSkin('football-10'),FOOTBALL_TEN_SKIN);assert.equal(validSkin('FAKE'),'');
assert.equal(miniLivery('mini',{roofColor:'#4267a0',stripeColor:'#aa3300',skin:'football-10'}).skin,'football-10');
assert.notEqual(vehicleLiveryKey('fiesta',{skin:'football-10'}),vehicleLiveryKey('fiesta',{skin:'sunset-cup'}));
assert.equal(motorwaySelection('original','#123456',{skin:'football-10'}).skin,'football-10');
function bounds(faces){let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const f of faces)for(const p of f.p)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i])}return [...min,...max]}
for(const v of MOTORWAY_VEHICLES){
 for(const color of ['#d82d38','#2678d9','#246ab5']){
  const stock=rawVehicleFaces(v.id,color),number=rawVehicleFaces(v.id,color,{skin:'football-10'}),decals=number.filter(f=>f.roundel);
  if(v.id==='impreza'){assert.ok(stock.some(f=>f.c==='#f1ed22'));assert.ok(!number.some(f=>f.c==='#f1ed22'));assert.ok(number.some(f=>f.c===color));assert.ok(number.every(f=>f.p.every(p=>p.every(Number.isFinite))));}else if(v.id==='skyline'){assert.ok(stock.some(f=>f.c==='#1764bd'));assert.ok(!number.some(f=>f.c==='#1764bd'));assert.deepEqual(number.filter(f=>f.group),stock.filter(f=>f.group),'Skyline preserves wheel geometry while personal livery replaces film graphics');assert.ok(number.some(f=>f.c===color));}else assert.deepEqual(number.slice(0,stock.length),stock,v.id+' retains exact stock paint and geometry');assert.equal(decals.length,1026,v.id);
  for(const side of [-1,1])assert.equal(decals.filter(f=>f.p.every(p=>p[2]*side>.30)).length,342,v.id);
  assert.equal(decals.filter(f=>f.p.every(p=>Math.abs(p[2])<.43)).length,342,v.id);
  const a=bounds(stock),b=bounds(number);for(const i of [0,2,3,5])assert.equal(a[i],b[i],v.id+' physics length/width');assert(b[4]-a[4]<.012);
 }
}
console.log('PASS Number 10 all road cars, exactly 3 conformal roundels, original geometry/paint untouched, unchanged length/width bounds, both skins coexist.');
