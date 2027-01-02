import test from 'node:test';import assert from 'node:assert/strict';
import {newPins,bowlingScore,bowlingMark,resolveBowlingRoll,createBowlingMatch,bowlingTurn,takeBowlingRoll,advanceBowling,dropBowler,BOWLING_ROLL_MS,BOWLING_REPLAY_MS,BOWLING_RESET_MS,BOWLING_LANE,BOWLING_REVEAL_MS,bowlingDisplayFrames,bowlingRollUnrevealed,gutterClearance,gutterProfile,bowlingBallSpeed} from './bowling-engine.js';
import {pinsetterFrame,sweepLinkage,PARKED_SWEEP,SWEEP_FRONT,SWEEP_BACK} from './bowling-pinsetter.js';
import {newLaunchCar,stepLaunchCar,launchIntent,packDrive,bowlingCoastPower,bowlingPowerQuality,BOWLING_SWEET_MIN,BOWLING_SWEET_MAX,BOWLING_APPROACH} from './bowling-drive.js';
import {Room} from './online-relay/room-state.js';
import {completedOnlineEntries,completedRaceParticipations} from './online-relay/account-membership.js';
const players=n=>Array.from({length:n},(_,slot)=>({id:'p'+slot,slot,name:'Player '+slot}));
test('official ten-pin scoring: perfect game 300, all spares 150, open 90, pending bonus, tenth marks',()=>{
 assert.equal(bowlingScore([...Array.from({length:9},()=>[10]),[10,10,10]]).total,300);
 assert.equal(bowlingScore([...Array.from({length:9},()=>[5,5]),[5,5,5]]).total,150);
 assert.equal(bowlingScore(Array.from({length:10},()=>[4,5])).total,90);
 const f=Array.from({length:10},()=>[]);f[0]=[10];assert.equal(bowlingScore(f).totals[0],null);f[1]=[3,4];assert.equal(bowlingScore(f).totals[0],17);
 assert.deepEqual(bowlingMark([10,5,5],9),['X','5','/']);assert.deepEqual(bowlingMark([5,5,10],9),['5','/','X']);
});
test('rolling ball can strike via pin chain, partial impact leaves standing pins, extreme angle gutters; deterministic replay',()=>{
 const impact={aim:-.15,power:.84,spin:-.195,startX:.2},a=resolveBowlingRoll(newPins(),impact,true),b=resolveBowlingRoll(newPins(),impact);
 assert.equal(a.knocked,10);assert.ok(BOWLING_LANE.length>=48&&BOWLING_LANE.head>=43);assert.ok(BOWLING_ROLL_MS>=4000&&BOWLING_ROLL_MS<=4500);assert.deepEqual(a.after,b.after);assert.deepEqual(a.frames.at(-1),b.after);
 const partial=resolveBowlingRoll(newPins(),{aim:.4,power:.88,spin:0});assert.ok(partial.knocked>0&&partial.knocked<10);assert.equal(partial.standing.length,10-partial.knocked);
 const gutter=resolveBowlingRoll(newPins(),{aim:1,power:.88,spin:0});assert.equal(gutter.knocked,0);assert.equal(gutter.after.ball.gutter,true);
});
test('independent lanes: every competitor bowls simultaneously, strike replay locks only own lane',()=>{
 for(const n of [2,3,4]){const m=createBowlingMatch(players(n));const impact={shot:1,aim:-.15,power:.84,spin:-.195,startX:.2};
  for(const id of m.order){const t=bowlingTurn(m,id);assert.equal(t.id,id);takeBowlingRoll(m,id,impact,0);assert.equal(m.lanes[id].lastRoll.strike,true);assert.throws(()=>takeBowlingRoll(m,id,{...impact,shot:2},0),/turn/)}
  advanceBowling(m,BOWLING_ROLL_MS+BOWLING_REPLAY_MS+BOWLING_RESET_MS);assert.ok(m.order.every(id=>m.lanes[id].frame===1));
 }
 const m=createBowlingMatch(players(2)),l=m.lanes.p0;l.frame=9;let now=0;
 for(let i=0;i<3;i++){const t=bowlingTurn(m,'p0');assert.equal(t.ball,i+1);takeBowlingRoll(m,'p0',{shot:t.shot,aim:-.15,power:.84,spin:-.195,startX:.2},now);now=l.readyAt;advanceBowling(m,now);if(i<2)assert.equal(l.pins.length,10)}
 assert.deepEqual(m.frames.p0[9],[10,10,10]);assert.equal(bowlingTurn(m,'p0'),null);assert.equal(m.finished,false);assert.equal(bowlingTurn(m,'p1').frame,1);
});
test('spare resets tenth rack and ordinary open frame never grants a third ball',()=>{
 const m=createBowlingMatch(players(2)),l=m.lanes.p0;l.frame=9;m.frames.p0[9]=[9];l.pins=[{id:1,x:0,z:BOWLING_LANE.head,down:false}];
 takeBowlingRoll(m,'p0',{shot:1,aim:0,power:.88,spin:0},0);assert.equal(l.lastRoll.spare,true);advanceBowling(m,l.readyAt);assert.equal(l.pins.length,10);assert.equal(bowlingTurn(m,'p0').ball,3);
 const q=createBowlingMatch(players(2)),lane=q.lanes.p0;lane.frame=9;q.frames.p0[9]=[4];lane.pins=newPins().slice(0,6);takeBowlingRoll(q,'p0',{shot:1,aim:1,power:.88,spin:0},0);advanceBowling(q,lane.readyAt);assert.equal(bowlingTurn(q,'p0'),null);assert.equal(bowlingTurn(q,'p1').ball,1);
});
test('relay validates independent actual driving, shared poses, replay and no account writes',()=>{
 let now=0;const r=new Room('ABCD2345',()=>now,{track:'bowling',mode:'online',laps:1,maxPlayers:4});
 assert.throws(()=>r.register('old',{name:'Old',bowlingVersion:2}),/latest/);
 for(const p of players(4)){r.register(p.id,{...p,car:'fiesta',bowlingVersion:17},p.slot===0);r.act(p.id,'ready',{track:'bowling',laps:1,ready:true})}
 const start=r.act('p0','start');now=start.startAt+500;const packet={round:start.round,bowlingDrive:{shot:1,from:0,runs:[[4,1],[0,1],[2,10],[4,18]]}};
 assert.throws(()=>r.act('p0','poll',{round:start.round,bowlingShot:{shot:1,power:.88,aim:0}}),/Drive/);
 let s=r.act('p0','poll',packet);const id=s.you;assert.equal(s.bowling.lanes[id].drive.steps,30);
 s=r.act('p1','poll',packet);const other=s.you;assert.equal(s.bowling.lanes[other].drive.steps,30);assert.equal(s.bowling.lanes[id].drive.steps,30);
 now+=900;s=r.act('p0','poll',{round:start.round,bowlingDrive:{shot:1,from:30,runs:[[4,32],[0,42]]}});const lane=s.bowling.lanes[id];assert.equal(lane.serial,1);assert.equal(lane.lastRoll.strike,true);assert.ok(lane.lastRoll.carImpact.speed>7);
 assert.equal(lane.readyAt,now+BOWLING_ROLL_MS+BOWLING_REPLAY_MS+BOWLING_RESET_MS);assert.deepEqual(completedOnlineEntries(r),[]);assert.deepEqual(completedRaceParticipations(r),[]);
 s=r.act('p1','poll',{round:start.round,bowlingDrive:{shot:1,from:30,runs:[[4,32],[0,42]]}});assert.equal(s.bowling.lanes[other].serial,1);
 assert.equal(s.bowling.lanes[id].serial,1);
 now=lane.readyAt;r.act('p1','poll',{round:start.round});assert.equal(r.bowlingMatch.lanes[id].frame,1);
});
test('horizontal alignment earns a strike, straight full throttle leaves several pins, steering locks while moving',()=>{
 for(const car of ['fiesta','mini','veyron','mx5','mondeo','aygo','f40','tiguan']){
  const center=newLaunchCar(car);for(let i=0;i<180&&!center.hit;i++)stepLaunchCar(center,4);assert.ok(center.hit);assert.ok(resolveBowlingRoll(newPins(),launchIntent(center)).knocked<=8);
  let strikes=0,misses=0;for(let taps=1;taps<=25;taps++){const p=newLaunchCar(car),z=p.z;for(let i=0;i<taps;i++)stepLaunchCar(p,2);assert.equal(p.z,z);const x=p.x;for(let i=0;i<240&&!p.hit;i++)stepLaunchCar(p,i<50?6:0);assert.equal(p.x,x);assert.equal(p.yaw,0);const n=resolveBowlingRoll(newPins(),launchIntent(p)).knocked;if(n===10)strikes++;else misses++}
  assert.ok(strikes>=3&&strikes<=12&&misses>=13,car+' strikes '+strikes);
 }
 const m=createBowlingMatch(players(3));dropBowler(m,'p1',0);assert.equal(m.finished,false);dropBowler(m,'p2',0);assert.equal(m.finished,true);assert.deepEqual(m.winners,['p0']);
});

test('scorecard and bonus totals reveal only after the displayed roll settles, with no authoritative mutation',()=>{
 const m=createBowlingMatch(players(2));m.lanes.p0.frame=1;m.frames.p0[0]=[10];m.frames.p0[1]=[7];
 m.lanes.p0.pins=[{id:1,x:0,z:BOWLING_LANE.head,down:false}];
 takeBowlingRoll(m,'p0',{shot:1,aim:0,power:.88,spin:0},100);
 assert.deepEqual(m.frames.p0[1],[7,1]);
 assert.equal(bowlingRollUnrevealed(m,101),true);
 const held=bowlingDisplayFrames(m,100+BOWLING_REVEAL_MS-1);
 assert.deepEqual(held.p0[1],[7]);assert.equal(bowlingScore(held.p0).totals[0],null);
 assert.deepEqual(bowlingDisplayFrames(m,100+BOWLING_REVEAL_MS).p0[1],[7,1]);
 assert.equal(bowlingScore(m.frames.p0).totals[0],18);
 assert.deepEqual(m.frames.p0[1],[7,1]);
});

test('two lanes reveal independent scores at their own arrival times',()=>{
 const m=createBowlingMatch(players(2));
 takeBowlingRoll(m,'p0',{shot:1,aim:.4,power:.88,spin:0},0);
 takeBowlingRoll(m,'p1',{shot:1,aim:.4,power:.88,spin:0},1200);
 const visible=bowlingDisplayFrames(m,BOWLING_REVEAL_MS+100);
 assert.equal(visible.p0[0].length,1);assert.equal(visible.p1[0].length,0);
 assert.equal(m.frames.p1[0].length,1);
});

test('falling pin silhouettes stay wholly inside the lane, including wall rebounds and hard shots',()=>{
 let checked=0;
 for(const power of [.4,.65,.85,1])for(let i=-20;i<=20;i++){
  const aim=i/20,spin=aim*.9,roll=resolveBowlingRoll(newPins(),{aim,power,spin},true);
  for(const frame of roll.frames)for(const p of frame.pins){
   const angle=(p.fall||0)*1.52,rx=Math.cos(p.fallDir||0)*angle,rz=-Math.sin(p.fallDir||0)*angle,dx=-Math.sin(rz)*1.74,dz=Math.sin(rx)*Math.cos(rz)*1.74;
   assert.ok(Math.min(p.x,p.x+dx)>=-2.96+.34-1e-8&&Math.max(p.x,p.x+dx)<=2.96-.34+1e-8);
   assert.ok(Math.max(p.z,p.z+dz)<=BOWLING_LANE.length+.35-.34+1e-8);checked++;
  }
 }
 assert.ok(checked>100000);
});
test('real pinsetter sweeps fallen pins, preserves standing pins, drops a fresh rack and independently locks drive',()=>{
 for(const strike of [true,false]){
  const m=createBowlingMatch(players(2)),l=m.lanes.p0,impact=strike?{shot:1,aim:-.15,power:.84,spin:-.195,startX:.2}:{shot:1,aim:.4,power:.88,spin:0};
  takeBowlingRoll(m,'p0',impact,0);
  const anim={shot:l.lastRoll,frames:resolveBowlingRoll(l.lastRoll.before,l.lastRoll,true).frames},begin=BOWLING_ROLL_MS+(l.lastRoll.replay?BOWLING_REPLAY_MS:0);
  assert.equal(pinsetterFrame(l,anim,begin-1),null);assert.equal(pinsetterFrame(l,anim,begin).bar.z,SWEEP_FRONT);assert.ok(pinsetterFrame(l,anim,begin+500).bar.y<3.25);
  const early=pinsetterFrame(l,anim,begin+700),late=pinsetterFrame(l,anim,begin+1250);
  assert.ok(late.bar.z>early.bar.z);assert.ok(late.pins.length<=10);
  const drop=pinsetterFrame(l,anim,begin+1650),end=pinsetterFrame(l,anim,begin+BOWLING_RESET_MS-1);
  assert.equal(drop.pins.length,strike?10:l.pins.length);assert.ok(drop.pins.every(p=>p.y>.36));assert.ok(end.pins.every(p=>Math.abs(p.y-.36)<.001));
  assert.throws(()=>takeBowlingRoll(m,'p0',{...impact,shot:2},l.readyAt-1),/turn/);
  takeBowlingRoll(m,'p1',impact,begin+100);
  advanceBowling(m,l.readyAt);assert.equal(l.next,null);assert.equal(l.pins.length,strike?10:drop.pins.length);
 }
});

test('wide recessed gutter truly fits the ball, with a smooth contained transition and no mesh intersection',()=>{
 const B=BOWLING_LANE;assert.ok(B.gutterWidth>2*B.radius);assert.ok(B.spacing>B.width+2*B.gutterWidth);assert.ok(gutterProfile(0)<-.6);
 let count=0,settled=0;
 for(const aim of [-1,-.8,-.6,.6,.8,1])for(const power of [.4,.7,1]){
  const result=resolveBowlingRoll(newPins(),{aim,power,spin:aim},true);
  for(const {ball} of result.frames){
   if(!ball.gutter||ball.out)continue;count++;
   assert.ok(ball.y>=gutterClearance(ball.x)-1e-8);
   assert.ok(Math.abs(ball.x)<=B.gutterCenter+1e-8);
   if(Math.abs(Math.abs(ball.x)-B.gutterCenter)<1e-6){settled++;assert.ok(Math.abs(ball.y-(B.gutterBottom+B.radius))<.005)}
  }
 }
 assert.ok(count>350&&settled>170);
});
test('stronger throttle and ball acceleration remain deterministic and central hits are not strikes',()=>{
 const p=newLaunchCar('fiesta');for(let i=0;i<180&&!p.hit;i++)stepLaunchCar(p,4);
 assert.ok(p.hit&&p.speed>10.4);assert.equal(launchIntent(p).power,1);assert.equal(bowlingBallSpeed(1),24);
 assert.ok(resolveBowlingRoll(newPins(),launchIntent(p)).knocked<=5);assert.equal(bowlingPowerQuality(launchIntent(p).power),'overhit');
 const aligned=newLaunchCar('fiesta');for(let i=0;i<10;i++)stepLaunchCar(aligned,2);for(let i=0;i<240&&!aligned.hit;i++)stepLaunchCar(aligned,i<50?4:0);
 assert.equal(resolveBowlingRoll(newPins(),launchIntent(aligned)).knocked,10);
});

test('full speed reaches the pins in under two seconds and the enclosed table lifts and respots the spare rack',()=>{
 const r=resolveBowlingRoll(newPins(),{aim:0,power:1,spin:0},true);
 const first=r.frames.findIndex(f=>f.pins.some(p=>p.down));assert.ok(first>0&&first/30<2);
 const m=createBowlingMatch(players(2));takeBowlingRoll(m,'p0',{shot:1,aim:0,power:1,spin:0},0);
 const l=m.lanes.p0,anim={shot:l.lastRoll,frames:r.frames},begin=BOWLING_ROLL_MS+(l.lastRoll.replay?BOWLING_REPLAY_MS:0);
 const lifted=pinsetterFrame(l,anim,begin+BOWLING_RESET_MS*.4);
 const lowered=pinsetterFrame(l,anim,begin+BOWLING_RESET_MS*.91);
 const retracted=pinsetterFrame(l,anim,begin+BOWLING_RESET_MS-1);
 assert.ok(lifted.tableY>4.5&&lifted.pins.filter(p=>!p.down).every(p=>p.y>2.8));
 assert.ok(Math.abs(lowered.tableY-2.17)<.01&&lowered.pins.every(p=>Math.abs(p.y-.36)<.01));
 assert.ok(retracted.tableY>4.5);
});


test('concealed hinged sweep guard drops, clears, returns and both links stay attached throughout',()=>{
 const m=createBowlingMatch(players(2));takeBowlingRoll(m,'p0',{shot:1,aim:0,power:1,spin:0},0);
 const l=m.lanes.p0,anim={shot:l.lastRoll,frames:resolveBowlingRoll(l.lastRoll.before,l.lastRoll,true).frames},begin=BOWLING_ROLL_MS+(l.lastRoll.replay?BOWLING_REPLAY_MS:0);
 const f=q=>pinsetterFrame(l,anim,begin+BOWLING_RESET_MS*q);
 assert.deepEqual(f(0).bar,PARKED_SWEEP);
 assert.equal(f(.25).bar.z,SWEEP_FRONT);assert.ok(Math.abs(f(.25).bar.y-.52)<1e-6);assert.equal(f(.66).bar.z,SWEEP_BACK);
 assert.ok(f(.95).bar.z<f(.85).bar.z&&f(.95).bar.y>3);
 for(let i=0;i<100;i++){const frame=f(i/100),r=sweepLinkage(frame.bar);
  for(const [a,b] of [[r.anchor,r.joint],[r.joint,r.end]])assert.ok(Math.abs(Math.hypot(a.y-b.y,a.z-b.z)-r.length)<1e-6);
  assert.equal(frame.cups.length,10);
  for(const pin of frame.pins.filter(p=>!p.down&&p.y>.55)){const cup=frame.cups.find(c=>c.id===pin.id);assert.ok(Math.hypot(cup.x-pin.x,cup.z-pin.z)<1e-6)}
 }
});


test('ball placement is horizontal, requires confirmation and release, and the selected start is authoritative',()=>{
 const p=newLaunchCar('fiesta',true),start=p.z;
 for(let i=0;i<8;i++)stepLaunchCar(p,2);
 assert.ok(p.ballX>.21&&p.ballX<.23);assert.equal(p.x,0);
 for(let i=0;i<30;i++)stepLaunchCar(p,4);
 assert.equal(p.z,start);assert.equal(p.speed,0);assert.equal(p.placingBall,false);assert.equal(p.releaseGas,true);
 stepLaunchCar(p,0);for(let i=0;i<23;i++)stepLaunchCar(p,2);
 assert.ok(Math.abs(p.ballX-8*1.65/60)<1e-9);assert.ok(p.x>.37);
 for(let i=0;i<240&&!p.hit;i++)stepLaunchCar(p,i<56?4:0);
 const shot=launchIntent(p),r=resolveBowlingRoll(newPins(),shot,true);
 assert.equal(r.frames[0].ball.x,shot.startX);assert.equal(r.knocked,10);
 assert.throws(()=>resolveBowlingRoll(newPins(),{...shot,startX:4}),/Invalid/);
});
test('balls which reach the pins are collected in the rear pit or gutter, with visible drop',()=>{
 let count=0,drop=0;
 for(const startX of [-1.8,-.8,0,.8,1.8])for(const power of [.55,.8,1])for(const aim of [-.4,-.18,0,.18,.4]){
  const r=resolveBowlingRoll(newPins(),{aim,power,spin:aim*.9,startX},true);
  if(r.knocked){count++;assert.equal(r.after.ball.out,true);}
  if(r.frames.some(f=>!f.ball.out&&!f.ball.gutter&&f.ball.z>BOWLING_LANE.length+.25&&f.ball.y<.9))drop++;
 }
 assert.ok(count>50&&drop>=15);
});

test('deliberate edge impacts hook sharply in either direction while accurate straight and controlled pocket shots remain possible',()=>{
 const launch=(taps,dir,gas=180)=>{const p=newLaunchCar('fiesta');for(let i=0;i<taps;i++)stepLaunchCar(p,dir);for(let i=0;i<240&&!p.hit;i++)stepLaunchCar(p,i<gas?4:0);assert.ok(p.hit);return launchIntent(p)};
 const at=(r,z)=>r.frames.find(f=>f.ball.z>=z).ball;
 const edge=launch(36,2),other=launch(36,1),straight=launch(0,2,50),pocket=launch(10,2,50);
 const a=resolveBowlingRoll(newPins(),edge,true),b=resolveBowlingRoll(newPins(),other,true),c=resolveBowlingRoll(newPins(),straight,true),d=resolveBowlingRoll(newPins(),pocket,true);
 assert.ok(Math.abs(edge.spin)>.7);
 assert.ok(Math.abs(at(a,25).x)>1.6);
 assert.ok(Math.abs(at(a,25).x+at(b,25).x)<1e-8);
 assert.ok(Math.abs(at(a,25).spinYaw)>5&&Math.abs(at(a,25).spinYaw+at(b,25).spinYaw)<1e-8);
 assert.ok(a.frames.find(f=>f.ball.gutter).ball.z<40);
 assert.equal(at(c,25).x,0);assert.equal(at(c,25).spinYaw,0);assert.ok(c.knocked>=7&&c.knocked<=8);assert.equal(d.knocked,10);
 assert.deepEqual(a,resolveBowlingRoll(newPins(),edge,true));
 // Aiming from the opposite side still allows a deliberately curved scoring shot.
 let hits=0;
 for(let i=0;i<=20;i++){const shot={...edge,startX:i/10};if(resolveBowlingRoll(newPins(),shot).knocked>0)hits++}
 assert.ok(hits>0);
});

test('coast timing creates a broad useful range, predicted impact power is accurate, and full throttle requires more precision',()=>{
 const shot=(car,taps,gas,dir=2)=>{
  const p=newLaunchCar(car);assert.ok(p.z-p.length/2>=-BOWLING_APPROACH);
  for(let i=0;i<taps;i++)stepLaunchCar(p,dir);
  let expected=0;
  for(let i=0;i<300&&!p.hit;i++){if(i===gas)expected=bowlingCoastPower(p);stepLaunchCar(p,i<gas?4:0)}
  assert.ok(p.hit);const impact=launchIntent(p);
  if(gas<78)assert.ok(Math.abs(impact.power-expected)<.015,JSON.stringify({gas,expected,actual:impact.power}));
  return impact;
 };
 const powers=[36,42,48,54,57,100].map(g=>shot('fiesta',10,g).power);
 assert.ok(powers.every((p,i)=>i===0||p>powers[i-1]));assert.ok(powers[0]<.6&&powers.at(-1)===1);
 let controlled=0,flat=0;
 for(const car of ['fiesta','mini','veyron','mx5','mondeo','aygo','f40','tiguan']){
  let a=0,b=0;for(let i=1;i<=25;i++){if(resolveBowlingRoll(newPins(),shot(car,i,50)).knocked===10)a++;if(resolveBowlingRoll(newPins(),shot(car,i,100)).knocked===10)b++}
  assert.ok(a>=3&&a>b,car+' '+a+' vs '+b);controlled+=a;flat+=b;
 }
 assert.ok(controlled>flat*2.4);
 const full=resolveBowlingRoll(newPins(),shot('fiesta',10,100)),controlledHit=resolveBowlingRoll(newPins(),shot('fiesta',10,50));
 assert.ok(full.knocked<10);assert.equal(controlledHit.knocked,10);
 // Left and right are equally skilful.
 assert.equal(resolveBowlingRoll(newPins(),shot('fiesta',10,50,1)).knocked,10);
});

test('sweep blade cannot intersect any collected pin silhouette, including backward-facing fallen pins',async()=>{
 const {pinSweepBounds,sweepBarBounds}=await import('./bowling-pinsetter.js');
 let examined=0,backward=0;
 for(let i=0;i<32;i++){
  const m=createBowlingMatch(players(2)),l=m.lanes.p0,impact={shot:1,aim:(i%9-4)*.15,power:.5+(i%6)*.095,spin:(i%5-2)*.11,startX:(i%3-1)*.18};
  takeBowlingRoll(m,'p0',impact,0);const anim={shot:l.lastRoll,frames:resolveBowlingRoll(l.lastRoll.before,l.lastRoll,true).frames};
  // Both first-ball spare preservation and fresh rack collection paths.
  if(i%2)l.next='frame';
  if(i===0){const p=anim.frames.at(-1).pins[0];Object.assign(p,{down:true,fall:1,fallDir:Math.PI,z:BOWLING_LANE.head+.15});}
  const start=BOWLING_ROLL_MS+(l.lastRoll.replay?BOWLING_REPLAY_MS:0);
  for(let k=0;k<100;k++){
   const q=k/100,f=pinsetterFrame(l,anim,start+q*BOWLING_RESET_MS),bb=sweepBarBounds(f.bar);
   for(const p of f.pins){
    const b=pinSweepBounds(p),y=p.y??.36,overlapY=y+b.maxY>bb.minY&&y+b.minY<bb.maxY,overlapZ=p.z+b.maxZ>bb.minZ&&p.z+b.minZ<bb.maxZ;
    if(p.down&&b.minZ<-1)backward++;
    assert.ok(!overlapY||!overlapZ,JSON.stringify({i,q,p,bb,b}));
    examined++;
   }
  }
 }
 assert.ok(examined>10000&&backward>0,JSON.stringify({examined,backward}));
});

test('narrow timing window is attainable with all cars, green is straight, red full power bends visibly',()=>{
 const drive=(car,gas,startX=0,offset=0)=>{
  const p=newLaunchCar(car);p.ballX=startX;p.x=startX-offset*p.width*.5;
  let shown=0;for(let i=0;i<240&&!p.hit;i++){if(i===gas)shown=bowlingCoastPower(p);stepLaunchCar(p,i<gas?4:0)}
  assert.ok(p.hit);return {shown,shot:launchIntent(p)};
 };
 assert.equal(BOWLING_SWEET_MIN,.81);assert.equal(BOWLING_SWEET_MAX,.84);
 assert.equal(bowlingPowerQuality(.74),'underhit');assert.equal(bowlingPowerQuality(.80),'near');assert.equal(bowlingPowerQuality(.81),'sweet');assert.equal(bowlingPowerQuality(.84),'sweet');assert.equal(bowlingPowerQuality(.85),'near');assert.equal(bowlingPowerQuality(.92),'overhit');
 for(const car of ['fiesta','mini','veyron','mx5','mondeo','f40','tiguan']){
  const hits=[];for(let g=45;g<65;g++){const {shot,shown}=drive(car,g);if(bowlingPowerQuality(shot.power)==='sweet'){hits.push(g);assert.equal(shot.spin,0);assert.equal(shot.aim,0);assert.ok(Math.abs(shown-shot.power)<.015)}}
  assert.ok(hits.length===2&&hits[0]<=54,car+': '+hits);
  const {shot:full}=drive(car,180);assert.equal(full.power,1);assert.equal(bowlingPowerQuality(full.power),'overhit');
  const drift=resolveBowlingRoll(newPins(),full,true).frames.find(f=>f.ball.z>=40).ball;
  assert.ok(drift.x>1&&drift.spinYaw>1,car);
  const {shot:sweet}=drive(car,hits[Math.floor(hits.length/2)],.45);assert.equal(sweet.startX,.45);assert.equal(sweet.spin,0);assert.equal(sweet.aim,0);
  const {shot:side}=drive(car,hits[Math.floor(hits.length/2)],0,-.3);assert.ok(side.spin<-.25&&side.aim<-.15);
  const {shot:left}=drive(car,180,-.4);assert.ok(left.spin<-.6&&left.startX===-.4);
  const {shot:under}=drive(car,45),{shot:nearLow}=drive(car,48),{shot:nearHigh}=drive(car,54);
  assert.equal(bowlingPowerQuality(under.power),'underhit');assert.equal(bowlingPowerQuality(nearLow.power),'near');assert.equal(bowlingPowerQuality(nearHigh.power),'near');
  assert.ok(under.spin<nearLow.spin&&nearLow.spin<0&&nearHigh.spin>0&&nearHigh.spin<full.spin);
 }
});

test('held throttle charges power at a single quick rate through the entire visible timing sweep',()=>{
 for(const car of ['fiesta','mini','veyron','mx5','mondeo','f40','tiguan']){
  const p=newLaunchCar(car),samples=[];let firstGreen=0;
  for(let i=1;i<=75&&!p.hit;i++){stepLaunchCar(p,4);const x=bowlingCoastPower(p);if(x>0&&x<1)samples.push(x);if(!firstGreen&&bowlingPowerQuality(x)==='sweet')firstGreen=i;}
  assert.ok(firstGreen>0&&firstGreen<=54,car+' green tick '+firstGreen);
  const diffs=samples.slice(1).map((x,i)=>x-samples[i]);
  assert.ok(diffs.length>35);assert.ok(diffs.every(d=>d>.020&&d<.022),car+' increments '+diffs);
 }
});
