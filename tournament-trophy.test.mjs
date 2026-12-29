import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tournamentAwards} from './tournament-ui.js';
const players=[
 {id:'a',name:'Steve',rank:1,points:40},
 {id:'b',name:'Josie',rank:2,points:30},
 {id:'c',name:'Edith',rank:3,points:20},
 {id:'d',name:'Evie',rank:4,points:10}
];
const final={finished:true,completed:5,events:['sunset','london','cliff','motorway','football'],winners:['a'],standings:players};
assert.deepEqual(tournamentAwards(final).map(p=>[p.id,p.metal]),[['a','gold'],['b','silver'],['c','bronze']]);
assert.deepEqual(tournamentAwards({...final,standings:players.slice(0,2)}).map(p=>p.metal),['gold','silver']);
assert.deepEqual(tournamentAwards({...final,winners:['a','b'],standings:[players[0],{...players[1],rank:1},players[2],{...players[3],rank:2,withdrawn:true}]}).map(p=>p.metal),['gold','gold','bronze']);
for(const variant of [{finished:false},{reason:'not-enough-racers'},{completed:0},{completed:4},{winners:[]}])assert.deepEqual(tournamentAwards({...final,...variant}),[]);
for(const [rank,metal] of [[1,'gold'],[2,'silver'],[3,'bronze']]){
 const svg=readFileSync('menu-assets/sunset-cup-'+metal+'.svg','utf8');
 assert.match(svg,/<svg[^>]*viewBox="0 0 250 300"/);assert.match(svg,/SUNSET CUP/);assert.match(svg,new RegExp(['','1ST','2ND','3RD'][rank]+' PLACE'));assert.doesNotMatch(svg,/<script|href="https?:/);
}
console.log('PASS championship-only gold/silver/bronze trophies, exact tied ranks, no fabricated podium or awards for withdrawn/incomplete players, local original SVGs.');
