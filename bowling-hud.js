// The same physical lane order that the local 3D hall uses: the local
// player on lane 2, rivals allocated left then to the two right lanes.
import {rawVehicleFaces,vehicleInfo} from './vehicle-roster.js?v=43';
import {bowlingScore} from './bowling-engine.js?v=13';
export function bowlingHudLanes(order,you){
 const others=order.filter(id=>id!==you);
 return [others[0],you,others[1],others[2]].map((id,i)=>({id,lane:i+1})).filter(v=>v.id!=null&&order.includes(v.id));
}
export function bowlingHudTotal(visibleFrames,id){return bowlingScore(visibleFrames[id]||[]).total}
// Draw the actual selected vehicle geometry once per roster/paint change.
// Not a second WebGL renderer, no repeated mesh recreation while scoring.
export function paintBowlingHudCar(canvas,p){
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);if(!p)return;
 const faces=rawVehicleFaces(p.car,p.color,p),yaw=-1.02,sy=Math.sin(yaw),cy=Math.cos(yaw),se=.36,ce=Math.sqrt(1-se*se),rows=[];
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const f of faces){
  if(!f.p||f.p.length<3||typeof f.c!=='string')continue;
  const pts=f.p.map(p=>{const x=-p[2],y=p[1],z=p[0],r=x*sy+z*cy,u=x*cy-z*sy,v=y*ce-r*se,d=y*se+r*ce;minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);return [u,v,d]});
  rows.push({pts,depth:pts.reduce((sum,p)=>sum+p[2],0)/pts.length,color:f.c});
 }
 if(!rows.length)return;
 const w=canvas.width,h=canvas.height,scale=Math.min(w*.94/(maxX-minX),h*.92/(maxY-minY)),mx=(minX+maxX)/2,my=(minY+maxY)/2;
 rows.sort((a,b)=>a.depth-b.depth);
 for(const r of rows){ctx.beginPath();r.pts.forEach((p,i)=>{const x=w/2+(p[0]-mx)*scale,y=h/2-(p[1]-my)*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=r.color;ctx.fill();ctx.strokeStyle=r.color;ctx.lineWidth=.5;ctx.stroke()}
 canvas.setAttribute('aria-label',vehicleInfo(p.car).name+' '+p.color+' preview');
}
