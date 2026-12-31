import test from 'node:test';import assert from 'node:assert/strict';
import {authenticatedRegistration,permittedSkin,permittedCar,permittedPaintFinish,completedRaceAccounts,completedRaceParticipations,completedOnlineEntries} from './account-membership.js';
import {Room} from './room-state.js';import {FootballRoom} from './football-room.js';
const data={name:'Pretender',car:'fiesta',color:'#ff2222',skin:'sunset-cup',accountId:'victim',accountUsername:'victim',unlocks:['sunset-cup'],accountToken:'fake',footballHandoff:1,tournamentProtocol:1};
test('unverified identity fields and exclusive skin are stripped; verified account owns identity',()=>{
 const guest=authenticatedRegistration(data,null);assert.equal(guest.skin,'');assert.equal(guest.accountId,undefined);assert.equal(guest.accountToken,undefined);assert.equal(guest.unlocks,undefined);
 const account={id:'real',username:'RealRacer',unlocks:['sunset-cup']};const real=authenticatedRegistration(data,account);assert.equal(real.name,'RealRacer');assert.equal(real.accountId,'real');assert.equal(real.skin,'sunset-cup');
 assert.equal(permittedSkin('sunset-cup',{unlocks:[]}),'');assert.equal(permittedSkin('different',account),'');
});
test('verified identity and selected skin survive the football round trip',()=>{
 const room=new Room('ABCD2345',()=>1000,{mode:'online',track:'football',laps:1});const profile=authenticatedRegistration(data,{id:'real',username:'RealRacer',unlocks:['sunset-cup']});room.register('a',profile,true);room.register('b',authenticatedRegistration({...data,name:'Guest'},null));
 const football=FootballRoom.fromRacing(room);const mine=football.players.get('a');assert.equal(mine.accountId,'real');assert.equal(mine.skin,'sunset-cup');const snap=football.snapshot('a');assert.equal(snap.players.find(p=>p.id===mine.id).skin,'sunset-cup');
 const back=football.toRacing('a');assert.equal(back.players.get('a').accountId,'real');assert.equal(back.players.get('a').skin,'sunset-cup');
});
test('completed relay results are account-linked and exclude guests and bots',()=>{
 const players=new Map([['a',{id:'a',accountId:'alice',accountUsername:'Alice',car:'mini',team:'red',finish:30000,bestLap:10000,state:{score:7.5}}],['b',{id:'b',name:'Guest',car:'mini',team:'blue',finish:33000,bestLap:11000}],['c',{id:'c',accountId:'cara',accountUsername:'Cara',car:'clio',team:'blue',disconnected:true,finish:34000,bestLap:12000}]]);
 const circuit={players,track:'sunset',laps:3,phase:'race',returnAt:50000};
 assert.deepEqual(completedOnlineEntries(circuit).map(e=>[e.category,e.value]),[['circuit_best_lap',10000],['circuit_total',30000]]);
 assert.deepEqual(completedOnlineEntries({...circuit,track:'motorway'}).map(e=>[e.category,e.value]),[['motorway_online',7.5]]);
 const football={players,kind:'football',phase:'results',match:{winner:'red',cars:[{id:'a',goals:2},{id:'b',goals:1},{id:'c',goals:1,bot:true}]}};
 assert.deepEqual(completedOnlineEntries(football).map(e=>[e.category,e.value]),[['football_online_goals',2],['football_online_wins',1]]);
 assert.deepEqual(completedOnlineEntries({...football,phase:'match'}),[]);
});

test('metallic qualification requires an authenticated finish in an actual online race',()=>{
 assert.equal(permittedPaintFinish('metallic',{unlocks:['metallic-paint']}),'metallic');assert.equal(permittedPaintFinish('metallic',{unlocks:['sunset-cup']}),'standard');
 const players=new Map([['a',{accountId:'a',finish:1000}],['b',{accountId:'b',finish:null}],['c',{accountId:'c',finish:1000,disconnected:true}],['guest',{finish:1000}]]);
 assert.deepEqual(completedRaceAccounts({track:'sunset',phase:'race',players}),['a']);
 assert.deepEqual(completedRaceAccounts({track:'motorway',phase:'race',players}),['a']);
 assert.deepEqual(completedRaceAccounts({kind:'football',track:'football',phase:'results',players}),[]);
});

test('only circuit winners and classified last-place finishers qualify; disconnects, motorway and offline excluded',()=>{
 const a={accountId:'a',finish:1000,finishPlace:1},b={accountId:'b',finish:2000,finishPlace:2},players=new Map([['a',a],['b',b]]);
 const room={track:'sunset',phase:'race',mode:'online',players};
 assert.deepEqual(completedRaceParticipations(room),[{accountId:'a',wonCircuit:true,lastCircuit:false},{accountId:'b',wonCircuit:false,lastCircuit:true}]);
 assert.deepEqual(completedRaceParticipations({...room,track:'motorway'}),[{accountId:'a',wonCircuit:false,lastCircuit:false},{accountId:'b',wonCircuit:false,lastCircuit:false}]);
 assert.deepEqual(completedRaceParticipations({...room,mode:'lan'}),[]);
 assert.deepEqual(completedRaceParticipations({...room,kind:'football'}),[]);
 b.disconnected=true;assert.deepEqual(completedRaceParticipations(room),[{accountId:'a',wonCircuit:true,lastCircuit:false}]);
 a.finishPlace=2;assert.deepEqual(completedRaceParticipations(room),[{accountId:'a',wonCircuit:false,lastCircuit:false}]);
 assert.equal(permittedSkin('mr-bean-mini',{unlocks:['mr-bean-mini']},'mini'),'mr-bean-mini');assert.equal(permittedSkin('mr-bean-mini',{unlocks:['mr-bean-mini']},'mx5'),'');
});

test('Tesla Model Y gated by persistent launch achievement; guest/profile overposting rejected',()=>{
 const id='circuit-launch-boosts-20';
 assert.equal(permittedCar('modely',null),'mx5');assert.equal(permittedCar('modely',{unlocks:[],circuitLaunchBoosts:20}),'mx5');assert.equal(permittedCar('modely',{unlocks:[id]}),'modely');
 const guest=authenticatedRegistration({name:'Guest',car:'modely',unlocks:[id],circuitLaunchBoosts:20,launchBoost:true},null);
 assert.equal(guest.car,'mx5');assert.equal(guest.circuitLaunchBoosts,undefined);assert.equal(guest.launchBoost,undefined);
 const real=authenticatedRegistration({car:'modely',circuitLaunchBoosts:500},{id:'test-id',username:'Real',unlocks:[id]});
 assert.equal(real.car,'modely');assert.equal(real.circuitLaunchBoosts,undefined);
});
