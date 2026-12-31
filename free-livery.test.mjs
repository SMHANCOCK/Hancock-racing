import test from 'node:test';
import assert from 'node:assert/strict';
import {FREE_VEHICLE_LIVERIES,freeVehicleSkinAllowed} from './vehicle-exclusive-livery.js';
import {validSkin,skinUnlockFor} from './champion-livery.js';
import {ownedSkin,GARAGE_LIVERIES} from './cup-livery-ui.js';
import {permittedSkin} from './online-relay/account-membership.js';
import {rawVehicleFaces,vehicleInfo,miniLivery} from './vehicle-roster.js';
function hash(value){return JSON.stringify(value)}
test('reference liveries are freely selectable on only their intended cars, including signed-out and online players',()=>{
 for(const [skin,id] of Object.entries(FREE_VEHICLE_LIVERIES)){
  assert.equal(validSkin(skin),skin);assert.equal(skinUnlockFor(skin),'');
  assert.ok(freeVehicleSkinAllowed(skin,id));assert.equal(ownedSkin(skin,id,false),skin);assert.equal(permittedSkin(skin,null,id),skin);
  assert.equal(ownedSkin(skin,'mx5',true),'');assert.equal(permittedSkin(skin,null,'mx5'),'');assert.ok(!miniLivery('mx5',{skin}).skin);
  const l=GARAGE_LIVERIES.find(l=>l.id===skin);assert.equal(l.vehicle,id);assert.ok(!l.unlock);
  assert.equal(hash(rawVehicleFaces('mx5','#e83451',{skin})),hash(rawVehicleFaces('mx5','#e83451')));
  assert.notEqual(hash(rawVehicleFaces(id,vehicleInfo(id).color,{skin})),hash(rawVehicleFaces(id,vehicleInfo(id).color)));
  const team={teamLivery:true,teamKitId:'england',number:2};
  assert.equal(hash(rawVehicleFaces(id,'#ffffff',{...team,skin})),hash(rawVehicleFaces(id,'#ffffff',team)));
 }
});
