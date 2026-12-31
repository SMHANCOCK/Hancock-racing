import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync('tournament-ui.js','utf8'),podium=readFileSync('cup-podium.js','utf8'),sunset=readFileSync('cup-podium-sunset.js','utf8'),client=readFileSync('garage-client.js','utf8');
test('final standings stay visible until explicitly opening podium',()=>{
 assert.doesNotMatch(ui,/setTimeout\(show,30\)/);
 assert.match(ui,/button\.onclick=show/);
 assert.match(client,/!openPendingCupPodium\(\$\('lanTournamentResults'\)\)/);
});
test('podium reveal waits for actual background loads and first painted frame',()=>{
 assert.match(podium,/new T\.LoadingManager\(\)/);
 assert.match(sunset,/new T\.TextureLoader\(manager\)/);
 assert.match(podium,/if\(!await assetsReady\)/);
 assert.match(podium,/2000-\(performance\.now\(\)-loadingStart\)/);
 assert.match(podium,/requestAnimationFrame\(\(\)=>requestAnimationFrame\(resolve\)\).*loading\.hidden=true/);
});
