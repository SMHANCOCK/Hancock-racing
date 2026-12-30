// Round only the wire representation. Preserve the authoritative physics,
// scoring, IDs and millisecond timestamps in the room's original objects.
export function wirePose(pose){
 if(!pose)return pose;
 const out={};
 for(const [k,v] of Object.entries(pose)){
  const scale=k==='progress'?100000:1000;
  out[k]=typeof v==='number'&&Number.isFinite(v)&&!Number.isInteger(v)?Math.round(v*scale)/scale:v;
 }
 return out;
}
