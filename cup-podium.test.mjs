import test from 'node:test';
import assert from 'node:assert/strict';
import {podiumPositions} from './cup-podium.js';
import {tournamentAwards} from './tournament-ui.js';
test('three cars have proper 2–1–3 podium tiers',()=>{
 const p=podiumPositions([{rank:1,id:'a'},{rank:2,id:'b'},{rank:3,id:'c'}]);
 assert.deepEqual(p.map(x=>x.rank),[2,1,3]);assert.equal(p[1].x,0);assert.ok(p[1].height>p[0].height&&p[0].height>p[2].height);
});
test('joint winners have equal heights and no fabricated second placement; two-player cup has only two slots',()=>{
 const p=podiumPositions([{rank:1,id:'a'},{rank:1,id:'b'},{rank:3,id:'c'}]);
 assert.deepEqual(p.map(x=>x.rank),[1,1,3]);assert.equal(p[0].height,p[1].height);assert.notEqual(p[0].x,p[1].x);
 assert.equal(podiumPositions([{rank:1,id:'a'},{rank:2,id:'b'}]).length,2);
 assert.deepEqual(tournamentAwards({finished:true,reason:'left',events:['sunset'],completed:1,winners:['a'],standings:[{rank:1,id:'a'}]}),[]);
});
