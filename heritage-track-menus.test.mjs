import {readFileSync,existsSync} from 'node:fs';import assert from 'node:assert/strict';import vm from 'node:vm';
const html=readFileSync('index.html','utf8'),garage=readFileSync('garage-client.js','utf8'),css=readFileSync('heritage-track-menus.css','utf8');
const shell=readFileSync('play.html','utf8');
assert.match(shell,/index\.html/,'Play shell still enters circuit client');
assert.match(html,/href="heritage-track-menus\.css(?:\?v=\d+)?"/);
for(const id of ['mapMenu','menuHome','mapBack','modeHeading','chooseSunset','chooseLondon','chooseCliff','shotSunset','shotMetro','shotCliff','boardModal','boardCard','boardTrack','boardCategory','boardRefresh','boardClose','boardRows','boardMsg','again','goHome','trialBoard']){
 assert.ok(html.includes('id="'+id+'"'),'missing '+id);
}
for(const id of ['lanCloseTrackPicker','lanTrackChoices','lanResultRows','lanContinue'])assert.ok(garage.includes('id="'+id+'"'));
assert.match(garage,/btn\.dataset\.track=id/);
assert.match(css,/grid-template-columns:repeat\(6,minmax\(0,1fr\)\)!important/);
assert.match(css,/data-track=football.*data-track=motorway.*grid-column:span 3/);
assert.match(css,/td:nth-child\(4\).*display:table-cell!important/);
assert.match(css,/orientation:portrait/);assert.match(css,/min-height:44px/);
const slice=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
assert.match(slice(html,'async function boardRefresh(){','function boardStartRun(kind){'),/fetchLeaderboard\(/,'Leaderboard fetches account rankings');
assert.match(slice(garage,' function renderResults(r){',' function formatRaceTime('),/lanContinue/,'Online result continue retained');
let posted=[],refreshes=0,started=[],returned=0,reveal,gpScores=[];
const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,classList:{add(){},toggle(){}},style:{},textContent:id==='position'?'1 / 4':''});return nodes.get(id)};
const ctx={offlineCircuitCup:null,rankingLocalKey:k=>k,document:{getElementById:el,body:{classList:{add(){}}}},$ :el,window:{parent:{postMessage:m=>posted.push(m)}},location:{origin:'https://example.invalid'},selectedMenuMode:null,refreshGarageButton:()=>refreshes++,pauseLogoSrc:'data:image/webp;base64,test',ACTIVE_TRACK:'cliff',boardRefresh:()=>refreshes++,mode:'race',lapSession:{kind:'race',track:'cliff',car:'fiesta',run:{id:'fixture-gp'}},submitRankedScore:(...d)=>{gpScores.push(d);return Promise.resolve(true)},raceTime:167.38,player:{best:39.99,runBestLap:54.26,t:.01},completedLaps:3,ais:[],beginFinishCelebration:done=>{reveal=done},running:true,localStorage:{getItem:()=>null,setItem(){}},sessionStorage:{removeItem(){}},format:n=>String(n),start:m=>started.push(m),clearTouchControls(){},gameControls:{clearKeys(){}},clearCircuitVfxFlags(){},resetCircuitVfx(){},returnToHome(){returned++},attachCircuitLapAward(){},clearCircuitTiming(){},paused:false,starting:false,lan:{finish(){throw Error('wrong path')}}};
vm.createContext(ctx);
vm.runInContext(slice(html,'function circuitPresentation(track)','function setTrackSelection()')+'\n'+slice(html,'function showMapMenu(m)','document.getElementById(\'mapBack\').onclick')+'\n'+slice(html,'function openBoard()','\n')+'\n'+slice(html,'function finish(){','function input(){'),ctx);
ctx.showMapMenu('race');assert.equal(el('modeHeading').textContent,'GRAND PRIX');assert.equal(el('mapMenu').hidden,false);assert.equal(el('menuHome').hidden,true);
ctx.showMapMenu('trial');assert.equal(el('modeHeading').textContent,'TIME TRIAL');ctx.showHomeMenu();assert.equal(el('mapMenu').hidden,true);assert.equal(el('menuHome').hidden,false);
ctx.openBoard();assert.equal(el('heritageBoardLogo').src,ctx.pauseLogoSrc);assert.equal(el('boardTrack').value,'cliff');
ctx.finish();assert.deepEqual(gpScores,[[ctx.lapSession.run,'circuit_gp_win',167380,'cliff','fiesta']]);assert.equal(typeof reveal,"function");assert.equal(el("panel").innerHTML,undefined);reveal();assert.match(el('panel').innerHTML,/CLIFFHANGER/);assert.match(el('panel').innerHTML,/167.38/);assert.match(el('panel').innerHTML,/54.26/);assert.match(el('panel').innerHTML,/1 \/ 4/);el('again').onclick();el('goHome').onclick();assert.deepEqual(started,['race']);assert.equal(returned,1);
assert.match(css,/\.heritageTotal/);
for(const [id,name,art] of [['sunset','SUNSET CIRCUIT','sunset-circuit.jpg'],['london','METRO GRAND PRIX','metro-grand-prix.jpg'],['cliff','CLIFFHANGER','cliffhanger.jpg'],['topgear','TOP GEAR TEST TRACK','topgear-test-track.jpg'],['heathfield','HEATHFIELD STREET CIRCUIT','heathfield-street.jpg']]){
 assert.ok(existsSync('hancock-track-art/'+art));
 ctx.showSoloFinish(false,id,80.58,4);
 assert.ok(el('panel').innerHTML.includes(name),id+' result label');
 assert.ok(el('panel').innerHTML.includes('hancock-track-art/'+art),id+' result cinematic');
 assert.equal(el('panel').innerHTML.includes('topgearResultArt'),id==='topgear');
}
assert.match(slice(html,'function pause(){',"$('pause').addEventListener"),/circuitPresentation\(ACTIVE_TRACK\)\.art/);
assert.match(slice(html,'function pause(){',"$('pause').addEventListener"),/circuitPresentation\(ACTIVE_TRACK\)\.name/);
assert.ok(existsSync('hancock-track-art/topgear-logo.webp'));assert.match(css,/topgearResultArt::before/);assert.match(css,/topgear-logo\.webp/);assert.match(garage,/topgearSelected/);assert.match(garage,/isTopgearLobby/);
assert.match(css,/heritageResultActions\{display:grid!important;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);

console.log('PASS actual client map navigation, active-race values and return/replay, lap times open + ranking fetch, multiplayer result logic untouched, IDs, CSS scopes/responsive touch controls, parent shell entry.');
assert.match(garage,/function mapChoiceArt\(track,id\)/);
assert.equal((garage.match(/const art=mapChoiceArt\(track,id\)/g)||[]).length,2);
assert.match(css,/\.onlineMapArt\{display:block;position:relative;overflow:hidden/);
assert.match(css,/\.onlineMapArt>\.topgearCardBadge\{position:absolute;inset:12% 20%/);
assert.doesNotMatch(css,/\.lanTrackChoice\[data-track=topgear\]::before|\.lanLobbyMapCard\[data-track=topgear\]::before/);
