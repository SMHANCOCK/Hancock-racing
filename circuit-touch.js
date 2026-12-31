const CONTROLS=['left','right','brake','gas'];
const cluster=k=>k==='left'||k==='right'?'steer':'pedal';
// Tolerant but bounded hit zones. Within a cluster the closest button wins;
// an actual hit on a button always wins over nearby expanded bounds.
export function circuitTouchHit(rects,x,y,group=null,margin=11){
 let best=null,score=Infinity;
 for(const r of rects){
  if(group&&cluster(r.control)!==group)continue;
  if(y<r.top-margin||y>r.bottom+margin||x<r.left-margin||x>r.right+margin)continue;
  const dx=Math.max(r.left-x,0,x-r.right),dy=Math.max(r.top-y,0,y-r.bottom);
  const d=dx*dx+dy*dy;
  if(d<score){score=d;best=r.control}
 }
 // Both buttons share the small space between them, while the rest of the
 // centre of the screen remains a dead zone (no accidental steering).
 if(!best&&group){
  const same=rects.filter(r=>cluster(r.control)===group);
  if(same.length===2){
   const sorted=[...same].sort((a,b)=>a.left-b.left),[a,b]=sorted;
   if(x>=a.right&&x<=b.left&&y>=Math.min(a.top,b.top)-margin&&y<=Math.max(a.bottom,b.bottom)+margin)best=x-a.right<=b.left-x?a.control:b.control;
  }
 }
 return best;
}
export function createCircuitTouchState(onChange=()=>{},clock=()=>performance.now()){
 const pointers=new Map(),pending=new Map();let previous={left:false,right:false,brake:false,gas:false};
 function held(){
  const next={left:false,right:false,brake:false,gas:false};
  for(const p of pointers.values())if(p.control)next[p.control]=true;
  return next;
 }
 function refresh(){const next=held();for(const k of CONTROLS)if(next[k]!==previous[k])onChange(k,next[k]);previous=next}
 function down(id,control){if(!CONTROLS.includes(control))return false;pointers.set(id,{control,group:cluster(control)});pending.set(id,{control,at:clock()});refresh();return true}
 function move(id,control){const p=pointers.get(id);if(!p)return false;if(control&&cluster(control)!==p.group)control=null;if(control===p.control)return true;p.control=control;if(control)pending.set(id,{control,at:clock()});else pending.delete(id);refresh();return true}
 function release(id,cancel=false){if(cancel)pending.delete(id);if(!pointers.has(id))return false;if(!cancel&&pending.has(id))pending.get(id).at=clock();pointers.delete(id);refresh();return true}
 function sample(){const result=held();for(const c of pending.values())if(c&&clock()-c.at<=220)result[c.control]=true;pending.clear();return result}
 function clear(){pointers.clear();pending.clear();refresh()}
 return {down,move,release,sample,clear,group:id=>pointers.get(id)?.group,has:id=>pointers.has(id),get held(){return held()}};
}
export function installCircuitTouch(root,{isDriving,flags={},doc=document,win=window,selector='[data-control]',controlOf=b=>b.dataset.control,pressedClass='pressed'}){
 const buttons=Array.from(root.querySelectorAll(selector)),map=new Map(buttons.map(b=>[controlOf(b),b]));
 const state=createCircuitTouchState((k,v)=>{flags[k]=v;map.get(k)?.classList.toggle(pressedClass,v)});
 let rects=[];
 const layout=()=>{rects=buttons.flatMap(b=>{const r=b.getBoundingClientRect();return r.width&&r.height?[{control:controlOf(b),left:r.left,right:r.right,top:r.top,bottom:r.bottom}]:[]});return rects};
 const active=()=>isDriving()&&!doc.hidden;
 function onDown(e){
  if(!active()||(e.pointerType==='mouse'&&e.button!==0))return;
  // Ignore real menu/pause/other independent controls; accept nearby canvas
  // presses for thumbs that land just outside the visual button.
  const button=e.target.closest?.(selector);
  if(!button&&e.target.closest?.('button,a,input,select,textarea,[role="dialog"]'))return;
  const rs=layout();let control=(button?controlOf(button):null)||circuitTouchHit(rs,e.clientX,e.clientY);
  if(!control){
   control=circuitTouchHit(rs,e.clientX,e.clientY,'steer')||circuitTouchHit(rs,e.clientX,e.clientY,'pedal');
  }
  if(!control||!state.down(e.pointerId,control))return;
  e.preventDefault();try{root.setPointerCapture(e.pointerId)}catch{}
 }
 function onMove(e){const group=state.group(e.pointerId);if(!group)return;if(!active()){state.release(e.pointerId,true);return}e.preventDefault();state.move(e.pointerId,circuitTouchHit(rects,e.clientX,e.clientY,group,14))}
 function onUp(e){if(state.release(e.pointerId)){e.preventDefault();try{if(root.hasPointerCapture(e.pointerId))root.releasePointerCapture(e.pointerId)}catch{}}}
 function onCancel(e){state.release(e.pointerId,true)}
 function onLost(e){if(state.has(e.pointerId))state.release(e.pointerId,true)}
 function clear(){state.clear();for(const k of CONTROLS)flags[k]=false}
 doc.addEventListener('pointerdown',onDown,{capture:true,passive:false});doc.addEventListener('pointermove',onMove,{capture:true,passive:false});doc.addEventListener('pointerup',onUp,{capture:true,passive:false});doc.addEventListener('pointercancel',onCancel,true);doc.addEventListener('lostpointercapture',onLost,true);
 win.addEventListener('resize',layout);doc.addEventListener('fullscreenchange',layout);
 win.addEventListener('blur',clear);win.addEventListener('pagehide',clear);doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clear()});
 for(const b of buttons)b.addEventListener('dragstart',e=>e.preventDefault());
 return {sample:state.sample,clear};
}
