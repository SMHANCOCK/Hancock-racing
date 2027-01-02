import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {WorldCupSeries,isWorldCupNation} from './online-relay/world-cup.js';
import {selectableVehicleId,canSelectVehicle} from './secret-vehicle.js';
import {FOOTBALL_TEAM_PALETTE,normaliseTeamColours} from './online-relay/football-engine.js';
const source=readFileSync('car-football.js','utf8'),html=readFileSync('car-football.html','utf8');
const offline=source.slice(source.indexOf('// Offline bot mode reuses'),source.indexOf('function newSolo('));
const request=source.slice(source.indexOf('async function request('),source.indexOf('function memberRow('));
const storage=new Map([['hancock-vehicle-test-selection-v1',JSON.stringify({id:'mini'})]]);
const nodes=new Map(),navigation=[],matches=[],statuses=[];
const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',style:{setProperty(){}},classList:{add(){}}});return nodes.get(id)};
node('name').value='Steve';node('car').value='fiesta';node('duration').value='180';node('teamSize').value='2';
const ctx={offlineFootballCup:null,leaveFootballCup:()=>false,WorldCupSeries,isWorldCupNation,offlineWorldCupSeries:null,worldCupReviewKey:'',worldCupAutoStartKey:'',selectableVehicleId,canSelectVehicle,roster:['mini','fiesta','midget'],currentAccount:()=>null,accountGarage:()=>null,ownedSkin:()=>'',footballSkin:'',offlineEntry:true,offlineResultsMs:10000,offlineReturnAt:0,mode:'solo',screen:'menu',room:null,you:null,game:null,acc:0,lobbyKey:'',soloTeam:'red',soloTeamColours:normaliseTeamColours(),FOOTBALL_TEAM_PALETTE,normaliseTeamColours,
  FOOTBALL_CARS:['mini','fiesta','midget'],read:(k,d)=>storage.get(k)||d,save:(k,v)=>storage.set(k,v),JSON,URL,mainVersion:'19256',document:{body:{classList:{add(){}}}},
  location:{href:'https://example.test/car-football.html?offline=1',replace:u=>navigation.push(u)},$:(id)=>node(id),paintLobby(){},
  switchScreen:s=>ctx.screen=s,status:(id,msg)=>statuses.push([id,msg]),newSolo:(p,team)=>{matches.push({p,team});ctx.game={};ctx.screen='match'},
  // transport getter fails test if any offline command attempts to access it.
  get transport(){throw Error('Offline dispatch reached network transport')}
};
vm.createContext(ctx);vm.runInContext(offline+'\n'+request,ctx);
assert.match(html,/params\.get\('offline'\)==='1'/);assert.match(source,/if\(offlineEntry\)\{document.body.classList.add\('offline-football'\);if\(offlineFootballCup\)enterOfflineLobby\(true\);else switchScreen\('offlineModes'\)\}/);
ctx.enterOfflineLobby(true);assert.equal(ctx.screen,'lobby');assert.equal(ctx.room.players[0].name,'Steve');assert.equal(ctx.room.players[0].car,'mini');assert.equal(ctx.room.players[0].ready,false);assert.equal(ctx.room.code,undefined);
await ctx.request('start');assert.equal(matches.length,0);
await ctx.request('ready',{ready:true});await ctx.request('team',{team:'blue'});assert.equal(ctx.room.players[0].ready,false);
await ctx.request('ready',{ready:true});await ctx.request('team-colour',{color:'red'});assert.equal(ctx.room.players[0].ready,true,'opponent colour unavailable');await ctx.request('team-colour',{color:'yellow'});assert.equal(ctx.room.teamColours.blue,'yellow');assert.equal(ctx.room.players[0].ready,false);
await ctx.request('ready',{ready:true});await ctx.request('loadout',{car:'midget'});assert.equal(ctx.room.players[0].ready,false);
await ctx.request('ready',{ready:true});await ctx.request('config',{teamSize:1,duration:60});assert.equal(ctx.room.players[0].ready,false);
await ctx.request('config',{teamSize:3,duration:120});assert.equal(ctx.room.teamSize,1);
await ctx.request('ready',{ready:true});await ctx.request('start');assert.equal(matches.length,1);assert.equal(ctx.room.phase,'match');
assert.equal(matches[0].team,'blue');assert.equal(matches[0].p.teamColours.blue,'yellow');assert.equal(matches[0].p.car,'midget');assert.equal(matches[0].p.duration,60);
await ctx.request('ready',{ready:false});assert.equal(ctx.room.players[0].ready,true,'cannot change readiness during active match');
ctx.enterOfflineLobby();assert.equal(ctx.room.players[0].ready,false);assert.equal(ctx.room.players[0].car,'midget');assert.equal(ctx.room.duration,60);
await ctx.request('ready',{ready:true});await ctx.request('start');assert.equal(matches.length,2);
ctx.screen='results';ctx.room.phase='results';ctx.offlineReturnAt=10000;
assert.equal(ctx.offlineResults(9000),false);assert.equal(ctx.screen,'results');
assert.equal(ctx.offlineResults(10001),true);assert.equal(ctx.screen,'lobby');assert.equal(ctx.room.players[0].ready,false);
await ctx.request('ready',{ready:true});await ctx.request('start');assert.equal(matches.length,3);
ctx.leaveOfflineGame();assert.equal(navigation[0],'https://example.test/play.html?v=19256');
console.log('PASS local-only offline selection, validated settings, ready reset, repeated matches, local auto-return and main-menu navigation without transport.');

// World Cup uses the same offline lobby, but never accesses relay transport.
ctx.enterOfflineLobby(true);
await ctx.request('config',{worldCup:true,nation:'brazil'});
assert.equal(ctx.room.worldCup.nation,'brazil');assert.equal(ctx.room.teamSize,2);assert.equal(ctx.room.players[0].team,'red');
assert.equal(ctx.room.teamColours.red,'brazil');assert.equal(ctx.room.teamColours.blue,ctx.room.worldCup.opponent);
await ctx.request('team',{team:'blue'});assert.equal(ctx.room.players[0].team,'red');
await ctx.request('ready',{ready:true});await ctx.request('start');assert.equal(matches.at(-1).p.difficulty,'world-cup');assert.equal(matches.at(-1).p.teamSize,2);
assert.equal(ctx.room.worldCup.started,true);assert.equal(ctx.room.phase,'match');
for(let i=0;i<3;i++){ctx.offlineWorldCupSeries.record({phase:'finished',winner:'red',score:{red:2,blue:1}});ctx.room.worldCup=ctx.offlineWorldCupSeries.snapshot();ctx.room.phase='results';ctx.screen='results';ctx.offlineReturnAt=10000;assert.equal(ctx.offlineResults(10001),true);if(i<2){await ctx.request('ready',{ready:true});await ctx.request('start');}}
assert.equal(ctx.room.worldCup.phase,'champion');assert.equal(ctx.room.worldCup.champion,'brazil');
const before=matches.length;await ctx.request('ready',{ready:true});await ctx.request('start');assert.equal(matches.length,before);
await ctx.request('config',{worldCup:true,nation:'japan'});assert.equal(ctx.room.worldCup.nation,'japan');assert.equal(ctx.room.worldCup.started,false);

ctx.selectOfflineFootballMode(true);
assert.equal(ctx.room.worldCupNationConfirmed,false);
const priorMatches=matches.length;
await ctx.request('ready',{ready:true});await ctx.request('start');
assert.equal(ctx.room.players[0].ready,false);assert.equal(matches.length,priorMatches);
await ctx.request('config',{worldCup:true,nation:'portugal'});
assert.equal(ctx.room.worldCupNationConfirmed,true);assert.equal(ctx.room.worldCup.nation,'portugal');
await ctx.request('ready',{ready:true});await ctx.request('start');assert.equal(matches.length,priorMatches+1);
