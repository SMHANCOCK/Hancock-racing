import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const js=readFileSync(new URL('./garage-client.js',import.meta.url),'utf8'),css=readFileSync(new URL('./heritage-online-menus.css',import.meta.url),'utf8'),tour=readFileSync(new URL('./tournament-ui.js',import.meta.url),'utf8');
test('initial host and existing lobby map selection both separate individual events from the cinematic Cup',()=>{
 const host=js.slice(js.indexOf(' function openTrackPicker('),js.indexOf(' function showOnlineJoin('));
 const lobby=js.slice(js.indexOf(' function openLobbySettings('),js.indexOf(' function displayRoomCode('));
 for(const text of [host,lobby]){assert.ok(text.indexOf('INDIVIDUAL EVENTS')<text.indexOf('CUPS & TOURNAMENTS'));assert.match(text,/sunset-cup-logo\.svg\?v=2/);assert.match(text,/openTournament(?:LobbySettings|Picker)\(/)}
 assert.match(css,/\.lanLobbyCupCard\{[\s\S]*?grid-column:1\/-1/);assert.match(css,/sunset-cup\.webp/);assert.match(tour,/hrc-tour-option[\s\S]*?sunset-cup\.webp/);
});
