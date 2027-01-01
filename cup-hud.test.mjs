import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cupHudRound} from './cup-hud.js';
test('only active Cup rounds have a HUD badge; actual round and total from the relay',()=>{
 const t={phase:'event',events:['sunset','motorway','football','cliff','london'],index:0};
 for(const [i,track] of t.events.entries()){
  assert.deepEqual(cupHudRound({phase:track==='football'?'match':'race',tournament:{...t,index:i}}),{event:i+1,total:5});
 }
 assert.deepEqual(cupHudRound({phase:'race',tournament:{...t,index:1,events:['sunset','motorway']}}),{event:2,total:2});
 assert.equal(cupHudRound({phase:'race'}),null);
 for(const phase of ['lobby','results'])assert.equal(cupHudRound({phase,tournament:t}),null);
 for(const phase of ['setup','ready','results','complete'])assert.equal(cupHudRound({phase:'race',tournament:{...t,phase}}),null);
 for(const index of [-1,5,1.5,null])assert.equal(cupHudRound({phase:'race',tournament:{...t,index}}),null);
});
test('all gameplay clients share badge; end-of-race and lobby hide it',()=>{
 const f=n=>readFileSync(n,'utf8');
 assert.match(f('garage-client.js'),/cupHud.update\(r,state.active&&!state.finished\)/);
 assert.match(f('garage-client.js'),/cupIntro.hide\(\);cupHud.hide\(\);state.finished=true/);
 assert.match(f('car-football.js'),/cupHud.update\(s,screen==='match'\)/);
 assert.match(f('car-football.js'),/if\(next!=='match'\)\{(?:footballCockpit.update\(false,0,0\);)?cupIntro.hide\(\);cupHud.hide\(\)/);
 assert.match(f('motorway-mayhem.html'),/cupHud.update\(r,\['run','countdown','spectate'\].includes\(state\)\)/);
 assert.match(f('motorway-mayhem.html'),/if\(name\)\{(?:motorwayCockpit\?\.suspend\(\);)?cupIntro.hide\(\);cupHud.hide\(\)/);
 assert.match(f('cup-hud.js'),/pointer-events:none/);
});
