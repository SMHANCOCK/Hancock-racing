// Car Football: shared fixed-step match logic. Browser solo and relay use
// this exact simulation; renderers are read-only. Units: metres/seconds.
export const FIELD=Object.freeze({halfWidth:27,halfLength:41,goalHalf:9,goalDepth:5,ballRadius:1.65});
export const TEAM_COLOURS=Object.freeze({red:'#e82032',blue:'#196de3'});
export const STEP=1/60;
export const FOOTBALL_PROTOCOL=1;
// Record 4 seconds of authoritative positions at 15 Hz. The score stays
// frozen for a brief celebration and a slightly slowed cinematic replay.
export const GOAL_ANNOUNCE_SECONDS=1.4;
export const GOAL_REPLAY_SECONDS=4.7;
export const REPLAY_LOOKBACK_SECONDS=4;
const REPLAY_STRIDE=4, REPLAY_MAX_FRAMES=Math.ceil(REPLAY_LOOKBACK_SECONDS/STEP/REPLAY_STRIDE)+1;
export const DURATIONS=[60,120,180,300];
const TAU=2*Math.PI,clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n)),hyp=Math.hypot;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const norm=(x,z)=>{const l=hyp(x,z);return l>1e-8?[x/l,z/l]:[0,1]};
const opposite=t=>t==='red'?'blue':'red',direction=t=>t==='red'?1:-1;
export const neutral=()=>({steer:0,throttle:0,brake:false});
export function sanitiseInput(o={}){
 if(!o||typeof o!=='object')o={};
 return {steer:Number.isFinite(o.steer)?clamp(o.steer,-1,1):0,throttle:Number.isFinite(o.throttle)?clamp(o.throttle,-1,1):0,brake:o.brake===true};
}
const forward=c=>[Math.sin(c.yaw),Math.cos(c.yaw)],side=c=>[Math.cos(c.yaw),-Math.sin(c.yaw)];
const dot=(a,b,x,z)=>a*x+b*z;
const limit=(a,max)=>{const l=hyp(a.vx,a.vz);if(l>max){a.vx*=max/l;a.vz*=max/l}};
const goalSign=t=>direction(t);
const dimensions={fiesta:[1.85,.80],focus:[1.98,.88],sport:[2.12,.9],estate:[2.13,.9],mini:[1.70,.78],clio:[1.82,.84],mg:[1.63,.74],midget:[1.63,.74],mx5:[1.87,.82],mr2:[1.90,.82],zx:[1.84,.82],p406:[2.07,.85],synergy:[2.02,.90],galaxy:[2.11,.91],tiguan:[1.96,.87]};
export const FOOTBALL_CARS=Object.freeze(Object.keys(dimensions).filter(x=>x!=='mg'));
function player(p){
 const car=FOOTBALL_CARS.includes(p.car)?p.car:'fiesta',team=p.team==='blue'?'blue':'red',dim=dimensions[car];
 return {id:String(p.id),name:String(p.name||'Racer').slice(0,24),car,team,bot:!!p.bot,captain:!!p.captain,
  x:0,z:0,yaw:0,vx:0,vz:0,hl:dim[0],hw:dim[1],input:neutral(),goals:0,touches:0};
}
export function makeTeams(humans,teamSize=2){
 const result=humans.map(p=>({...p,bot:false}));
 for(const team of ['red','blue']){
  const n=result.filter(p=>p.team===team).length;
  for(let i=n;i<teamSize;i++)result.push({id:'bot-'+team+'-'+i,name:(team==='red'?'Red':'Blue')+' Bot '+(i+1),car:i%2?'clio':'fiesta',team,bot:true,captain:n===0&&i===0});
 }
 return result;
}
function resetPositions(s){
 const b=s.ball;b.x=b.z=b.vx=b.vz=b.rollX=b.rollZ=0;s.lastTouch=null;s.history=[];s.replay=null;
 for(const team of ['red','blue']){
  const members=s.cars.filter(c=>c.team===team),d=direction(team);
  members.forEach((c,i)=>{
   c.x=members.length===1?0:(i===0?-6:6)*d;
   c.z=-(i===0?13:22)*d;c.yaw=d===1?0:Math.PI;c.vx=c.vz=0;
  });
 }
}
export function createMatch(players,{duration=180,teamSize=2}={}){
 if(!DURATIONS.includes(duration))duration=180;
 teamSize=teamSize===1?1:2;
 if(!Array.isArray(players)||players.length<2||players.length>4||new Set(players.map(p=>p.id)).size!==players.length||['red','blue'].some(t=>players.filter(p=>p.team===t).length!==teamSize))throw Error('Both teams must have equal numbers of cars.');
 const s={phase:'countdown',phaseTime:3,remaining:duration,duration,teamSize,overtime:false,score:{red:0,blue:0},winner:null,tick:0,
  goal:null,lastTouch:null,history:[],replay:null,ball:{x:0,z:0,vx:0,vz:0,rollX:0,rollZ:0},cars:players.map(player)};
 resetPositions(s);return s;
}
export function setInput(s,id,input){const c=s.cars.find(c=>c.id===id&&!c.bot);if(c)c.input=sanitiseInput(input)}
// AI moves to a point behind the ball to aim into the opponent goal.
// A second bot covers a central defensive lane instead of chasing blindly.
export function botInput(s,c){
 const b=s.ball,d=direction(c.team),mates=s.cars.filter(p=>p.id!==c.id&&p.team===c.team);
 const dist=hyp(c.x-b.x,c.z-b.z);
 const teammateCloser=mates.some(p=>hyp(p.x-b.x,p.z-b.z)<dist-2);
 let tx,tz,desiredSpeed;
 if(teammateCloser&&b.z*d> -FIELD.halfLength*.35){
  tx=clamp(b.x*.34,-12,12);tz=clamp(b.z-13*d,-32,32);desiredSpeed=12;
 }else{
  const [ax,az]=norm(-b.x,goalSign(c.team)*(FIELD.halfLength+5)-b.z);
  const behind=4.4, bx=b.x-ax*behind,bz=b.z-az*behind;
  const along=dot(ax,az,c.x-b.x,c.z-b.z);
  const cross=Math.abs((c.x-b.x)*az-(c.z-b.z)*ax);
  if(along>-1.2&&dist<12){
   // Circle outside the ball rather than pushing it towards our own net.
   const sign=(c.x-b.x)*az-(c.z-b.z)*ax>=0?1:-1;
   tx=bx+az*sign*5.7;tz=bz-ax*sign*5.7;desiredSpeed=11;
  }else if(along<-.4&&(cross<2.8||dist<4.5)){
   tx=b.x+ax*2.4+b.vx*.15;tz=b.z+az*2.4+b.vz*.15;desiredSpeed=24;
  }else{
   tx=bx+b.vx*.12;tz=bz+b.vz*.12;desiredSpeed=dist>12?22:12;
  }
 }
 tx=clamp(tx,-FIELD.halfWidth+2,FIELD.halfWidth-2);tz=clamp(tz,-FIELD.halfLength+2,FIELD.halfLength-2);
 const err=wrap(Math.atan2(tx-c.x,tz-c.z)-c.yaw),v=dot(...forward(c),c.vx,c.vz);
 const reverse=Math.abs(err)>2.42&&hyp(tx-c.x,tz-c.z)<9;
 const angle=reverse?wrap(err+Math.PI):err;
 const throttle=reverse?(v> -8?-1:0):(Math.abs(angle)>1.05?(v>7?0:.5):(v<desiredSpeed?1:0));
 return {steer:clamp(-angle*1.65,-1,1),throttle,brake:!reverse&&(Math.abs(angle)>1.18&&v>10||hyp(tx-c.x,tz-c.z)<1.4&&Math.abs(v)>5)};
}
function drive(c,u,dt){
 let [fx,fz]=forward(c),[sx,sz]=side(c),v=dot(fx,fz,c.vx,c.vz),l=dot(sx,sz,c.vx,c.vz);
 const force=u.throttle>=0?12.8:9.8;
 v+=u.throttle*force*dt;
 v*=Math.exp(-(u.brake?4.4:u.throttle===0?.73:.19)*dt);
 v=clamp(v,-10,25);
 // Snow retains some lateral momentum; braking can tighten a turn.
 l*=Math.exp(-(u.brake?1.8:3.3)*dt);
 const turn=(.9+1.5*Math.min(1,Math.abs(v)/8))*(1-.40*Math.min(1,Math.abs(v)/25));
 if(Math.abs(v)>.15)c.yaw=wrap(c.yaw-u.steer*turn*Math.sign(v)*dt);
 c.vx=fx*v+sx*l;c.vz=fz*v+sz*l;c.x+=c.vx*dt;c.z+=c.vz*dt;carWalls(c);
}
function carWalls(c){
 const [fx,fz]=forward(c),[sx,sz]=side(c),ex=Math.abs(fx)*c.hl+Math.abs(sx)*c.hw,ez=Math.abs(fz)*c.hl+Math.abs(sz)*c.hw;
 const x=clamp(c.x,-FIELD.halfWidth+ex,FIELD.halfWidth-ex),z=clamp(c.z,-FIELD.halfLength+ez,FIELD.halfLength-ez);
 if(x!==c.x)c.vx*=-.24;if(z!==c.z)c.vz*=-.24;c.x=x;c.z=z;
}
function overlapCars(a,b){
 const af=forward(a),as=side(a),bf=forward(b),bs=side(b),dx=b.x-a.x,dz=b.z-a.z;
 let depth=Infinity,nx=0,nz=0;
 for(const [x,z] of [af,as,bf,bs]){
  const ar=Math.abs(dot(...af,x,z))*a.hl+Math.abs(dot(...as,x,z))*a.hw,br=Math.abs(dot(...bf,x,z))*b.hl+Math.abs(dot(...bs,x,z))*b.hw,v=dot(x,z,dx,dz),o=ar+br-Math.abs(v);
  if(o<=0)return;
  if(o<depth){depth=o;nx=x*(v<0?-1:1);nz=z*(v<0?-1:1)}
 }
 const sep=(depth+.008)*.5;a.x-=nx*sep;a.z-=nz*sep;b.x+=nx*sep;b.z+=nz*sep;
 const relative=dot(nx,nz,b.vx-a.vx,b.vz-a.vz);
 if(relative<0){const k=-relative*.63;a.vx-=k*nx;a.vz-=k*nz;b.vx+=k*nx;b.vz+=k*nz}
}
function carBall(s,c){
 const b=s.ball,r=FIELD.ballRadius,[fx,fz]=forward(c),[sx,sz]=side(c),dx=b.x-c.x,dz=b.z-c.z;
 const u=dot(fx,fz,dx,dz),v=dot(sx,sz,dx,dz),a=clamp(u,-c.hl,c.hl),q=clamp(v,-c.hw,c.hw);
 let du=u-a,dv=v-q,dist=hyp(du,dv),penetration;
 if(dist>=r)return;
 if(dist<1e-8){
  const end=c.hl-Math.abs(u),flank=c.hw-Math.abs(v);
  if(end<flank){du=u<0?-1:1;dv=0;penetration=r+end}
  else{du=0;dv=v<0?-1:1;penetration=r+flank}dist=1;
 }else penetration=r-dist;
 const nx=(du*fx+dv*sx)/dist,nz=(du*fz+dv*sz)/dist;
 b.x+=nx*penetration*.88;b.z+=nz*penetration*.88;c.x-=nx*penetration*.12;c.z-=nz*penetration*.12;
 const closing=dot(nx,nz,c.vx-b.vx,c.vz-b.vz);
 if(closing>0){
  const impulse=closing*1.40;b.vx+=nx*impulse;b.vz+=nz*impulse;c.vx-=nx*impulse*.18;c.vz-=nz*impulse*.18;
  // Record a new meaningful touch rather than counting every contact tick.
  if(closing>1.0&&(s.lastTouch?.id!==c.id||s.tick-s.lastTouch.tick>30)){c.touches++;s.lastTouch={id:c.id,team:c.team,tick:s.tick}}
  else if(closing>.12&&s.lastTouch?.id!==c.id){s.lastTouch={id:c.id,team:c.team,tick:s.tick}}
 }
 limit(b,40);limit(c,25);
}
function post(b,x,z){
 const dx=b.x-x,dz=b.z-z,r=FIELD.ballRadius+.34,l=hyp(dx,dz);
 if(l>=r)return;const [nx,nz]=norm(dx,dz);b.x=x+nx*r;b.z=z+nz*r;
 const speed=dot(nx,nz,b.vx,b.vz);if(speed<0){b.vx-=1.67*speed*nx;b.vz-=1.67*speed*nz}
}
function ballWalls(b){
 const {halfWidth:W,halfLength:L,goalHalf:G,ballRadius:R}=FIELD;
 if(Math.abs(b.x)>W-R){b.x=Math.sign(b.x)*(W-R);if(b.x*b.vx>0)b.vx*=-.72}
 for(const z of [-L,L])for(const x of [-G,G])post(b,x,z);
 if(Math.abs(b.z)>L-R&&Math.abs(b.x)>=G-R){
  const d=Math.sign(b.z);b.z=d*(L-R);if(b.vz*d>0)b.vz*=-.71;
 }
}
function finish(s,winner){s.phase='finished';s.winner=winner;s.phaseTime=0;for(const c of s.cars)c.input=neutral()}
// Small numeric arrays are deliberate: they avoid retransmitting names,
// car geometry, velocity and other match state with every replay frame.
function recordReplayFrame(s,force=false){
 if(!force&&s.tick%REPLAY_STRIDE!==0)return;
 const round=n=>Math.round(n*1000)/1000,b=s.ball;
 const frame={tick:s.tick,ball:[b.x,b.z,b.rollX,b.rollZ].map(round),
  cars:s.cars.map(c=>[c.x,c.z,c.yaw].map(round))};
 if(s.history.at(-1)?.tick===s.tick)s.history[s.history.length-1]=frame;
 else s.history.push(frame);
 while(s.history.length>REPLAY_MAX_FRAMES||s.tick-s.history[0].tick>REPLAY_LOOKBACK_SECONDS/STEP)s.history.shift();
}
function score(s,team){
 s.score[team]++;
 const p=s.cars.find(c=>c.id===s.lastTouch?.id);
 const ownGoal=!!p&&p.team!==team;
 if(p&&!ownGoal)p.goals++;
 s.goal={team,scorer:p?.name||null,scorerId:p?.id||null,scorerTeam:p?.team||null,scorerCar:p?.car||null,ownGoal,tick:s.tick};
 recordReplayFrame(s,true);
 s.replay={tick:s.tick,carIds:s.cars.map(c=>c.id),frames:s.history.slice()};
 s.ball.vx=s.ball.vz=0;for(const c of s.cars){c.vx=c.vz=0;c.input=neutral()}
 s.phase='goal';s.phaseTime=GOAL_ANNOUNCE_SECONDS+GOAL_REPLAY_SECONDS;
}
function finishGoal(s){
 if(s.overtime){finish(s,s.goal.team);return}
 if(s.remaining<=1e-6){
  if(s.score.red!==s.score.blue){finish(s,s.score.red>s.score.blue?'red':'blue');return}
  s.overtime=true;s.remaining=90;
 }
 resetPositions(s);s.phase='countdown';s.phaseTime=3;
}
// Render-only historical interpolation. The live match state is never mutated.
// The camera and replay clock are shared by both solo and online clients.
export function sampleGoalReplay(state,replay,progress){
 if(!replay?.frames?.length||replay.tick!==state.goal?.tick)return state;
 const frames=replay.frames,first=frames[0],last=frames.at(-1);
 const tick=first.tick+(last.tick-first.tick)*clamp(progress,0,1);
 let i=1;while(i<frames.length&&frames[i].tick<tick)i++;
 const a=frames[Math.max(0,i-1)],b=frames[Math.min(i,frames.length-1)];
 const t=b.tick===a.tick?0:clamp((tick-a.tick)/(b.tick-a.tick),0,1);
 const mix=(x,y)=>x+(y-x)*t,angle=(x,y)=>x+wrap(y-x)*t;
 const cars=state.cars.map(c=>{
  const k=replay.carIds.indexOf(c.id);if(k<0||!a.cars[k]||!b.cars[k])return c;
  const x=a.cars[k],y=b.cars[k];return {...c,x:mix(x[0],y[0]),z:mix(x[1],y[1]),yaw:angle(x[2],y[2])};
 });
 const [x,z,rollX,rollZ]=a.ball.map((v,j)=>mix(v,b.ball[j]));
 return {...state,tick,ball:{...state.ball,x,z,rollX,rollZ},cars,replayProgress:clamp(progress,0,1)};
}
function advanceClock(s,dt){
 s.remaining=Math.max(0,s.remaining-dt);
 if(s.remaining>1e-6)return;
 if(s.overtime){finish(s,null);return}
 if(s.score.red!==s.score.blue){finish(s,s.score.red>s.score.blue?'red':'blue');return}
 s.overtime=true;s.remaining=90;s.phase='countdown';s.phaseTime=3;resetPositions(s);
}
export function stepMatch(s,dt=STEP){
 if(s.phase==='finished')return s;
 s.tick++;
 if(s.phase==='countdown'||s.phase==='goal'){
  s.phaseTime=Math.max(0,s.phaseTime-dt);
  if(s.phaseTime<=1e-6){
   if(s.phase==='goal'){finishGoal(s)}
   else {s.phase='play';s.goal=null;s.history=[];s.replay=null;recordReplayFrame(s,true)}
  }
  return s;
 }
 for(const c of s.cars)drive(c,c.bot?botInput(s,c):c.input,dt);
 // Two collision passes distribute contact forces and prevent interpenetration.
 for(let pass=0;pass<2;pass++){
  for(let i=0;i<s.cars.length;i++)for(let j=i+1;j<s.cars.length;j++)overlapCars(s.cars[i],s.cars[j]);
  for(const c of s.cars){carBall(s,c);carWalls(c)}
 }
 const b=s.ball;b.vx*=Math.exp(-.31*dt);b.vz*=Math.exp(-.31*dt);
 if(hyp(b.vx,b.vz)<.035)b.vx=b.vz=0;
 b.x+=b.vx*dt;b.z+=b.vz*dt;
 b.rollX+=b.vz*dt/FIELD.ballRadius;b.rollZ-=b.vx*dt/FIELD.ballRadius;
 ballWalls(b);
 const eligible=Math.abs(b.x)<FIELD.goalHalf-FIELD.ballRadius;
 // A goal only counts once the entire ball crosses the goal line.
 if(eligible&&Math.abs(b.z)>=FIELD.halfLength+FIELD.ballRadius){
  s.remaining=Math.max(0,s.remaining-dt);score(s,b.z>0?'red':'blue');return s;
 }
 recordReplayFrame(s);advanceClock(s,dt);return s;
}
export function matchSnapshot(s,knownReplayTick=null){
 return {phase:s.phase,phaseTime:s.phaseTime,remaining:s.remaining,duration:s.duration,overtime:s.overtime,tick:s.tick,
  score:{...s.score},winner:s.winner,goal:s.goal&&{...s.goal},replay:s.phase==='goal'&&s.replay&&knownReplayTick!==s.replay.tick?s.replay:undefined,ball:{...s.ball},
  cars:s.cars.map(({input,hl,hw,...c})=>({...c})),lastTouch:s.lastTouch&&{...s.lastTouch}};
}
