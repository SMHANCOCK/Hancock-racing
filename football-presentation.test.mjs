import {test} from 'node:test';
import assert from 'node:assert/strict';
import {teamInk,resultOutcome} from './football-presentation.js';
import {WORLD_CUP_COLOURS} from './online-relay/world-cup.js';
test('Bright national kits get contrasting dark lettering; deep kits get pale lettering',()=>{
 for(const n of ['japan','england','germany','brazil','argentina'])assert.equal(teamInk(WORLD_CUP_COLOURS[n]),'#132b3d',n);
 for(const n of ['spain','france','italy','portugal'])assert.equal(teamInk(WORLD_CUP_COLOURS[n]),'#fffaf0',n);
 assert.equal(teamInk('#196de3'),'#fffaf0');
 assert.equal(teamInk('#f1c42b'),'#132b3d');
 assert.equal(teamInk('not a colour'),'#fffaf0');
});
test('match result headings preserve actual winner and draw status',()=>{
 assert.equal(resultOutcome('red','red',{worldCup:true}).title,'WINNERS');
 assert.equal(resultOutcome('blue','red',{worldCup:true}).description,'Eliminated');
 assert.equal(resultOutcome('blue','blue').title,'WINNERS');
 assert.equal(resultOutcome('red',null,{worldCup:true}).description,'Replay this round');
 assert.equal(resultOutcome('red',null).description,'Level at full time');
});
