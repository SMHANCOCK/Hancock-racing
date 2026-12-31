import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GARAGE_LIVERIES} from './cup-livery-ui.js';
assert.equal(GARAGE_LIVERIES.length,17);
assert.equal(GARAGE_LIVERIES[0].id,'');
for(const l of GARAGE_LIVERIES.slice(1)){assert.ok(l.unlock&&l.requirement&&l.swatch);}
assert.equal(GARAGE_LIVERIES.filter(l=>l.unlock==='football-25').length,3);
const src=readFileSync('cup-livery-ui.js','utf8');
assert.match(src,/for\(const l of applicableLiveries\(getDraft\(\)\?\.id\)\)/);
assert.match(src,/row\.disabled=!liveryUnlocked\(l,allowLocal\(\)\)/);
assert.match(src,/description\.textContent=row\.disabled\?l\.requirement:l\.description/);
assert.match(src,/row\.onclick=\(\)=>\{if\(row\.disabled\|\|!getDraft\(\)\|\|!liveryUnlocked\(l,allowLocal\(\)\)\|\|\(l.vehicle&&getDraft\(\)\?\.id!==l.vehicle\)\)return/);
assert.match(src,/\.cupLiveryList\{[^}]*overflow-y:auto[^}]*touch-action:pan-y/);
console.log('PASS all applicable designs displayed with individual lock requirements; locked choices remain disabled and scrollable.');
