// Small side/three-quarter portraits from our actual vehicle geometry.
// Unlike the garage renderer this never changes the gameplay WebGL canvas.
import {rawVehicleFaces,vehicleLiveryKey} from './vehicle-roster.js?v=41';
const cache=new Map(),YAW=-1.08,SY=Math.sin(YAW),CY=Math.cos(YAW),SE=.29,CE=Math.sqrt(1-SE*SE);
export function drawLiveStandingsCar(canvas,racer){
 const id=racer.car,color=racer.color,key=[id,color,vehicleLiveryKey(id,racer),canvas.width,canvas.height].join('|');
 const ctx=canvas.getContext('2d');if(!ctx||!id)return false;
 const cached=cache.get(key);if(cached){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(cached,0,0);return true}
 const faces=rawVehicleFaces(id,color,racer),rows=[];
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const f of faces){
  if(!f.p||f.p.length<3||typeof f.c!=='string')continue;
  const pts=f.p.map(([px,y,z])=>{
   const x=-z,r=x*SY+px*CY,u=x*CY-px*SY,v=y*CE-r*SE,d=y*SE+r*CE;
   minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);return [u,v,d]
  });
  rows.push({pts,depth:pts.reduce((n,p)=>n+p[2],0)/pts.length,color:f.c});
 }
 if(!rows.length)return false;
 const w=canvas.width,h=canvas.height,scale=Math.min(w*.96/Math.max(.01,maxX-minX),h*.93/Math.max(.01,maxY-minY)),mx=(minX+maxX)/2,my=(minY+maxY)/2;
 rows.sort((a,b)=>a.depth-b.depth);ctx.clearRect(0,0,w,h);
 for(const r of rows){ctx.beginPath();r.pts.forEach((p,i)=>{const x=w/2+(p[0]-mx)*scale,y=h/2-(p[1]-my)*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=r.color;ctx.fill()}
 const copy=document.createElement('canvas');copy.width=w;copy.height=h;copy.getContext('2d').drawImage(canvas,0,0);
 if(cache.size>=48)cache.delete(cache.keys().next().value);cache.set(key,copy);return true;
}
