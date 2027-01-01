import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('multiplayer event and tournament cards occupy independent responsive grids',()=>{
 const src=readFileSync('garage-client.js','utf8'),css=readFileSync('heritage-online-menus.css','utf8');
 const start=src.indexOf("const choices=\$('lanLobbyMapChoices')"),end=src.indexOf('function render(){const id=ids[index];',start),picker=src.slice(start,end);
 assert.match(picker,/events.className='lanLobbyEventGrid'/);assert.match(picker,/events.append\(card\)/);
 assert.match(picker,/choices.append\(cupTitle\);const cups=/);assert.match(picker,/cups.className='lanLobbyCupGrid'/);
 assert.match(picker,/cups.append\(cup\)/);assert.match(picker,/cups.append\(wc\)/);
 assert.match(css,/\.lanLobbyEventGrid\{[\s\S]*?grid-auto-rows:minmax\(var\(--event-card-min\),1fr\)/);
 assert.match(css,/\.lanLobbyCupGrid\{[\s\S]*?grid-auto-rows:minmax\(var\(--cup-card-min\),1fr\)/);
 assert.match(css,/grid-template-rows:minmax\(min-content,1fr\) auto minmax\(var\(--cup-card-min\),\.34fr\)/);
 assert.match(css,/--event-card-min:clamp\(46px,13vh,60px\)/);
 assert.match(css,/\[data-track=topgear\],\[data-track=heathfield\],\[data-track=motorway\],\[data-track=football\]/);
});
