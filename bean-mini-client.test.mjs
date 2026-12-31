import {readFile} from 'node:fs/promises';import assert from 'node:assert/strict';import test from 'node:test';
let raw=await readFile(new URL('./cup-livery-ui.js',import.meta.url),'utf8');
// Exercise exact client entitlement and persistence with controlled account and registry stubs.
const stub=`
const CHAMPION_SKIN='sunset-cup',FOOTBALL_TEN_SKIN='football-10',FOOTBALL_KIT_UNLOCK='football-25';
const WORLD_CUP_ONLINE_CHAMPION='world-cup-online-champion',WORLD_CUP_NATION_PAINTS={},worldCupNationName=v=>v,worldCupNationUnlock=v=>v,hasCosmeticUnlock=v=>globalThis.beanTestAccount?.unlocks.includes(v),localWorldCupUnlocks=()=>[],localWorldCupGarage=()=>({}),rememberLocalWorldCupGarage=()=>{};
const validSkin=v=>typeof v==='string'?v:'',skinUnlockFor=v=>v;
const isFreeVehicleSkin=()=>false,freeVehicleSkinAllowed=()=>false;
const currentAccount=()=>globalThis.beanTestAccount,saveAccountProfile=p=>globalThis.beanTestSaved.push(p);
const ownedPaintFinish=()=> 'standard',canSelectVehicle=()=>true,selectableVehicleId=v=>v,revealVehicleTile=()=>true;
const VEHICLE_ROSTER=[{id:'mini'},{id:'fiesta'}],vehicleInfo=id=>({color:'#dddddd'}),validPaint=(v,f)=>v||f,miniLivery=(id,source)=>({...source});`;
const source=raw.replace(/^import .*;\n/gm,'').replace(/^export function installCupSkinControl/,'export function installCupSkinControl');
const m=await import('data:text/javascript;base64,'+Buffer.from(stub+source).toString('base64'));
test('Bean only owned on Mini and persists no stale Bean when switching car',()=>{
 globalThis.beanTestAccount={id:'owner',unlocks:['mr-bean-mini'],garage:{car:'fiesta',skin:'mr-bean-mini'}};
 globalThis.beanTestSaved=[];
 assert.equal(m.ownedSkin('mr-bean-mini','mini'),'mr-bean-mini');
 assert.equal(m.ownedSkin('mr-bean-mini','fiesta'),'');
 assert.equal(m.ownedSkin('mr-bean-mini'),'');
 assert.equal(m.accountGarage().skin,'');
 assert.equal(m.ownedLivery('fiesta',{skin:'mr-bean-mini'}).skin,undefined);
 m.saveCupGarage({id:'mini',skin:'mr-bean-mini',color:'#458900'});
 m.saveCupGarage({id:'fiesta',skin:'mr-bean-mini',color:'#458900'});
 assert.equal(globalThis.beanTestSaved[0].skin,'mr-bean-mini');
 assert.equal(globalThis.beanTestSaved[1].skin,'');
 globalThis.beanTestAccount={id:'other',unlocks:[]};
 assert.equal(m.ownedSkin('mr-bean-mini','mini'),'');
 assert.equal(m.GARAGE_LIVERIES.find(l=>l.id==='mr-bean-mini').vehicle,'mini');
});
