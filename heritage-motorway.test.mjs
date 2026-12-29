import fs from 'node:fs';import assert from 'node:assert/strict';
const html=fs.readFileSync('motorway-mayhem.html','utf8'),css=fs.readFileSync('heritage-motorway.css','utf8');
assert.match(html,/heritage-motorway\.css\?v=4/);
for(const id of ['start','driver','garageOpen','leaderboardBtn','boardBack','helpBack','resume','restart','quit','result','watchRace','retry','resultBoard','resultMenu','portraitGuard','portraitLockBtn','onlineScores'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
for(const selector of ['#overlay .motorwayHome','#overlay .resultCard','#overlay #onlineScores .onlineRow','#overlay #paused .actions','#portraitGuard .portraitGuardCard'])assert.ok(css.includes(selector),selector);
assert.doesNotMatch(css,/^\s*\.(hud|hudtop|hudbottom|raceHeader|touch|speed)\b/m);
assert.match(css,/button\[hidden\].*display:none!important/);
assert.match(css,/@media \(orientation:landscape\) and \(max-height:500px\)/);
console.log('PASS Motorway menus, online scores, portrait guard, unchanged control IDs and HUD isolation.');
