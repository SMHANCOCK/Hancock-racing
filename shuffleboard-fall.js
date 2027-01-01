// Render-only falls for pucks that cross the edge during a resolved shot.
// The authoritative board and score are untouched; both peers can replay
// the same frames at the same wall time.
export const PUCK_FALL_MS=680, PUCK_FALL_TAIL_MS=800;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function collectPuckFalls(frames,board){
 const falls=new Map(),previous=new Map();
 for(let i=0;i<frames.length;i++)for(const p of frames[i]){
  const old=previous.get(p.id);
  if(old&&!old.out&&p.out&&!falls.has(p.id)){
   const dx=Math.abs(p.x)>board.width/2?Math.sign(p.x):0;
   const dz=p.z>board.length?1:p.z<0?-1:0;
   const norm=Math.hypot(dx,dz)||1;
   falls.set(p.id,{index:i,x:p.x,z:p.z,dx:dx/norm,dz:dz/norm});
  }
  previous.set(p.id,p);
 }
 return falls;
}
export function puckFallPose(fall,ms,travelMs,frameCount,approach=0){
 if(!fall||frameCount<2)return null;
 const start=approach+fall.index/(frameCount-1)*travelMs,t=(ms-start)/PUCK_FALL_MS;
 if(t<0||t>=1)return null;
 // A shallow side gutter catches the puck; at the end it tumbles down
 // beyond the lane. Keep it near the edge rather than sending it flying.
 const side=fall.dx!==0&&fall.dz===0,ease=1-(1-t)*(1-t);
 return {x:fall.x+fall.dx*(side?.42:.65)*ease,z:fall.z+fall.dz*.65*ease,
  y:.36-(side?.36:.9)*t*t,rx:fall.dz*1.9*ease,rz:-fall.dx*1.9*ease,spin:t*2.5};
}
