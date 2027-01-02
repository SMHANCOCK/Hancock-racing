import {circuitOverlap,circuitPairKey} from './circuit-contact.js?v=8';
// A fictional arcade hot-potato token, not a weapon simulation.
// Fixed-step authority shared by solo and relay; clients only supply control masks.
export const BOMB_TAG_VERSION=1, ELIMINATION_MS=2700, STEP=1/30, ARENA={x:38,z:25}, KEYS={LEFT:1,RIGHT:2,GAS:4,BRAKE:8};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const HALF=2.25;
export function createBombTag(players,startAt,seed=1){
 const cars=players.slice(0,4).map((p,i)=>{const a=i*Math.PI/2+Math.PI/4;return {id:p.id,car:p.car||'fiesta',slot:i,x:Math.sin(a)*12,z:Math.cos(a)*12,yaw:wrap(a+Math.PI),speed:0,steer:0,alive:true,place:null,passes:0,input:0,inputAt:0}});
 const carrier=cars[Math.abs(seed>>>0)%cars.length]?.id;
 return {cars,carrier,startAt,at:startAt,deadline:startAt+20000,lockUntil:startAt+1000,serial:0,event:null,nextAt:0,rng:(seed>>>0)||1,touches:{},finished:false,winner:null};
}
export function driveBombCar(c,mask,dt=STEP){
 if(!c.alive)return;
 const turn=(mask&KEYS.RIGHT?1:0)-(mask&KEYS.LEFT?1:0);
 const gas=!!(mask&KEYS.GAS),brake=!!(mask&KEYS.BRAKE);
 c.steer+=(turn-c.steer)*Math.min(1,dt*14);
 if(brake)c.speed=Math.max(-8,c.speed-dt*(c.speed>0?24:10));else if(gas)c.speed=Math.min(22,c.speed+dt*13);else c.speed*=Math.exp(-dt*1.15);
 const steerRate=(1.15+Math.min(1,Math.abs(c.speed)/5)*1.25);
 c.yaw=wrap(c.yaw-c.steer*steerRate*dt*(c.speed<-.1?-1:1)*(Math.abs(c.speed)>.15?1:.40));
 const nx=c.x+Math.sin(c.yaw)*c.speed*dt,nz=c.z+Math.cos(c.yaw)*c.speed*dt;
 c.x=clamp(nx,-ARENA.x+HALF,ARENA.x-HALF);c.z=clamp(nz,-ARENA.z+HALF,ARENA.z-HALF);
 if(c.x!==nx||c.z!==nz)c.speed*=.38;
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
function collide(m,a,b,now){
 const key=circuitPairKey(a,b),hit=circuitOverlap(a,b);if(!hit)return;
 const fresh=now-(m.touches[key]??-Infinity)>220;m.touches[key]=now;
 const {nx,nz,depth}=hit,o=depth*.5+.025;
 a.x=clamp(a.x-nx*o,-ARENA.x+HALF,ARENA.x-HALF);a.z=clamp(a.z-nz*o,-ARENA.z+HALF,ARENA.z-HALF);b.x=clamp(b.x+nx*o,-ARENA.x+HALF,ARENA.x-HALF);b.z=clamp(b.z+nz*o,-ARENA.z+HALF,ARENA.z-HALF);
 // Bump both cars apart, keeping the next chase lively.
 a.speed*=.74;b.speed*=.74;
 if(fresh&&now>=m.lockUntil&&(m.carrier===a.id||m.carrier===b.id)){
  const from=m.carrier===a.id?a:b,to=from===a?b:a;from.passes++;m.carrier=to.id;m.lockUntil=now+1200;
  m.event={kind:'tag',id:to.id,from:from.id,at:now,serial:++m.serial};
 }
}
export function bombBotMask(m,c,now){
 const carrier=m.cars.find(p=>p.id===m.carrier),chase=carrier?.id===c.id;
 const other=m.cars.filter(p=>p.alive&&p.id!==c.id).sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0];
 if(!carrier||!other)return 0;
 let tx,tz;
 if(chase){tx=other.x+Math.sin(other.yaw)*other.speed*.24;tz=other.z+Math.cos(other.yaw)*other.speed*.24}
 else{const dx=c.x-carrier.x,dz=c.z-carrier.z,d=Math.hypot(dx,dz)||1,side=c.slot%2?1:-1;tx=c.x+dx/d*17+dz/d*side*9;tz=c.z+dz/d*17-dx/d*side*9}
 tx=clamp(tx,-ARENA.x+7,ARENA.x-7);tz=clamp(tz,-ARENA.z+7,ARENA.z-7);
 if(!chase&&Math.hypot(tx-c.x,tz-c.z)<4){tx=-c.x*.6;tz=-c.z*.7}
 const delta=wrap(Math.atan2(tx-c.x,tz-c.z)-c.yaw);
 const steering=delta>.16?KEYS.LEFT:delta<-.16?KEYS.RIGHT:0;
 return steering|(Math.abs(delta)>1.35&&c.speed>6?KEYS.BRAKE:KEYS.GAS);
}
export function advanceBombTag(m,now,bots=[]){
 if(!m||m.finished||now<m.startAt)return;
 // Bound catch-up and stale controls: no massive jumps after suspended clients.
 if(now-m.at>1000)m.at=now-1000;
 const ms=1000*STEP;let steps=0;
 while(m.at+ms<=now+.0001&&!m.finished&&steps++<32){
  m.at+=ms;
  if(m.nextAt){resumeBomb(m,m.at);if(m.nextAt||m.finished)continue}
  if(m.at>=m.deadline){eliminate(m,m.carrier,m.at);if(m.finished||m.nextAt)continue}
  const active=m.cars.filter(c=>c.alive);
  for(const c of active){const mask=bots.includes(c.id)?bombBotMask(m,c,m.at):m.at-c.inputAt<650?c.input:0;driveBombCar(c,mask)}
  for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++)collide(m,active[i],active[j],m.at);
 }
 if(m.nextAt)resumeBomb(m,now);
 if(!m.finished&&!m.nextAt&&now>=m.deadline)eliminate(m,m.carrier,m.deadline);
}
export function bombTagSnapshot(m){const {touches,rng,...publicState}=m;return {...publicState,cars:m.cars.map(({input,inputAt,...c})=>c)}}
// Visual timing only: continuous phase tied to the current shared fuse.
export function bombFusePulse(m,now){
 const span=Math.max(12,20-2*(m.cars.length-m.cars.filter(c=>c.alive).length));
 const elapsed=span-clamp((m.deadline-now)/1000,0,span);
 const phase=2*Math.PI*(.55*elapsed+.975*elapsed*elapsed/span);
 return {phase,pulse:(1-Math.cos(phase))*.5,urgency:elapsed/span,frequency:.55+1.95*elapsed/span};
}
