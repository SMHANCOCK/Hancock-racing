import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const h=readFileSync('motorway-mayhem.html','utf8'),css=readFileSync('motorway-race-results.css','utf8');
assert.match(h,/motorway-race-results\.css\?v=1/);assert.match(h,/function renderMotorwayResultRows/);
assert.match(h,/renderMotorwayResultRows\(rows\.map\(\(b,i\)/);assert.match(h,/renderMotorwayResultRows\(rows\.map\(\(p,i\)/);
assert.match(h,/\['POS','DRIVER','VEHICLE',pointsTitle,'STATUS'\]/);
assert.match(h,/class="carResultThumb" width="240" height="144"/);assert.match(h,/garageThumbnail\(selectedCar.id,selectedCar.color,canvas,-1.02,livery,\.90\)/);
assert.match(h,/vehicleLiveryKey\(selectedCar.id,livery\)/);assert.match(h,/canvas\.dataset\.resultCar!==key/);
assert.match(css,/\.carResultThumb\{[\s\S]*?display:block/);assert.doesNotMatch(css,/\.carResultThumb\{[^}]*display:none/);
console.log('PASS shared offline/online standings renderer, stable names, actual 3D car thumbnails and livery keys, compact visible image styling.');
