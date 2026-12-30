import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('motorway removes MPH readout, keeps four controls and drive assist indicator',()=>{
 const html=readFileSync('motorway-mayhem.html','utf8'),css=readFileSync('heritage-motorway-hud-refresh.css','utf8');
 assert.doesNotMatch(html,/id="speed"|<small>MPH<\/small>|set\('speed'/);
 for(const id of ['left','right','brake','gas','driveStatus','spectatorControls'])assert.ok(html.includes('id="'+id+'"'));
 assert.ok(!html.includes('$("speed")'));
 assert.match(html,/draftStrength>\.15\?'DRAFT':catchup\.boost>\.8\?'CATCH-UP'/);
 assert.match(css,/body:not\(\.spectating\) #hud \.hudbottom\{[\s\S]*?grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)!important/);
 assert.match(css,/gap:clamp\(8px,2vw,14px\)!important/);
});
