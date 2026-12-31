import assert from 'node:assert/strict';
import {worldCupSkinUnlock,nationForWorldCupSkin} from './world-cup-rewards.js';
import {MOTORWAY_VEHICLES,rawVehicleFaces,vehicleLiveryKey,miniLivery,motorwaySelection} from './vehicle-roster.js';
import {FOOTBALL_KIT_UNLOCK,FOOTBALL_KIT_COLOURS,validSkin,skinUnlockFor,footballKitPaint} from './champion-livery.js';
assert.equal(footballKitPaint('toString'),null);assert.equal(validSkin('fake'),'');assert.equal(skinUnlockFor('football-10'),'football-10');assert.equal(skinUnlockFor('sunset-cup'),'sunset-cup');
for(const [skin,color] of Object.entries(FOOTBALL_KIT_COLOURS)){
 assert.equal(skinUnlockFor(skin),worldCupSkinUnlock(skin)||FOOTBALL_KIT_UNLOCK);assert.equal(validSkin(skin),skin);
 assert.equal(miniLivery('mini',{skin,paintFinish:'metallic'}).skin,skin);assert.equal(motorwaySelection('original','#ffffff',{skin,paintFinish:'metallic'}).skin,skin);
 assert.notEqual(vehicleLiveryKey('fiesta',{skin}),vehicleLiveryKey('fiesta',{skin:'sunset-cup'}));
 for(const v of MOTORWAY_VEHICLES){
  const personal=rawVehicleFaces(v.id,'#654321',{skin}),team=rawVehicleFaces(v.id,color,{teamLivery:true,number:1,...(nationForWorldCupSkin(skin)?{teamKitId:nationForWorldCupSkin(skin)}:{})});
  assert.deepEqual(personal,team,v.id+' '+skin+' exact team #1 design');
  const metallic=rawVehicleFaces(v.id,'#654321',{skin,paintFinish:'metallic'});
  assert(metallic.some(f=>f.metallicPaint));assert(!metallic.some(f=>f.metallicPaint&&(f.footballPanel||f.footballNumber)));
  assert.deepEqual(metallic.map(({metallicPaint,...f})=>f),personal);
  const actualTeam=rawVehicleFaces(v.id,'#196de3',{teamLivery:true,number:2,skin,paintFinish:'metallic'});assert.deepEqual(actualTeam,rawVehicleFaces(v.id,'#196de3',{teamLivery:true,number:2}));
 }
}
console.log('PASS three plain Football kit IDs unlock via football-25, national kits via World Cup nation wins, exact team #1 geometry designs, metallic body-only, actual Football overrides personal kits and metallic finish.');
