import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {makeTeams,FOOTBALL_TEAM_PALETTE,normaliseTeamColours,teamColour,WORLD_CUP_TRAITS} from './online-relay/football-engine.js';
import {setCupBadge,cupEventLabel,createCupResultsView} from './tournament-ui.js';
import {WorldCupSeries,nationName,isWorldCupNation} from './online-relay/world-cup.js';
import {activeOfflineCup,cupMatchRoster} from './offline-cup.js';
import {teamInk} from './football-presentation.js';
import {worldCupLabel,nationLabel,nextWorldCupNation} from './world-cup-ui.js';
const source=readFileSync('car-football.js','utf8'),html=readFileSync('car-football.html','utf8'),css=readFileSync('car-football.css','utf8');
const grab=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
const chunks=[
 grab('// Integrated football is another view','// Use the actual Hancock logo'),
 grab('function closeConnection','function memberRow'),
 grab('function visibleTeamName','function paintSoloColours'),
 grab('function memberRow','function interpolation'),
 source.slice(source.lastIndexOf("window.addEventListener('pagehide'"))
];
const clone=o=>JSON.parse(JSON.stringify(o));
function create({integrated=true,host=true,n=2,valid=true}={}){
 const events={},calls=[],nav=[],keys=new Map(),nodes=new Map(),phaseChanges=[];
 const player=(i)=>({id:'p'+i,name:['Steve','Becky','Dad','Joe'][i],car:'fiesta',team:i%2?'blue':'red',ready:false,disconnected:false,continued:false,host:i===0});
 const players=Array.from({length:n},(_,i)=>player(i));
 const you=host?'p0':'p1';
 const room={footballProtocol:1,integrated,mode:'football',phase:'lobby',code:'ABCD2345',host,you,round:0,duration:180,teamSize:2,players,match:null,returnAt:0};
 const classes=new Set();
 const node=(id)=>{if(!nodes.has(id))nodes.set(id,{id,textContent:'',value:'',hidden:false,disabled:false,style:{setProperty(){}},dataset:{},closest:x=>node(id+x),querySelector:x=>node(id+x),classList:{add:x=>classes.add(x),toggle:(x,v)=>v?classes.add(x):classes.delete(x)},setAttribute(){},replaceChildren(){},append(){}});return nodes.get(id)};
 const t={attach:()=>calls.push(['attach']),close:()=>calls.push(['close']),suspend:()=>calls.push(['suspend']),request:async(action,data)=>{calls.push([action,data]);if(t.fail)throw Error('temporary timeout');return clone(t.next??room)},racePoll:async(data)=>{calls.push(['racePoll',data]);if(t.fail)throw Error('temporary timeout');return clone(t.next??room)}};
 if(integrated){keys.set('hancockFootballPending',JSON.stringify({room:valid?room:null}));keys.set('hancockMotorwayRoom','keep');keys.set('hancockLanPendingRace','unrelated-before-return')}
 const ctx={activeOfflineCup,cupMatchRoster,teamInk,renderResultScore(){},renderFootballResults(root,match,opts){root.match=match;root.opts=opts},renderFootballChampions(root,opts){root.opts=opts},renderWorldCupNationPicker(root,nation,opts){root.nation=nation;root.opts=opts},nextWorldCupNation,isWorldCupNation,renderWorldCupBracket(root,wc,opts){root.wc=wc;root.opts=opts},renderWorldCupLineup(root,wc,opts){root.wc=wc;root.opts=opts},drawScorerCar(){},fillWorldCupNations(){},WORLD_CUP_TRAITS,nationName,nationLabel,worldCupLabel,cupHud:{update(){},hide(){}},cupEventsViewer:{sync(){},close(){}},syncRoomAccountRewards(){},footballRankRun:null,submitRankedScore:async()=>false,ownedSkin:()=>'',currentAccount:()=>null,accountGarage:()=>null,footballSkin:'',setCupBadge,cupEventLabel,createCupResultsView,URL,URLSearchParams,Math,Number,JSON,Promise,setTimeout:(fn)=>{fn();return 1},clearTimeout(){},FOOTBALL_PROTOCOL:1,FOOTBALL_TEAM_PALETTE,normaliseTeamColours,teamColour,garageDraft:null,garageOrigin:null,neutral:()=>({steer:0,throttle:0,brake:false}),
 location:{href:'https://example.test/car-football.html'+(integrated?'?integrated=1':''),search:integrated?'?integrated=1':'',replace:x=>nav.push(x)},
 window:{parent:{hancockLANTransport:t},addEventListener:(k,fn)=>events[k]=fn,confirm:()=>true},
 paintCar(){},document:{body:{classList:{add:x=>classes.add(x)}},querySelector:x=>node(x),querySelectorAll:()=>[],createElement:()=>{const el=node('created'+nodes.size);Object.defineProperty(el,'id',{get(){return this._id},set(v){this._id=v;nodes.set(v,this)},configurable:true});return el}},
 sessionStorage:{getItem:k=>keys.get(k)||null,setItem:(k,v)=>keys.set(k,v),removeItem:k=>keys.delete(k)},
 performance:{now:()=>100},$:(id)=>node(id),show:(id,v)=>node(id).hidden=!v,status:(id,v)=>node(id).textContent=v||'',requestLandscape(){},newSolo(){calls.push(['solo'])},
 phaseKey:'',screen:'menu',mode:'solo',transport:null,connectionGeneration:0,requestSeq:0,lastReceivedSeq:0,lastPoll:0,footballPollTimer:0,clearTimeout(){},pollFootball(){},lastReceiveAt:0,roomReceivedAt:0,errorCount:0,pending:0,onlineBusy:false,game:null,room:null,you:null,latest:null,older:null,paused:false,exitOpen:false,lobbyKey:'',roundTrip:0,goalEvent:null,goalFlashUntil:0,goalCardKey:'',cameraMode:'ball',DEFAULT_CAMERA:'ball',cachedReplay:null,resultShown:false,arena:{clear(){}},smoother:{clear(){},push(){}},
 setReplayUI(){},syncCamButton(){},syncOrientation(){},requestAnimationFrame(){},loop(){},clearInput(){},busy(){},makeTeams,formatCode:x=>x,vehicleInfo:id=>({id,name:'Car '+id}),setCarChoice:(where,id)=>node(where==='home'?'car':'lobbyCar').value=id,carStore:'car',save(){},
 switchScreen:n=>{ctx.screen=n;phaseChanges.push(n);if(n==='menu'||n==='lobby'){ctx.resultShown=false;ctx.latest=ctx.older=null}}
 };
 ctx.window.window=ctx.window;
 vm.createContext(ctx);
 vm.runInContext(chunks.join('\n')+'\nthis.test={resumeFootball,accept,request,returnPressed,paintResultReturn,returnMainLobby,leaveRoom,get integrated(){return integrated},get transitioning(){return transitioning}};',ctx);
 return{ctx,room,t,keys,calls,nav,events,nodes,phaseChanges,get:id=>node(id)};
}
assert.match(html,/html\.football-handoff #menu\{display:none!important\}/);assert.match(html,/id="handoffError"/);assert.match(html,/id="lobbyMainReturn"/);assert.doesNotMatch(html,/id="ready"/);
assert.match(html,/car-football\.js\?v=162/);assert.match(html,/car-football\.css\?v=19/);
assert.match(css,/#ready\.readyTag\{/,'Ready-green styling retained');assert.match(source,/garageDone.*closeGarage\(true\)/,'Confirm-only garage retained');
assert.match(source,/if\(mode==='online'&&screen==='results'&&room\?\.returnAt&&errorCount===0\)/,'Integrated auto-return countdown');
assert.match(source,/pending<\(screen==='match'\?pacing\.maxInFlight:1\)/,'Integrated lobby/results have one poll at a time');
const match={tick:1,phase:'finished',winner:'red',score:{red:2,blue:1},cars:[{id:'p0',name:'Steve',team:'red',goals:2,touches:9},{id:'p1',name:'Becky',team:'blue',goals:1,touches:6}]};
function results(c){const s=clone(c.room);s.phase='results';s.round=1;s.match=clone(match);s.serverTime=10000;s.returnAt=20000;return s}
function main(c){return {mode:'online',phase:'lobby',code:c.room.code,you:c.room.you,host:c.room.host,track:'sunset',laps:3,players:clone(c.room.players)}}
for(const n of [2,4])for(const host of [true,false]){
 const c=create({host,n});
 assert.equal(c.ctx.test.integrated,true);assert.deepEqual(c.calls,[['attach']]);assert.equal(c.ctx.screen,'lobby');assert.deepEqual(c.phaseChanges,['lobby']);assert.equal(c.keys.has('hancockFootballPending'),false);assert.equal(c.keys.get('hancockMotorwayRoom'),'keep');
 assert.equal(c.keys.get('hancockLanPendingRace'),'unrelated-before-return');assert.equal(c.get('lobbyMainReturn').hidden,!host);
 assert.equal(c.get('ready').textContent,'READY UP');assert.equal(c.get('start').disabled,true); // group stays in team lobby until second ready/start
 c.events.pagehide();assert.ok(!c.calls.some(x=>x[0]==='close'),'Do not close persistent transport on integrated pagehide');
 const ownReady=clone(c.room);ownReady.players.find(p=>p.id===c.room.you).ready=true;c.t.next=ownReady;c.get('ready').onclick();await new Promise(r=>setImmediate(r));assert.equal(c.get('ready').textContent,'✓ READY');assert.ok(c.calls.some(x=>x[0]==='ready'&&x[1].ready===true));
 c.t.next=c.room;c.get('ready').onclick();await new Promise(r=>setImmediate(r));assert.equal(c.get('ready').textContent,'READY UP');assert.ok(c.calls.some(x=>x[0]==='ready'&&x[1].ready===false));
 const second=clone(c.room);second.players.forEach(p=>p.ready=true);c.ctx.test.accept(second);assert.equal(c.get('start').disabled,!host);assert.equal(c.get('ready').textContent,'✓ READY');
 c.ctx.test.accept(results(c));assert.equal(c.ctx.screen,'results');assert.equal(c.get('resultBack').hidden,true);assert.equal(c.get('rematch').hidden,true);assert.equal(c.get('rematch').disabled,true);assert.match(c.get('resultInfo').textContent,/Returning everyone to team selection in 10s/);
 c.get('rematch').onclick();await new Promise(r=>setImmediate(r));assert.ok(!c.calls.some(a=>a[0]==='continue'));
 c.t.next=results(c);await c.ctx.test.request('poll',{},true);assert.equal(c.ctx.screen,'results');assert.equal(c.nav.length,0);
 c.get('resultBack').onclick();assert.ok(!c.calls.some(a=>a[0]==='return-lobby'));
 const reset=clone(c.room);reset.round=1;c.t.next=reset;await c.ctx.test.request('poll',{},true);assert.equal(c.ctx.screen,'lobby');assert.equal(c.get('ready').textContent,'READY UP');assert.equal(c.get('start').disabled,true);assert.equal(c.nav.length,0);
 if(host){c.t.next=main(c);c.get('lobbyMainReturn').onclick();await new Promise(r=>setImmediate(r));assert.ok(c.calls.some(a=>a[0]==='return-lobby'))}
 else {c.get('lobbyMainReturn').onclick();assert.ok(!c.calls.some(a=>a[0]==='return-lobby'));c.t.next=main(c);await c.ctx.test.request('poll',{},true)}
 assert.equal(c.nav.length,1);assert.equal(c.ctx.test.transitioning,true);assert.equal(c.calls.filter(a=>a[0]==='suspend').length,1);assert.ok(!c.calls.some(a=>a[0]==='close'));assert.deepEqual(JSON.parse(c.keys.get('hancockLanPendingRace')),{action:'rematch',data:{track:'sunset',laps:3,fromFootball:true,code:'ABCD2345',you:c.room.you}});
 assert.match(c.nav[0],/index\.html\?embedded=1&v=19233&track=sunset/);c.events.pagehide();assert.ok(!c.calls.some(a=>a[0]==='close'));await c.ctx.test.request('poll');assert.equal(c.nav.length,1,'Stop polling/navigation after transition');
}
// Host team lobby return and transient failure recover without severing room.
const c=create({host:true,n:4});c.t.fail=true;c.get('lobbyMainReturn').onclick();await new Promise(r=>setImmediate(r));
assert.equal(c.get('lobbyMainReturn').disabled,false);assert.match(c.get('lobbyStatus').textContent,/temporary timeout/);assert.equal(c.nav.length,0);
for(let i=0;i<6;i++)await c.ctx.test.request('poll',{},true);
assert.ok(!c.calls.some(a=>a[0]==='close'));assert.match(c.get('lobbyStatus').textContent,/Retrying/);
c.t.fail=false;c.t.next=main(c);await c.ctx.test.request('poll',{},true);assert.equal(c.nav.length,1);
// Expired handoff cannot flash or fall through to solo/host/join; recovery is visible.
const invalid=create({valid:false});assert.equal(invalid.ctx.test.integrated,false);assert.equal(invalid.get('menu').hidden,true);assert.equal(invalid.get('handoffError').hidden,false);assert.match(invalid.get('handoffBack').href,/index\.html\?embedded=1&v=19233/);assert.ok(['solo','host','join'].every(id=>invalid.get(id).disabled));assert.equal(invalid.calls.length,0);
// Solo replay is not the integrated multiplayer rematch feature.
const offline=create({integrated:false});offline.ctx.test.accept(results(offline));assert.equal(offline.get('rematch').textContent,'PLAY AGAIN ›');assert.equal(offline.get('rematch').hidden,false);offline.get('rematch').onclick();assert.ok(offline.calls.some(a=>a[0]==='solo'));
// Standalone behavior preserved: continue for both buttons and close on pagehide.
const solo=create({integrated:false});assert.equal(solo.ctx.test.integrated,false);solo.ctx.mode='online';solo.ctx.transport=solo.t;solo.ctx.test.accept(solo.room);solo.ctx.test.accept(results(solo));assert.equal(solo.get('resultBack').hidden,false);assert.equal(solo.get('resultBack').textContent,'RETURN TO LOBBY');assert.equal(solo.get('rematch').textContent,'READY FOR NEXT MATCH');assert.match(solo.get('resultInfo').textContent,/automatically/);solo.events.pagehide();assert.ok(solo.calls.some(a=>a[0]==='close'));
console.log('PASS integrated 2/4 player host/guest entry, second ready/start, no rematch, automatic team lobby return, host return, guest auto restore, identity and connection preservation, retries, standalone behavior.');

// Two ready humans may be teammates only in an exhibition explicitly enabled
// by the relay. The old client/server and Cup snapshots retain the normal rule.
for(const host of [true,false]){
 const c=create({host,n:2});const co=clone(c.room);co.exhibitionCoop=true;co.players.forEach(p=>{p.team='red';p.ready=true});c.ctx.test.accept(co);
 assert.equal(c.get('start').disabled,!host);assert.match(c.get('lobbyStatus').textContent,/Two human teammates vs two AI bots/);
 c.ctx.test.accept({...co,exhibitionCoop:false});assert.equal(c.get('start').disabled,true);assert.match(c.get('lobbyStatus').textContent,/at least one human/);
}

// Integrated World Cup bracket gates readying; host alone automatically issues
// the existing validated start command after every human is confirmed ready.
for(const host of [true,false]){
 const c=create({host,n:2});const series=new WorldCupSeries('england',123);
 const snap=clone(c.room);snap.exhibitionCoop=true;snap.worldCupSupported=true;snap.worldCupAvailable=true;snap.worldCup=series.snapshot();snap.teamColours={red:'england',blue:series.opponent};snap.players.forEach(p=>p.team='red');
 c.ctx.test.accept(snap);
 assert.equal(c.get('worldCupBracketModal').hidden,false);assert.equal(c.get('footballTeamGrid').hidden,true);assert.equal(c.get('worldCupLineup').hidden,false);
 assert.equal(c.get('worldCupLineup').opts.players.length,4);assert.equal(c.get('worldCupLineup').opts.players.filter(p=>p.bot).length,2);
 c.get('worldCupLineup').opts.onReady(true);assert.ok(!c.calls.some(a=>a[0]==='ready'),'no ready before closing bracket');
 c.get('worldCupBracketContent').opts.onNext();assert.equal(c.get('worldCupBracketModal').hidden,true);
 const allReady=clone(snap);allReady.players.forEach(p=>p.ready=true);
 c.t.next=allReady;c.get('worldCupLineup').opts.onReady(true);await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 assert.equal(c.calls.filter(a=>a[0]==='ready').length,1);assert.equal(c.calls.filter(a=>a[0]==='start').length,host?1:0);
 c.ctx.test.accept(allReady);assert.equal(c.calls.filter(a=>a[0]==='start').length,host?1:0,'duplicate snapshots never start twice');
 series.start();series.record({phase:'finished',winner:'red',score:{red:2,blue:1}});
 const next=clone(snap);next.round=1;next.worldCup=series.snapshot();next.teamColours.blue=series.opponent;
 c.ctx.test.accept(next);assert.equal(c.get('worldCupBracketModal').hidden,false);assert.equal(c.get('worldCupBracketContent').wc.index,1);assert.deepEqual(c.get('worldCupBracketContent').wc.rounds[0][0].score,[2,1]);
 c.get('worldCupBracketContent').opts.onNext();assert.equal(c.get('worldCupLineup').wc.opponent,series.opponent);
}

// Dedicated nation carousel is required before the first bracket.
for(const host of [true,false]){
 const c=create({host,n:2}),series=new WorldCupSeries('england',987);
 const choice=clone(c.room);choice.worldCup=series.snapshot();choice.worldCupNationConfirmed=false;choice.worldCupAvailable=true;choice.teamColours={red:'england',blue:series.opponent};choice.players.forEach(p=>p.team='red');
 c.ctx.test.accept(choice);assert.equal(c.get('worldCupNationPicker').hidden,false);assert.equal(c.get('worldCupBracketModal').hidden,true);assert.equal(c.get('worldCupLineup').hidden,true);assert.equal(c.get('start').disabled,true);
 const picker=c.get('worldCupNationPickerContent');assert.equal(picker.opts.host,host);
 picker.opts.onStep(1);assert.equal(picker.nation,host?'argentina':'england');
 if(host){const confirmed=clone(choice);const actual=new WorldCupSeries('argentina',123);confirmed.worldCup=actual.snapshot();confirmed.worldCupNationConfirmed=true;confirmed.teamColours={red:'argentina',blue:actual.opponent};c.t.next=confirmed;await picker.opts.onConfirm('argentina');assert.ok(c.calls.some(x=>x[0]==='config'&&x[1].nation==='argentina'));assert.equal(c.get('worldCupNationPicker').hidden,true);assert.equal(c.get('worldCupBracketModal').hidden,false)}
 else{await picker.opts.onConfirm('argentina');assert.ok(!c.calls.some(x=>x[0]==='config'));const confirmed=clone(choice);confirmed.worldCupNationConfirmed=true;c.ctx.test.accept(confirmed);assert.equal(c.get('worldCupNationPicker').hidden,true);assert.equal(c.get('worldCupBracketModal').hidden,false)}
}
