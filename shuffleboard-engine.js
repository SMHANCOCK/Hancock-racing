// Deterministic table shuffleboard physics shared by offline play, browser
// animation and the authoritative relay. A shot is resolved once per turn;
// there are no per-frame gameplay messages or client-submitted scores.
export const SHUFFLEBOARD_VERSION=9;
export const BOARD=Object.freeze({width:6,start:-3.5,length:40,radius:.43,launch:-2.4,one:18.25,two:31,three:36,runup:8.4,launchMin:-18,accel:5.1,target:14,alignSpeed:1.9,shots:4,aimMax:.105,friction:2.2});
export const PUCK_X_LIMIT=BOARD.width/2-BOARD.radius-.12;
export const SHOT_MS=4300, REPLAY_MS=2400, END_MS=4200;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const copy=p=>p.map(v=>({...v}));
const teamOther=t=>t==='red'?'blue':'red';
export function shuffleTeams(players){
 const sorted=[...players].sort((a,b)=>(a.slot??0)-(b.slot??0));
 if(sorted.every(p=>['red','blue'].includes(p.shuffleTeam)))return {red:sorted.filter(p=>p.shuffleTeam==='red'),blue:sorted.filter(p=>p.shuffleTeam==='blue')};
 return {red:sorted.filter((_,i)=>i%2===0),blue:sorted.filter((_,i)=>i%2===1)};
}
export function puckPoints(p){
 if(p.out||Math.abs(p.x)>BOARD.width/2||p.z>BOARD.length||p.z-BOARD.radius<BOARD.one)return 0;
 if(p.z+BOARD.radius>BOARD.length)return 4; // hanger
 if(p.z-BOARD.radius>=BOARD.three)return 3;
 if(p.z-BOARD.radius>=BOARD.two)return 2;
 return 1;
}
export function boardZoneTotals(pucks){
 const totals={red:0,blue:0};for(const p of pucks||[])if(p.team in totals)totals[p.team]+=puckPoints(p);return totals;
}
// Both sides bank every valid puck after each completed round. A tie
// banks both scores and the match continues if the overall score is tied.
export function scoreEnd(pucks){
 const totals=boardZoneTotals(pucks),winner=totals.red===totals.blue?null:totals.red>totals.blue?'red':'blue';
 return {...totals,winner,scoring:pucks.filter(p=>puckPoints(p)>0).map(p=>p.id)};
}
export function validShot(aim,power,spin=0,startX=0){return Number.isFinite(startX)&&Math.abs(startX)<=PUCK_X_LIMIT&&Number.isFinite(spin)&&Math.abs(spin)<=1&& Number.isFinite(aim)&&Math.abs(aim)<=1&&Number.isFinite(power)&&power>=.05&&power<=1}
export function resolveShot(previous,{id,team,aim,power,spin=0,startX=0},record=false){
 if(!validShot(aim,power,spin,startX))throw Error('Set aim and power within the guide.');
 const pucks=copy(previous).map(p=>({...p,vx:0,vz:0,spin:0})), angle=aim*BOARD.aimMax,velocity=4+10.1*power;
 pucks.push({id,team,x:startX,z:BOARD.launch,vx:Math.sin(angle)*velocity,vz:Math.cos(angle)*velocity,spin,out:false});
 const frames=[],contacts=[],dt=1/120,R=BOARD.radius,frame=()=>pucks.map(({vx,vz,spin,...p})=>({...p}));
 if(record)frames.push(frame());
 for(let i=0;i<1800;i++){
  let moving=false;
  for(const p of pucks){
   if(p.out)continue;
   const speed=Math.hypot(p.vx,p.vz),edgeGrip=p.z+R>BOARD.length&&p.vz>0&&speed<1.35?1.9:0,next=Math.max(0,speed-(BOARD.friction+edgeGrip)*dt);
   if(next>0){moving=true;const f=next/speed;p.vx*=f;p.vz*=f;p.vx+=(p.spin||0)*.43*dt*(next/13);p.spin=(p.spin||0)*Math.exp(-dt*.65);p.x+=p.vx*dt;p.z+=p.vz*dt}else{p.vx=p.vz=0}
   if(Math.abs(p.x)>BOARD.width/2||p.z>BOARD.length||p.z<BOARD.start){p.out=true;p.vx=p.vz=0}
  }
  for(let a=0;a<pucks.length;a++)for(let b=a+1;b<pucks.length;b++){
   const p=pucks[a],q=pucks[b];if(p.out||q.out)continue;
   const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
   if(d>=2*R||d<1e-9)continue;
   const nx=dx/d,nz=dz/d,separation=(2*R-d)*.5+.0001;
   p.x-=nx*separation;p.z-=nz*separation;q.x+=nx*separation;q.z+=nz*separation;
   const v=(p.vx-q.vx)*nx+(p.vz-q.vz)*nz;
   if(v>0){if(record&&v>.12)contacts.push({index:1+i/4,strength:v,x:(p.x+q.x)/2});const impulse=.96*v;p.vx-=impulse*nx;p.vz-=impulse*nz;q.vx+=impulse*nx;q.vz+=impulse*nz;moving=true}
  }
  if(record&&i%4===0)frames.push(frame());
  if(!moving)break;
 }
 const board=frame();if(record)frames.push(board);
 return record?{board,frames,contacts}:{board,frames}; 
}
export function createShuffleMatch(players,now=0){
 const teams=shuffleTeams(players);
 if(!teams.red.length||!teams.blue.length||teams.red.length>2||teams.blue.length>2||players.length>4)throw Error('Shuffleboard requires two to four players.');
 return {teams: {red:teams.red.map(p=>p.id),blue:teams.blue.map(p=>p.id)},scores:{red:0,blue:0},end:1,shot:0,serial:0,first:'red',pucks:[],readyAt:now,lastShot:null,drive:null,preview:null,endResult:null,winner:null,finished:false};
}
export function shuffleTurn(m){
 if(!m||m.finished)return null;const team=m.shot%2===0?m.first:teamOther(m.first),idx=Math.floor(m.shot/2),players=m.teams[team];
 return {team,id:players[idx%players.length],remaining:BOARD.shots-idx,shot:m.serial+1};
}
export function advanceShuffle(m,now){
 if(!m||m.finished)return;
 if(m.shot===BOARD.shots*2&&now>=m.readyAt){
  const result=scoreEnd(m.pucks);
  m.scores.red+=result.red;m.scores.blue+=result.blue;
  m.endResult={...result,end:m.end,pucks:copy(m.pucks),at:now};
  if(Math.max(m.scores.red,m.scores.blue)>=BOARD.target&&m.scores.red!==m.scores.blue){m.winner=m.scores.red>m.scores.blue?'red':'blue';m.finished=true;return}
  m.readyAt=now+END_MS;m.first=result.winner?teamOther(result.winner):teamOther(m.first);m.end++;m.shot=0;m.pucks=[];
 }
}
export function takeShuffleShot(m,player,{aim,power,spin=0,startX=0,shot},now){
 advanceShuffle(m,now);
 if(m.finished)throw Error('Match complete.');
 const turn=shuffleTurn(m);if(!turn||turn.id!==player)throw Error('Wait for your turn.');
 if(now<m.readyAt||m.shot>=BOARD.shots*2)throw Error('Wait for the pucks to settle.');
 if(shot!==turn.shot)throw Error('That shot has already been played.');
 if(!validShot(aim,power,spin,startX))throw Error('Invalid aim or power.');
 const intent={id:'p'+shot,team:turn.team,aim,power,spin,startX},before=copy(m.pucks);
 const {board}=resolveShot(before,intent);
 m.pucks=board;m.lastShot={...intent,player,serial:shot,at:now,before,end:m.end};
 const knockouts=before.some(p=>!p.out&&p.team!==turn.team&&board.find(q=>q.id===p.id)?.out);m.lastShot.replay=knockouts||puckPoints(board.find(p=>p.id===intent.id))>=3;
 m.shot++;m.serial++;m.readyAt=now+SHOT_MS+(m.lastShot.replay?REPLAY_MS:0);m.endResult=null;m.preview=null;m.drive=null;
 return m;
}
export function previewShuffleShot(m,player,{aim,power,spin=0,startX=0,shot},now){
 const turn=shuffleTurn(m);
 if(!turn||turn.id!==player||turn.shot!==shot||now<m.readyAt||m.shot>=BOARD.shots*2||!validShot(aim,power,spin,startX))return false;
 if(m.preview&&now-m.preview.at<160)return false;
 m.preview={player,shot,aim,power,spin,startX,at:now};return true;
}
export function dropShufflePlayer(m,id,now){
 if(!m||m.finished)return;
 for(const team of ['red','blue'])m.teams[team]=m.teams[team].filter(v=>v!==id);
 if(!m.teams.red.length||!m.teams.blue.length){m.winner=m.teams.red.length?'red':'blue';m.finished=true;m.readyAt=now;}
}
// Bot examines a few placements and tactical knock-outs. It uses precisely
// the same controls and collisions, with small deterministic aiming variation.
export function chooseShuffleAI(m){
 const turn=shuffleTurn(m);if(!turn)return null;
 let best=null,bestValue=-Infinity;
 for(const aim of [-.95,-.6,-.3,0,.3,.6,.95])for(const power of [.76,.81,.86,.91,.95,.98,1]){
  const {board}=resolveShot(m.pucks,{id:'ai-test',team:turn.team,aim:aim*.58,spin:aim,power});
  const score=scoreEnd(board),mine=board.find(p=>p.id==='ai-test'),other=teamOther(turn.team);
  const rating=(score[turn.team]-score[other])*5+puckPoints(mine)*1.2+(mine.out?-6:mine.z/BOARD.length)+Math.sin((m.serial+1)*23+aim*31+power*15)*.45;
  if(rating>bestValue){bestValue=rating;best={aim,power,shot:turn.shot}}
 }
 // Club AI has a real driving error; not an unbeatable mathematical shot.
 // Deterministic variation is reproducible across refreshes/tests.
 if(best){
  const n=Math.sin((m.serial+1)*127.1+19.7)*43758.5453,noise=n-Math.floor(n);
  const v=Math.sin((m.serial+1)*74.7+3.8)*19341.102,angle=v-Math.floor(v);
  best.power=clamp(best.power+(noise-.62)*.30,.52,1);
  best.aim=clamp(best.aim+(angle-.5)*.56,-1,1);
 }
 return best;
}
export function shotReaction(shot,board){
 if(!shot)return '';const puck=board.find(p=>p.id===shot.id);
 const knockouts=(shot.before||[]).filter(p=>!p.out&&p.team!==shot.team&&board.find(q=>q.id===p.id)?.out).length;
 if(knockouts>1)return 'WHAT THE PUCK?!';
 if(knockouts)return shot.serial%3===0?'PUCK OFF!':'HOLY PUCK!';
 if(puck?.out)return 'OH PUCK!';
 const points=puck&&puckPoints(puck);
 if(points===4)return 'PUCK ME, GREAT SHOT!';
 if(points===3)return shot.serial%2?'PUCK YEAH!':'PUCK-TASTIC!';
 if(points===2)return '2 POINT ZONE';
 if(points===1)return '1 POINT ZONE';
 return 'SHORT OF HALFWAY';
}
