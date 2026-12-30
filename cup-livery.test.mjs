import assert from 'node:assert/strict';
import {MOTORWAY_VEHICLES,miniLivery,vehicleLiveryKey,rawVehicleFaces,motorwaySelection} from './vehicle-roster.js';
import {CHAMPION_GOLD,CHAMPION_INK,validSkin} from './champion-livery.js';
assert.equal(validSkin('fake'),'');assert.equal(validSkin('sunset-cup'),'sunset-cup');
const mini={roofColor:'#1467a9',stripeColor:'#ff1717'};
assert.deepEqual(miniLivery('mini',{...mini,skin:'sunset-cup'}),{...mini,skin:'sunset-cup'});
assert.deepEqual(miniLivery('mini',{...mini,skin:''}),mini);
assert.deepEqual(miniLivery('fiesta',{skin:'bogus'}),{});
assert.notEqual(vehicleLiveryKey('fiesta',{}),vehicleLiveryKey('fiesta',{skin:'sunset-cup'}));
assert.equal(motorwaySelection('original','#111111',{skin:'sunset-cup'}).skin,'sunset-cup');
function bounds(faces){let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const f of faces)for(const p of f.p)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i])}return [...min,...max]}
for(const v of MOTORWAY_VEHICLES){
 const stock=rawVehicleFaces(v.id,v.color,mini),livery=rawVehicleFaces(v.id,v.color,{...mini,skin:'sunset-cup'}),unlockedOff=rawVehicleFaces(v.id,v.color,{...mini,skin:''});
 assert.deepEqual(stock,unlockedOff);assert.deepEqual(bounds(stock),bounds(livery),v.id);assert(livery.filter(f=>f.c===CHAMPION_INK).length>50,v.id);assert(livery.filter(f=>f.c==='#ffe6a0').length>50,v.id);
 for(const team of ['#d82d38','#2678d9']){const f=rawVehicleFaces(v.id,team,{skin:'sunset-cup',teamSkin:true});assert(f.some(f=>f.c===CHAMPION_GOLD),v.id+' '+team);assert(f.some(f=>f.c===team)||f.some(f=>f.c.toLowerCase()===team.toLowerCase()),v.id+' team paint')}
}
console.log('PASS champion stripes for all 14 car models, unchanged geometry bounds and stock livery, team-safe football paint, original motorway fallback, Mini controls retained.');
