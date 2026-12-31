import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,makeTeams,stepMatch,setInput,botInput,matchSnapshot,FOOTBALL_DRIVE,FIELD,WORLD_CUP_TRAITS} from './football-engine.js';
const heroes=[
 {id:'h1',name:'Driver One',team:'red',car:'fiesta'},
 {id:'h2',name:'Driver Two',team:'red',car:'clio'}
];
function contest(seed,difficulty,humans=heroes,teamColours={}){
 const s=createMatch(makeTeams(humans,2,teamColours),{duration:60,difficulty,teamColours});
 let played=0,poss=0,peak=0;
 for(let i=0;i<13000&&s.phase!=='finished';i++){
  if(s.phase==='play'){
   if(played===0&&seed){s.ball.x=(seed%2?1:-1)*(seed+1)*1.7;s.ball.z=(seed%3-1)*8;s.ball.vx=seed%2?7:-7;s.ball.vz=seed%3-1?8:-8}
   // Script human input with standard tactical planning but genuine human
   // steering/acceleration; this is a repeatable opponent, not passive bots.
   for(const c of s.cars.filter(c=>!c.bot))setInput(s,c.id,botInput({...s,difficulty:'standard'},c));
   played++;if(s.lastTouch?.team==='blue')poss++;
  }
  stepMatch(s);
  for(const c of s.cars){assert.ok([c.x,c.z,c.yaw,c.vx,c.vz].every(Number.isFinite));peak=Math.max(peak,Math.hypot(c.vx,c.vz));}
 }
 assert.equal(s.phase,'finished');
 assert.ok(peak<=FOOTBALL_DRIVE.boostSpeed+1,'normal speed cap retained');
 return {won:s.winner==='blue',score:s.score,possession:poss/played,cars:s.cars};
}
test('World Cup AI is substantially stronger against ordinary tactical opponents during 2v2 play',()=>{
 const totals={standard:{won:0,for:0,against:0,possession:0},'world-cup':{won:0,for:0,against:0,possession:0}};
 for(let seed=0;seed<6;seed++)for(const difficulty of Object.keys(totals)){
  const r=contest(seed,difficulty),t=totals[difficulty];t.won+=Number(r.won);t.for+=r.score.blue;t.against+=r.score.red;t.possession+=r.possession;
 }
 const base=totals.standard,strong=totals['world-cup'];
 assert.ok(strong.won>=4&&strong.won>base.won,JSON.stringify(totals));
 assert.ok(strong.for>base.for*2&&strong.against<base.against*.5,JSON.stringify(totals));
 assert.ok(strong.possession/6>base.possession/6+.08,JSON.stringify(totals));
 console.log('Six 2v2 tactical matches:',JSON.stringify(totals));
});
test('standard difficulty is the default and unknown difficulty falls back; new mode is opt-in',()=>{
 const roster=makeTeams([],2),a=createMatch(roster,{duration:60}),b=createMatch(roster,{duration:60,difficulty:'standard'}),c=createMatch(roster,{duration:60,difficulty:'invalid'}),d=createMatch(roster,{duration:60,difficulty:'world-cup'});
 assert.equal(a.difficulty,'standard');assert.equal(c.difficulty,'standard');assert.equal(d.difficulty,'world-cup');
 for(let i=0;i<1800;i++){stepMatch(a);stepMatch(b);stepMatch(c)}
 assert.deepEqual(matchSnapshot(a),matchSnapshot(b));assert.deepEqual(matchSnapshot(a),matchSnapshot(c));
});
test('World Cup leaves player controls, ball and car collisions unchanged with four human drivers',()=>{
 const roster=[...heroes,{id:'h3',team:'blue',car:'mini'},{id:'h4',team:'blue',car:'mx5'}];
 const normal=createMatch(roster,{duration:60}),cup=createMatch(roster,{duration:60,difficulty:'world-cup'});
 for(let i=0;i<2600;i++){
  for(let j=0;j<roster.length;j++){
   const input={steer:Math.sin(i*.02+j)*.8,throttle:i%240<180?1:i%240<210?-1:0,brake:i%170<5};
   setInput(normal,roster[j].id,input);setInput(cup,roster[j].id,input)
  }
  stepMatch(normal);stepMatch(cup)
 }
 assert.deepEqual(matchSnapshot(normal),matchSnapshot(cup));
});
test('solo player plus AI teammate uses the same strong planner and completes a fair match',()=>{
 const r=contest(2,'world-cup',[heroes[0]]);
 const mate=r.cars.find(c=>c.team==='red'&&c.bot);
 assert.ok(mate&&mate.touches>0,'AI teammate actively participates');
 assert.equal(r.cars.length,4);
});
test('elite kickoff and corner retreat are deterministic; no special scoring or teleports',()=>{
 const roster=makeTeams(heroes,2),a=createMatch(roster,{duration:60,difficulty:'world-cup'}),b=createMatch(roster,{duration:60,difficulty:'world-cup'});
 for(let i=0;i<181;i++){stepMatch(a);stepMatch(b)}
 for(const s of [a,b]){
  Object.assign(s.ball,{x:FIELD.halfWidth-FIELD.ballRadius,z:-FIELD.halfLength+FIELD.ballRadius,vx:0,vz:0});
  const c=s.cars.find(p=>p.bot&&p.number===1);Object.assign(c,{x:s.ball.x-3.2,z:s.ball.z+1,yaw:Math.PI,vx:0,vz:0});
 }
 for(let i=0;i<180;i++){stepMatch(a);stepMatch(b)}
 assert.deepEqual(matchSnapshot(a),matchSnapshot(b));
 assert.ok(a.cars.every(c=>Math.abs(c.x)<=FIELD.halfWidth&&Math.abs(c.z)<=FIELD.halfLength+FIELD.goalDepth));
});

test('all nine national teams have distinct deterministic tactics, only in World Cup',()=>{
 const nations=Object.keys(WORLD_CUP_TRAITS);
 assert.deepEqual(nations.sort(),['argentina','brazil','england','france','germany','italy','japan','portugal','spain']);
 const signatures=new Map();
 for(const nation of nations){
  const {label,description}=WORLD_CUP_TRAITS[nation];assert.ok(label&&description);
  const signature=[];
  for(let scenario=0;scenario<32;scenario++){
   const colours={red:'red',blue:nation},s=createMatch(makeTeams([],2,colours),{difficulty:'world-cup',teamColours:colours});
   const b=s.ball,bl=s.cars.filter(c=>c.team==='blue');
   Object.assign(b,{x:Math.sin(scenario*.9)*13,z:Math.cos(scenario*.8)*25,vx:Math.cos(scenario)*12,vz:Math.sin(scenario)*17});
   bl.forEach((c,i)=>Object.assign(c,{x:b.x+(i?8:-4),z:b.z+(i?dOffset(scenario):5),yaw:Math.atan2(i?-8:4,-(i?dOffset(scenario):5))+Math.sin(scenario*1.5)*.8,vx:Math.sin(scenario*.5)*8,vz:Math.cos(scenario*.5)*9}));
   signature.push(...bl.map(c=>botInput(s,c)));
   const normal={...s,difficulty:'standard'};
   for(const c of bl){const a=botInput(normal,c),other=botInput({...normal,teamColours:{red:'red',blue:'blue'}},c);assert.deepEqual(a,other)}
   s.phase='play';for(let i=0;i<12;i++)stepMatch(s);signature.push(...bl.map(c=>[c.x,c.z,c.yaw,c.vx,c.vz].map(x=>+x.toFixed(4))));
  }
  signatures.set(nation,JSON.stringify(signature));
 }
 assert.equal(new Set(signatures.values()).size,9);
 function dOffset(i){return i%2===0?15:-12}
});
test('all nine nations complete six seeded World Cup fixtures within shared speed limits',()=>{
 let wins=0,goals=0,against=0;
 for(const nation of Object.keys(WORLD_CUP_TRAITS)){
  let nationalWins=0;
  for(let seed=0;seed<6;seed++){
   const r=contest(seed,'world-cup',heroes,{red:'red',blue:nation});
   nationalWins+=Number(r.won);goals+=r.score.blue;against+=r.score.red;
  }
  assert.ok(nationalWins>=1,nation+' should beat the ordinary scripted opponents');wins+=nationalWins;
 }
 assert.ok(wins>=30,'national styles must remain challenging');
 console.log('54 national fixtures:',{wins,goals,against});
});
