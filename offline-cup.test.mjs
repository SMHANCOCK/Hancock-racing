import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeTeams} from './online-relay/football-engine.js';
import {OFFLINE_CUPS,OFFLINE_CUP_BOTS,createOfflineCup,readOfflineCup,saveOfflineCup,configureOfflineCup,readyOfflineCup,beginOfflineCup,retryOfflineCup,advanceOfflineCup,recordOfflineCup,offlineCupTournament,offlineCupRoom,activeOfflineCup,staleOfflineCupEntry,cupEventURL,cupHubURL,cupMatchRoster,cupFootballRows,updateOfflineCupCar} from './offline-cup.js';
function storage(){const map=new Map();return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}}
const order=['player','bot-0','bot-1','bot-2'],ranks=(ids=order)=>ids.map((id,i)=>({id,rank:i+1,finish:10000+i*1000}));
test('Cup catalogue, readiness, optional event editing and validated same-tab restoration',()=>{
 const st=storage(),c=createOfflineCup({name:'Steve',car:'mini',color:'#c42128'},'sunset','cup-test');
 assert.deepEqual(c.events.map(e=>e.track),OFFLINE_CUPS[0].events);assert.equal(c.players[0].ready,false);
 assert.ok(!beginOfflineCup(c));assert.ok(readyOfflineCup(c,true));assert.ok(beginOfflineCup(c));assert.ok(saveOfflineCup(c,st));
 assert.equal(activeOfflineCup('sunset',new URLSearchParams('offlineCup=cup-test&cupView=event'),st).id,'cup-test');
 assert.equal(activeOfflineCup('london',new URLSearchParams('offlineCup=cup-test&cupView=event'),st),null);
 assert.equal(activeOfflineCup('sunset',new URLSearchParams('offlineCup=other&cupView=event'),st),null);
 assert.equal(configureOfflineCup(c,['sunset','football']),false);
 assert.ok(retryOfflineCup(c));assert.equal(c.phase,'setup');assert.equal(c.players[0].ready,false);
 assert.ok(configureOfflineCup(c,['football','motorway']));assert.equal(c.events[0].track,'football');
 assert.ok(updateOfflineCupCar(c,{car:'fiesta',color:'#c9ad16'}));assert.equal(c.players[0].car,'fiesta');assert.equal(updateOfflineCupCar(c,{car:'original'}),false);
 assert.equal(readOfflineCup(st).phase,'event');
});
test('Five real event placements accumulate identical online scoring, no duplicate wins or account grants',()=>{
 const c=createOfflineCup({name:'Steve',car:'sport'},'sunset','cup-test');
 const st=storage();
 for(let i=0;i<5;i++){
  assert.ok(readyOfflineCup(c,true));assert.ok(beginOfflineCup(c));
  const track=c.events[i].track;
  const rows=track==='football'?[{id:'player',team:'red'},{id:'bot-0',team:'red'},{id:'bot-1',team:'blue'},{id:'bot-2',team:'blue'}]:ranks();
  const extra=track==='football'?{winner:'red',score:{red:3,blue:2}}:{};
  assert.ok(recordOfflineCup(c,track,rows,extra));
  assert.ok(!recordOfflineCup(c,track,rows,extra),'duplicate result rejected');
  assert.ok(saveOfflineCup(c,st));assert.equal(readOfflineCup(st).results.length,i+1);
  const t=offlineCupTournament(c);assert.equal(t.completed,i+1);assert.equal(t.finished,i===4);assert.equal(t.reward,undefined);
  if(i<4)assert.ok(advanceOfflineCup(c));
 }
 const t=offlineCupTournament(c);assert.deepEqual(t.standings.map(r=>r.points),[50,34,18,10]);assert.deepEqual(t.winners,['player']);assert.equal(t.phase,'complete');assert.equal(advanceOfflineCup(c),false);
});
test('Football has the same three rivals on either team and real draw points',()=>{
 const c=createOfflineCup({name:'Steve',car:'sport'},'sunset','cup-test');configureOfflineCup(c,['football','sunset']);readyOfflineCup(c,true);beginOfflineCup(c);
 for(const team of ['red','blue']){
  const roster=cupMatchRoster(c,'local',makeTeams([{id:'local',name:'Steve',car:'sport',team,captain:true}],2,{}));
  assert.equal(roster.length,4);assert.deepEqual(roster.filter(p=>p.bot).map(p=>p.id),OFFLINE_CUP_BOTS.map(p=>p.id));assert.ok(roster.every(p=>p.car));assert.equal(roster.filter(p=>p.team===team).length,2);
 }
 const teamRows=makeTeams([{id:'local',name:'Steve',car:'sport',team:'red',captain:true}],2,{});
 const match={cars:cupMatchRoster(c,'local',teamRows),teamColours:{red:'red',blue:'blue'}};
 assert.ok(recordOfflineCup(c,'football',cupFootballRows(c,match),{winner:null,score:{red:1,blue:1}}));assert.deepEqual(offlineCupTournament(c).standings.map(p=>p.points),[8,8,8,8]);
});
test('Cup handoffs identify the active local series and never request online mode',()=>{
 const c=createOfflineCup({},'sunset','cup-A');const base='https://example.com/game/play.html';
 assert.match(cupEventURL(c,base),/index\.html.*offlineCup=cup-A.*autostart=race/);assert.match(cupHubURL(c,'standings',base),/play\.html.*offlineCup=cup-A.*cupView=standings/);
 c.index=3;assert.match(cupEventURL(c,base),/motorway-mayhem\.html/);assert.doesNotMatch(cupEventURL(c,base),/online=1/);
 c.index=4;assert.match(cupEventURL(c,base),/car-football\.html.*offline=1/);assert.equal(offlineCupRoom(c,'match').you,'player');
});

test('Reloading a completed event returns to its saved standings, rather than scoring again',()=>{
 const st=storage(),c=createOfflineCup({},'sunset','same');readyOfflineCup(c,true);beginOfflineCup(c);assert.ok(recordOfflineCup(c,'sunset',ranks()));saveOfflineCup(c,st);
 const params=new URLSearchParams('offlineCup=same&cupView=event');
 assert.equal(activeOfflineCup('sunset',params,st),null);assert.equal(staleOfflineCupEntry('sunset',params,st).view,'standings');
 assert.ok(advanceOfflineCup(c));saveOfflineCup(c,st);assert.equal(staleOfflineCupEntry('sunset',params,st).view,'lobby');
});
