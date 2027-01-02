// Deterministic ten-pin bowling. Resolve one car-powered roll once on the
// authoritative relay; browsers replay the same fixed-step ball/pin paths.
export const BOWLING_VERSION=13;
export const BOWLING_LANE=Object.freeze({width:6,length:50,radius:.73,launch:1.1,head:44.5,pinRadius:.21,spacing:9.8,gutterWidth:1.70,gutterCenter:3.85,gutterBottom:-.70,gutterLip:.337});
export const BOWLING_ROLL_MS=4300,BOWLING_REPLAY_MS=3100,BOWLING_RESET_MS=2100;
export const BOWLING_REVEAL_MS=BOWLING_ROLL_MS-400;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const copy=a=>a.map(p=>({...p}));
export function newPins(){
 const pins=[];for(let row=0;row<4;row++)for(let col=0;col<=row;col++)pins.push({id:pins.length+1,x:(col-row/2)*.95,z:BOWLING_LANE.head+row*.82,down:false});return pins;
}
export function bowlingScore(frames){
 const totals=[];let total=0,known=true;
 for(let i=0;i<10;i++){
  const f=frames[i]||[];let score=null;
  if(i===9){if(f.length>=2&&(f[0]===10||f[0]+f[1]===10?f.length===3:true))score=f.reduce((a,b)=>a+b,0)}
  else if(f[0]===10){const next=frames.slice(i+1).flat();if(next.length>=2)score=10+next[0]+next[1]}
  else if(f.length===2){if(f[0]+f[1]===10){const next=frames.slice(i+1).flat();if(next.length)score=10+next[0]}else score=f[0]+f[1]}
  if(score===null)known=false;else if(known)total+=score;
  totals.push(known?total:null);
 }
 return {total,totals};
}
export function validBowlingImpact(o){return !!o&&Number.isFinite(o.aim)&&Math.abs(o.aim)<=1&&Number.isFinite(o.power)&&o.power>=.05&&o.power<=1&&Number.isFinite(o.spin)&&Math.abs(o.spin)<=1&&(o.startX===undefined||Number.isFinite(o.startX)&&Math.abs(o.startX)<=BOWLING_LANE.width/2-BOWLING_LANE.radius-.17+1e-9)}
export const BOWLING_GUTTER_STEPS=20;
export function gutterProfile(x){const a=clamp(Math.abs(x),0,BOWLING_LANE.gutterWidth/2),r=.90,curve=t=>BOWLING_LANE.gutterBottom+r-Math.sqrt(r*r-t*t);if(a<=.76)return curve(a);return curve(.76)+(BOWLING_LANE.gutterLip-curve(.76))*(a-.76)/(.85-.76)}
// Exact clearance over the same piecewise-linear trough mesh used in-game.
// Maximize the sphere's required centre height along every cross-section edge.
export function gutterClearance(center){
 const B=BOWLING_LANE,r=B.radius,c=Math.abs(center),left=B.width/2,step=B.gutterWidth/BOWLING_GUTTER_STEPS;
 let top=B.gutterBottom+r;
 const dist=Math.max(0,c-left);if(dist<r)top=Math.max(top,B.gutterLip+Math.sqrt(r*r-dist*dist));
 for(let i=0;i<BOWLING_GUTTER_STEPS;i++){
  const a=left+i*step,b=a+step,low=Math.max(a,c-r),high=Math.min(b,c+r);if(low>high)continue;
  const ya=gutterProfile(a-B.gutterCenter),yb=gutterProfile(b-B.gutterCenter),m=(yb-ya)/step,px=clamp(c+r*m/Math.sqrt(1+m*m),low,high),h=ya+m*(px-a)+Math.sqrt(Math.max(0,r*r-(px-c)**2));top=Math.max(top,h);
 }
 return top;
}
export function bowlingBallSpeed(power){return 6.0+18.0*power}
// Stable, independent per-roll seed from the authoritative lane and impact
// clock. The replay carries the seed, not the resulting pin animations.
export function bowlingRollSeed(id,serial,at){
 let h=2166136261;for(const ch of String(id)+'|'+serial+'|'+at)h=Math.imul(h^ch.charCodeAt(0),16777619);
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);return (h^(h>>>16))>>>0;
}
const noise=(seed,salt)=>bowlingRollSeed(seed,salt,0)/4294967296;
// Small normal variation in pin contact elasticity on a dead-centre,
// full-power opening ball. The physical simulation still determines
// every fallen pin. Never grant a synthetic strike or edit the score.
export function bowlingRestitution(standing,impact){
 const centred=Math.abs(impact.aim)<1e-6&&Math.abs(impact.spin)<1e-6&&Math.abs(impact.startX||0)<1e-6;
 // A fast glancing rack impact is less elastic: the ball punches through
 // instead of sweeping the pins sideways. Moderate pace transfers energy
 // more efficiently through the pocket. The centred variation is preserved.
 const high=clamp((impact.power-.86)/.14,0,1);
 if(!centred)return 1.40-.16*high;
 if(standing.length!==10||impact.power<.999||!Number.isInteger(impact.rollSeed))return 1.40;
 const r=noise(impact.rollSeed,17);
 return r<.45?1.38:r<.88?1.405:1.42;
}
function addStandingWobble(frames,pins,near,seed){
 const survivors=pins.filter(p=>!p.down),count=survivors.length;
 if(!count||count>3||noise(seed,73)>(count<=2?.65:.22))return;
 // Prefer pins which really received a glancing impact. If several
 // remain, only the most precarious one (occasionally two) will rock.
 const candidates=survivors.map(p=>({p,hit:near.get(p.id)})).filter(v=>v.hit).sort((a,b)=>b.hit.speed-a.hit.speed);
 if(!candidates.length)return;
 const selected=candidates.slice(0,count>1&&noise(seed,81)<.24?2:1);
 const lastDown=frames.findIndex(f=>f.pins.filter(p=>p.down).length===pins.length-count);
 const motions=selected.map(({p,hit},i)=>{
  const from=Math.max(1,Math.floor(hit.tick/4),lastDown-2),duration=28+Math.floor(noise(seed,91+i)*9),amplitude=clamp(.065+hit.speed*.037,.09,.22);
  return {id:p.id,from,duration,amplitude,dir:hit.dir};
 });
 // Let the last rock settle during the same video. Duplicate terminal
 // samples only if necessary; the final frame is precisely upright.
 const end=Math.max(frames.length-1,...motions.map(m=>m.from+m.duration+1));
 while(frames.length<=end){const f=frames.at(-1);frames.push({ball:{...f.ball},pins:f.pins.map(p=>({...p}))})}
 for(const m of motions)for(let i=m.from;i<m.from+m.duration;i++){
  const p=frames[i].pins.find(p=>p.id===m.id);if(!p||p.down)continue;
  const q=(i-m.from)/m.duration,amp=m.amplitude*Math.sin(q*Math.PI*5.5)*Math.pow(1-q,1.5)*Math.min(1,q*9);
  let rx=Math.cos(m.dir)*amp,rz=-Math.sin(m.dir)*amp;
  // Match the lane silhouette constraint: a wobbling top cannot protrude
  // through the neighbouring lane or rear wall.
  const dx=-Math.sin(rz)*1.74,dz=Math.sin(rx)*Math.cos(rz)*1.74;
  const factor=Math.min(1,dx<0?(p.x+2.62)/Math.max(.001,-dx):dx>0?(2.62-p.x)/Math.max(.001,dx):1,dz>0?(BOWLING_LANE.length+.01-p.z)/Math.max(.001,dz):1);
  p.rockX=rx*Math.max(0,factor);p.rockZ=rz*Math.max(0,factor);
 }
}
export function resolveBowlingRoll(standing,impact,record=false){
 if(!validBowlingImpact(impact))throw Error('Invalid bowling impact.');
 const pins=copy(standing).map(p=>({...p,vx:0,vz:0,fallDir:0,fall:0,down:false,mass:1}));
 // A wider controllable pocket near centre, while extreme off-centre hits
 // still curve into the gutter. A heavier bowling ball transfers momentum more readily.
 const angle=impact.aim*(.06+.023*impact.aim*impact.aim),v=bowlingBallSpeed(impact.power),ball={x:impact.startX||0,z:BOWLING_LANE.launch,vx:Math.sin(angle)*v,vz:Math.cos(angle)*v,spin:impact.spin,spinYaw:0,y:.36+BOWLING_LANE.radius,gutterTime:0,gutterFrom:0,gutterSide:0,mass:4,gutter:false,out:false};
 // Keep the proven strike pocket intact; progressively amplify the hook
 // only for deliberate side hits. The initial offset sets hook strength.
 const edge=clamp((Math.abs(impact.spin)-.27)/.63,0,1),hook=.20+1.65*edge*edge*(3-2*edge);
 const frames=[],dt=1/120,BR=BOWLING_LANE.radius,PR=BOWLING_LANE.pinRadius,elasticity=bowlingRestitution(standing,impact),near=record?new Map():null;let tick=0;
 const sample=()=>({ball:{x:ball.x,y:ball.y,z:ball.z,gutter:ball.gutter,out:ball.out,spinYaw:ball.spinYaw},pins:pins.map(({vx,vz,mass,...p})=>({...p}))});
 const knock=(p,dx,dz,speed)=>{if(p===ball||p.down)return;if(speed<4.6){if(near&&speed>.35&&speed>(near.get(p.id)?.speed||0))near.set(p.id,{speed,dir:Math.atan2(dx,dz),tick});return}p.down=true;p.fallDir=Math.atan2(dx,dz);p.fall=.01};
 function collide(a,b,ar,br){
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>=ar+br||d<1e-8)return;
  const nx=dx/d,nz=dz/d,penetration=ar+br-d,ia=1/a.mass,ib=1/b.mass,sep=(penetration+.0001)/(ia+ib);
  a.x-=nx*sep*ia;a.z-=nz*sep*ia;b.x+=nx*sep*ib;b.z+=nz*sep*ib;
  const approach=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;if(approach<=0)return;
  const impulse=elasticity*approach/(ia+ib);
  a.vx-=nx*impulse*ia;a.vz-=nz*impulse*ia;b.vx+=nx*impulse*ib;b.vz+=nz*impulse*ib;
  knock(a,-nx,-nz,impulse*ia);knock(b,nx,nz,impulse*ib);
 }
 // Constrain each pin's entire falling silhouette, not only its pivot.
 // The wooden pin deck has solid side walls and a rear cushion.
 function contain(p){
  const angle=(p.fall||0)*1.52,rx=Math.cos(p.fallDir||0)*angle,rz=-Math.sin(p.fallDir||0)*angle,dx=-Math.sin(rz)*1.74,dz=Math.sin(rx)*Math.cos(rz)*1.74;
  const xlo=-2.96+.34-Math.min(dx,0),xhi=2.96-.34-Math.max(dx,0),zhi=BOWLING_LANE.length+.35-.34-Math.max(dz,0);
  if(p.x<xlo){p.x=xlo;if(p.vx<0)p.vx*=-.30}
  else if(p.x>xhi){p.x=xhi;if(p.vx>0)p.vx*=-.30}
  if(p.z>zhi){p.z=zhi;if(p.vz>0)p.vz*=-.28}
 }
 if(record)frames.push(sample());
 for(let i=0;i<1800;i++){tick=i;
  let moving=false;
  if(!ball.out){
   let speed=Math.hypot(ball.vx,ball.vz),next=Math.max(0,speed-.46*dt);
   if(next>0&&speed>0){const f=next/speed;ball.vx*=f;ball.vz*=f;ball.vx+=ball.spin*hook*dt*(next/16);ball.spinYaw+=ball.spin*(6+hook*3)*dt*(next/16);ball.spin*=Math.exp(-dt*.50);ball.x+=ball.vx*dt;ball.z+=ball.vz*dt;moving=true}else ball.vx=ball.vz=0;
   if(!ball.gutter&&Math.abs(ball.x)>=BOWLING_LANE.width*.5-BR*.25){ball.gutter=true;ball.gutterSide=Math.sign(ball.x);ball.gutterFrom=ball.x;ball.gutterTime=0}
   if(ball.gutter){
    // Captive ball smoothly rolls across the lip and settles into the recessed trough.
    ball.gutterTime+=dt;const q=clamp(ball.gutterTime/.40,0,1),s=q*q*(3-2*q);
    ball.x=ball.gutterFrom+(ball.gutterSide*BOWLING_LANE.gutterCenter-ball.gutterFrom)*s;
    const drop=clamp((q-.2)/.8,0,1),dy=drop*drop*(3-2*drop),rest=BOWLING_LANE.gutterBottom+BR;
    const clearance=gutterClearance(ball.x);
    ball.y=Math.max(clearance,(.36+BR)+(rest-(.36+BR))*dy);
    ball.vx=0;ball.spin=0;if(q<1)moving=true;
   }
   // Once the ball leaves the end of the deck it visibly falls into
   // the recessed return pit, rather than disappearing among the pins.
   if(!ball.gutter&&ball.z> BOWLING_LANE.length){
    const distance=ball.z-BOWLING_LANE.length,q=clamp(distance/1.30,0,1),pit=-.82+.05+BR;
    const clearance=distance<BR?.337+Math.sqrt(BR*BR-distance*distance):pit;
    ball.y=Math.max(clearance,(.36+BR)+(pit-(.36+BR))*q*q*(3-2*q));
   }
   if(ball.z>BOWLING_LANE.length+1.7||ball.z<-.8){ball.out=true;ball.vx=ball.vz=0}
  }
  for(const p of pins){
   const speed=Math.hypot(p.vx,p.vz),next=Math.max(0,speed-(p.down?8.5:6.4)*dt);
   if(speed>0&&next>0){let f=next/speed;p.vx*=f;p.vz*=f;p.x+=p.vx*dt;p.z+=p.vz*dt;moving=true}else p.vx=p.vz=0;
   if(p.down&&p.fall<1){p.fall=Math.min(1,p.fall+dt*5.7);moving=true}
   if(!ball.out&&!ball.gutter)collide(ball,p,BR,p.down?.39:PR);
  }
  // Fallen pins continue to transfer momentum along the pin deck. Their
  // larger lying footprint makes realistic follow-on knockdowns possible.
  for(let a=0;a<pins.length;a++)for(let b=a+1;b<pins.length;b++){
   const p=pins[a],q=pins[b];if(!p.down&&!q.down&&Math.hypot(p.vx,p.vz)+Math.hypot(q.vx,q.vz)<.05)continue;
   collide(p,q,p.down?.38:PR,q.down?.38:PR);
  }
  for(const p of pins)contain(p);
  // Captured deck balls cannot sit between pins. The return path is
  // gently downhill towards the pit; keep them rolling until collected.
  if(!ball.out&&ball.z>=BOWLING_LANE.head-.9){ball.vz=Math.max(4.8,ball.vz);moving=true}
  if(record&&i%4===0)frames.push(sample());
  if(!moving)break;
 }
 if(record)frames.push(sample());
 const fallen=pins.filter(p=>p.down).map(p=>p.id),next=standing.filter(p=>!fallen.includes(p.id));
 if(record&&fallen.length)addStandingWobble(frames,pins,near,impact.rollSeed??bowlingRollSeed(impact.aim,impact.power,impact.startX||0));
 return {knocked:fallen.length,fallen,standing:next,frames,after:sample()};
}
export function createBowlingMatch(players,now=0){
 const order=[...players].sort((a,b)=>a.slot-b.slot).map(p=>p.id);if(order.length<2||order.length>4)throw Error('Bowling needs two to four competitors.');
 const lanes=Object.fromEntries(order.map(id=>[id,{id,frame:0,serial:0,pins:newPins(),readyAt:now,lastRoll:null,drive:null,next:null,finished:false}]));
 return {order,frames:Object.fromEntries(order.map(id=>[id,Array.from({length:10},()=>[])])),lanes,finished:false,winners:[],disconnected:[]};
}
export function bowlingTurn(m,id=m?.order[0]){
 const l=m?.lanes[id];if(!l||m.finished||l.finished||m.disconnected.includes(id))return null;
 return {id,frame:l.frame+1,ball:(m.frames[id][l.frame]?.length||0)+1,shot:l.serial+1};
}
function finishIfReady(m,now){
 const active=m.order.filter(id=>!m.disconnected.includes(id));
 if(active.length<=1||active.every(id=>m.lanes[id].finished)){
  m.finished=true;const best=Math.max(...active.map(id=>bowlingScore(m.frames[id]).total));m.winners=active.filter(id=>bowlingScore(m.frames[id]).total===best);
 }
}
export function advanceBowling(m,now){
 if(!m||m.finished)return;
 for(const id of m.order){
  const l=m.lanes[id];if(l.finished||!l.next||now<l.readyAt)continue;
  const next=l.next;l.next=null;l.drive=null;
  if(next==='frame'){l.frame++;l.pins=newPins();if(l.frame>=10)l.finished=true}
  else if(next==='reset')l.pins=newPins();
 }
 finishIfReady(m,now);
}
export function takeBowlingRoll(m,id,impact,now,resolver=resolveBowlingRoll){
 advanceBowling(m,now);const turn=bowlingTurn(m,id),l=m.lanes[id];
 if(!turn||turn.shot!==impact.shot||now<l.readyAt||l.next)throw Error('Wait for your bowling turn.');
 const before=copy(l.pins),rollSeed=bowlingRollSeed(id,turn.shot,now),result=resolver(before,{...impact,rollSeed}),f=m.frames[id][l.frame],n=result.knocked;
 f.push(n);l.pins=result.standing;l.serial++;l.drive=null;
 const strike=n===10,spare=!strike&&((f.length===2&&f[0]!==10&&f[0]+n===10)||(l.frame===9&&f.length===3&&f[0]===10&&f[1]!==10&&f[1]+n===10));
 if(l.frame<9)l.next=strike||f.length===2?'frame':'keep';
 else if(f.length===1)l.next=strike?'reset':'keep';
 else if(f.length===2){if(f[0]===10)l.next=strike?'reset':'keep';else l.next=spare?'reset':'frame'}
 else l.next='frame';
 l.lastRoll={...impact,rollSeed,id,serial:l.serial,frame:l.frame+1,ball:f.length,at:now,before,knocked:n,fallen:result.fallen,strike,spare,replay:strike||spare||n===9};
 l.readyAt=now+BOWLING_ROLL_MS+(l.lastRoll.replay?BOWLING_REPLAY_MS:0)+BOWLING_RESET_MS;return m;
}
export function dropBowler(m,id,now){
 if(!m||m.finished||!m.lanes[id]||m.disconnected.includes(id))return;
 m.disconnected.push(id);const l=m.lanes[id];l.finished=true;l.next=null;l.drive=null;l.readyAt=now;finishIfReady(m,now);
}
export function bowlingMark(frame,i){const marks=[];for(let j=0;j<frame.length;j++){const n=frame[j];marks.push(n===10?'X':j>0&&frame[j-1]!==10&&frame[j-1]+n===10&&!(i===9&&j===2&&frame[0]!==10)?'/':n===0?'–':String(n))}return marks}
export function chooseBowlingAI(m){
 let best=null,value=-Infinity;for(const aim of [-.6,-.4,-.23,0,.23,.4,.6])for(const power of [.77,.86,.95]){const impact={aim,power,spin:0},r=resolveBowlingRoll(m.pins,impact),v=r.knocked+Math.sin(m.serial*8+aim*51+power*14)*.45;if(v>value){best=impact;value=v}}return best;
}

// The authoritative result is recorded at impact; hide it in presentation
// until the animation has shown the ball reaching the deck and the pins falling.
export function bowlingRollUnrevealed(m,now,id=m?.order[0]){
 const l=m?.lanes[id];return !!(l?.next&&l.lastRoll&&now<l.lastRoll.at+BOWLING_REVEAL_MS);
}
export function bowlingDisplayFrames(m,now){
 const result={...m.frames};
 for(const id of m.order){
  if(!bowlingRollUnrevealed(m,now,id))continue;
  const {frame}=m.lanes[id].lastRoll;
  result[id]=m.frames[id].map((balls,i)=>i===frame-1?balls.slice(0,-1):balls);
 }
 return result;
}
