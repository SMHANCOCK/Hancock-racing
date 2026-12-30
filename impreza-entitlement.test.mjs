import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const raw=await readFile(new URL('./secret-vehicle.js',import.meta.url),'utf8');
// The only dependency is account identity; isolate account state in unit tests.
const source=raw.replace("import {currentAccount} from './account-client.js?v=3';","const currentAccount=()=>null;");
const {canSelectVehicle,selectableVehicleId,revealVehicleTile,SECRET_VEHICLES}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const roster=['fiesta','aygo','impreza'],owner={unlocks:['circuit-wins-10']},aygoOwner={unlocks:['football-wins-5']};
test('Impreza is independently gated and existing Aygo award preserved',()=>{
 assert.equal(SECRET_VEHICLES.impreza,'circuit-wins-10');
 assert.equal(canSelectVehicle('impreza',null),false);
 assert.equal(canSelectVehicle('impreza',aygoOwner),false);
 assert.equal(canSelectVehicle('impreza',owner),true);
 assert.equal(canSelectVehicle('aygo',owner),false);
 assert.equal(canSelectVehicle('aygo',aygoOwner),true);
 assert.equal(selectableVehicleId('impreza',roster,'fiesta',null),'fiesta');
 assert.equal(selectableVehicleId('impreza',roster,'fiesta',owner),'impreza');
});
test('tile is hidden, disabled, restored on ownership then hidden on logout',()=>{
 const tile={dataset:{vehicle:'impreza'},style:{removeProperty(prop){delete this[prop]}}};
 assert.equal(revealVehicleTile(tile,false,null),false);assert.equal(tile.hidden,true);assert.equal(tile.disabled,true);assert.equal(tile.style.display,'none');
 assert.equal(revealVehicleTile(tile,false,owner),true);assert.equal(tile.hidden,false);assert.equal(tile.disabled,false);assert.equal(tile.style.display,undefined);
 assert.equal(revealVehicleTile(tile,true,owner),false);assert.equal(revealVehicleTile(tile,false,null),false);
});
