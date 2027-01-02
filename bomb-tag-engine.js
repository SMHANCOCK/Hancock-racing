import {circuitOverlap,circuitPairKey,circuitDims} from './circuit-contact.js?v=8';
// A fictional arcade hot-potato token, not a weapon simulation.
// Fixed-step authority shared by solo and relay; clients only supply control masks.
export const BOMB_TAG_VERSION=8, ELIMINATION_MS=2700, TAG_ESCAPE_MS=2200, TAG_BOOST_SEC=1.35, STEP=1/30, ARENA={x:38,z:25}, KEYS={LEFT:1,RIGHT:2,GAS:4,BRAKE:8};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// One shared layout for rendering, local prediction, offline AI and relay.
export const BOMB_OBSTACLES=Object.freeze([
 ...[-1,1].flatMap((side,i)=>[-28.9,-22.1,22.1,28.9].map((x,j)=>{const car=['focus','tiguan','estate','a1','sport','mini','galaxy','p406'][i*4+j],color=['#6e8495','#959aa2','#2c343c','#a22c31','#28333b','#bbaf74','#b1b4bb','#536d80'][i*4+j],[w,l]=circuitDims(car);return {id:'park'+i+j,type:'car',x,z:side*19.6,yaw:side===1?Math.PI:0,car,color,w,l}})),
 {id:'islandWest',type:'island',x:-19,z:6,w:3.4,l:8},
 {id:'islandEast',type:'island',x:19,z:-6,w:3.4,l:8},
 {id:'trolleyWest',type:'shelter',x:-31,z:-3,w:4.4,l:5.4},
 {id:'trolleyEast',type:'shelter',x:31,z:3,w:4.4,l:5.4},
 {id:'lampWest',type:'lamp',x:-12,z:0,w:1.2,l:1.2},
 {id:'lampEast',type:'lamp',x:12,z:0,w:1.2,l:1.2},
]);
export const BOMB_PROPS=Object.freeze([
 ...[-1,1].flatMap((s,i)=>[-13,-10,10,13].map((x,j)=>({id:'cone'+i+j,type:'cone',x,z:s*15.5,r:.38}))),
 {id:'trolley1',type:'trolley',x:-24,z:12,r:.65},
 {id:'trolley2',type:'trolley',x:24,z:-12,r:.65},
 {id:'trolley3',type:'trolley',x:-28,z:-9,r:.65},
 {id:'trolley4',type:'trolley',x:28,z:9,r:.65}
]);
// Kerb edges and concrete lamp bases are traversable; the raised shrubs,
// actual pole and vehicle bodies remain solid. The visible footprint is
// retained for navigation and the prop system.
function driveFootprint(o){
 if(o.type==='island')return {...o,w:o.w-.55,l:o.l-.55};
 if(o.type==='lamp')return {...o,w:.48,l:.48};
 return o;
}
export function bombSolidContact(c,object){
 const o=driveFootprint(object);
 if(o.type==='car'||o.type==='wreck')return circuitOverlap(c,{...o,y:0});
 const [w,l]=circuitDims(c.car),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),rx=fz,rz=-fx,dx=o.x-c.x,dz=o.z-c.z;
 if(Math.abs(dx)>o.w/2+l/2+w/2||Math.abs(dz)>o.l/2+l/2+w/2)return null;
 let best=null;
 for(const [nx,nz] of [[1,0],[0,1],[fx,fz],[rx,rz]]){
  const proj=dx*nx+dz*nz,depth=(Math.abs(fx*nx+fz*nz)*l+Math.abs(rx*nx+rz*nz)*w+Math.abs(nx)*o.w+Math.abs(nz)*o.l)/2-Math.abs(proj);
  if(depth<=0)return null;if(!best||depth<best.depth)best={nx:nx*(Math.sign(proj)||1),nz:nz*(Math.sign(proj)||1),depth};
 }return best;
}
function edgeHits(c){
 const [w,l]=circuitDims(c.car),s=Math.abs(Math.sin(c.yaw)),k=Math.abs(Math.cos(c.yaw));
 const ex=(s*l+k*w)*.5,ez=(k*l+s*w)*.5,limX=ARENA.x-ex,limZ=ARENA.z-ez;
 const hits=[];if(c.x>limX)hits.push({nx:1,nz:0,depth:c.x-limX});if(c.x<-limX)hits.push({nx:-1,nz:0,depth:-limX-c.x});
 if(c.z>limZ)hits.push({nx:0,nz:1,depth:c.z-limZ});if(c.z<-limZ)hits.push({nx:0,nz:-1,depth:-limZ-c.z});return hits;
}
// Eliminated cars remain exactly where the shared match recorded them.
export function bombDrivingObstacles(m){
 const wrecks=(m?.cars||[]).filter(c=>!c.alive&&c.outKind==='out').map(c=>{
  const [w,l]=circuitDims(c.car);return {id:c.id,type:'wreck',car:c.car,x:c.x,z:c.z,yaw:c.yaw,w,l};
 });
 return wrecks.length?BOMB_OBSTACLES.concat(wrecks):BOMB_OBSTACLES;
}
// Project out of all solids, not just the first object. This also resolves
// the common parked-car/kerb wedge when another car shunts the player.
function resolveStatic(c,vx=0,vz=0,onParkedHit=null,obstacles=BOMB_OBSTACLES){
 let strongest=null,quality=-Infinity;
 const resolve=h=>{const inward=vx*h.nx+vz*h.nz;if(inward>quality){strongest=h;quality=inward}c.x-=h.nx*(h.depth+.018);c.z-=h.nz*(h.depth+.018)};
 for(let pass=0;pass<5;pass++){let collided=false;
  for(const h of edgeHits(c)){resolve(h);collided=true}
  for(const o of obstacles){const h=bombSolidContact(c,o);if(h){if(o.type==='car'&&onParkedHit&&vx*h.nx+vz*h.nz>.15)onParkedHit(o.id);resolve(h);collided=true}}
  if(!collided)break;
 }
 return strongest?{...strongest,inward:quality}:null;
}
function clearance(c,yaw,dir,obstacles){
 const x=c.x+Math.sin(yaw)*dir*1.30,z=c.z+Math.cos(yaw)*dir*1.30,p={...c,x,z,yaw};
 let depth=edgeHits(p).reduce((n,h)=>n+h.depth,0);
 for(const o of obstacles)depth+=bombSolidContact(p,o)?.depth||0;
 return depth;
}
function slideHeading(c,h,turn,dir,obstacles=BOMB_OBSTACLES){
 const fx=Math.sin(c.yaw)*dir,fz=Math.cos(c.yaw)*dir,tx=h.nz,tz=-h.nx;
 // Two tangents tipped slightly out of the face. Prefer existing sideways
 // motion, or the driver's selected steering direction for a square hit;
 // if one route is blocked by a second solid, use the open route.
 const options=[1,-1].map(side=>{
  const travel=Math.atan2(tx*side-h.nx*.27,tz*side-h.nz*.27),yaw=wrap(travel+(dir<0?Math.PI:0)),delta=wrap(yaw-c.yaw),align=(fx*tx+fz*tz)*side;
  const steer=turn?-Math.sign(delta)*turn*dir:0;
  return {yaw,delta,score:clearance(c,yaw,dir,obstacles)*5-align*.85-steer*.6+Math.abs(delta)*.13};
 });
 options.sort((a,b)=>a.score-b.score);
 return options[0].delta;
}
export function createBombTag(players,startAt,seed=1){
 const cars=players.slice(0,4).map((p,i)=>{const a=i*Math.PI/2+Math.PI/4;return {id:p.id,car:p.car||'fiesta',slot:i,x:Math.sin(a)*12,z:Math.cos(a)*12,yaw:wrap(a+Math.PI),speed:0,steer:0,alive:true,place:null,passes:0,input:0,inputAt:0}});
 const carrier=cars[Math.abs(seed>>>0)%cars.length]?.id;
 return {cars,carrier,startAt,at:startAt,deadline:startAt+20000,lockUntil:startAt+1000,serial:0,event:null,nextAt:0,rng:(seed>>>0)||1,touches:{},propTouches:{},knocks:[],alarms:[],finished:false,winner:null};
}
export function driveBombCar(c,mask,dt=STEP,onParkedHit=null,obstacles=BOMB_OBSTACLES){
 if(!c.alive)return;
 const turn=(mask&KEYS.RIGHT?1:0)-(mask&KEYS.LEFT?1:0);
 const gas=!!(mask&KEYS.GAS),brake=!!(mask&KEYS.BRAKE);
 c.steer+=(turn-c.steer)*Math.min(1,dt*14);
 c.bumpGrace=Math.max(0,(c.bumpGrace||0)-dt);c.escapeTime=Math.max(0,(c.escapeTime||0)-dt);
 const boost=c.escapeTime>0,top=boost?26:22,throttle=boost?21:Math.abs(c.speed)<7?18:14;
 if(brake)c.speed=Math.max(boost?-11:-8,c.speed-dt*(c.speed>0?24:10));
 else if(gas)c.speed=c.speed>top?Math.max(top,c.speed-dt*12):Math.min(top,c.speed+dt*throttle);
 else c.speed*=Math.exp(-dt*(boost?.82:1.15));
 const steerRate=1.15+Math.min(1,Math.abs(c.speed)/5)*1.25;
 // At walking speed keep enough steering authority to turn away instead
 // of being pinned nose-first with almost no speed and almost no steering.
 c.yaw=wrap(c.yaw-c.steer*steerRate*dt*(c.speed<-.1?-1:1)*(Math.abs(c.speed)>.15||c.bumpGrace>0?1:.75));
 const vx=Math.sin(c.yaw)*c.speed,vz=Math.cos(c.yaw)*c.speed;
 c.x+=vx*dt;c.z+=vz*dt;
 const dir=Math.sign(c.speed)||1,hit=resolveStatic(c,Math.sin(c.yaw)*dir,Math.cos(c.yaw)*dir,Math.abs(c.speed)>1.2?onParkedHit:null,obstacles);
 if(hit&&hit.inward>.04&&Math.abs(c.speed)>.01){
  const first=c.bumpGrace===0;
  // Keep the chosen turn direction through a contact episode. Re-picking
  // each tick can alternate between the two tangent directions when a
  // vehicle clips the corner of a parked car and never actually move.
  if(first||!c.escapeDir||turn&&turn!==c.escapeInput){
   const delta=slideHeading(c,hit,turn,dir,obstacles);
   c.escapeDir=Math.sign(delta)||(-turn*dir)||1;c.escapeInput=turn;
  }
  // Remove the inward component by separation, then gradually aim along
  // the contact face. A first head-on bump costs speed; repeated contact
  // only scrubs gently, so throttle and reverse remain useful.
  c.speed*=first?1-.48*Math.max(0,hit.inward):Math.exp(-dt*1.9*hit.inward);
  c.bumpGrace=.28;
  const assist=Math.abs(turn)>.1?3.1:4.2;
  c.yaw=wrap(c.yaw+c.escapeDir*assist*dt);
  resolveStatic(c,0,0,null,obstacles);
 }
}
export function bombInput(m,id,mask,now){
 if(!Number.isInteger(mask)||mask<0||mask>15)throw Error('Invalid driving controls.');
 const c=m.cars.find(p=>p.id===id);if(c?.alive&&!m.finished){c.input=mask;c.inputAt=now}
}
function finish(m,id,now){m.finished=true;m.winner=id??null;m.carrier=null;m.nextAt=0;m.deadline=now;const c=m.cars.find(p=>p.id===id);if(c)c.place=1}
function eliminate(m,id,now,kind='out'){
 const c=m.cars.find(p=>p.id===id);if(!c?.alive||m.finished)return;
 c.place=m.cars.filter(p=>p.alive).length;c.alive=false;c.speed=0;c.input=0;c.outAt=now;c.outKind=kind;
 m.event={kind,id,x:c.x,z:c.z,at:now,serial:++m.serial};
 const alive=m.cars.filter(p=>p.alive);
 if(alive.length<=1){finish(m,alive[0]?.id,now);return}
 if(m.carrier===id){m.carrier=null;m.nextAt=now+ELIMINATION_MS;m.deadline=m.nextAt+Math.max(12000,20000-2000*(m.cars.length-alive.length));m.lockUntil=m.nextAt+1500}
}
function resumeBomb(m,now){
 if(!m.nextAt||now<m.nextAt)return;
 const alive=m.cars.filter(p=>p.alive);
 if(alive.length<=1){finish(m,alive[0]?.id,now);return}
 // Relay-owned seeded random draw; every surviving car has the same chance.
 m.rng=(1664525*m.rng+1013904223)>>>0;m.carrier=alive[Math.floor((m.rng/4294967296)*alive.length)].id;
 m.nextAt=0;m.event={kind:'new',id:m.carrier,at:now,serial:++m.serial};

}
export function dropBombPlayer(m,id,now){if(m)eliminate(m,id,now,'left')}
function collide(m,a,b,now,obstacles){
 const key=circuitPairKey(a,b),hit=circuitOverlap(a,b);if(!hit)return;
 const fresh=now-(m.touches[key]??-Infinity)>220;m.touches[key]=now;
 const {nx,nz,depth}=hit,o=depth*.5+.025;
 a.x-=nx*o;a.z-=nz*o;b.x+=nx*o;b.z+=nz*o;resolveStatic(a,0,0,null,obstacles);resolveStatic(b,0,0,null,obstacles);
 // Contact is scored once per fresh bump rather than stripping speed on
 // every overlapping physics frame. A successful passer gets a getaway.
 const from=m.carrier===a.id?a:m.carrier===b.id?b:null,to=from===a?b:from===b?a:null;
 const tag=!!(fresh&&from&&now>=m.lockUntil&&now>=(to.protectedUntil||0));
 const scrub=fresh?.85:.985;
 a.speed*=a.escapeTime>0?.995:scrub;b.speed*=b.escapeTime>0?.995:scrub;
 if(tag){
  from.passes++;m.carrier=to.id;m.lockUntil=now+450;
  from.protectedUntil=now+TAG_ESCAPE_MS;from.escapeTime=TAG_BOOST_SEC;
  const dir=Math.sign(from.speed)||1,h={nx:from===a?nx:-nx,nz:from===a?nz:-nz};
  // A small outward nudge and limited yaw change keep the boost from
  // driving straight back into the car it has just tagged.
  const towards=(Math.sin(from.yaw)*h.nx+Math.cos(from.yaw)*h.nz)*dir;
  if(towards>.28){const delta=slideHeading(from,h,0,dir,obstacles);from.yaw=wrap(from.yaw+clamp(delta,-.62,.62))}
  from.x-=h.nx*.42;from.z-=h.nz*.42;resolveStatic(from,0,0,null,obstacles);
  from.speed=dir*Math.min(dir>0?26:11,Math.max(dir>0?9:6,Math.abs(from.speed)*1.18+3.9));
  m.event={kind:'tag',id:to.id,from:from.id,at:now,serial:++m.serial};
 }

}
export function bombBotMask(m,c,now,obstacles=bombDrivingObstacles(m)){
 const carrier=m.cars.find(p=>p.id===m.carrier),chase=carrier?.id===c.id;
 const rivals=m.cars.filter(p=>p.alive&&p.id!==c.id),eligible=chase?rivals.filter(p=>now>=(p.protectedUntil||0)):rivals;const other=(eligible.length?eligible:rivals).sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0];
 if(!carrier||!other)return 0;
 let tx,tz;
 if(chase){tx=other.x+Math.sin(other.yaw)*other.speed*.24;tz=other.z+Math.cos(other.yaw)*other.speed*.24}
 else{const dx=c.x-carrier.x,dz=c.z-carrier.z,d=Math.hypot(dx,dz)||1,side=c.slot%2?1:-1;tx=c.x+dx/d*17+dz/d*side*9;tz=c.z+dz/d*17-dx/d*side*9}
 tx=clamp(tx,-ARENA.x+7,ARENA.x-7);tz=clamp(tz,-ARENA.z+7,ARENA.z-7);
 if(!chase&&Math.hypot(tx-c.x,tz-c.z)<4){tx=-c.x*.6;tz=-c.z*.7}
 // Look ahead for solid objects; choose an open shoulder rather than
 // repeatedly accelerating against a parked vehicle.
 const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),rx=fz,rz=-fx;
 let near=null;
 for(const o of obstacles){const dx=o.x-c.x,dz=o.z-c.z,a=dx*fx+dz*fz,b=dx*rx+dz*rz,r=Math.max(o.w,o.l)*.5;if(a>0&&a<Math.max(6,Math.abs(c.speed)*.38+r)&&Math.abs(b)<r+1.15&&(!near||a<near.a))near={a,b,r}}
 if(near){const sign=near.b>=0?-1:1;tx=c.x+fx*5+rx*sign*(near.r+3);tz=c.z+fz*5+rz*sign*(near.r+3)}
 const delta=wrap(Math.atan2(tx-c.x,tz-c.z)-c.yaw);
 const steering=delta>.16?KEYS.LEFT:delta<-.16?KEYS.RIGHT:0;
 return steering|(Math.abs(delta)>1.35&&c.speed>6?KEYS.BRAKE:KEYS.GAS);
}
// Latest motion is bounded to one event per prop. Sample precisely the
// same moving/settled pose for the renderer and for another collision.
const PROP_MS=850;
export function sampleBombProp(p,k,at){
 if(!k)return {x:p.x,z:p.z,y:0,yaw:0,tilt:0,roll:0};
 const u=clamp((at-k.at)/PROP_MS,0,1),ease=1-(1-u)**2;
 const height=p.type==='trolley'?.48:1.15;
 return {x:k.x+(k.endX-k.x)*ease,z:k.z+(k.endZ-k.z)*ease,
 y:u===1?0:k.y*(1-u)+Math.sin(Math.PI*u)*height,yaw:k.yaw+k.spin*u*2.5,tilt:k.tilt*(1-u)+k.spin*u*(p.type==='trolley'?.30:1.45),roll:k.roll*(1-u)-k.spin*u*.27};
}
function propBlocked(x,z,r,obstacles){
 if(Math.abs(x)>ARENA.x-r||Math.abs(z)>ARENA.z-r)return true;
 for(const o of obstacles){const dx=x-o.x,dz=z-o.z,cs=Math.cos(o.yaw||0),sn=Math.sin(o.yaw||0);
  if(Math.abs(dx*cs-dz*sn)<o.w*.5+r&&Math.abs(dx*sn+dz*cs)<o.l*.5+r)return true}
 return false;
}
function knockProp(m,c,p,at,fx,fz,w,l,obstacles){
 const i=m.knocks.findIndex(k=>k.id===p.id),old=i<0?null:m.knocks[i],q=sampleBombProp(p,old,at),dx=q.x-c.x,dz=q.z-c.z;
 const a=dx*fx+dz*fz,b=dx*fz-dz*fx;
 if(Math.abs(a)>l/2+p.r||Math.abs(b)>w/2+p.r)return;
 const touchKey=c.id+'|'+p.id,last=m.propTouches[touchKey]??-Infinity;
 // Keep a very short per-car debounce against physics-step chatter, not
 // a forever flag. A different racer can hit the moving object at once.
 if(at-last<130)return;
 m.propTouches[touchKey]=at;
 const dir=Math.sign(c.speed)||1,side=Math.sign(b)||1;
 let vx=fx*dir*.9+fz*side*.55,vz=fz*dir*.9-fx*side*.55;
 const dist=clamp(Math.abs(c.speed) *.24+.4,.55,p.type==='trolley'?4.8:3.6),norm=Math.hypot(vx,vz)||1;vx/=norm;vz/=norm;
 let endX=q.x,endZ=q.z;
 // Clip the travel at solid parked cars, shelter walls, fence and posts.
 // Reflect a short shove if the original direction is blocked.
 for(let pass=0;pass<2;pass++){for(let d=.15;d<=dist+.001;d+=.15){const x=q.x+vx*d,z=q.z+vz*d;if(propBlocked(x,z,p.r,obstacles))break;endX=x;endZ=z}
  if(Math.hypot(endX-q.x,endZ-q.z)>.2)break;vx*=-1;vz*=-1}
 const k={id:p.id,at,x:q.x,z:q.z,y:q.y,yaw:q.yaw,tilt:q.tilt,roll:q.roll,endX,endZ,spin:side,hits:(old?.hits||0)+1};
 if(i<0)m.knocks.push(k);else m.knocks[i]=k;
 c.speed*=p.type==='trolley'?.87:.96;
}
// A parked-car alarm is room-wide state, never a client-declared
// collision. Each car has at most one short alarm in flight.
export const PARK_ALARM_MS=5200,PARK_ALARM_HALF_MS=380;
export function parkAlarmPulse(m,id,t){
 const a=m?.alarms?.find(v=>v.id===id);if(!a||t<a.at||t>=a.at+PARK_ALARM_MS)return {active:false,on:false,phase:-1};
 const phase=Math.floor((t-a.at)/PARK_ALARM_HALF_MS);
 return {active:true,on:phase%2===0,phase,at:a.at};
}
function triggerParkAlarm(m,id,t){
 const prev=m.alarms.find(a=>a.id===id);if(prev&&t-prev.at<PARK_ALARM_MS)return;
 if(prev)prev.at=t;else m.alarms.push({id,at:t});
}
export function advanceBombTag(m,now,bots=[]){
 if(!m||m.finished||now<m.startAt)return;
 m.alarms=m.alarms.filter(a=>now-a.at<PARK_ALARM_MS);
 // Bound catch-up and stale controls: no massive jumps after suspended clients.
 if(now-m.at>1000)m.at=now-1000;
 const ms=1000*STEP;let steps=0;
 while(m.at+ms<=now+.0001&&!m.finished&&steps++<32){
  m.at+=ms;
  if(m.nextAt){resumeBomb(m,m.at);if(m.nextAt||m.finished)continue}
  if(m.at>=m.deadline){eliminate(m,m.carrier,m.at);if(m.finished||m.nextAt)continue}
  const active=m.cars.filter(c=>c.alive),obstacles=bombDrivingObstacles(m);
  for(const c of active){const mask=bots.includes(c.id)?bombBotMask(m,c,m.at,obstacles):m.at-c.inputAt<650?c.input:0;driveBombCar(c,mask,STEP,id=>triggerParkAlarm(m,id,m.at),obstacles);
   if(Math.abs(c.speed)>.35){const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),[w,l]=circuitDims(c.car);
    for(const p of BOMB_PROPS)knockProp(m,c,p,m.at,fx,fz,w,l,obstacles);
   }
  }
  for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++)collide(m,active[i],active[j],m.at,obstacles);
 }
 if(m.nextAt)resumeBomb(m,now);
 if(!m.finished&&!m.nextAt&&now>=m.deadline)eliminate(m,m.carrier,m.deadline);
}
export function bombTagSnapshot(m){const {touches,propTouches,rng,...publicState}=m;return {...publicState,cars:m.cars.map(({input,inputAt,...c})=>c)}}
// Visual timing only: continuous phase tied to the current shared fuse.
export function bombFusePulse(m,now){
 const span=Math.max(12,20-2*(m.cars.length-m.cars.filter(c=>c.alive).length));
 const elapsed=span-clamp((m.deadline-now)/1000,0,span);
 const phase=2*Math.PI*(.55*elapsed+.975*elapsed*elapsed/span);
 return {phase,pulse:(1-Math.cos(phase))*.5,urgency:elapsed/span,frequency:.55+1.95*elapsed/span};
}
