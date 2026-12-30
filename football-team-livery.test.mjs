import assert from 'node:assert/strict';
import {MOTORWAY_VEHICLES,rawVehicleFaces} from './vehicle-roster.js';
import {FOOTBALL_WHITE,FOOTBALL_INK,footballNumber} from './football-team-livery.js';
import {FOOTBALL_TEAM_PALETTE,teamColour} from './online-relay/football-engine.js';
assert.equal(footballNumber(2),2);assert.equal(footballNumber('2'),1);
assert.equal(teamColour('red',{red:'yellow',blue:'blue'}),FOOTBALL_TEAM_PALETTE.yellow);
function bounds(faces){let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const f of faces)for(const p of f.p)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i])}return [...min,...max]}
for(const v of MOTORWAY_VEHICLES)for(const paint of [FOOTBALL_TEAM_PALETTE.red,FOOTBALL_TEAM_PALETTE.blue,FOOTBALL_TEAM_PALETTE.yellow])for(const number of [1,2]){
 const stock=rawVehicleFaces(v.id,paint,{roofColor:paint,stripeColor:paint}),kit=rawVehicleFaces(v.id,paint,{teamLivery:true,number,skin:'sunset-cup'}),kit2=rawVehicleFaces(v.id,paint,{teamLivery:true,number,skin:'football-10'});
 assert.deepEqual(kit,kit2,v.id+' personal reward overridden');const decals=kit.filter(f=>f.footballNumber===number);assert(decals.length>650,v.id+' number decals');
 assert(decals.some(f=>f.c===FOOTBALL_INK)&&decals.some(f=>f.c===FOOTBALL_WHITE));
 assert(kit.filter(f=>f.footballPanel).length>40,v.id+' white panels');
 assert(kit.some(f=>f.c===paint),v.id+' team colour retained');
 const a=bounds(stock),b=bounds(kit);for(const i of [0,2,3,5])assert(Math.abs(a[i]-b[i])<1e-6,v.id+' collision bounds '+i);assert(b[4]-a[4]<.013,v.id+' roof decal only');
}
console.log('PASS standard Football kits for all cars × red/blue/yellow × #1/#2, exact length/width retained, white panels and number roundels, personal reward overridden only in kit.');
