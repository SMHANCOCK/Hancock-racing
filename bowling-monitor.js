// Original retro in-world alley displays. Read-only presentation derived
// from authoritative scoring and roll reveal timing; no network changes.
import {bowlingMark,bowlingScore,newPins,BOWLING_REVEAL_MS} from './bowling-engine.js?v=13';
export const MONITOR_WIDTH=512,MONITOR_HEIGHT=288;
export const MONITOR_EVENT_MS=2400,MONITOR_REPLAY_EVENT_MS=4800;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rack=newPins();
const EPS=.01;
export function bowlingSplit(shot){
 if(!shot||shot.before?.length!==10||!Array.isArray(shot.fallen)||shot.strike||shot.spare||!shot.fallen.includes(1))return false;
 const standing=rack.filter(p=>!shot.fallen.includes(p.id)),down=rack.filter(p=>shot.fallen.includes(p.id));
 if(standing.length<2)return false;
 // USBC split definition: a missing pin between two standing pins,
 // or immediately in front of a pair of standing pins; headpin down.
 for(let i=0;i<standing.length;i++)for(let j=i+1;j<standing.length;j++){
  const a=standing[i],b=standing[j],dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
  if(down.some(p=>{const u=((p.x-a.x)*dx+(p.z-a.z)*dz)/d2;return u>EPS&&u<1-EPS&&Math.hypot(p.x-(a.x+u*dx),p.z-(a.z+u*dz))<EPS}))return true;
  if(Math.abs(a.z-b.z)<EPS&&Math.abs(Math.abs(dx)-.95)<EPS&&down.some(p=>Math.abs(p.x-(a.x+b.x)/2)<EPS&&Math.abs(p.z-(a.z-.82))<EPS))return true;
 }
 return false;
}
export function bowlingMonitorEvent(shot,time,tv=null){
 if(!shot)return null;
 const kind=shot.strike?'strike':shot.spare?'spare':bowlingSplit(shot)?'split':null;
 const elapsed=time-shot.at-BOWLING_REVEAL_MS;
 if(tv?.phase==='screen')return kind&&tv.elapsed<1250?{kind,elapsed:tv.elapsed,serial:shot.serial}:null;
 if(tv?.phase==='return')return null;
 return kind&&elapsed>=0&&elapsed<(shot.replay?MONITOR_REPLAY_EVENT_MS:MONITOR_EVENT_MS)?{kind,elapsed,serial:shot.serial}:null;
}
export function bowlingMonitorModel({name='OPEN PLAY',lane=1,frame=1,frames=[],finished=false}={}){
 const rounds=Array.from({length:10},(_,i)=>frames[i]||[]),scores=bowlingScore(rounds);
 return {name,lane,frame,finished,marks:rounds.map((r,i)=>bowlingMark(r,i)),totals:scores.totals,total:scores.total,pendingBonus:rounds.some((r,i)=>scores.totals[i]===null&&((r[0]===10)||(r.length>=2&&r[0]+r[1]===10)))};
}
const fill=(g,c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
function text(g,value,x,y,size,colour='#fff',align='center',weight=800,max=Infinity){
 g.font=weight+' '+size+'px Arial,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=colour;
 const s=String(value);if(Number.isFinite(max)&&g.measureText(s).width>max)g.font=weight+' '+Math.max(11,Math.floor(size*max/g.measureText(s).width))+'px Arial,sans-serif';
 g.fillText(s,x,y);
}
export function paintBowlingScoreboard(g,m){
 const W=MONITOR_WIDTH,H=MONITOR_HEIGHT,gradient=g.createLinearGradient(0,0,0,H);
 gradient.addColorStop(0,'#087bd3');gradient.addColorStop(.38,'#0754bd');gradient.addColorStop(1,'#05164b');g.fillStyle=gradient;g.fillRect(0,0,W,H);
 // Old-school glossy blue scoreboard. Every frame uses the real scoring
 // model (X, /, –, cumulative bonus once known, tenth frame extra ball).
 text(g,'LANE '+String(m.lane).padStart(2,'0'),15,23,21,'#eefbff','left');
 text(g,m.finished?'COMPLETE':'FRAME '+m.frame,W-15,23,18,'#eefbff','right');
 fill(g,'#1589e3',12,44,W-24,43);
 text(g,m.name,23,65,30,'#fff','left',900,W-46);
 const left=12,cell=45.5,last=78.5,top=103;
 for(let i=0;i<10;i++){
  const x=left+i*cell,w=i===9?last:cell,c=i===Math.max(0,m.frame-1)&&!m.finished;
  fill(g,c?'#bd273c':'#174da5',x,top,w-1,112);
  fill(g,c?'#ee4f5b':'#0d6cce',x,top,w-1,27);
  text(g,i+1,x+w/2,top+13,16);
  const marks=m.marks[i],count=i===9?3:2;
  for(let k=0;k<count;k++){
   const width=(w-1)/count;
   if(k)fill(g,'#9cc6ff60',x+k*width,top+28,1,38);
   text(g,marks[k]??'',x+(k+.5)*width,top+46,19);
  }
  fill(g,'#9cc6ff80',x,top+67,w-1,1);
  text(g,m.totals[i]??'',x+w/2,top+91,22);
 }
 fill(g,'#0d368e',12,225,W-24,49);
 text(g,'TOTAL SCORE',23,249,21,'#cdeeff','left',900);if(m.pendingBonus)text(g,'BONUS PENDING',205,249,13,'#ffd383','left',800);
 text(g,m.total,W-23,249,39,'#fff','right',900);
}
export function paintBowlingCelebration(g,event,art){
 const W=MONITOR_WIDTH,H=MONITOR_HEIGHT,t=event.elapsed/1000;
 fill(g,'#07154b',0,0,W,H);
 if(art?.complete&&art.naturalWidth){
  // A gentle retro screen bounce into view; no abrupt or flashing UI.
  const q=clamp(t/.27,0,1),scale=.94+.06*(1-Math.pow(1-q,3))+.014*Math.sin(q*Math.PI);
  const w=W*scale,h=H*scale;
  g.drawImage(art,(W-w)/2,(H-h)/2,w,h);
 }else text(g,event.kind.toUpperCase()+'!',W/2,H/2,76,'#ffd845','center',900,W-40);
 // Small animated glints confined to the monitor margin. Eight texture
 // refreshes per second during an event; static scoreboard otherwise.
 const c=event.kind==='split'?'#ffb044':'#ffe782';
 for(let i=0;i<5;i++){
  const phase=(t*.95+i*.213)%1,alpha=Math.sin(phase*Math.PI)*.8;
  const x=i%2?W-15-i*4:15+i*4,y=H*(.30+i*.115),r=2+phase*5;
  g.save();g.globalAlpha=alpha;g.strokeStyle=c;g.lineWidth=1.8;g.beginPath();g.moveTo(x-r,y);g.lineTo(x+r,y);g.moveTo(x,y-r);g.lineTo(x,y+r);g.stroke();g.restore();
 }
}

// All four lanes on the overhead TVs. The personal HUD retains the
// full-size individual card, including the pending-bonus indicator.
export function paintBowlingSharedScoreboard(g,models){
 const W=MONITOR_WIDTH,H=MONITOR_HEIGHT;
 const gradient=g.createLinearGradient(0,0,0,H);gradient.addColorStop(0,'#087bd3');gradient.addColorStop(.36,'#0754bd');gradient.addColorStop(1,'#05164b');g.fillStyle=gradient;g.fillRect(0,0,W,H);
 text(g,'LIVE SCORES',12,23,25,'#f0fbff','left',900);
 text(g,'10 FRAME BOWLING',W-12,23,13,'#bce7ff','right',800);
 const left=106,cell=33.5,last=46,scoreX=454,top=64,rowH=50;
 text(g,'PLAYER',12,49,13,'#e6f5ff','left');
 for(let i=0;i<10;i++){const x=left+i*cell,w=i===9?last:cell;text(g,i+1,x+w/2,49,13,'#dcf4ff')}
 text(g,'TOTAL',483,49,13,'#dcf4ff');
 for(let j=0;j<Math.min(4,models.length);j++){
  const m=models[j],y=top+j*rowH;
  fill(g,j%2?'#103a8c':'#144da6',8,y,496,rowH-2);
  text(g,String(m.lane).padStart(2,'0'),13,y+11,12,'#93daff','left');
  text(g,m.name,13,y+30,17,'#fff','left',900,89);
  for(let i=0;i<10;i++){
   const x=left+i*cell,w=i===9?last:cell,active=!m.finished&&i===m.frame-1;
   fill(g,active?'#9d324a':'#1459b4',x,y,w-1,rowH-2);
   text(g,m.marks[i].join(' '),x+w/2,y+12,13,'#f3fbff','center',800,w-4);
   fill(g,'#9cc6ff60',x,y+24,w-1,1);
   text(g,m.totals[i]??'',x+w/2,y+36,15,'#fff');
  }
  fill(g,'#072b76',scoreX,y,50,rowH-2);
  text(g,m.total,479,y+23,25,'#fff','center',900);
  if(m.pendingBonus)text(g,'*',499,y+9,13,'#ffd383');
 }
 text(g,'* BONUS PENDING',12,H-11,12,'#ffd383','left',800);
}
