import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const html=readFileSync('index.html','utf8'),css=readFileSync('heritage-menu.css','utf8');
const home=html.slice(html.indexOf('<div class="menuHome"'),html.indexOf('<div class="mapMenu"'));
for(const id of ['menuHome','menuRacerName','menuRacerStatus','garageOpen','garageCurrent','race','trial','motorwayMode','lanMode','boardOpen']){
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,'one existing semantic control '+id);
  assert.ok(home.includes('id="'+id+'"'));
}
assert.match(home,/<label for="menuRacerName">/);
assert.match(home,/<span id="menuRacerStatus" role="status">/);
assert.match(home,/<a class="modeCard" id="motorwayMode" href="motorway-mayhem\.html\?v=18-19068" target="_top">/);
assert.match(html,/heritage-menu\.css\?v=2/);
assert.match(css,/#menu:not\(\.finished\) #panel:has\(> #menuHome:not\(\[hidden\]\)\)/);
assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
assert.match(css,/@media \(orientation:portrait\)/);
assert.match(css,/overflow-y:auto!important/);
assert.match(css,/focus-visible/);
for(const f of ['menu-assets/BarlowCondensed-BoldItalic.woff','menu-assets/OFL.txt','menu-assets/multiplayer.webp'])assert.ok(existsSync(f),f);
console.log('PASS semantic controls unchanged, home-scoped artwork and 2x2 layout, compact/portrait layouts, focus and safe scrolling.');
