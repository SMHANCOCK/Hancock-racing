// Match-scoped resource reuse. Party games draw the exact same cars on
// successive turns; rebuilding their full geometry and paint shaders on each
// handover creates unnecessary CPU allocation and WebGL upload pressure.
export function createPartyCache(limit,dispose=()=>{}){
 const entries=new Map(),max=Math.max(1,Math.floor(limit)||1);
 function get(key){if(!entries.has(key))return undefined;const value=entries.get(key);entries.delete(key);entries.set(key,value);return value}
 return {
  get,
  use(key,build){const cached=get(key);if(cached!==undefined)return cached;
   const value=build();if(value==null)return value;entries.set(key,value);
   if(entries.size>max){const first=entries.keys().next().value,evicted=entries.get(first);entries.delete(first);dispose(evicted)}
   return value;
  },
  clear(){for(const value of entries.values())dispose(value);entries.clear()},
  size:()=>entries.size
 };
}
export function disposePartyCar(mesh){
 // createVehicleVisual owns its geometry/material. Its material-dispose
 // listener also releases the custom wheel depth material.
 mesh?.removeFromParent?.();
 mesh?.traverse?.(node=>{
  node.geometry?.dispose?.();
  if(Array.isArray(node.material))for(const m of node.material)m?.dispose?.();else node.material?.dispose?.();
 });
}
export function watchPartyContext(canvas,{lost=()=>{},restored=()=>{}}={}){
 const onLost=event=>{event.preventDefault();lost()};
 canvas.addEventListener('webglcontextlost',onLost);
 canvas.addEventListener('webglcontextrestored',restored);
 return ()=>{canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',restored)};
}
