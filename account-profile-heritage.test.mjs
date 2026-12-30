import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const ui=readFileSync('account-ui.js','utf8'),css=readFileSync('account-ui.css','utf8');
test('selected Heritage Garage profile keeps real account state and the existing favourite selector',()=>{
 assert.match(ui,/dashboard\.append\(profileDriverView\(p\),careerStatsView\(p\),awards\)/);
 assert.match(ui,/avatar\.id='accountEditFavourite'/);assert.match(ui,/accountFavouriteAvatar',editFavourite/);
 assert.match(ui,/EDIT FAVOURITE CAR','accountFavouriteEdit',editFavourite/);
 assert.match(ui,/selectableVehicleId\(saved\.car,VEHICLE_ROSTER,'mx5',p\)/);
 assert.match(ui,/window\.hancockProfileCarPreview\(id,body,canvas,livery\)/);
 assert.match(ui,/value\.dataset\.stat='lap:'\+track\.key/);assert.match(ui,/formatCareerLap\(careerRecord\(entry\.records/);
 for(const a of ['sunset-circuit.jpg','metro-grand-prix.jpg','cliffhanger.jpg'])assert.ok(existsSync('hancock-track-art/'+a));
 assert.match(ui,/cups\.reduce\(\(n,c\)=>n\+c\.count,0\)/);
 assert.match(ui,/c\.count\?'':' isLocked'/);assert.match(ui,/p\.unlocks\?\.includes\(a\.id\)/);
 assert.match(ui,/if\(p\.unlocks\?\.includes\('metallic-paint'\)\)return null/);
 assert.match(ui,/bar\.max=5;bar\.value=count/);
 assert.match(ui,/accountProfileActions/);assert.match(css,/grid-template-columns:minmax\(0,31fr\) minmax\(0,38fr\) minmax\(0,29fr\)/);
 assert.match(css,/accountHeritageDashboard\{grid-template-columns:1fr/);
});
test('mystery cards use exact cloak art loaded as game assets',()=>{
 for(const file of ['mystery-car-01.webp','mystery-car-02.webp']){const bytes=readFileSync('menu-assets/'+file);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP')}
});
