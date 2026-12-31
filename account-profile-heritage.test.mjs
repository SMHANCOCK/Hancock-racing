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

test('mystery car studio whites blend into the card without a visible image panel',()=>{
 const secret=readFileSync('secret-vehicle.js','utf8');
 assert.match(secret,/isolation:isolate/);
 assert.match(secret,/background:transparent!important;border-radius:0;mix-blend-mode:multiply;filter:brightness\(1\.015\)/);
 assert.doesNotMatch(secret,/background:#fcfaf6/);
});
test('Mini paint stays in a single landscape toolbar and accessible trim inputs remain',()=>{
 const garageCSS=readFileSync('heritage-garage-pause.css','utf8');
 assert.match(garageCSS,/\.garagePaintRow\.garageUserPaint\{[\s\n]*display:flex;flex-wrap:nowrap/);
 assert.match(garageCSS,/grid-template-areas:"label custom trim" "swatches swatches swatches" "rewards rewards rewards"/);
 for(const f of ['index.html','motorway-mayhem.html']){
  const page=readFileSync(f,'utf8');
  assert.match(page,/garageRoofPaint/);assert.match(page,/garageStripePaint/);
  assert.match(page,/heritage-garage-pause\.css\?v=5/);
 }
});
