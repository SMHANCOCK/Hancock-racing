import {readFileSync} from 'node:fs';
import {newLaunchCar,stepLaunchCar,launchIntent,packDrive,applyLaunchBatch,DRIVE_KEYS,canAlignCar,alignmentInfo} from './shuffleboard-drive.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD,SHOT_MS,END_MS,createShuffleMatch,shuffleTurn,takeShuffleShot,advanceShuffle,resolveShot,scoreEnd,puckPoints,chooseShuffleAI,dropShufflePlayer,shotReaction} from './shuffleboard-engine.js';
import {Room} from './online-relay/room-state.js';
import {completedOnlineEntries,completedRaceParticipations} from './online-relay/account-membership.js';
const players=n=>Array.from({length:n},(_,slot)=>({id:'p'+slot,slot,name:'Player '+slot}));
test('2, 3 and 4 players alternate evenly; a solo teammate takes every turn for their side',()=>{
 for(const n of [2,3,4]){
  const m=createShuffleMatch(players(n));let now=0,turns=[];
  for(let i=0;i<8;i++){const t=shuffleTurn(m);turns.push(t.id);takeShuffleShot(m,t.id,{aim:i%2?.55:-.55,power:.85,spin:0,shot:t.shot},now);now=m.readyAt}
  assert.deepEqual(turns,n===2?['p0','p1','p0','p1','p0','p1','p0','p1']:n===3?['p0','p1','p2','p1','p0','p1','p2','p1']:['p0','p1','p2','p3','p0','p1','p2','p3']);
  advanceShuffle(m,now);assert.equal(m.end,2);assert.equal(m.shot,0);
 }
});
test('table zones, line rules, hanger, invalid offboard and both teams bank all valid pucks',()=>{
 const red=(id,z,x=0)=>({id,team:'red',z,x}),blue=(id,z)=>({id,team:'blue',z,x:0});
 assert.equal(puckPoints(red('a',30)),1);assert.equal(puckPoints(red('a',33)),2);assert.equal(puckPoints(red('a',38)),3);assert.equal(puckPoints(red('a',39.8)),4);assert.equal(puckPoints(red('a',36.2)),2);assert.equal(puckPoints(red('a',41)),0);assert.equal(puckPoints(red('a',37,4)),0);
 assert.deepEqual(scoreEnd([red('a',39.8),blue('b',33),red('c',36.7),red('d',30)]),{red:8,blue:2,winner:'red',scoring:['a','b','c','d']});
 assert.deepEqual(scoreEnd([red('a',37),blue('b',37)]),{red:3,blue:3,winner:null,scoring:['a','b']});
});
test('power and spin are easy to place; collision can push rival from board and visual replay is exact',()=>{
 const shot={id:'p1',team:'red',aim:0,power:.9,spin:0},a=resolveShot([],shot,true),b=resolveShot([],shot);
 assert.equal(puckPoints(b.board[0]),3);assert.deepEqual(a.board,b.board);assert.deepEqual(a.frames.at(-1),b.board);
 const left=resolveShot([],{...shot,spin:-1}).board[0],right=resolveShot([],{...shot,spin:1}).board[0];assert.ok(left.x<-.15&&right.x>.15);
 const victim={id:'v',team:'blue',x:0,z:39,out:false},hard={...shot,power:1,serial:3,before:[victim]},knock=resolveShot([victim],hard).board;
 assert.ok(knock.find(p=>p.id==='v').out);assert.equal(shotReaction(hard,knock),'PUCK OFF!');
});
test('relay gates capabilities, rejects out-of-turn/stale/direct shot, verifies actual driving contact and avoids account results',()=>{
 let time=0;const room=new Room('ABCD2345',()=>time,{track:'shuffleboard',mode:'online',laps:3,maxPlayers:4});
 assert.throws(()=>room.register('legacy',{name:'Old',shuffleboardVersion:1}),/latest/);
 for(const p of players(4)){room.register(p.id,{...p,car:'mini',shuffleboardVersion:9},p.slot===0);room.act(p.id,'ready',{track:'shuffleboard',laps:1,ready:true})}
 assert.equal(room.act('p0','start').phase,'shuffle-lobby');for(const p of players(4))room.act(p.id,'ready',{ready:true});
 const start=room.act('p0','start');time=start.startAt+500;
 const s={round:start.round,shuffleDrive:{shot:1,from:0,runs:[[4,1],[0,1],[4,28]]}};
 assert.throws(()=>room.act('p1','poll',s),/turn/);assert.throws(()=>room.act('p0','poll',{...s,round:0}),/Invalid/);
 assert.throws(()=>room.act('p0','poll',{round:start.round,shuffleShot:{shot:1,aim:0,power:.9}}),/update/);
 let snap=room.act('p0','poll',s);assert.equal(snap.shuffleboard.serial,0);assert.equal(snap.shuffleboard.drive.steps,30);assert.ok(snap.shuffleboard.drive.z<0);
 assert.equal(room.act('p0','poll',s).shuffleboard.drive.steps,30); // duplicate ignored
 assert.deepEqual(room.act('p1','poll',{round:start.round}).shuffleboard.drive,snap.shuffleboard.drive);
 time+=2000;snap=room.act('p0','poll',{round:start.round,shuffleDrive:{shot:1,from:30,runs:[[4,120]]}});
 assert.equal(snap.shuffleboard.serial,1);assert.ok(snap.shuffleboard.lastShot.carImpact.speed>7);
 assert.equal(room.act('p0','poll',s).shuffleboard.serial,1);
 assert.deepEqual(completedOnlineEntries(room),[]);assert.deepEqual(completedRaceParticipations(room),[]);
});
test('first to fourteen and disconnect resolve correctly; AI picks a legal competitive shot',()=>{
 const m=createShuffleMatch(players(2));const ai=chooseShuffleAI(m);assert.ok(ai.power>=.05&&ai.power<=1);
 m.scores.red=12;m.pucks=[{id:'a',team:'red',x:0,z:38,out:false}];m.shot=8;m.readyAt=0;advanceShuffle(m,0);assert.equal(m.finished,true);assert.equal(m.winner,'red');assert.equal(m.scores.red,15);
 const d=createShuffleMatch(players(3));dropShufflePlayer(d,'p2',0);assert.deepEqual(d.teams.red,['p0']);dropShufflePlayer(d,'p1',0);assert.equal(d.finished,true);assert.equal(d.winner,'red');
});
test('full throttle overhits across roster; timed easing produces points and offset produces spin',()=>{
 for(const car of ['fiesta','mini','sport','veyron','estate']){
  const p=newLaunchCar(car);for(let i=0;i<180&&!p.hit;i++)stepLaunchCar(p,4);assert.ok(p.hit);
  assert.equal(resolveShot([],{id:'p',team:'red',...launchIntent(p)}).board[0].out,true);
  const controlled=newLaunchCar(car);for(const [mask,n] of [[4,65],[0,12],[4,180]])for(let i=0;i<n&&!controlled.hit;i++)stepLaunchCar(controlled,mask);
  assert.ok(controlled.hit);assert.equal(puckPoints(resolveShot([],{id:'p',team:'red',...launchIntent(controlled)}).board[0]),2);
  const q=newLaunchCar(car);for(let i=0;i<150;i++)stepLaunchCar(q,8);const backed=q.z;assert.ok(backed<p.z);
  for(let i=0;i<250&&!q.hit;i++)stepLaunchCar(q,4);assert.ok(q.hit);
  assert.equal(resolveShot([],{id:'p',team:'red',...launchIntent(q)}).board[0].out,true,'long run-up can overhit the far end');
 }
 const p=newLaunchCar('fiesta');for(let i=0;i<15;i++)stepLaunchCar(p,2);assert.ok(p.x>0&&canAlignCar(p));assert.equal(p.yaw,0);
 for(let i=0;i<140&&!p.hit;i++)stepLaunchCar(p,4);assert.ok(p.hit);assert.ok(launchIntent(p).spin<-.3);
});
test('miss the puck, reverse, realign and try again without losing the turn or escaping launch lane',()=>{
 const p=newLaunchCar('fiesta'),run=(mask,n)=>{for(let i=0;i<n;i++)stepLaunchCar(p,mask)};
 run(2,50);run(4,130);assert.equal(p.hit,null);assert.ok(Math.abs(p.x)<3);
 const before=p.z;run(8,170);assert.ok(p.z<before);run(0,190);assert.ok(canAlignCar(p));run(1,50);run(4,220);assert.ok(p.hit);
 assert.ok(Math.abs(p.x)<3&&p.z<BOARD.launch);
});
test('compressed driving inputs reproduce pose and enforce step order, clock and masks',()=>{
 const inputs=Array.from({length:55},(_,i)=>i<10?2:4),a=newLaunchCar('fiesta'),b=newLaunchCar('fiesta');
 for(const m of inputs)stepLaunchCar(a,m);
 const packet=packDrive(inputs,0);assert.deepEqual(packet.runs,[[2,10],[4,45]]);applyLaunchBatch(b,packet,60);
 assert.deepEqual(a,b);applyLaunchBatch(b,packet,60);assert.deepEqual(a,b);
 assert.throws(()=>applyLaunchBatch(b,{from:60,runs:[[4,1]]},80),/gap/);
 assert.throws(()=>applyLaunchBatch(b,{from:55,runs:[[16,1]]},80),/Invalid/);
 assert.throws(()=>applyLaunchBatch(b,{from:55,runs:[[4,1],[0,1],[4,28]]},60),/ahead/);
});

test('off-centre contact can genuinely send puck into a side gutter; timed coasting can make a hanger',()=>{
 const p=newLaunchCar('fiesta');for(const [mask,n] of [[2,29],[4,180]])for(let i=0;i<n&&!p.hit;i++)stepLaunchCar(p,mask);
 assert.ok(p.hit);const q=resolveShot([],{id:'p',team:'red',...launchIntent(p)}).board[0];assert.equal(q.out,true);assert.ok(Math.abs(q.x)>BOARD.width/2);
 const h=newLaunchCar('fiesta');for(const [mask,n] of [[4,65],[0,6],[4,180]])for(let i=0;i<n&&!h.hit;i++)stepLaunchCar(h,mask);
 assert.ok(h.hit);assert.equal(puckPoints(resolveShot([],{id:'h',team:'red',...launchIntent(h)}).board[0]),4);
});

test('the whole puck must cross the halfway line to earn the first point; short shots do not register',()=>{
 assert.equal(BOARD.one,(BOARD.start+BOARD.length)/2);
 const puck=z=>({id:'p',team:'red',x:0,z,out:false});
 assert.equal(puckPoints(puck(BOARD.one+BOARD.radius-.01)),0);
 assert.equal(puckPoints(puck(BOARD.one+BOARD.radius+.01)),1);
 assert.equal(puckPoints(puck(24)),1);
 assert.equal(scoreEnd([puck(18)]).red,0);assert.equal(scoreEnd([puck(23)]).red,1);
 assert.equal(shotReaction({id:'p',team:'red',before:[]},[puck(18)]),'SHORT OF HALFWAY');
 assert.equal(shotReaction({id:'p',team:'red',before:[]},[puck(23)]),'1 POINT ZONE');
});

test('touch buttons suppress mobile copy selection without disabling native setup inputs',()=>{
 const html=readFileSync('car-shuffleboard.js','utf8'),css=readFileSync('car-shuffleboard.css','utf8');
 assert.match(html,/\['selectstart','contextmenu','dragstart'\]/);
 assert.match(html,/selectionchange/);assert.match(html,/\.controls,#view/);
 assert.match(css,/-webkit-touch-callout:none!important/);assert.match(css,/touch-action:none!important/);
});

test('after lining up, steering inputs do not move the car while driving',()=>{
 for(const mask of [1,2]){
  const p=newLaunchCar();for(let i=0;i<15;i++)stepLaunchCar(p,mask);
  const x=p.x;for(let i=0;i<180&&!p.hit;i++)stepLaunchCar(p,4|mask);
  assert.ok(p.hit);assert.equal(p.x,x);assert.equal(p.yaw,0);assert.equal(p.steer,0);
 }
});
test('touch and keyboard use position controls while stationary and lock aim during the run-up',()=>{
 const client=readFileSync('car-shuffleboard.js','utf8');
 assert.match(client,/el.disabled=!ready\|\|\(!placing&&!align\)/);
 assert.match(client,/placing\?'MOVE PUCK':align\?'LINE UP':'AIM LOCKED'/);
});

test('puck positioning precedes car alignment, needs a new throttle press, and shifts the actual launch origin',()=>{
 const p=newLaunchCar('fiesta',true),initialZ=p.z;
 const run=(mask,n)=>{for(let i=0;i<n&&!p.hit;i++)stepLaunchCar(p,mask)};
 run(2,40);assert.ok(p.placingPuck);assert.ok(p.puckX>1.2);assert.equal(p.x,0);assert.equal(p.z,initialZ);
 const start=p.puckX;run(4,30);assert.equal(p.placingPuck,false);assert.equal(p.releaseGas,true);assert.equal(p.speed,0);assert.equal(p.z,initialZ);
 run(0,1);assert.ok(!p.releaseGas);run(2,40);assert.equal(p.x,start);assert.equal(p.puckX,start);
 run(4,65);run(0,12);run(4,130);assert.ok(p.hit);
 const intent=launchIntent(p);assert.equal(intent.startX,start);assert.ok(Math.abs(intent.spin)<.001);
 const trajectory=resolveShot([],{id:'placed',team:'red',...intent},true);
 assert.equal(trajectory.frames[0][0].x,start);assert.ok(Math.abs(trajectory.board[0].x-start)<.001);assert.equal(puckPoints(trajectory.board[0]),2);
 const m=createShuffleMatch(players(2));takeShuffleShot(m,'p0',{shot:1,...intent},0);
 assert.equal(m.lastShot.startX,start);assert.deepEqual(resolveShot(m.lastShot.before,m.lastShot).board,m.pucks);
 const bound=newLaunchCar('fiesta',true);for(let i=0;i<400;i++)stepLaunchCar(bound,2);
 assert.ok(bound.puckX+BOARD.radius<BOARD.width/2);assert.equal(bound.x,0);
 assert.throws(()=>resolveShot([],{id:'invalid',team:'red',aim:0,power:.8,startX:50}),/guide/);
});
test('relay placement packets preserve phase and puck x for spectators and do not allow direct shots',()=>{
 let t=0;const room=new Room('WXYZ2345',()=>t,{track:'shuffleboard',mode:'online',laps:1,maxPlayers:4});
 for(const p of players(4)){room.register(p.id,{...p,car:'fiesta',shuffleboardVersion:9},p.slot===0);room.act(p.id,'ready',{track:'shuffleboard',laps:1,ready:true})}
 assert.equal(room.act('p0','start').phase,'shuffle-lobby');for(const p of players(4))room.act(p.id,'ready',{ready:true});
 const r=room.act('p0','start');t=r.startAt+1500;
 const packet=(from,runs)=>({round:r.round,shuffleDrive:{shot:1,from,runs}});
 let snap=room.act('p0','poll',packet(0,[[1,36]]));assert.equal(snap.shuffleboard.drive.x,0);assert.ok(snap.shuffleboard.drive.puckX< -1);
 for(const q of ['p1','p2','p3'])assert.deepEqual(room.act(q,'poll',{round:r.round}).shuffleboard.drive,snap.shuffleboard.drive);
 t+=2000;snap=room.act('p0','poll',packet(36,[[4,1],[0,1],[1,36],[4,65],[0,12],[4,65]]));
 assert.ok(snap.shuffleboard.lastShot);assert.ok(snap.shuffleboard.lastShot.startX< -1);assert.equal(snap.shuffleboard.lastShot.spin,0);
 for(const q of ['p1','p2','p3'])assert.deepEqual(room.act(q,'poll',{round:r.round}).shuffleboard.lastShot,snap.shuffleboard.lastShot);
});
test('clean scoreboard shows only running totals and round score without calculations',()=>{
 const client=readFileSync('car-shuffleboard.js','utf8'),html=readFileSync('car-shuffleboard.html','utf8');
 assert.doesNotMatch(client,/BANKED|ROUND TOTAL AT END|zoneChanges/);assert.doesNotMatch(html,/BANKED|redLive|blueLive/);
 assert.match(client,/textContent=pts\[team\]/);assert.match(client,/textContent=result.red\+' — '\+result.blue/);
 assert.match(client,/points\+' '\+\(points===1\?'POINT':'POINTS'\)/);
});
test('clubhouse hardwood is a single baked surface without freestanding gold lamps or reflection passes',()=>{
 const source=readFileSync('shuffleboard-arena.js','utf8');
 assert.match(source,/new THREE\.PlaneGeometry\(28,91\)/);assert.match(source,/map:floorMap,roughness:\.31/);
 assert.doesNotMatch(source,/side\*8,2\.42|side\*8,2\.6/);
});
test('approved central HUD uses actual car previews and per-player puck icons, with controls at bottom',()=>{
 const html=readFileSync('car-shuffleboard.html','utf8'),src=readFileSync('car-shuffleboard.js','utf8'),css=readFileSync('car-shuffleboard.css','utf8');
 assert.match(html,/id="redRoster"/);assert.match(html,/id="blueRoster"/);assert.doesNotMatch(html,/class="identity"|<footer/);
 assert.match(src,/paintHudCar\(canvas,p\)/);assert.match(src,/hudPuckAllocation\(ids.length,index,used\)/);
 assert.match(css,/#game\{grid-template-rows:auto minmax\(0,1fr\) auto\}/);
});
test('final results show winning cars and names with the winning score first',()=>{
 const client=readFileSync('car-shuffleboard.js','utf8'),html=readFileSync('car-shuffleboard.html','utf8');
 assert.match(html,/class="resultWinners"/);
 assert.match(client,/match\.teams\[winning\]/);assert.match(client,/paintHudCar\(canvas,p\)/);
 assert.match(client,/resultWin'\)\.textContent=match\.scores\[winning\]/);assert.match(client,/resultLose'\)\.textContent=match\.scores\[losing\]/);
});

test('two-player shuffleboard skips secondary lobby; three-player handoff chooses teams and exchanges readiness',()=>{
 let now=0;const setup=(n)=>{const room=new Room('TEAM1234',()=>now,{track:'shuffleboard',mode:'online',laps:1,maxPlayers:4});for(const p of players(n)){room.register(p.id,{...p,car:'mini',shuffleboardVersion:9},p.slot===0);room.act(p.id,'ready',{track:'shuffleboard',laps:1,ready:true})}return room};
 const two=setup(2),started=two.act('p0','start');assert.equal(started.phase,'race');assert.equal(started.round,1);assert.deepEqual(two.shuffleMatch.teams,{red:[two.players.get('p0').id],blue:[two.players.get('p1').id]});
 const three=setup(3);const lobby=three.act('p0','start');assert.equal(lobby.phase,'shuffle-lobby');assert.equal(lobby.round,0);assert.equal(lobby.shuffleboard,undefined);assert.deepEqual(lobby.players.map(p=>p.shuffleTeam),['red','blue','red']);assert.ok(lobby.players.every(p=>!p.ready));
 assert.throws(()=>three.act('p0','ready',{ready:true,track:'shuffleboard',laps:1}),/ready up again/);
 assert.throws(()=>three.act('p1','start'),/Only the host/);
 three.act('p2','team',{team:'blue'});assert.deepEqual(three.snapshot('p0').players.map(p=>p.shuffleTeam),['red','blue','blue']);
 for(const p of players(3))three.act(p.id,'ready',{ready:true});
 assert.equal(three.act('p0','start').phase,'race');assert.deepEqual(three.shuffleMatch.teams,{red:[three.players.get('p0').id],blue:['p1','p2'].map(k=>three.players.get(k).id)});
 const seq=[];for(let shot=0;shot<8;shot++){three.shuffleMatch.shot=shot;seq.push(shuffleTurn(three.shuffleMatch).id)}
 assert.deepEqual(seq,['p0','p1','p0','p2','p0','p1','p0','p2'].map(k=>three.players.get(k).id));
 assert.deepEqual(completedOnlineEntries(three),[]);assert.deepEqual(completedRaceParticipations(three),[]);
});
test('team lobby allows temporary imbalance, validates ready and team sizes, late join and return preserve room',()=>{
 const room=new Room('TEAM1234',()=>0,{track:'shuffleboard',mode:'online',laps:1,maxPlayers:4});
 for(const p of players(3)){room.register(p.id,{...p,car:'mini',shuffleboardVersion:9},p.slot===0);room.act(p.id,'ready',{track:'shuffleboard',laps:1,ready:true})}
 room.act('p0','start');room.act('p0','ready',{ready:true});room.register('p3',{...players(4)[3],car:'fiesta',shuffleboardVersion:9});assert.ok(room.snapshot('p0').players.every(p=>!p.ready));
 room.act('p1','team',{team:'red'});for(const p of players(4))room.act(p.id,'ready',{ready:true});assert.throws(()=>room.act('p0','start'),/one or two/);
 room.act('p2','team',{team:'blue'});assert.ok(room.snapshot('p0').players.every(p=>!p.ready));
 assert.throws(()=>room.act('p0','start'),/ready/);assert.throws(()=>room.act('p2','shuffle-return-lobby'),/Only the host/);
 const back=room.act('p0','shuffle-return-lobby');assert.equal(back.phase,'lobby');assert.equal(back.code,'TEAM1234');assert.deepEqual(back.players.map(p=>p.car),['mini','mini','mini','fiesta']);
 assert.ok(back.players.every(p=>!p.ready&&!p.shuffleTeam));
 for(const p of players(4))room.act(p.id,'ready',{track:'shuffleboard',laps:1,ready:true});room.act('p0','start');room.act('p1','team',{team:'red'});room.act('p2','team',{team:'blue'});for(const p of players(4))room.act(p.id,'ready',{ready:true});
 assert.equal(room.act('p0','start').phase,'race');assert.deepEqual(room.shuffleMatch.teams,{red:['p0','p1'].map(k=>room.players.get(k).id),blue:['p2','p3'].map(k=>room.players.get(k).id)});
});
test('team lobby UI is separate, uses actual art and car previews, and hands off only when phase starts race',()=>{
 const html=readFileSync('index.html','utf8'),client=readFileSync('garage-client.js','utf8'),css=readFileSync('shuffleboard-lobby.css','utf8');
 assert.match(html,/shuffleboard-lobby\.css\?v=3/);assert.match(client,/page\('SHUFFLEBOARD LOBBY'/);assert.match(client,/r\.phase==='shuffle-lobby'&&r\.track==='shuffleboard'/);assert.match(client,/r\.phase==='race'&&r\.track==='shuffleboard'/);
 assert.match(client,/game\.carCard\?\.\(p\.car,p\.color,row\.querySelector\('canvas'\),p,facing,1\.23\)/);assert.doesNotMatch(css,/shuffleboard-menu\.webp/);assert.match(client,/Wooden shuffleboard team lineup/);assert.doesNotMatch(client,/createShuffleLobbyCourt/); assert.match(client,/shuffle-return-lobby/);
});
test('puck animation begins immediately on an authoritative car impact',()=>{
 const src=readFileSync('car-shuffleboard.js','utf8');
 assert.match(src,/approach=shot\?\.carImpact\?0:600/);
 assert.match(src,/sampleShuffleSand\(elapsed,shot.serial,shot.startX\|\|0,BOARD.launch/);
});

test('game keeps the shared 3D arena; lineup is a wooden gradient with opposing actual car views',()=>{
 const source=readFileSync('car-shuffleboard.js','utf8'),client=readFileSync('garage-client.js','utf8'),css=readFileSync('shuffleboard-lobby.css','utf8');
 assert.match(source,/buildShuffleArena\(THREE,scene,renderer\)/);assert.match(client,/facing=p.shuffleTeam==='blue'\?-1:1/);assert.match(css,/#4b2e20 0%,#6f472e 36%/);assert.doesNotMatch(client,/createShuffleLobbyCourt/);
});
