import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD_CUP_ONLINE_CHAMPION,WORLD_CUP_UNLOCKS} from './world-cup-rewards.js';
import {grantLocalWorldCupReward,localWorldCupUnlocks,hasCosmeticUnlock} from './world-cup-local.js';
import {ONLINE_CHAMPION_SKIN,ONLINE_CHAMPION_BODY,ONLINE_CHAMPION_GOLD,ONLINE_CHAMPION_BUILD_PAINT,validSkin,skinUnlockFor} from './champion-livery.js';
import {MOTORWAY_VEHICLES,rawVehicleFaces} from './vehicle-roster.js';
import {permittedSkin,authenticatedRegistration} from './online-relay/account-membership.js';
const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
test('solo wins, guest and forged local record never unlock online-only World Cup Elite',()=>{
 const account={id:'test',unlocks:[]},skin=WORLD_CUP_ONLINE_CHAMPION;
 assert.equal(skin,ONLINE_CHAMPION_SKIN);assert.equal(validSkin(skin),skin);assert.equal(skinUnlockFor(skin),skin);
 assert.ok(!WORLD_CUP_UNLOCKS.includes(skin));
 const earned=grantLocalWorldCupReward({nation:'england',complete:true,won:true},account).earned;
 assert.ok(earned.includes('world-cup-gold'));assert.ok(earned.includes('world-cup-nation-england'));assert.ok(!earned.includes(skin));
 storage.set('hancock-world-cup-local-v1:test:unlocks',JSON.stringify([...earned,skin]));
 assert.ok(!localWorldCupUnlocks(account).includes(skin));assert.equal(hasCosmeticUnlock(skin,true,account),false);assert.equal(hasCosmeticUnlock(skin,true,null),false);
 assert.equal(permittedSkin(skin,account,'mini'),'');assert.equal(authenticatedRegistration({car:'mini',skin,unlocks:[skin]},account).skin,'');
 const winner={id:'test',unlocks:[skin]};assert.equal(hasCosmeticUnlock(skin,false,winner),true);assert.equal(permittedSkin(skin,winner,'mini'),skin);assert.equal(authenticatedRegistration({car:'mini',skin},winner).skin,skin);
});
test('gold body with black stripes and stars on every road-car mesh; actual team kits override it',()=>{
 for(const v of MOTORWAY_VEHICLES){
  const stock=rawVehicleFaces(v.id,v.color),a=rawVehicleFaces(v.id,v.color,{skin:ONLINE_CHAMPION_SKIN,paintFinish:'gold'}),graph=a.filter(f=>f.worldCupChampionGraphic);
  assert.ok(!graph.some(f=>f.worldCupChampionGraphic==='trophy'),v.id+' no trophy decals');
  assert.ok(graph.some(f=>f.worldCupChampionGraphic==='star'),v.id);assert.ok(graph.some(f=>f.worldCupChampionGraphic==='stripe'),v.id);
  assert.ok(a.some(f=>f.c===ONLINE_CHAMPION_BODY),v.id+' gold shell');assert.ok(!a.some(f=>f.c===ONLINE_CHAMPION_BUILD_PAINT),v.id+' no marker leaked');
  const known=new Set(a.map(f=>JSON.stringify([f.p,f.group])));for(const f of stock)if(f.group)assert.ok(known.has(JSON.stringify([f.p,f.group])),v.id+' wheel geometry unchanged');for(const f of a)if(f.group)assert.ok(Math.max(...f.c.slice(1).match(/../g).map(x=>parseInt(x,16)))<=45,v.id+' black alloys');
  assert.ok(a.length<stock.length*1.65+500,v.id+' bounded native geometry');
  const team={teamLivery:true,teamKitId:'england',number:1};assert.deepEqual(rawVehicleFaces(v.id,'#ffffff',{...team,skin:ONLINE_CHAMPION_SKIN}),rawVehicleFaces(v.id,'#ffffff',team),v.id+' team override');
 }
});
