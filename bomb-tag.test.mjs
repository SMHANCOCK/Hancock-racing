import test from 'node:test';import assert from 'node:assert/strict';
import {createBombTag,advanceBombTag,ELIMINATION_MS,bombInput,dropBombPlayer,bombTagSnapshot,bombFusePulse,driveBombCar,ARENA,KEYS,BOMB_OBSTACLES,BOMB_PROPS,sampleBombProp,bombSolidContact,parkAlarmPulse,PARK_ALARM_MS,TAG_ESCAPE_MS,TAG_BOOST_SEC} from './bomb-tag-engine.js';
import {Room} from './online-relay/room-state.js';
const roster=Array.from({length:4},(_,i)=>({id:'p'+i}));
test('tag changes carrier, not countdown; touch cooldown stops instant retag',()=>{
 const m=createBombTag(roster,1000,0);m.cars[0].x=0;m.cars[0].z=0;m.cars[1].x=2;m.cars[1].z=0;m.cars[0].yaw=m.cars[1].yaw=Math.PI/2;m.at=2000;
 advanceBombTag(m,2040);assert.equal(m.carrier,'p1');assert.equal(m.deadline,21000);assert.equal(m.cars[0].passes,1);
 m.cars[0].x=0;m.cars[1].x=2;advanceBombTag(m,2080);assert.equal(m.carrier,'p1');
});
test('countdown eliminates one at a time; final survivor wins and keeps place',()=>{
 const m=createBombTag(roster,1000,0);
 for(let i=0;i<3;i++){const deadline=m.deadline,carrier=m.carrier;m.at=deadline-40;advanceBombTag(m,deadline+1);assert.equal(m.cars.find(c=>c.id===carrier).alive,false);assert.equal(m.cars.find(c=>c.id===carrier).place,4-i);if(!m.finished){assert.equal(m.carrier,null);advanceBombTag(m,m.nextAt+1);assert.ok(m.carrier)}}
 assert.ok(m.finished);assert.equal(m.cars.filter(c=>c.alive).length,1);assert.equal(m.cars.find(c=>c.id===m.winner).place,1);
});
test('drive speed, arena bounds, brake, invalid masks and stale input',()=>{
 const m=createBombTag(roster,0);const c=m.cars[0];for(let i=0;i<500;i++)driveBombCar(c,KEYS.GAS);assert.ok(Math.abs(c.x)<ARENA.x&&Math.abs(c.z)<ARENA.z);assert.ok(c.speed<=22);
 assert.throws(()=>bombInput(m,c.id,16,0),/Invalid/);assert.throws(()=>bombInput(m,c.id,2.5,0),/Invalid/);assert.equal('input' in bombTagSnapshot(m).cars[0],false);
 bombInput(m,c.id,KEYS.GAS,0);m.at=700;c.speed=0;advanceBombTag(m,800);assert.equal(c.speed,0);
});
test('four real player room follows server authority, same results and same code on return',()=>{
 let t=1000;const room=new Room('ABCDEFGH',()=>t,{track:'bombtag',laps:3,maxPlayers:4,mode:'online'});assert.equal(room.laps,1);
 const reg=i=>({name:'Player '+i,car:'mini',color:'#dc2020',bombTagVersion:8});
 room.register('k0',reg(0),true);for(let i=1;i<4;i++)room.register('k'+i,reg(i));
 for(let i=0;i<4;i++)room.act('k'+i,'ready',{ready:true,track:'bombtag',laps:1});
 let r=room.act('k0','start'),m=room.bombMatch;t=r.startAt+50;
 room.act('k0','poll',{round:r.round,bombInput:4,state:{finish:true}});assert.equal(m.finished,false);
 t+=400;room.act('k0','poll',{round:r.round,bombInput:4});assert.ok(m.cars[0].speed>0);
 assert.throws(()=>room.act('k0','poll',{round:r.round,bombInput:17}),/Invalid/);
 for(let i=0;i<3;i++){m.at=m.deadline-40;t=m.deadline+2;r=room.act('k0','poll',{round:r.round});if(!m.finished){assert.equal(m.carrier,null);t=m.nextAt+1;r=room.act('k0','poll',{round:r.round});assert.ok(m.carrier)}}
 assert.ok(r.bombtag.finished);for(let i=1;i<4;i++)assert.deepEqual(room.act('k'+i,'poll').bombtag,r.bombtag);
 for(let i=0;i<4;i++)room.act('k'+i,'continue');assert.equal(room.phase,'lobby');assert.equal(room.bombMatch,null);assert.equal(room.players.size,4);
});
test('offline bots move and finish; disconnect of carrier advances game',()=>{
 const m=createBombTag(roster,0,1);for(let t=0;t<90000&&!m.finished;t+=1000/30)advanceBombTag(m,t,['p1','p2','p3']);assert.ok(m.finished);assert.ok(m.cars.some(c=>c.passes>0));
 const n=createBombTag(roster,0,0);dropBombPlayer(n,'p0',1200);assert.equal(n.carrier,null);advanceBombTag(n,n.nextAt+1);assert.notEqual(n.carrier,'p0');assert.ok(n.carrier);assert.equal(n.cars[0].alive,false);
});

test('fresh third-car contact shares original fuse; no tag after expiry',()=>{
 const m=createBombTag(roster,0,0);for(const c of m.cars)c.yaw=Math.PI/2;
 Object.assign(m.cars[0],{x:0,z:0});Object.assign(m.cars[1],{x:2,z:0});m.at=1100;advanceBombTag(m,1140);assert.equal(m.carrier,'p1');
 m.cars[0].x=-15;m.cars[1].x=0;m.cars[2].x=2;m.cars[2].z=0;m.at=2500;advanceBombTag(m,2540);assert.equal(m.carrier,'p2');assert.equal(m.deadline,20000);
 m.cars[2].x=0;m.cars[3].x=2;m.cars[3].z=0;m.at=19980;advanceBombTag(m,20040);assert.equal(m.cars[2].alive,false);assert.equal(m.cars[3].alive,true);
});
test('cartoon crate accelerates continuously and flash frequency remains bounded',()=>{
 const m=createBombTag(roster,1000,0),a=bombFusePulse(m,1000),b=bombFusePulse(m,11000),c=bombFusePulse(m,20999);
 assert.ok(a.frequency<b.frequency&&b.frequency<c.frequency&&c.frequency<=2.5);assert.ok(a.phase<b.phase&&b.phase<c.phase);assert.ok(c.pulse>=0&&c.pulse<=1);
 const before=bombFusePulse(m,12000);m.carrier='p2';assert.deepEqual(bombFusePulse(m,12000),before);
});

test('random successor waits for shared ghost animation, then all surviving cars are eligible',()=>{
 const found=new Set();for(let seed=1;seed<=500;seed++){
  const m=createBombTag(roster,0,seed*991);m.carrier='p0';m.at=19980;advanceBombTag(m,20001);assert.equal(m.carrier,null);assert.equal(m.nextAt,20000+ELIMINATION_MS);assert.equal(m.cars[0].outAt,20000);
  const x=m.cars[1].x;advanceBombTag(m,m.nextAt-10);assert.equal(m.cars[1].x,x);assert.equal(m.carrier,null);
  advanceBombTag(m,m.nextAt+1);assert.ok(m.carrier&&m.carrier!=='p0');found.add(m.carrier);assert.equal(m.deadline,20000+ELIMINATION_MS+18000);
 }assert.equal(found.size,3);
});

test('parked cars and planted islands block driving; prop impact is bounded and shared',()=>{
 const m=createBombTag(roster,0,0),o=BOMB_OBSTACLES.find(x=>x.type==='island'),c=m.cars[0];Object.assign(c,{x:o.x,z:o.z-7,yaw:0,speed:15});for(let i=0;i<40;i++){driveBombCar(c,KEYS.GAS);assert.equal(bombSolidContact(c,o),null)}assert.ok(Math.abs(c.x-o.x)>2&&c.speed>6);
 const p=BOMB_PROPS[0];Object.assign(c,{x:p.x,z:p.z-2,yaw:0,speed:12});bombInput(m,c.id,KEYS.GAS,0);advanceBombTag(m,100);assert.ok(m.knocks.some(k=>k.id===p.id));assert.deepEqual(bombTagSnapshot(m).knocks,m.knocks);advanceBombTag(m,500);assert.equal(m.knocks.filter(k=>k.id===p.id).length,1);
});

test('trolleys can be hit repeatedly at actual moved positions, including another player while moving',()=>{
 const m=createBombTag(roster,0,0),p=BOMB_PROPS.find(v=>v.id==='trolley1'),c=m.cars[0],d=m.cars[1];
 Object.assign(c,{x:p.x,z:p.z-2,yaw:0,speed:11});bombInput(m,c.id,KEYS.GAS,0);advanceBombTag(m,40);
 let k=m.knocks.find(v=>v.id===p.id);assert.ok(k&&k.hits===1);
 const q=sampleBombProp(p,k,70);Object.assign(c,{x:0,z:0,speed:0});Object.assign(d,{x:q.x,z:q.z-1.8,yaw:0,speed:10});bombInput(m,d.id,KEYS.GAS,40);advanceBombTag(m,80);
 k=m.knocks.find(v=>v.id===p.id);assert.equal(k.hits,2);assert.equal(m.knocks.filter(v=>v.id===p.id).length,1);
 Object.assign(d,{x:0,z:0,speed:0});m.at=1300;const landed=sampleBombProp(p,k,1300);assert.equal(landed.y,0);Object.assign(c,{x:landed.x,z:landed.z-2,yaw:0,speed:11});bombInput(m,c.id,KEYS.GAS,1300);advanceBombTag(m,1340);
 const k3=m.knocks.find(v=>v.id===p.id);assert.ok(k3.hits>=3);assert.ok(Math.hypot(k3.x-landed.x,k3.z-landed.z)<.1);assert.equal(m.knocks.filter(v=>v.id===p.id).length,1);
 assert.deepEqual(bombTagSnapshot(m).knocks,m.knocks);
});
test('two centre lamp posts have solid footprints and leave an open centre lane',()=>{
 const lamp=BOMB_OBSTACLES.filter(o=>o.type==='lamp');assert.equal(lamp.length,2);assert.ok(lamp.every(l=>Math.abs(l.x)>8&&Math.abs(l.z)<4));
 const c={car:'fiesta',x:lamp[0].x,z:lamp[0].z-5,yaw:0,speed:14,steer:0,alive:true};for(let i=0;i<40;i++){driveBombCar(c,KEYS.GAS);assert.equal(bombSolidContact(c,lamp[0]),null)}assert.ok(Math.abs(c.x-lamp[0].x)>1.5&&c.speed>5);
});

test('full throttle escapes head-on kerbs, parked vehicles, lamp posts and shelter walls rather than gluing',()=>{
 const park=BOMB_OBSTACLES.find(o=>o.type==='car'&&o.z>0),island=BOMB_OBSTACLES.find(o=>o.type==='island'),lamp=BOMB_OBSTACLES.find(o=>o.type==='lamp'),shelter=BOMB_OBSTACLES.find(o=>o.type==='shelter');
 const cases=[
  ...[park,island,lamp,shelter].map(o=>({x:o.x,z:o.z-o.l/2-4,yaw:0})),
  {x:31,z:0,yaw:Math.PI/2},{x:0,z:19,yaw:0},{x:32,z:19,yaw:Math.PI/4}
 ];
 for(const car of ['mini','fiesta','veyron','galaxy'])for(const p of cases){
  const c={...p,car,speed:14,steer:0,alive:true};let still=0,hit=false,prev={x:c.x,z:c.z};
  for(let i=0;i<90;i++){driveBombCar(c,KEYS.GAS);if(c.bumpGrace>0)hit=true;
   assert.ok(Math.abs(c.x)<ARENA.x&&Math.abs(c.z)<ARENA.z);for(const o of BOMB_OBSTACLES)assert.ok((bombSolidContact(c,o)?.depth||0)<.08,car+' penetrates '+o.id);
   if(i>10&&Math.hypot(c.x-prev.x,c.z-prev.z)<.04)still++;prev={x:c.x,z:c.z}}
  assert.ok(hit,'fixture contacted a solid');assert.ok(still<12,car+' was trapped '+still+' steps');assert.ok(c.speed>4,car+' failed to recover speed');
 }
});
test('braking and reversing away from a parked car remains controllable',()=>{
 const p=BOMB_OBSTACLES.find(o=>o.type==='lamp'),c={car:'mini',x:p.x,z:p.z-4,yaw:0,speed:8,steer:0,alive:true};
 for(let i=0;i<13;i++)driveBombCar(c,KEYS.GAS);assert.ok(c.bumpGrace>0);
 for(let i=0;i<45;i++)driveBombCar(c,KEYS.BRAKE|KEYS.LEFT);assert.ok(c.speed<-3);assert.ok(!bombSolidContact(c,p));
});
test('245 seeded angled obstacle encounters never get trapped by alternating corner normals',()=>{
 let rng=1234;const rand=()=>((rng=(rng*1664525+1013904223)>>>0)/4294967296);
 const cars=['mini','fiesta','veyron','galaxy'];let samples=0,worstStill=0;
 for(let j=0;j<350;j++){
  const o=BOMB_OBSTACLES[j%BOMB_OBSTACLES.length],a=rand()*Math.PI*2,d=Math.max(o.w,o.l)/2+3.2,car=cars[j%4];
  const p={car,x:o.x+Math.sin(a)*d,z:o.z+Math.cos(a)*d,yaw:a+Math.PI,speed:8+rand()*13,steer:0,alive:true};
  if(Math.abs(p.x)>ARENA.x-1.8||Math.abs(p.z)>ARENA.z-1.8||BOMB_OBSTACLES.some(o=>bombSolidContact(p,o)))continue;
  samples++;let still=0,prev={x:p.x,z:p.z};
  for(let i=0;i<90;i++){
   driveBombCar(p,KEYS.GAS);
   if(i>10&&Math.hypot(p.x-prev.x,p.z-prev.z)<.035)still++;
   prev={x:p.x,z:p.z};for(const o of BOMB_OBSTACLES)assert.ok((bombSolidContact(p,o)?.depth||0)<.10,car+' penetrated '+o.id);
  }
  worstStill=Math.max(worstStill,still);assert.ok(p.speed>3,'car recovered speed');assert.ok(still<12,'car did not get stuck in '+o.id);
 }
 assert.equal(samples,245);assert.ok(worstStill<=3);
});

test('only a real parked-car collision triggers the brief shared flashing alarm, and it can retrigger',()=>{
 const m=createBombTag(roster,0,0),o=BOMB_OBSTACLES.find(o=>o.type==='car'&&o.z>0),c=m.cars[0];
 Object.assign(c,{x:o.x,z:o.z-o.l/2-3,yaw:0,speed:12,steer:0,alive:true});
 for(let t=0;t<900;t+=1000/30){bombInput(m,c.id,KEYS.GAS,t);advanceBombTag(m,t)}
 const alarm=m.alarms.find(a=>a.id===o.id);assert.ok(alarm);assert.deepEqual(bombTagSnapshot(m).alarms,m.alarms);
 assert.ok(parkAlarmPulse(m,o.id,alarm.at).on);assert.equal(parkAlarmPulse(m,o.id,alarm.at+400).on,false);assert.equal(parkAlarmPulse(m,o.id,alarm.at+PARK_ALARM_MS).active,false);
 const first=alarm.at;Object.assign(c,{x:0,z:0,speed:0});m.at=first+PARK_ALARM_MS+10;advanceBombTag(m,m.at+40);assert.equal(m.alarms.some(a=>a.id===o.id),false);
 Object.assign(c,{x:o.x,z:o.z-o.l/2-3,yaw:0,speed:12,steer:0,bumpGrace:0,escapeDir:0});const start=m.at;
 for(let t=start;t<start+900;t+=1000/30){bombInput(m,c.id,KEYS.GAS,t);advanceBombTag(m,t)}
 assert.ok(m.alarms.find(a=>a.id===o.id)?.at>first);
});

test('the passer gets immediate getaway speed and temporary tag-back immunity without resetting the fuse',()=>{
 const m=createBombTag(roster,0,0),a=m.cars[0],b=m.cars[1];Object.assign(a,{x:0,z:0,yaw:Math.PI/2,speed:10});Object.assign(b,{x:2.4,z:0,yaw:Math.PI/2,speed:0});m.at=1100;
 advanceBombTag(m,1140);assert.equal(m.carrier,b.id);assert.equal(m.deadline,20000);assert.ok(a.speed>10);assert.equal(a.escapeTime,TAG_BOOST_SEC);
 const at=m.event.at;assert.equal(a.protectedUntil,at+TAG_ESCAPE_MS);
 // Pull the two cars apart, then make fresh contact during immunity.
 Object.assign(a,{x:0,z:0,speed:0,yaw:Math.PI/2});Object.assign(b,{x:8,z:0,speed:0,yaw:Math.PI/2});m.at=at+600;advanceBombTag(m,m.at+40);
 Object.assign(b,{x:2,z:0,speed:0});m.at=at+1500;advanceBombTag(m,m.at+40);assert.equal(m.carrier,b.id);
 // After protection expires, a new contact is a legitimate tag-back.
 Object.assign(b,{x:8,z:0,speed:0});m.at=at+2000;advanceBombTag(m,m.at+40);Object.assign(a,{x:0,z:0,speed:0,yaw:Math.PI/2});Object.assign(b,{x:2,z:0,speed:0,yaw:Math.PI/2});m.at=at+TAG_ESCAPE_MS+100;advanceBombTag(m,m.at+40);assert.equal(m.carrier,a.id);assert.equal(m.deadline,20000);
});
test('the new bomb holder can tag a third racer during the former holder immunity',()=>{
 const m=createBombTag(roster,0,0),[a,b,c]=m.cars;for(const p of [a,b,c])p.yaw=Math.PI/2;Object.assign(a,{x:0,z:0});Object.assign(b,{x:2,z:0});m.at=1100;advanceBombTag(m,1140);const at=m.event.at;
 Object.assign(a,{x:-15,z:0,speed:0});Object.assign(b,{x:0,z:0,speed:0});Object.assign(c,{x:2,z:0,speed:0});m.at=at+600;advanceBombTag(m,m.at+40);
 assert.equal(m.carrier,c.id);assert.ok(at+TAG_ESCAPE_MS>m.at);assert.equal(m.deadline,20000);
});
test('held launch throttle starts immediately, with quicker low-speed acceleration and bounded boost',()=>{
 const m=createBombTag(roster,1000,0),c=m.cars[0];bombInput(m,c.id,KEYS.GAS,900);advanceBombTag(m,950);assert.equal(c.speed,0);advanceBombTag(m,1040);assert.ok(c.speed>.55);
 const a={car:'mini',x:0,z:-6,yaw:0,speed:0,steer:0,alive:true};for(let i=0;i<10;i++)driveBombCar(a,KEYS.GAS);assert.ok(a.speed>5.8);
 const b={car:'mini',x:0,z:-6,yaw:0,speed:9,steer:0,alive:true,escapeTime:TAG_BOOST_SEC};for(let i=0;i<18;i++)driveBombCar(b,KEYS.GAS);assert.ok(b.speed>20);assert.ok(b.speed<=26);
});

test('online Bomb Tag fills vacant slots with server-controlled bots without registering them as people',()=>{
 for(const humans of [2,3,4]){
  let t=1000;const room=new Room('ABCDEFGH',()=>t,{track:'bombtag',laps:1,maxPlayers:humans,mode:'online'});
  const reg=i=>({name:'Human '+i,car:'mini',color:'#dc2020',bombTagVersion:8});
  let r=room.register('k0',reg(0),true);assert.equal(r.partyBots.length,3);
  for(let i=1;i<humans;i++){const before=r.partyBots;r=room.register('k'+i,reg(i));assert.equal(r.partyBots.length,3-i);assert.ok(before.some(p=>p.slot===i)&&!r.partyBots.some(p=>p.slot===i))}
  assert.equal(room.players.size,humans);assert.equal(r.players.length,humans);assert.ok(r.partyBots.every(p=>p.bot&&p.ready&&!p.registered&&!p.host));
  assert.throws(()=>room.act('k0','start'),/ready/);
  for(let i=0;i<humans;i++)room.act('k'+i,'ready',{ready:true,track:'bombtag',laps:1});
  r=room.act('k0','start');assert.equal(r.bombtag.cars.length,4);
  assert.equal(new Set([...r.players,...r.partyBots].map(p=>p.id)).size,4);
  const bots=r.partyBots.map(p=>p.id),m=room.bombMatch,initial=m.cars.map(c=>({id:c.id,x:c.x,z:c.z}));
  for(t=r.startAt;t<r.startAt+3000;t+=100)r=room.act('k0','poll',{round:r.round,bombInput:0,compactRace:1});
  for(const id of bots){const c=m.cars.find(p=>p.id===id),p=initial.find(p=>p.id===id);assert.ok(Math.hypot(c.x-p.x,c.z-p.z)>2)}
  for(;t<r.startAt+90000&&!m.finished;t+=100)r=room.act('k0','poll',{round:r.round,bombInput:0});
  assert.ok(m.finished);assert.equal(m.cars.filter(c=>c.alive).length,1);assert.ok(m.cars.every(c=>c.place>=1&&c.place<=4));
  for(let i=1;i<humans;i++)assert.deepEqual(room.act('k'+i,'poll').bombtag,r.bombtag);
  for(let i=0;i<humans;i++)room.act('k'+i,'continue');
  assert.equal(room.phase,'lobby');assert.equal(room.players.size,humans);assert.equal(room.snapshot('k0').partyBots.length,4-humans);
 }
});

test('exploded cars stay solid on exact synchronized poses; disconnected cars do not leave wrecks',async()=>{
 const {bombDrivingObstacles}=await import('./bomb-tag-engine.js');
 const m=createBombTag(roster,0,0),dead=m.cars[0],c=m.cars[1];Object.assign(dead,{x:0,z:0,yaw:0});m.at=19980;advanceBombTag(m,20001);
 const wreck=bombDrivingObstacles(m).find(o=>o.id===dead.id);assert.equal(wreck.type,'wreck');assert.equal(wreck.x,0);assert.equal(wreck.z,0);
 assert.deepEqual(bombDrivingObstacles(bombTagSnapshot(m)),bombDrivingObstacles(m));
 Object.assign(c,{x:0,z:-7,yaw:0,speed:14,steer:0});let bumped=false,alarm=0;
 for(let i=0;i<80;i++){driveBombCar(c,KEYS.GAS,1/30,id=>{if(id===dead.id)alarm++},bombDrivingObstacles(m));if(c.bumpGrace>0)bumped=true;assert.ok((bombSolidContact(c,wreck)?.depth||0)<.075)}
 assert.ok(bumped);assert.ok(c.speed>4);assert.equal(alarm,0);assert.equal(dead.x,0);assert.equal(dead.z,0);
 dropBombPlayer(m,'p2',20100);assert.equal(bombDrivingObstacles(m).filter(o=>o.type==='wreck').length,1);
 assert.equal(bombDrivingObstacles(createBombTag(roster,100000)).filter(o=>o.type==='wreck').length,0);
});
