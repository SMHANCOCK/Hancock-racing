// Render-only falls for pucks that cross the edge during a resolved shot.
// Authoritative board and scores are untouched. Floor is at y=-.25.
export const PUCK_FALL_MS=1000, PUCK_FALL_TAIL_MS=1100;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function collectPuckFalls(frames,board){
 const falls=new Map(),previous=new Map();
 for(let i=0;i<frames.length;i++)for(const p of frames[i]){
  const old=previous.get(p.id);
  if(old&&!old.out&&p.out&&!falls.has(p.id)){
   const dx=Math.abs(p.x)>board.width/2?Math.sign(p.x):0;
   const dz=p.z>board.length?1:p.z<(board.start??0)?-1:0;
   const norm=Math.hypot(dx,dz)||1;
   falls.set(p.id,{index:i,x:p.x,z:p.z,dx:dx/norm,dz:dz/norm});
  }
  previous.set(p.id,p);
 }
 return falls;
}
export function puckFloorPose(fall){
 return {x:fall.x+fall.dx*1.75,z:fall.z+fall.dz*1.75,y:-.25,rx:0,rz:0,spin:4.4};
}
export function puckFallPose(fall,ms,travelMs,frameCount,approach=0){
 if(!fall||frameCount<2)return null;
 const start=approach+fall.index/(frameCount-1)*travelMs,t=(ms-start)/PUCK_FALL_MS;
 if(t<0||t>=1)return null;
 // Roll outward over the lip, drop to the actual room floor, bounce then
 // settle. The side/far rail clears before the cylinder falls down.
 const slide=1-(1-t)*(1-t),end=puckFloorPose(fall);
 let y,tilt;
 if(t<.34){const q=t/.34;y=.36+.16*Math.sin(q*Math.PI*.5);tilt=q*1.2}
 else if(t<.78){const q=(t-.34)/.44;y=.52-.77*q*q;tilt=1.2+q*3.9}
 else {const q=(t-.78)/.22;y=-.25+.13*Math.sin(q*Math.PI);tilt=(1-q)*.55}
 return {x:fall.x+(end.x-fall.x)*slide,z:fall.z+(end.z-fall.z)*slide,y,rx:fall.dz*tilt,rz:-fall.dx*tilt,spin:4.4*slide};
}
