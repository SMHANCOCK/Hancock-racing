import test from 'node:test';
import assert from 'node:assert/strict';
import {previousTournamentStandings} from './tournament-ui.js';
import {TournamentSeries} from './online-relay/tournament.js';
test('rewinds the authoritative Cup standings before applying event two points',()=>{
 const t={standings:[
  {id:'b',name:'Beth',points:16,lastPoints:10,rank:1,withdrawn:false},
  {id:'a',name:'Alex',points:13,lastPoints:3,rank:2,withdrawn:false},
  {id:'c',name:'Charlie',points:9,lastPoints:6,rank:3,withdrawn:false},
  {id:'d',name:'Drew',points:1,lastPoints:0,rank:null,withdrawn:true}
 ]};
 assert.deepEqual(previousTournamentStandings(t).map(p=>[p.id,p.points,p.rank]),[['a',10,1],['b',6,2],['c',3,3],['d',1,null]]);
 assert.deepEqual(t.standings.map(p=>p.id),['b','a','c','d']);
});
test('rewound ties use server competition ranks and alphabetical order',()=>{
 const t={standings:[
 {id:'z',name:'Zed',points:10,lastPoints:10,rank:1},
 {id:'a',name:'Alex',points:6,lastPoints:6,rank:2},
 {id:'b',name:'Beth',points:3,lastPoints:3,rank:3}
 ]};
 assert.deepEqual(previousTournamentStandings(t).map(p=>[p.id,p.points,p.rank]),[['a',0,1],['b',0,1],['z',0,1]]);
});
test('rewind agrees with actual relay standings from prior event including ties',()=>{
 const tour=new TournamentSeries(['sunset','football']);
 const players=new Map(['Alice','Bill','Cara'].map((name,i)=>[String(i),{id:String(i),name,tournamentProtocol:1,footballHandoff:1,finish:i+1,finishPlace:i+1}]));
 const room={players,kind:'circuit',phase:'race',returnAt:1,clock:()=>100000};
 tour.begin(room);tour.record(room);const before=tour.snapshot(room).standings.map(p=>[p.id,p.points,p.rank]);
 room.clock=()=>120000;tour.next(room);tour.begin(room);room.kind='football';room.phase='results';room.match={winner:'blue',score:{blue:2,red:0}};players.get('0').team='red';players.get('1').team='blue';players.get('2').team='blue';tour.record(room);
 assert.deepEqual(previousTournamentStandings(tour.snapshot(room)).map(p=>[p.id,p.points,p.rank]),before);
});
