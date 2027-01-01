import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {OFFLINE_CUPS} from './offline-cup.js';
test('Grand Prix artwork is fetched before the selector opens, with compact card images and original full art retained',async()=>{
 const cup=OFFLINE_CUPS.find(c=>c.id==='sunset'),html=await readFile(new URL('./index.html',import.meta.url),'utf8'),picker=html.slice(html.indexOf('function showGrandPrixChoices'),html.indexOf('function showHomeMenu'));
 for(const key of ['pickerArt','pickerBadge']){
  const src=cup[key],file=src.split('?')[0];assert.ok(html.indexOf('rel="preload" as="image" href="'+src+'"')<html.indexOf('function showGrandPrixChoices')&&html.includes('rel="preload" as="image" href="'+src+'"'));
  assert.ok((await stat(new URL(file,import.meta.url))).size>10000);
  const raw=await readFile(new URL(file,import.meta.url));assert.equal(raw.subarray(8,12).toString(),'WEBP');
 }
 const original=(await stat(new URL(cup.art,import.meta.url))).size+(await stat(new URL(cup.badge,import.meta.url))).size;
 const compact=(await stat(new URL(cup.pickerArt,import.meta.url))).size+(await stat(new URL(cup.pickerBadge,import.meta.url))).size;
 assert.ok(compact<original*.30,'less than 30% of the original card download');
 assert.ok(picker.includes('art:cup.pickerArt||cup.art,badge:cup.pickerBadge||cup.badge'));
 assert.ok(picker.includes('gpMenuImageCache.get(badge)'));
 assert.equal(cup.art,'hancock-track-art/sunset-cup.webp');
});
