import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const html=readFileSync('index.html','utf8'),css=readFileSync('heritage-menu.css','utf8');
const home=html.slice(html.indexOf('<div class="menuHome"'),html.indexOf('<div class="mapMenu"'));
for(const id of ['menuHome','menuRacerName','menuRacerStatus','garageOpen','garageCurrent','race','trial','motorwayMode','footballMode','shuffleboardMode','bowlingMode','bombTagMode','lanMode','boardOpen']){
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,'one existing semantic control '+id);
  assert.ok(home.includes('id="'+id+'"'));
}
assert.match(home,/<label for="menuRacerName">/);
assert.match(home,/<span id="menuRacerStatus" role="status">/);
assert.match(home,/<a class="modeCard" id="motorwayMode" href="motorway-mayhem\.html\?v=43-19250" target="_top">/);
assert.match(html,/heritage-menu\.css\?v=6/);
assert.match(css,/#menu:not\(\.finished\) #panel:has\(> #menuHome:not\(\[hidden\]\)\)/);
assert.match(css,/grid-template-columns:repeat\(6,minmax\(0,1fr\)\)!important/);
assert.match(home,/<a class="modeCard" id="footballMode" href="car-football\.html\?v=163&amp;offline=1" target="_top">/);
assert.match(home,/<a class="modeCard" id="shuffleboardMode" href="car-shuffleboard\.html\?v=15" target="_top">/);
assert.equal((home.match(/class="modeCard"/g)||[]).length,8);
assert.match(home,/<a class="modeCard" id="bowlingMode" href="car-bowling\.html\?v=33" target="_top">/);
assert.match(css,/#footballMode/);
assert.match(css,/@media \(orientation:portrait\)/);
assert.match(css,/overflow-y:auto!important/);
assert.match(css,/focus-visible/);
for(const f of ['menu-assets/BarlowCondensed-BoldItalic.woff','menu-assets/OFL.txt','menu-assets/multiplayer.webp'])assert.ok(existsSync(f),f);
console.log('PASS semantic controls unchanged, home-scoped artwork and eight-card layout, compact/portrait layouts, focus and safe scrolling.');

assert.match(css,/#shuffleboardMode\s*\{[\s\S]*?--heritage-art:url\('hancock-track-art\/shuffleboard-menu.webp\?v=1'\)/);
assert.match(css,/#bowlingMode\s*\{[\s\S]*?--heritage-art:url\('hancock-track-art\/car-bowling-menu.webp\?v=1'\)/);
assert.match(css,/modeGrid:has\(#bowlingMode\) > \.modeCard\{grid-column:span 3\}/);

assert.match(home,/<a class="modeCard" id="bombTagMode" href="bomb-tag\.html\?v=10" target="_top">/);
assert.match(css,/bombTagMode/);
