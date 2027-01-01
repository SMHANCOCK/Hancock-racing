import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
const read=(file)=>readFileSync(new URL(file,import.meta.url),'utf8');
test('offline football card assets are much smaller and requested before renderer startup',()=>{
 const html=read('./car-football.html'),css=read('./world-cup-flow.css');
 for(const asset of ['football-exhibition','world-cup']){
  const original=statSync(new URL('./hancock-track-art/'+asset+'.webp',import.meta.url)).size;
  const menu=statSync(new URL('./hancock-track-art/'+asset+'-menu.webp',import.meta.url)).size;
  assert.ok(menu<original*.55);
  assert.ok(html.includes(asset+'-menu.webp?v=1')&&css.includes(asset+'-menu.webp?v=1'));
 }
 assert.ok(html.includes("modes.hidden=false"));
 assert.ok(html.indexOf("modes.hidden=false")<html.indexOf('src="car-football.js?'));
 assert.ok(html.includes("hancock-football-menu-ready"));
});
test('World Cup selection constructs only the selected lobby and does not allocate the hidden arena or thumbnail',()=>{
 const js=read('./car-football.js');
 const enter=js.slice(js.indexOf('function enterOfflineLobby'),js.indexOf('function offlineAction'));
 assert.ok(enter.indexOf('else if(worldCup)')<enter.indexOf('paintLobby()'));
 assert.ok(js.includes('enterOfflineLobby(true,worldCup)'));
 assert.ok(js.includes("let arenaScene=null"));
 assert.ok(js.includes("if(!selectingNation)paintCar"));
 assert.ok(js.includes("if(preview&&(!home||(!offlineEntry&&!integratedEntry)))paintCar"));
});
test('circuit track picker uses compressed art while full-size result art remains available',()=>{
 const html=read('./index.html'),garage=read('./garage-client.js');
 for(const name of ['sunset-circuit','metro-grand-prix','cliffhanger','topgear-test-track','heathfield-street']){
  assert.ok(statSync(new URL('./hancock-track-art/'+name+'-menu.webp',import.meta.url)).size<statSync(new URL('./hancock-track-art/'+name+'.jpg',import.meta.url)).size*.55);
  assert.ok(html.includes(name+'.jpg')&&garage.includes(name+'-menu.webp?v=1'));
 }
 assert.ok(html.includes("art.replace(/\\.jpg$/,'-menu.webp')"));
});
