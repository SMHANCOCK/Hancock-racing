import test from 'node:test';import assert from 'node:assert/strict';
import {sortCircuitStandings} from './circuit-live-order.js';
test('live circuit standings reorder by track progress and retain finish order',()=>{
 const rows=[{id:'me',progress:1.4,slot:0},{id:'a',progress:1.45,slot:1},{id:'b',progress:1.1,slot:2}];
 assert.deepEqual(sortCircuitStandings(rows).map(r=>r.id),['a','me','b']);
 rows[0].progress=1.5;assert.deepEqual(sortCircuitStandings(rows).map(r=>r.id),['me','a','b']);
 rows[2].finishPlace=1;assert.deepEqual(sortCircuitStandings(rows).map(r=>r.id),['b','me','a']);
 rows[0].out=true;assert.deepEqual(sortCircuitStandings(rows).map(r=>r.id),['b','a','me']);
});
