import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('football top controls align to safe top while the score stays beneath the crest',()=>{
 const css=readFileSync('car-football.css','utf8'),hud=readFileSync('cup-hud.js','utf8'),h=readFileSync('car-football.html','utf8');
 assert.match(h,/id="exit" class="small dark"/);assert.match(h,/id="camera" class="small dark"/);
 assert.match(css,/#hud \.matchHud\{\s*top:var\(--hud-top\);left:var\(--hud-side\);right:var\(--hud-side\)/);
 assert.match(css,/#hud \.matchHud \.scoreboard\{\s*top:calc\(var\(--football-crest-height\) \+ var\(--football-score-gap\)\)/);
 assert.match(hud,/data-hrc-page="football"\] #hud \.cupHudBadge\{top:calc\(var\(--hud-top,7px\) \+ var\(--football-corner-height,32px\) \+ 6px\)/);
 assert.match(css,/--hud-side:max\(12px,env\(safe-area-inset-left\),env\(safe-area-inset-right\),var\(--hrc-safe-l,0px\),var\(--hrc-safe-r,0px\)\)/);
});
